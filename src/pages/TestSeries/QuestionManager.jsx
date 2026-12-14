import React, { useEffect, useMemo, useRef, useState } from 'react'
import { FiEdit2, FiPlus, FiSearch, FiTrash2 } from 'react-icons/fi'
import Modal from '../../components/common/Modal.jsx'
import { questionService, sectionService } from '../../api/services.js'
import { useLanguage } from '../../context/LanguageContext.jsx'

const OPTION_KEYS = ['optionA', 'optionB', 'optionC', 'optionD']
const DEFAULT_OPTION_KINDS = { optionA: 'text', optionB: 'text', optionC: 'text', optionD: 'text' }
const EMPTY_FORM = {
  question: '',
  questionImage: '',
  questionType: 'MCQ',
  sectionId: '',
  optionA: '',
  optionB: '',
  optionC: '',
  optionD: '',
  correctAnswer: 'A',
  answerExplanation: '',
  active: true,
  optionKinds: { ...DEFAULT_OPTION_KINDS },
}
const SYMBOL_GROUPS = [
  { label: 'Math', symbols: ['+', '−', '×', '÷', '=', '≠', '≈', '±', '√', '∞', '∑', '∏', '∫', '∂', '∆', '∇', 'π', '°', '²', '³', 'ⁿ', '₁', '₂', 'ₙ'] },
  { label: 'Greek', symbols: ['α', 'β', 'γ', 'δ', 'θ', 'λ', 'μ', 'σ', 'φ', 'ω', 'Δ', 'Ω', 'Σ', 'Π', 'Φ'] },
  { label: 'Logic', symbols: ['<', '>', '≤', '≥', '∈', '∉', '⊂', '⊆', '∩', '∪', '∀', '∃', '¬', '∧', '∨', '→', '↔'] },
  { label: 'Other', symbols: ['%', '°', '′', '″', '©', '®', '™', '₹', '$', '€', '£', '…', '•', '✓', '✗', '←', '↑', '↓', '↗'] },
]
const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९']
const DEVANAGARI_VOWELS = ['अ', 'आ', 'इ', 'ई', 'उ', 'ऊ', 'ऋ', 'ए', 'ऐ', 'ओ', 'औ', 'अं', 'अः']
const DEVANAGARI_CONSONANTS = ['क', 'ख', 'ग', 'घ', 'च', 'छ', 'ज', 'झ', 'ट', 'ठ', 'ड', 'ढ', 'ण', 'त', 'थ', 'द', 'ध', 'न', 'प', 'फ', 'ब', 'भ', 'म', 'य', 'र', 'ल', 'व', 'श', 'ष', 'स', 'ह', 'ळ', 'क्ष', 'त्र', 'ज्ञ']
const DEVANAGARI_FORMS = [
  { label: 'अ', sign: '' },
  { label: 'आ', sign: 'ा' },
  { label: 'इ', sign: 'ि' },
  { label: 'ई', sign: 'ी' },
  { label: 'उ', sign: 'ु' },
  { label: 'ऊ', sign: 'ू' },
  { label: 'ए', sign: 'े' },
  { label: 'ऐ', sign: 'ै' },
  { label: 'ओ', sign: 'ो' },
  { label: 'औ', sign: 'ौ' },
  { label: 'अं', sign: 'ं' },
  { label: 'अः', sign: 'ः' },
]
const formatDevanagariDigits = (value) => String(value ?? '').replace(/\d/g, (digit) => DEVANAGARI_DIGITS[Number(digit)] || digit)
const formatForLanguage = (value, language) => {
  if (language !== 'mr') return value
  return formatDevanagariDigits(value)
}
const rowsOf = (data) => Array.isArray(data) ? data : data?.content || data?.data || []
const errorOf = (error) => String(error?.response?.data?.message || error?.response?.data?.error || error?.message || 'Could not complete the question request.')
const sectionIdOf = (row) => row.sectionId ?? row.section?.id ?? row.section?.sectionId
const normalizeOptionKind = (value) => ['text', 'data', 'image'].includes(value) ? value : 'text'
// The backend stores an uploaded option image as its URL in the option field and does not return the option kind,
// so an option holding an image URL is opened as an Image option when editing.
const IMAGE_URL_PATTERN = /^https?:\/\/\S+\.(png|jpe?g|gif|webp|svg|bmp)(\?\S*)?$/i
const optionKindsOf = (row) => OPTION_KEYS.reduce((kinds, key) => (IMAGE_URL_PATTERN.test(String(row?.[key] || '').trim()) ? { ...kinds, [key]: 'image' } : kinds), { ...DEFAULT_OPTION_KINDS, ...(row?.optionKinds || {}) })
const normalizeQuestionPayload = (form) => {
  const optionKinds = form?.optionKinds || DEFAULT_OPTION_KINDS
  return {
    question: (form?.question || '').trim(),
    questionImage: form?.questionImage || '',
    questionType: form?.questionType || 'MCQ',
    sectionId: form?.sectionId == null || form?.sectionId === '' ? null : Number(form.sectionId),
    optionA: optionKinds.optionA === 'image' ? (form.optionA || '') : (form.optionA || '').trim(),
    optionB: optionKinds.optionB === 'image' ? (form.optionB || '') : (form.optionB || '').trim(),
    optionC: optionKinds.optionC === 'image' ? (form.optionC || '') : (form.optionC || '').trim(),
    optionD: optionKinds.optionD === 'image' ? (form.optionD || '') : (form.optionD || '').trim(),
    correctAnswer: form?.questionType === 'MCQ' ? form?.correctAnswer || 'A' : '',
    answerExplanation: (form?.answerExplanation || '').trim(),
    active: form?.active ?? true,
  }
}

