import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FiAward, FiCheck, FiCloud, FiEdit2, FiEye, FiFileText, FiList, FiPlus, FiSearch, FiTrash2, FiX,
} from 'react-icons/fi'
import Modal from '../../components/common/Modal.jsx'
import MediaReplaceField from '../../components/common/MediaReplaceField.jsx'
import Pagination from '../../components/common/Pagination.jsx'
import { formatIndianDate } from '../../components/common/FormField.jsx'
import { categoryService, examService, testSeriesService } from '../../api/services.js'

const EMPTY_FORM = {
  examName: '', examDate: '', totalMarks: '', totalQuestions: '', duration: '',
  maxAttempt: '', startTime: '', endTime: '', testStartDate: '', testEndDate: '', terms: '', downloadTestPaper: false,
  showTestResult: false, showAllResult: false, active: true, categoryId: '', image: '',
}

const rowsOf = (data) => Array.isArray(data) ? data : data?.content || data?.data || []
const categoryIdOf = (row) => row.categoryId ?? row.category?.id ?? ''
const seriesExamsOf = (series) => Array.isArray(series?.exams) ? series.exams : []
const seriesHasExam = (series, examId) => seriesExamsOf(series).some((entry) => String(entry?.examId ?? entry?.exam?.id) === String(examId))
const categoryNameOf = (row) => row.category?.categoryName || row.category?.name || row.categoryName || categoryIdOf(row) || '-'
const normalizeMaxAttempt = (value) => {
  const numericValue = Number(value ?? 1)
  return Number.isFinite(numericValue) && numericValue > 0 ? numericValue : 1
}
const maxAttemptsOf = (row) => normalizeMaxAttempt(row?.maxAttempt ?? row?.maxAttempts ?? row?.maxAttem ?? row?.attemptLimit ?? 1)
const errorOf = (error) => String(error?.response?.data?.message || error?.response?.data?.error || error?.message || 'Could not complete the paper request.')
const dateOf = (value) => value ? String(value).slice(0, 10) : '-'
const imageUrlOf = (row) => row.image || row.imageUrl || row.examImage || ''
const resolveImageUrl = (value) => {
  if (!value) return ''
  if (/^(data:|blob:|https?:\/\/)/i.test(value)) return value

  const apiUrl = import.meta.env.VITE_API_BASE_URL?.trim() || window.location.origin
  const origin = apiUrl.replace(/\/api(?:\/.*)?\/?$/, '').replace(/\/$/, '')
  return `${origin}/${String(value).replace(/^\/+/, '')}`
}
// Only the fields the backend needs on every update; image is sent only when the admin picks a new one.
const updateKeysOf = (row) => ({ categoryId: Number(categoryIdOf(row)) })

