import React, { useEffect, useState } from 'react'
import { dashboardService } from '../../api/services.js'
import { errorOf, loadPeriodTotals, money, monthlySeries, rowsOf } from '../../utils/dashboardStats.js'

const YEAR_COLORS = ['#2f74c0', '#42b6c0']

const CARD_STYLES = [
  { key: 'today', label: 'TODAY', tone: '#dfeafc', accent: '#2f74c0' },
  { key: 'last7', label: 'LAST 7 DAYS', tone: '#f3dff1', accent: '#d79ad4' },
  { key: 'last30', label: 'LAST 30 DAYS', tone: '#d8edf9', accent: '#39a7d7' },
  { key: 'last365', label: 'LAST 365 DAYS', tone: '#dff5e1', accent: '#5bc26a' },
  { key: 'total', label: 'TOTAL', tone: '#f9e8cb', accent: '#e3a14b' },
]

export default function EbookDashboardPage() {
  const currentYear = new Date().getFullYear()
  const yearOptions = Array.from({ length: 6 }, (_, index) => currentYear - index)
  const [cards, setCards] = useState(null)
  const [compareYears, setCompareYears] = useState([currentYear - 1, currentYear])
  const [compare, setCompare] = useState(null)
  const [monthlyYear, setMonthlyYear] = useState(currentYear)
  const [monthly, setMonthly] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    loadPeriodTotals(dashboardService.getEbook).then((result) => { if (!cancelled) setCards(result) }).catch((loadError) => { if (!cancelled) setError(errorOf(loadError)) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    setCompare(null)
    const [first, second] = [...compareYears].sort((a, b) => a - b)
    dashboardService.getEbook({ type: 'YEAR', years: `${first}-${second}`, month: '1' }).then((response) => {
      if (cancelled) return
      const byYear = {}
      rowsOf(response).forEach((row) => { byYear[String(row.period)] = row })
      setCompare(compareYears.map((year) => ({ year, count: Number(byYear[String(year)]?.orderCount || 0), amount: Number(byYear[String(year)]?.totalAmount || 0) })))
    }).catch((loadError) => { if (!cancelled) setError(errorOf(loadError)) })
    return () => { cancelled = true }
  }, [compareYears])

  useEffect(() => {
    let cancelled = false
    setMonthly(null)
    dashboardService.getEbook({ type: 'MONTH', years: String(monthlyYear), month: '1' }).then((response) => {
      if (cancelled) return
      setMonthly(monthlySeries(response).map((item) => ({ label: item.label, value: item.count })))
    }).catch((loadError) => { if (!cancelled) setError(errorOf(loadError)) })
    return () => { cancelled = true }
  }, [monthlyYear])

  const compareTotal = compare ? compare.reduce((sum, item) => sum + item.count, 0) : 0
  const firstShare = compare && compareTotal > 0 ? (compare[0].count / compareTotal) * 100 : 0
  const donutBackground = compare && compareTotal > 0 ? `conic-gradient(${YEAR_COLORS[0]} 0 ${firstShare}%, ${YEAR_COLORS[1]} ${firstShare}% 100%)` : '#e6ecf4'
  const maxMonthly = monthly ? Math.max(1, ...monthly.map((bar) => bar.value)) : 1
  const selectStyle = { width: '100px', padding: '8px 10px', border: '1px solid #dbe3ee', borderRadius: '6px', background: '#fff' }

  return (
    <div className="test-series-page">
      <div className="card test-series-card">
        <div className="test-series-card-header" style={{ marginBottom: '18px' }}>
          <h1 style={{ fontSize: '22px', fontWeight: 700 }}>Dashboard</h1>
        </div>

        {error && <div className="login-alert">{error}</div>}

        <div className="grid-5" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(120px, 1fr))', gap: '16px' }}>
          {CARD_STYLES.map((card) => (
            <div key={card.key} className="card stat-card" style={{ background: card.tone, borderColor: 'rgba(0,0,0,0.04)' }}>
              <div className="stat-card-top">
                <div className="stat-icon" style={{ background: 'rgba(255,255,255,0.52)', color: card.accent }}>
                  {card.label.includes('DAY') ? '📅' : card.label === 'TOTAL' ? '✓' : '₹'}
                </div>
                <span className="stat-trend">↗</span>
              </div>
              <div className="stat-num" style={{ fontSize: '17px', lineHeight: 1.2 }}>{cards ? cards[card.key].count : '-'}</div>
              <div className="stat-label" style={{ textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: '10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span>{card.label}</span>
                <strong style={{ fontSize: '13px', color: '#0f1e33' }}>{cards ? money(cards[card.key].amount) : '-'}</strong>
              </div>
            </div>
          ))}
        </div>

        <div className="dashboard-grid" style={{ marginTop: '24px' }}>
          <div className="card dashboard-chart-card">
            <div className="dashboard-card-heading">
              <div>
                <h3>Compare Orders &amp; Revenue</h3>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                {[0, 1].map((slot) => (
                  <select key={slot} value={compareYears[slot]} onChange={(event) => setCompareYears((current) => current.map((year, index) => (index === slot ? Number(event.target.value) : year)))} style={selectStyle} aria-label={`Compare year ${slot + 1}`}>
                    {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
                  </select>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '18px', color: '#4c5d75' }}>
              {(compare || compareYears.map((year) => ({ year, count: null, amount: 0 }))).map((item, index) => (
                <div key={index} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ width: '14px', height: '14px', background: YEAR_COLORS[index], borderRadius: '50%', display: 'inline-block' }} />
                  <span>{item.year} · Orders {item.count ?? '-'}{item.count != null ? ` · ${money(item.amount)}` : ''}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '280px' }}>
              <div style={{ width: '260px', height: '260px', borderRadius: '50%', background: donutBackground, position: 'relative' }}>
                <div style={{ position: 'absolute', inset: '24px', borderRadius: '50%', background: '#fff' }} />
                <div style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', fontSize: '26px', fontWeight: 700, color: '#1f2d3d' }}>{compare ? compareTotal : '-'}</div>
              </div>
            </div>
          </div>

          <div className="card dashboard-chart-card">
            <div className="dashboard-card-heading">
              <div>
                <h3>Monthly Orders Report</h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <select value={monthlyYear} onChange={(event) => setMonthlyYear(Number(event.target.value))} style={{ ...selectStyle, width: '110px' }} aria-label="Monthly report year">
                  {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#4c5d75' }}>
                  <input type="checkbox" defaultChecked style={{ accentColor: '#4e90da', width: '18px', height: '18px' }} />
                  Orders
                </label>
              </div>
            </div>

            <div style={{ height: '250px', display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: '6px', padding: '20px 0 8px', borderLeft: '1px solid #dfe5ee', borderBottom: '1px solid #dfe5ee' }}>
              {(monthly || Array.from({ length: 12 }, (_, index) => ({ label: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][index], value: 0 }))).map((bar) => (
                <div key={bar.label} style={{ flex: 1, maxWidth: '52px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#6a7788' }}>{monthly ? bar.value : ''}</span>
                  <div style={{ height: `${(bar.value / maxMonthly) * 170}px`, width: '70%', minHeight: bar.value > 0 ? '4px' : '0', background: '#4cb7b8', borderRadius: '4px 4px 0 0', boxShadow: '0 6px 12px rgba(76, 183, 184, 0.2)' }} />
                  <span style={{ fontSize: '12px', color: '#6a7788' }}>{bar.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
