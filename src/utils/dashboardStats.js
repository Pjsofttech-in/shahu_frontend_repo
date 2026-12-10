// Shared helpers for the dashboards that read /api/dashboard/{ebook|testSeries|students}.
// Every graph endpoint takes type = DAY | MONTH | YEAR and needs BOTH years and month:
//   DAY   -> years='YYYY', month=1-12   (one row per date, period 'YYYY-MM-DD')
//   MONTH -> years='YYYY'               (one row per month, period 'Jan'..'Dec', months without data are missing)
//   YEAR  -> years='YYYY-YYYY'          (one row per year, period 'YYYY')
export const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const ALL_TIME_START_YEAR = 2000 // lower bound for "TOTAL" (the backend needs a year range)

export const rowsOf = (response) => (Array.isArray(response?.data) ? response.data : [])
export const errorOf = (error) => String(error?.response?.data?.message || error?.message || 'Could not load dashboard data.')
export const money = (value) => `₹ ${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

const pad = (value) => String(value).padStart(2, '0')
export const isoOf = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
const monthKey = (year, month) => `${year}-${pad(month)}`
const addDays = (date, days) => { const next = new Date(date); next.setDate(next.getDate() + days); return next }

// Order graph rows -> { count, amount }.
export const orderRow = (row) => ({ count: Number(row?.orderCount || 0), amount: Number(row?.totalAmount || 0) })

// Builds TODAY / LAST 7 / LAST 30 / LAST 365 DAYS / TOTAL from a graph endpoint.
// There is no "last N days" endpoint, so DAY data is used for the months a window touches and
// MONTH data for months that lie fully inside the window.
// getGraph({ type, years, month }) -> response; toValue(row) -> { count, amount }.
export const loadPeriodTotals = async (getGraph, toValue = orderRow) => {
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1
  const starts = { today: now, last7: addDays(now, -6), last30: addDays(now, -29), last365: addDays(now, -364) }
  const dayMonths = new Map()
  Object.values(starts).forEach((date) => dayMonths.set(monthKey(date.getFullYear(), date.getMonth() + 1), [date.getFullYear(), date.getMonth() + 1]))
  const monthYears = [...new Set([starts.last365.getFullYear(), currentYear])]

  const [dayResults, monthResults, totalResponse] = await Promise.all([
    Promise.all([...dayMonths.values()].map(([year, month]) => getGraph({ type: 'DAY', years: String(year), month: String(month) }))),
    Promise.all(monthYears.map((year) => getGraph({ type: 'MONTH', years: String(year), month: '1' }))),
    getGraph({ type: 'YEAR', years: `${ALL_TIME_START_YEAR}-${currentYear}`, month: String(currentMonth) }),
  ])

  const days = {}
  ;[...dayMonths.keys()].forEach((key, index) => {
    rowsOf(dayResults[index]).forEach((row) => { days[String(row.period).slice(0, 10)] = toValue(row) })
  })
  const months = {}
  monthYears.forEach((year, index) => {
    rowsOf(monthResults[index]).forEach((row) => {
      const position = MONTH_LABELS.indexOf(String(row.period))
      if (position >= 0) months[monthKey(year, position + 1)] = toValue(row)
    })
  })

  const sumFrom = (start) => {
    const startIso = isoOf(start)
    const total = { count: 0, amount: 0 }
    const add = (value) => { total.count += value.count; total.amount += value.amount }
    for (let year = start.getFullYear(), month = start.getMonth() + 1; year < currentYear || (year === currentYear && month <= currentMonth);) {
      const key = monthKey(year, month)
      if (dayMonths.has(key)) {
        Object.entries(days).forEach(([iso, value]) => { if (iso.startsWith(key) && iso >= startIso) add(value) })
      } else if (months[key]) {
        add(months[key])
      }
      month += 1
      if (month > 12) { month = 1; year += 1 }
    }
    return total
  }

  const all = rowsOf(totalResponse).reduce((sum, row) => { const value = toValue(row); return { count: sum.count + value.count, amount: sum.amount + value.amount } }, { count: 0, amount: 0 })
  return { today: sumFrom(starts.today), last7: sumFrom(starts.last7), last30: sumFrom(starts.last30), last365: sumFrom(starts.last365), total: all }
}

// MONTH graph -> 12 entries [{ label, count, amount }] (months without data are 0).
export const monthlySeries = (response, toValue = orderRow) => {
  const values = MONTH_LABELS.map((label) => ({ label, count: 0, amount: 0 }))
  rowsOf(response).forEach((row) => {
    const position = MONTH_LABELS.indexOf(String(row.period))
    if (position >= 0) values[position] = { label: MONTH_LABELS[position], ...toValue(row) }
  })
  return values
}