function OptionField({ label, kind, value, onKindChange, onValueChange, onFileChange, disabled }) {
  const { language } = useLanguage()
  const languageCode = language === 'mr' ? 'mr' : 'en'
  const handleFile = (event) => {
    const file = event.target.files?.[0] || null
    onFileChange(file)
    if (file) onValueChange(file.name)
  }

  return <div className="form-group question-option-field">
    <label>{label}</label>
    <div className="option-kind-row">
      <select className="option-kind-select" value={kind} onChange={(event) => onKindChange(event.target.value)} disabled={disabled}>
        <option value="text">Text</option>
        <option value="data">Data</option>
        <option value="image">Image</option>
      </select>
    </div>
    {kind === 'image' ? (
      <div className="option-image-box">
        <input type="file" accept="image/*" onChange={handleFile} disabled={disabled} lang={languageCode} />
        {value && <small>{value}</small>}
      </div>
    ) : kind === 'data' ? (
      <textarea rows="3" value={value} onChange={(event) => onValueChange(formatForLanguage(event.target.value, language))} disabled={disabled} placeholder="Write raw data / JSON / formula / text..." lang={languageCode} />
    ) : (
      <input value={value} onChange={(event) => onValueChange(formatForLanguage(event.target.value, language))} disabled={disabled} placeholder="Enter option text" lang={languageCode} />
    )}
  </div>
}