export default function PaperManager() {
  const navigate = useNavigate()
  const [rows, setRows] = useState([])
  const [seriesList, setSeriesList] = useState([])
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [editing, setEditing] = useState(null)
  const [image, setImage] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [attemptEdit, setAttemptEdit] = useState(null)
  const [attemptSavingId, setAttemptSavingId] = useState(null)
  const attemptBusy = useRef(false) // blocks a second Apply before the state update from the first one is rendered
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  const load = async () => {
    setLoading(true)
    try {
      const [examData, seriesData, categoryData] = await Promise.all([examService.getAll(), testSeriesService.getAll(), categoryService.getAll()])
      setRows(rowsOf(examData)); setSeriesList(rowsOf(seriesData)); setCategories(rowsOf(categoryData)); setError('')
    } catch (loadError) { setError(errorOf(loadError)) } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const visibleRows = useMemo(() => rows.filter((row) => {
    if (row.active === false) return false
    const title = String(row.examName || row.title || '').toLowerCase()
    return (!search.trim() || title.includes(search.trim().toLowerCase())) && (!category || seriesHasExam(seriesList.find((series) => String(series.id) === category), row.id))
  }), [rows, search, category, seriesList])
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageRows = visibleRows.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const open = (row = null) => {
    setEditing(row)
    setImage(null)
    setForm(row ? {
      ...EMPTY_FORM,
      ...row,
      categoryId: categoryIdOf(row),
      examDate: row.examDate || '',
      maxAttempt: normalizeMaxAttempt(row.maxAttempt ?? row.maxAttempts ?? row.maxAttem ?? row.attemptLimit ?? '') || '',
      startTime: row.startTime || '',
      endTime: row.endTime || '',
      testStartDate: row.testStartDate || '',
      testEndDate: row.testEndDate || '',
    } : EMPTY_FORM)
    setError(''); setShowModal(true)
  }

  const change = (event) => {
    const { name, value, type, checked } = event.target
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!form.examName.trim() || !form.categoryId || !form.totalMarks || !form.totalQuestions || !form.duration || !form.maxAttempt) {
      setError('Paper title, category, marks, questions, duration, and max attempts are required.'); return
    }
    const numericMaxAttempts = Number(form.maxAttempt)
    if (!Number.isFinite(numericMaxAttempts) || numericMaxAttempts < 1) {
      setError('Max attempts must be a number greater than or equal to 1.'); return
    }
    if (form.testStartDate && form.testEndDate && form.testEndDate < form.testStartDate) { setError('End Date cannot be before Start Date.'); return }
    if (!editing && !image) { setError('Paper image is required when creating a paper.'); return }
    const values = { ...form }; delete values.image; delete values.active
    values.examName = values.examName.trim(); values.categoryId = Number(values.categoryId)
    // The Exam Date field was removed from the form, but the backend still requires exam_date on create.
    // Edited papers keep their stored date; new papers use the Start Date, or today when it is empty.
    if (!values.examDate) {
      const today = new Date()
      values.examDate = values.testStartDate || `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    }
    ;['totalMarks', 'totalQuestions', 'duration'].forEach((key) => { values[key] = Number(values[key]) })
    values.maxAttempt = Number(values.maxAttempt)
    values.maxAttempts = Number(values.maxAttempt)
    ;['testStartDate', 'testEndDate', 'startTime', 'endTime', 'terms'].forEach((key) => { if (!values[key]) values[key] = null })
    setSaving(true); setError('')
    try {
      if (editing) await examService.update(editing.id, values, image)
      else await examService.create(values, image)
      setShowModal(false); setEditing(null); await load()
    } catch (saveError) { setError(errorOf(saveError)) } finally { setSaving(false) }
  }

  const startAttemptEdit = (row) => setAttemptEdit({ id: row.id, value: String(maxAttemptsOf(row)) })
  const cancelAttemptEdit = () => setAttemptEdit(null)

  // The API is called only when Apply is pressed, and only if the value actually changed.
  const applyMaxAttempts = async (row) => {
    if (attemptBusy.current || attemptEdit?.id !== row.id) return
    const numericValue = Number(attemptEdit.value)
    if (!Number.isInteger(numericValue) || numericValue < 1) { setError('Max attempts must be a whole number of 1 or more.'); return }
    if (numericValue === maxAttemptsOf(row)) { setAttemptEdit(null); return }

    attemptBusy.current = true; setAttemptSavingId(row.id); setError('')
    try {
      await examService.update(row.id, { ...updateKeysOf(row), maxAttempts: numericValue })
      setAttemptEdit(null)
      await load()
    } catch (updateError) {
      setError(errorOf(updateError))
    } finally {
      attemptBusy.current = false; setAttemptSavingId(null)
    }
  }

  const toggle = async (row, field) => {
    try {
      await examService.update(row.id, { ...updateKeysOf(row), [field]: !row[field] }); await load()
    } catch (toggleError) { setError(errorOf(toggleError)) }
  }

  const remove = async (row) => {
    setDeleting(true)
    try {
      await examService.remove(row.id)
      setDeleteTarget(null)
      setRows((currentRows) => currentRows.filter((currentRow) => currentRow.id !== row.id))
    } catch (deleteError) {
      // The backend ignores `active` on update, so a "soft delete" never really removed the paper. Show the real error instead.
      setDeleteTarget(null)
      setError(errorOf(deleteError))
    } finally { setDeleting(false) }
  }

  const uploadImage = async (row, file) => {
    if (!file) return
    try { await examService.update(row.id, updateKeysOf(row), file); await load() } catch (uploadError) { setError(errorOf(uploadError)) }
  }

  return <section className="series-manager paper-manager">
    <div className="page-header"><div><h1>Paper</h1><p>Manage test papers and their availability.</p></div></div>
    {error && !showModal && <div className="login-alert">{error}</div>}
    <div className="paper-toolbar"><select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by series"><option value="">Select Series</option>{seriesList.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select><div className="paper-search"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by Test Title" aria-label="Search by test title" /><FiSearch /></div><button className="btn btn-primary" type="button" onClick={() => load()}><FiSearch /> Search</button><button className="btn btn-primary" type="button" onClick={() => open()}><FiPlus /> Create Paper</button></div>
    <div className="card series-table-card paper-table-card"><div className="table-wrap"><table className="data-table paper-table"><thead><tr><th>Sr No</th><th>Title</th><th>Img</th><th>Attem</th><th>Max Attem</th><th>Status</th><th>Result</th><th>Noq</th><th>Marks</th><th>Dur.</th><th>Start Date</th><th>End Date</th><th>Solved</th><th>All Result</th><th>Download</th><th>Actions</th></tr></thead><tbody>
      {loading && <tr className="empty-row"><td colSpan="16">Loading papers...</td></tr>}
      {!loading && visibleRows.length === 0 && <tr className="empty-row"><td colSpan="16">No papers found.</td></tr>}
      {!loading && pageRows.map((row, index) => (
        <tr key={row.id}>
          <td>{(currentPage - 1) * pageSize + index + 1}</td>
          <td className="paper-title" onClick={() => open(row)}>{row.examName || row.title || '-'}</td>
          <td className="muted-cell">{imageUrlOf(row) ? <img src={resolveImageUrl(imageUrlOf(row))} alt={`${row.examName || 'Paper'} thumbnail`} onError={(event) => { event.currentTarget.style.display = 'none' }} /> : 'No Image'}</td>
          <td>{row.attempt ?? row.attem ?? 'No'}</td>
          <td>
            {attemptEdit?.id === row.id ? (
              <span className="max-attempt-cell">
                <input
                  className="max-attempt-input"
                  type="number"
                  min="1"
                  step="1"
                  autoFocus
                  value={attemptEdit.value}
                  disabled={attemptSavingId === row.id}
                  onChange={(event) => setAttemptEdit({ id: row.id, value: event.target.value })}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') { event.preventDefault(); applyMaxAttempts(row) }
                    if (event.key === 'Escape') cancelAttemptEdit()
                  }}
                  aria-label={`Max attempts for ${row.examName || 'paper'}`}
                />
                <button className="icon-btn edit" type="button" onClick={() => applyMaxAttempts(row)} disabled={attemptSavingId === row.id} title="Apply" aria-label={`Apply max attempts for ${row.examName || 'paper'}`}><FiCheck /></button>
                <button className="icon-btn" type="button" onClick={cancelAttemptEdit} disabled={attemptSavingId === row.id} title="Cancel" aria-label="Cancel editing max attempts"><FiX /></button>
              </span>
            ) : (
              <span className="max-attempt-cell">
                <span>{maxAttemptsOf(row)}</span>
                <button className="icon-btn edit" type="button" onClick={() => startAttemptEdit(row)} title="Edit max attempts" aria-label={`Edit max attempts for ${row.examName || 'paper'}`}><FiEdit2 /></button>
              </span>
            )}
          </td>
          <td><span className={`status-badge ${row.active === false ? 'inactive' : 'active'}`}>{row.active === false ? 'Inactive' : 'Active'}</span></td>
          <td><button className={`switch ${row.showTestResult ? 'on' : ''}`} type="button" onClick={() => toggle(row, 'showTestResult')}><span />{row.showTestResult ? 'ON' : 'OFF'}</button></td>
          <td>{row.totalQuestions ?? row.noq ?? '-'}</td><td>{row.totalMarks ?? '-'}</td><td>{row.duration ?? '-'}</td>
          <td>{formatIndianDate(row.testStartDate || row.examDate)}</td><td>{formatIndianDate(row.testEndDate)}</td><td>{row.solved ?? 0}</td>
          <td><button className={`switch ${row.showAllResult ? 'on' : ''}`} type="button" onClick={() => toggle(row, 'showAllResult')}><span />{row.showAllResult ? 'ON' : 'OFF'}</button></td>
          <td><button className={`switch ${row.downloadTestPaper ? 'on' : ''}`} type="button" onClick={() => toggle(row, 'downloadTestPaper')}><span />{row.downloadTestPaper ? 'ON' : 'OFF'}</button></td>
          <td><div className="table-actions paper-actions"><button className="icon-btn" type="button" onClick={() => navigate(`/test-series/exam/${row.id}/questions`)} title="Manage questions" aria-label={`Manage questions for ${row.examName}`}><FiList /></button><button className="icon-btn" type="button" onClick={() => navigate(`/test-series/exam/${row.id}/view`)} title="View question paper" aria-label={`View question paper for ${row.examName}`}><FiEye /></button><button className="icon-btn" type="button" onClick={() => navigate(`/test-series/exam/${row.id}/ranking`)} title="View ranking" aria-label={`View ranking for ${row.examName}`}><FiAward /></button><button className="icon-btn edit" type="button" onClick={() => navigate(`/test-series/exam/${row.id}/answer-sheet`)} title="View answer sheet" aria-label={`View answer sheet for ${row.examName}`}><FiFileText /></button><label className="icon-btn upload-control" title="Upload paper image" aria-label={`Upload image for ${row.examName}`}><FiCloud /><input type="file" accept="image/*" onChange={(event) => uploadImage(row, event.target.files?.[0])} /></label><button className="icon-btn danger" type="button" onClick={() => setDeleteTarget(row)} title={`Delete ${row.examName}`}><FiTrash2 /></button></div></td>
        </tr>
      ))}
    </tbody></table></div>{!loading && visibleRows.length > 0 && <Pagination page={currentPage} pageSize={pageSize} totalItems={visibleRows.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} />}</div>
    {showModal && <Modal title={editing ? 'Edit Paper' : 'Create Paper'} onClose={() => setShowModal(false)} maxWidth="980px" footer={<><button className="btn btn-outline" type="button" onClick={() => setShowModal(false)}>Cancel</button><button className="btn btn-primary" type="submit" form="paper-form" disabled={saving}>{saving ? 'Saving...' : editing ? 'Update' : 'Create'}</button></>}><form id="paper-form" onSubmit={submit} className="series-form"><div className="series-form-grid"><div className="form-group"><label>Paper Title *</label><input name="examName" value={form.examName} onChange={change} required /></div><div className="form-group"><label>Category *</label><select name="categoryId" value={form.categoryId} onChange={change} required><option value="">Select Category</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.categoryName || item.name}</option>)}</select></div><div className="form-group"><label>Total Marks *</label><input name="totalMarks" type="number" min="1" value={form.totalMarks} onChange={change} required /></div><div className="form-group"><label>Total Questions *</label><input name="totalQuestions" type="number" min="1" value={form.totalQuestions} onChange={change} required /></div><div className="form-group"><label>Duration (minutes) *</label><input name="duration" type="number" min="1" value={form.duration} onChange={change} required /></div><div className="form-group"><label>Max Attempts *</label><input name="maxAttempt" type="number" min="1" value={form.maxAttempt} onChange={change} required /></div><MediaReplaceField id="paper-image" label="Paper Image" accept="image/*" currentUrl={editing ? resolveImageUrl(imageUrlOf(editing)) : ''} value={image} onChange={setImage} required={!editing} preview /><div className="form-group"><label>Start Time</label><input name="startTime" type="time" value={form.startTime} onChange={change} /></div><div className="form-group"><label>End Time</label><input name="endTime" type="time" value={form.endTime} onChange={change} /></div><div className="form-group"><label>Start Date</label><input name="testStartDate" type="date" value={form.testStartDate} onChange={change} /></div><div className="form-group"><label>End Date</label><input name="testEndDate" type="date" value={form.testEndDate} onChange={change} /></div></div><div className="form-group"><label>Terms</label><textarea name="terms" rows="4" value={form.terms} onChange={change} /></div></form></Modal>}
    {deleteTarget && <Modal title="Delete Paper" onClose={() => !deleting && setDeleteTarget(null)} maxWidth="460px" footer={<><button className="btn btn-outline" type="button" onClick={() => setDeleteTarget(null)} disabled={deleting}>Cancel</button><button className="btn btn-danger" type="button" onClick={() => remove(deleteTarget)} disabled={deleting}>{deleting ? 'Deleting...' : 'Delete Paper'}</button></>}><p>Are you sure you want to delete this paper?</p><p><strong>{deleteTarget.examName || deleteTarget.title || `Paper #${deleteTarget.id}`}</strong></p></Modal>}
  </section>
}
