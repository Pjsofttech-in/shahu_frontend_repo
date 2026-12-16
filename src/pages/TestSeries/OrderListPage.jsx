import React, { useEffect, useMemo, useState } from 'react'
import { userTestSeriesService } from '../../api/services.js'
import Pagination from '../../components/common/Pagination.jsx'

const rowsOf = (data) => Array.isArray(data) ? data : data?.content || data?.data || []
const valueOf = (row, keys) => keys.map((key) => key.split('.').reduce((value, part) => value?.[part], row)).find((value) => value !== undefined && value !== null && value !== '')
// Backend entity UserTestSeriesAssociation: { id, vUser: User, testSeries: TestSeries, paidAmount }.
// Lombok's getVUser() is serialised by Jackson as "vuser", so every spelling is accepted.
const userOf = (row) => row?.vUser || row?.vuser || row?.user || row?.student || {}
const studentNameOf = (row) => valueOf(userOf(row), ['fullName', 'name']) || '-'
const seriesTitleOf = (row) => valueOf(row, ['testSeries.title', 'testSeriesTitle', 'title']) || '-'
const amountOf = (row) => Number(valueOf(row, ['paidAmount', 'amount', 'testSeries.sellingPrice', 'testSeries.price'])) || 0
const formatAmount = (amount) => `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export default function OrderListPage() {
  const [orders, setOrders] = useState([])
  const [search, setSearch] = useState('')
  const [seriesFilter, setSeriesFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  const load = async () => {
    setLoading(true); setError('')
    try { setOrders(rowsOf(await userTestSeriesService.getAll())) } catch (loadError) { setError(loadError?.response?.data?.message || loadError?.message || 'Could not load test series orders.') } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const seriesTitles = useMemo(() => [...new Set(orders.map(seriesTitleOf).filter((title) => title !== '-'))].sort((a, b) => a.localeCompare(b)), [orders])
  const filteredOrders = useMemo(() => orders.filter((row) => {
    const query = search.trim().toLowerCase()
    const matchesSeries = !seriesFilter || seriesTitleOf(row) === seriesFilter
    const matchesSearch = !query || [
      studentNameOf(row),
      valueOf(userOf(row), ['email']),
      valueOf(userOf(row), ['mobile']),
      seriesTitleOf(row),
    ].some((value) => String(value || '').toLowerCase().includes(query))
    return matchesSeries && matchesSearch
  }), [orders, search, seriesFilter])
  const totalAmount = filteredOrders.reduce((total, row) => total + amountOf(row), 0)
  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageRows = filteredOrders.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  return (
    <section className="series-manager test-series-orders-page">
      <div className="page-header"><div><h1>Order List</h1><p>Students who bought a Test Series.</p></div></div>
      <div className="test-series-order-filters">
        <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search student, email, mobile, or test series..." aria-label="Search test series orders" />
        <select value={seriesFilter} onChange={(event) => { setSeriesFilter(event.target.value); setPage(1) }} aria-label="Filter by test series">
          <option value="">All Test Series</option>{seriesTitles.map((title) => <option key={title} value={title}>{title}</option>)}
        </select>
        <div className="order-inline-count">Showing <strong>{filteredOrders.length}</strong> of {orders.length} orders</div>
        <div className="order-inline-total order-inline-paid">Total Paid: <strong>{formatAmount(totalAmount)}</strong></div>
      </div>
      {error && <div className="login-alert">{error}</div>}
      <div className="card series-table-card"><div className="table-wrap"><table className="data-table"><thead><tr><th>Sr No</th><th>Student</th><th>Email</th><th>Mobile</th><th>Test Series</th><th>Amount Paid</th></tr></thead><tbody>
        {loading && <tr className="empty-row"><td colSpan="6">Loading test series orders...</td></tr>}
        {!loading && !filteredOrders.length && <tr className="empty-row"><td colSpan="6">No test series orders found.</td></tr>}
        {!loading && pageRows.map((row, index) => <tr key={row.id ?? `${currentPage}-${index}`}><td>{(currentPage - 1) * pageSize + index + 1}</td><td><strong>{studentNameOf(row)}</strong></td><td>{valueOf(userOf(row), ['email']) || '-'}</td><td>{valueOf(userOf(row), ['mobile']) || '-'}</td><td>{seriesTitleOf(row)}</td><td>{formatAmount(amountOf(row))}</td></tr>)}
      </tbody></table></div></div>
      {!loading && filteredOrders.length > 0 && <Pagination page={currentPage} pageSize={pageSize} totalItems={filteredOrders.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} />}
    </section>
  )
}