function QuestionEditor({ value, onChange }) {
  const { language } = useLanguage()
  const inputRef = useRef(null)
  const [group, setGroup] = useState('Math')
  const [activeConsonant, setActiveConsonant] = useState(DEVANAGARI_CONSONANTS[0])
  const symbols = SYMBOL_GROUPS.find((item) => item.label === group)?.symbols || []
  const languageCode = language === 'mr' ? 'mr' : 'en'

  const insertAtCursor = (text) => {
    const input = inputRef.current
    const start = input?.selectionStart ?? value.length
    const end = input?.selectionEnd ?? value.length
    onChange(`${value.slice(0, start)}${text}${value.slice(end)}`)
    requestAnimationFrame(() => {
      input?.focus()
      input?.setSelectionRange(start + text.length, start + text.length)
    })
  }

  const insertSymbol = (symbol) => {
    insertAtCursor(symbol)
  }

  return <div className="question-editor">
    <div className="question-editor-toolbar" aria-label="Question symbols">
      <label htmlFor="question-symbol-group">Insert symbols</label>
      <select id="question-symbol-group" value={group} onChange={(event) => setGroup(event.target.value)}>
        {SYMBOL_GROUPS.map((item) => <option key={item.label} value={item.label}>{item.label}</option>)}
      </select>
      <div className="question-symbol-list">
        {symbols.map((symbol, index) => <button type="button" key={`${symbol}-${index}`} onMouseDown={(event) => event.preventDefault()} onClick={() => insertSymbol(symbol)} title={`Insert ${symbol}`}>{symbol}</button>)}
      </div>
      <div className="question-marathi-palette" aria-label="Marathi character palette" lang="mr">
        {[
          { label: 'मराठी अंक', characters: DEVANAGARI_DIGITS },
          { label: 'स्वर', characters: DEVANAGARI_VOWELS },
        ].map(({ label, characters }) => (
          <div className="question-marathi-group" key={label} role="group" aria-label={label}>
            <span>{label}</span>
            <div className="question-marathi-characters">
              {characters.map((character, index) => (
                <button
                  key={`${character}-${index}`}
                  type="button"
                  className={label === 'मराठी अंक' ? 'question-marathi-digit' : undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => insertAtCursor(character)}
                  title={`Insert ${character}`}
                >
                  {character}
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="question-marathi-group" role="group" aria-label="व्यंजन निवडा">
          <span>व्यंजन</span>
          <div className="question-marathi-characters question-marathi-consonants">
            {DEVANAGARI_CONSONANTS.map((consonant) => (
              <button
                key={consonant}
                type="button"
                className={activeConsonant === consonant ? 'active' : ''}
                aria-pressed={activeConsonant === consonant}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => setActiveConsonant(consonant)}
                title={`Show forms for ${consonant}`}
              >
                {consonant}
              </button>
            ))}
          </div>
        </div>
        <div className="question-marathi-group" role="group" aria-label={`${activeConsonant} चे अक्षररूप`}>
          <span>{activeConsonant} चे रूप</span>
          <div className="question-marathi-characters">
            {DEVANAGARI_FORMS.map(({ label, sign }) => {
              const form = `${activeConsonant}${sign}`
              return (
                <button
                  key={`${activeConsonant}-${label}`}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => insertAtCursor(form)}
                  title={`Insert ${form}`}
                >
                  {form}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
    <textarea ref={inputRef} rows="5" value={value} onChange={(event) => onChange(formatDevanagariDigits(event.target.value))} required aria-label="Question text" placeholder="Type the question using letters, numbers, symbols, or equations..." lang={languageCode} />
    <div className="question-editor-hint">Supports letters, numbers, punctuation, Unicode symbols, Greek letters, and mathematical notation.</div>
  </div>
}

export default function QuestionManager() {
  const { language } = useLanguage()
  const [rows, setRows] = useState([])
  const [sections, setSections] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [editing, setEditing] = useState(null)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [sectionFilter, setSectionFilter] = useState('')
  const [pageSize, setPageSize] = useState(25)
  const [page, setPage] = useState(1)
  const [showModal, setShowModal] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [questionImageFile, setQuestionImageFile] = useState(null)
  const [optionFiles, setOptionFiles] = useState({})

  const load = async () => {
    setLoading(true)
    try {
      const [questionData, sectionData] = await Promise.all([questionService.getAll(), sectionService.getAll()])
      setRows(rowsOf(questionData)); setSections(rowsOf(sectionData)); setError('')
    } catch (loadError) { setError(errorOf(loadError)) } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])
  useEffect(() => { setPage(1) }, [search, typeFilter, sectionFilter, pageSize])

  const sectionNameOf = (row) => row.sectionName || row.section?.name || row.section?.sectionName || sections.find((section) => String(section.id) === String(sectionIdOf(row)))?.name || `Section #${sectionIdOf(row) || '-'}`
  const filtered = useMemo(() => rows.filter((row) => {
    const value = `${row.question || ''} ${row.questionType || ''}`.toLowerCase()
    return (!search.trim() || value.includes(search.trim().toLowerCase())) && (!typeFilter || String(row.questionType || 'MCQ') === typeFilter) && (!sectionFilter || String(sectionIdOf(row)) === sectionFilter)
  }), [rows, search, typeFilter, sectionFilter])
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize)

  const open = (row = null) => {
    const baseForm = row ? { ...EMPTY_FORM, ...row, questionImage: row.questionImage || row.image || '', sectionId: sectionIdOf(row) || '', optionKinds: optionKindsOf(row) } : { ...EMPTY_FORM, optionKinds: { ...DEFAULT_OPTION_KINDS } }
    setEditing(row)
    setForm(baseForm)
    setQuestionImageFile(null)
    setOptionFiles({})
    setError('')
    setShowModal(true)
  }
  const change = (event) => {
    const { name, value, type, checked } = event.target
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }
  const submit = async (event) => {
    event.preventDefault()
    if (!form.question.trim() || !form.sectionId) { setError('Question and Section are required.'); return }

    const optionKinds = form.optionKinds || DEFAULT_OPTION_KINDS
    if (form.questionType === 'MCQ') {
      const optionValues = OPTION_KEYS.map((key) => form[key] ?? '')
      const hasEmptyOption = optionValues.some((value) => !String(value).trim())
      if (hasEmptyOption) {
        setError('All four options are required for MCQ.');
        return
      }
    }

    const payload = normalizeQuestionPayload(form)
    const files = {
      questionImage: questionImageFile || null,
      questionImageFile: questionImageFile || null,
      optionAFile: optionKinds.optionA === 'image' ? optionFiles.optionAFile || null : null,
      optionBFile: optionKinds.optionB === 'image' ? optionFiles.optionBFile || null : null,
      optionCFile: optionKinds.optionC === 'image' ? optionFiles.optionCFile || null : null,
      optionDFile: optionKinds.optionD === 'image' ? optionFiles.optionDFile || null : null,
    }

    setSaving(true); setError('')
    try {
      if (editing) await questionService.update(editing.id, payload, files)
      else await questionService.create(payload, files)
      setShowModal(false)
      await load()
    } catch (saveError) { setError(errorOf(saveError)) } finally { setSaving(false) }
  }
  const remove = async () => {
    if (!deleteTarget) return
    setSaving(true)
    try { await questionService.remove(deleteTarget.id); setDeleteTarget(null); await load() } catch (deleteError) { setError(errorOf(deleteError)) } finally { setSaving(false) }
  }

  return <section className="series-manager question-bank-page">
    <div className="question-bank-toolbar"><div><div className="question-count">Total Que: <strong>{rows.length}</strong></div></div><button className="btn btn-primary" type="button" onClick={() => open()}><FiPlus /> Create Question</button></div>
    {error && !showModal && !deleteTarget && <div className="login-alert">{error}</div>}
    <div className="question-bank-filters"><select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label="Filter question type"><option value="">Type</option><option value="MCQ">MCQ</option><option value="DESCRIPTIVE">Descriptive</option></select><select value={sectionFilter} onChange={(event) => setSectionFilter(event.target.value)} aria-label="Filter question section"><option value="">Section</option>{sections.map((section) => <option key={section.id} value={section.id}>{section.name || section.sectionName || section.title}</option>)}</select><div className="question-bank-search"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search Question" aria-label="Search question" /><FiSearch /></div></div>
    <div className="card question-bank-list-card"><div className="table-wrap"><table className="data-table question-bank-table"><thead><tr><th>Id</th><th>Question</th><th>Type</th><th>Section</th><th>Actions</th></tr></thead><tbody>{loading && <tr className="empty-row"><td colSpan="5">Loading questions...</td></tr>}{!loading && !pageRows.length && <tr className="empty-row"><td colSpan="5">No data</td></tr>}{!loading && pageRows.map((row) => <tr key={row.id}><td>{row.id}</td><td className="question-preview">{row.question || `Question #${row.id}`}</td><td>{row.questionType || 'MCQ'}</td><td>{sectionNameOf(row)}</td><td><div className="table-actions"><button className="icon-btn edit" type="button" onClick={() => open(row)} title="Edit question" aria-label={`Edit question ${row.id}`}><FiEdit2 /></button><button className="icon-btn danger" type="button" onClick={() => setDeleteTarget(row)} title="Delete question" aria-label={`Delete question ${row.id}`}><FiTrash2 /></button></div></td></tr>)}</tbody></table></div><div className="question-bank-footer"><label>Rows per page <select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}><option value="20">20</option><option value="50">50</option><option value="100">100</option><option value="1000">1000</option></select></label><span>{filtered.length ? `${(page - 1) * pageSize + 1}-${Math.min(page * pageSize, filtered.length)} of ${filtered.length}` : '0 results'}</span><div><button className="btn btn-outline btn-sm" type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button><button className="btn btn-outline btn-sm" type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Next</button></div></div></div>
    {showModal && <Modal title={editing ? 'Edit Question' : 'Create Question'} onClose={() => setShowModal(false)} maxWidth="900px" footer={<><button className="btn btn-outline" type="button" onClick={() => setShowModal(false)}>Cancel</button><button className="btn btn-primary" type="submit" form="question-form" disabled={saving}>{saving ? 'Saving...' : editing ? 'Update' : 'Create'}</button></>}><form id="question-form" onSubmit={submit} className="question-bank-form"><div className="question-bank-form-grid"><div className="form-group full-width"><label>Question *</label><QuestionEditor value={form.question} onChange={(value) => setForm((current) => ({ ...current, question: value }))} /></div><div className="form-group full-width"><label>Question Image</label><input type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0] || null; setQuestionImageFile(file); setForm((current) => ({ ...current, questionImage: file ? file.name : current.questionImage || '' })) }} lang={language === 'mr' ? 'mr' : 'en'} /><small>{form.questionImage || (editing ? 'Existing question image' : 'Optional')}</small></div><div className="form-group"><label>Section *</label><select name="sectionId" value={form.sectionId} onChange={change} required><option value="">Select Section</option>{sections.map((section) => <option key={section.id} value={section.id}>{section.name || section.sectionName || section.title}</option>)}</select></div><div className="form-group"><label>Question Type *</label><select name="questionType" value={form.questionType} onChange={change}><option value="MCQ">MCQ</option><option value="DESCRIPTIVE">Descriptive</option></select></div>{OPTION_KEYS.map((field) => { const kind = normalizeOptionKind(form.optionKinds?.[field] || DEFAULT_OPTION_KINDS[field]); return <OptionField key={field} label={`Option ${field.slice(-1)} ${form.questionType === 'MCQ' ? '*' : ''}`} kind={kind} value={form[field] || ''} disabled={form.questionType !== 'MCQ'} onKindChange={(nextKind) => setForm((current) => ({ ...current, optionKinds: { ...(current.optionKinds || DEFAULT_OPTION_KINDS), [field]: normalizeOptionKind(nextKind) } }))} onValueChange={(nextValue) => setForm((current) => ({ ...current, [field]: nextValue }))} onFileChange={(file) => setOptionFiles((current) => ({ ...current, [`${field}File`]: file }))} /> })}<div className="form-group"><label>Correct Answer</label><select name="correctAnswer" value={form.correctAnswer} onChange={change} disabled={form.questionType !== 'MCQ'}><option value="A">A</option><option value="B">B</option><option value="C">C</option><option value="D">D</option></select></div><div className="form-group"><label>Explanation</label><textarea name="answerExplanation" rows="3" value={form.answerExplanation} onChange={change} /></div></div><label className="series-active"><input name="active" type="checkbox" checked={!!form.active} onChange={change} /> Active</label></form></Modal>}
    {deleteTarget && <Modal title="Delete Question" onClose={() => setDeleteTarget(null)} footer={<><button className="btn btn-outline" type="button" onClick={() => setDeleteTarget(null)}>Cancel</button><button className="btn btn-danger" type="button" disabled={saving} onClick={remove}>{saving ? 'Deleting...' : 'Delete'}</button></>}><p>Delete question {deleteTarget.id}?</p></Modal>}
  </section>
}
