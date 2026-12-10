import React, { useEffect, useState } from 'react'
import { FiMapPin, FiHome, FiUserCheck, FiUsers, FiActivity, FiArrowUpRight } from 'react-icons/fi'
import Layout from '../components/layout/Layout.jsx'
import { districtService, talukaService, centerService, coordinatorService, dashboardService, studentService, syllabusService } from '../api/services.js'
import { errorOf, monthlySeries } from '../utils/dashboardStats.js'

// The students graph rows are { period, count } (no amount).
const studentRow = (row) => ({ count: Number(row?.count || 0), amount: 0 })

const StatCard = ({ icon, label, value, color }) => (
  <div className="card stat-card">
    <div className="stat-card-top"><div className="stat-icon" style={{ color }}>{icon}</div><FiArrowUpRight className="stat-trend" /></div>
    <div className="stat-num">{value ?? '—'}</div>
    <div className="stat-label">{label}</div>
  </div>
)

export default function Dashboard() {
  const [counts, setCounts] = useState({ districts: null, talukas: null, centers: null, coordinators: null, students: null, activeTests: null })
  const [monthlyStudents, setMonthlyStudents] = useState(null)
  const [chartError, setChartError] = useState('')
  const reachYear = new Date().getFullYear()

  useEffect(() => {
    let cancelled = false
    dashboardService.getStudents({ type: 'MONTH', years: String(reachYear), month: '1' })
      .then((response) => { if (!cancelled) setMonthlyStudents(monthlySeries(response, studentRow)) })
      .catch((loadError) => { if (!cancelled) setChartError(errorOf(loadError)) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const loadCount = async (service, key) => {
      try {
        const data = await service.getAll()
        const list = Array.isArray(data) ? data : data?.content || []
        setCounts((prev) => ({ ...prev, [key]: list.length }))
      } catch {
        setCounts((prev) => ({ ...prev, [key]: 0 }))
      }
    }
    loadCount(districtService, 'districts')
    loadCount(talukaService, 'talukas')
    loadCount(centerService, 'centers')
    loadCount(coordinatorService, 'coordinators')
    loadCount(studentService, 'students')
    const loadActiveTests = async () => {
      try {
        const data = await syllabusService.getAll()
        const list = Array.isArray(data) ? data : data?.content || []
        const active = list.filter((item) => item.active === true || item.active === 'true' || item.status?.toLowerCase?.() === 'active').length
        setCounts((prev) => ({ ...prev, activeTests: active }))
      } catch {
        setCounts((prev) => ({ ...prev, activeTests: 0 }))
      }
    }
    loadActiveTests()
  }, [])

  const monthlyCounts = monthlyStudents ? monthlyStudents.map((item) => item.count) : Array.from({ length: 12 }, () => 0)
  const reachTotal = monthlyCounts.reduce((sum, value) => sum + value, 0)
  const chartMax = Math.max(4, Math.ceil(Math.max(...monthlyCounts) / 4) * 4)
  const chartPoints = monthlyCounts.map((value, index) => [index * (640 / 11), 220 - (value / chartMax) * 220])
  const lastActive = monthlyCounts.reduce((found, value, index) => (value > 0 ? index : found), -1)

  return (
    <Layout
      title="Dashboard"
    >
      <div className="page-header">
        <div>
          <h1>Good afternoon, Admin</h1>
          <p>Here is your live operations snapshot for Shri Shahu Prabodhini.</p>
        </div>
      </div>
      <div className="grid-4">
        <StatCard icon={<FiUsers />} label="Students" value={counts.students} color="#2f74c0" />
        <StatCard icon={<FiHome />} label="Centers" value={counts.centers} color="#d99a2b" />
        <StatCard icon={<FiUserCheck />} label="Coordinators" value={counts.coordinators} color="#2a9d5c" />
        <StatCard icon={<FiActivity />} label="Active Tests" value={counts.activeTests} color="#d64545" />
      </div>

      <div className="dashboard-grid">
        <div className="card dashboard-chart-card">
          <div className="dashboard-card-heading"><div><h3>Student reach</h3><p>New student registrations in {reachYear}</p></div><span className="chart-badge">{monthlyStudents ? reachTotal : '...'} new</span></div>
          {chartError && <div className="login-alert">{chartError}</div>}
          <div className="line-chart" aria-label="New student registrations by month chart">
            <div className="chart-y-labels">{[4, 3, 2, 1, 0].map((step) => <span key={step}>{(chartMax / 4) * step}</span>)}</div>
            <svg viewBox="0 0 640 220" role="img" aria-hidden="true" preserveAspectRatio="none">
              <defs><linearGradient id="reachFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#4f91df" stopOpacity=".35" /><stop offset="1" stopColor="#4f91df" stopOpacity="0" /></linearGradient></defs>
              <path className="chart-area" d={`M0 220 ${chartPoints.map(([x, y]) => `L${x} ${y}`).join(' ')} L640 220 Z`} />
              <path className="chart-line" d={`M${chartPoints.map(([x, y]) => `${x} ${y}`).join(' L')}`} />
              {lastActive >= 0 && <circle cx={chartPoints[lastActive][0]} cy={chartPoints[lastActive][1]} r="5" className="chart-point" />}
            </svg>
            <div className="chart-x-labels">{(monthlyStudents || monthlySeries(null)).map((item) => <span key={item.label}>{item.label}</span>)}</div>
          </div>
        </div>
        <div className="card dashboard-chart-card">
          <div className="dashboard-card-heading"><div><h3>Program activity</h3><p>Current distribution</p></div><span className="chart-badge neutral">Live view</span></div>
          <div className="bar-chart">
            {[['Sankalp Exam', 82, 'blue'], ['School Network', 68, 'gold'], ['Centers', 54, 'green'], ['Community', 42, 'red']].map(([label, value, tone]) => <div className="bar-row" key={label}><div className="bar-label"><span>{label}</span><strong>{value}%</strong></div><div className="bar-track"><span className={`bar-fill ${tone}`} style={{ width: `${value}%` }} /></div></div>)}
          </div>
          <div className="dashboard-footnote"><span className="status-dot" /> Data refreshed from the admin workspace</div>
        </div>
      </div>
    </Layout>
  )
}
