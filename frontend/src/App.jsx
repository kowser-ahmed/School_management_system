
import { useState, useEffect } from 'react'
import './App.css'

import Students from './pages/Students'
import Classes from './pages/Classes'
import Sections from './pages/Sections'
import Teachers from './pages/Teachers'
import Staff from './pages/staffs'
import Subjects from './pages/Subjects'
import API from './api/axios'
import Login from './pages/Login'
import Users from './pages/Users'
import ChangePassword from './pages/ChangePassword'
import Examinations from './pages/Examinations'
import ExamSchedule from './pages/ExamSchedule'
import MarksEntry from './pages/MarksEntry'
import GradeGPA from './pages/GradeGPA'
import ResultPublication from './pages/ResultPublication'
import StudentResult from './pages/StudentResult'
import StudentAttendance from './pages/StudentAttendance'
import Accounts from './pages/Accounts'
import GeneralAccounts from './pages/GeneralAccounts'
import TeacherAssignment from './pages/TeacherAssignment'
import Results from './pages/Results'
import Leave from './pages/Leave'
import Notices from './pages/Notices'
import Holidays from './pages/Holidays'
import Routine from './pages/Routine'
import Admission from './pages/Admission'

import InstituteSettings from './pages/InstituteSettings'
import Accessories from './pages/Accessories'
import ParentStudentLinks from './pages/ParentStudentLinks'
import AIInsights from './pages/AIInsights'


// ================= MENU CONFIGURATION =================

const roleMenuGroups = {
  admin: [
    {
      title: 'MAIN MENU',
      items: [
        { name: 'Dashboard', icon: '▦' },
        { name: 'AI Insights', icon: '✦' },
        { name: 'Students', icon: '♟' },
        { name: 'Teachers', icon: '♙' },
        { name: 'Staff Management', icon: '♟' },
        { name: 'Teacher Assignment', icon: '📚' },
        { name: 'Parent–Student Linking', icon: '👨‍👩‍👧' },
        { name: 'Classes', icon: '▤' },
        { name: 'Sections', icon: '▣' },
        { name: 'Subjects', icon: '▧' },
        { name: 'Accessories', icon: '📇' }
      ]
    },
    {
      title: 'ACADEMIC',
      items: [
        { name: 'Attendance', icon: '✓' },
        { name: 'Class Routine', icon: '📅' },
        { name: 'Examinations', icon: '▤' },
        { name: 'Exam Schedule', icon: '📅' },
        { name: 'Marks Entry', icon: '✍' },
        { name: 'Grade & GPA', icon: '📊' },
        { name: 'Results', icon: '▥' },
        { name: 'Result Publication', icon: '📢' },
        { name: 'Student Result', icon: '🎓' }
      ]
    },
    {
      title: 'MANAGEMENT',
      items: [
        { name: 'User Management', icon: '♙' },
        { name: 'Fees & Accounts', icon: '৳' },
        { name: 'Leave Management', icon: '📝' },
        { name: 'General Accounts', icon: '💰' },
        { name: 'Online Admission', icon: '📝' },
        { name: 'Change Password', icon: '🔐' },
        { name: 'Settings', icon: '⚙' },
        { name: 'Notices', icon: '📢' },
        { name: 'Holidays', icon: '📅' }
      ]
    }
  ],

  teacher: [
    {
      title: 'MAIN MENU',
      items: [
        { name: 'Dashboard', icon: '▦' },
        { name: 'AI Insights', icon: '✦' },
        { name: 'Students', icon: '♟' },
        { name: 'Notices', icon: '📢' },
        { name: 'Holidays', icon: '📅' }
      ]
    },
    {
      title: 'ACADEMIC',
      items: [
        { name: 'Attendance', icon: '✓' },
        { name: 'Class Routine', icon: '📅' },
        { name: 'Results', icon: '▥' }
      ]
    },
    {
      title: 'ACCOUNT',
      items: [
        { name: 'Leave Management', icon: '📝' },
        { name: 'Change Password', icon: '🔐' }
      ]
    }
  ],

  // STAFF MENU
  staff: [
    {
      title: 'MAIN MENU',
      items: [
        { name: 'Dashboard', icon: '▦' }
      ]
    },
    {
      title: 'ACCOUNT',
      items: [
        { name: 'Leave Management', icon: '📝' },
        { name: 'Change Password', icon: '🔐' }
      ]
    }
  ],

  accountant: [
    {
      title: 'MAIN MENU',
      items: [
        { name: 'Dashboard', icon: '▦' },
        { name: 'Fees & Accounts', icon: '৳' },
        { name: 'Notices', icon: '📢' },
        { name: 'Holidays', icon: '📅' },
        { name: 'General Accounts', icon: '💰' }
      ]
    },
    {
      title: 'ACCOUNT',
      items: [
        { name: 'Change Password', icon: '🔐' }
      ]
    }
  ],

  parent: [
    {
      title: 'MAIN MENU',
      items: [
        { name: 'Dashboard', icon: '▦' },
        { name: 'AI Insights', icon: '✦' },
        { name: 'Attendance', icon: '✓' },
        { name: 'Results', icon: '▥' },
        { name: 'Notices', icon: '📢' },
        { name: 'Holidays', icon: '📅' }
      ]
    },
    {
      title: 'ACCOUNT',
      items: [
        { name: 'Change Password', icon: '🔐' }
      ]
    }
  ],

  student: [
    {
      title: 'MAIN MENU',
      items: [
        { name: 'Dashboard', icon: '▦' },
        { name: 'AI Insights', icon: '✦' },
        { name: 'Attendance', icon: '✓' },
        { name: 'Class Routine', icon: '📅' },
        { name: 'Results', icon: '▥' },
        { name: 'Fees & Accounts', icon: '৳' },
        { name: 'Notices', icon: '📢' },
        { name: 'Holidays', icon: '📅' }
      ]
    },
    {
      title: 'ACCOUNT',
      items: [
        { name: 'Change Password', icon: '🔐' }
      ]
    }
  ]
}

// ================= APP =================


function AdminDashboard({ user, stats, loadingStats, openPage, allowedMenus, refreshToken, onRefresh }) {
  const [analytics, setAnalytics] = useState({ admissions: [], payments: [], fees: [] })
  const [loadingAnalytics, setLoadingAnalytics] = useState(false)

  useEffect(() => {
    let isMounted = true

    const fetchAnalytics = async () => {
      setLoadingAnalytics(true)
      const requests = await Promise.allSettled([
        API.get('/admissions'),
        API.get('/accounts/payments'),
        API.get('/accounts/student-fees')
      ])

      if (!isMounted) return

      const getRows = (result) => (
        result.status === 'fulfilled' && Array.isArray(result.value?.data?.data)
          ? result.value.data.data
          : []
      )

      setAnalytics({
        admissions: getRows(requests[0]),
        payments: getRows(requests[1]),
        fees: getRows(requests[2])
      })
      setLoadingAnalytics(false)
    }

    fetchAnalytics()
    return () => { isMounted = false }
  }, [refreshToken])

  const admissionStatuses = ['pending', 'approved', 'rejected', 'enrolled'].map((status) => ({
    label: status.charAt(0).toUpperCase() + status.slice(1),
    value: analytics.admissions.filter((item) => String(item.status || '').toLowerCase() === status).length
  }))
  const maxAdmissionCount = Math.max(...admissionStatuses.map((item) => item.value), 1)

  const paymentMonths = Array.from({ length: 6 }, (_, index) => {
    const date = new Date()
    date.setDate(1)
    date.setMonth(date.getMonth() - (5 - index))
    return {
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
      label: date.toLocaleDateString('en', { month: 'short' }),
      value: 0
    }
  })

  analytics.payments.forEach((payment) => {
    const date = new Date(payment.payment_date)
    if (Number.isNaN(date.getTime())) return
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    const month = paymentMonths.find((item) => item.key === key)
    if (month) month.value += Number(payment.amount) || 0
  })
  const maxPaymentAmount = Math.max(...paymentMonths.map((item) => item.value), 1)
  const totalPaid = analytics.fees.reduce((sum, fee) => sum + (Number(fee.paid_amount) || 0), 0)
  const totalDue = analytics.fees.reduce((sum, fee) => sum + (Number(fee.due_amount) || 0), 0)
  const totalOutstanding = analytics.fees.reduce((sum, fee) => sum + Math.max(Number(fee.outstanding) || ((Number(fee.due_amount) || 0) - (Number(fee.paid_amount) || 0)), 0), 0)
  const feeBase = totalPaid + totalOutstanding

  const maxValue = Math.max(
    ...stats.map((item) => Number(item.value) || 0),
    1
  )

  const quickActions = [
    { name: 'Students', icon: '♟', color: 'blue', description: 'Manage student records' },
    { name: 'Teachers', icon: '♙', color: 'green', description: 'Manage teaching staff' },
    { name: 'Attendance', icon: '✓', color: 'orange', description: 'View attendance' },
    { name: 'Examinations', icon: '▤', color: 'purple', description: 'Manage examinations' },
    { name: 'Fees & Accounts', icon: '৳', color: 'green', description: 'Review fee records' },
    { name: 'AI Insights', icon: '✦', color: 'purple', description: 'View school insights' }
  ].filter((item) => allowedMenus.includes(item.name))

  return (
    <div className="dashboard-content admin-dashboard">
      <section className="admin-welcome">
        <div className="admin-welcome-copy">
          <span className="admin-eyebrow">ADMINISTRATOR WORKSPACE</span>
          <h1>Good to see you, {user?.full_name || 'Admin'}!</h1>
          <p>Here is a clear overview of your school. Choose a module to manage daily operations.</p>
          <div className="admin-welcome-meta">
            <span className="admin-live-indicator"><i /> Live school records</span>
            <span>{new Date().toLocaleDateString('en-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </div>
        </div>
        <div className="admin-welcome-art" aria-hidden="true">
          <div className="admin-art-ring admin-art-ring-one" />
          <div className="admin-art-ring admin-art-ring-two" />
          <div className="admin-art-icon">🏫</div>
        </div>
      </section>

      <section className="admin-section">
        <div className="admin-section-heading">
          <div>
            <span className="admin-section-kicker">AT A GLANCE</span>
            <h2>School overview</h2>
            <p>Current records from your school management system</p>
          </div>
          <button type="button" className="admin-refresh-button" onClick={onRefresh} disabled={loadingStats || loadingAnalytics}>
            {loadingStats || loadingAnalytics ? 'Refreshing…' : '↻ Refresh data'}
          </button>
        </div>

        <div className="admin-kpi-grid">
          {stats.map((stat) => (
            <article className="admin-kpi-card" key={stat.title}>
              <div className={`admin-kpi-icon ${stat.color}`}>{stat.icon}</div>
              <div className="admin-kpi-copy">
                <span>{stat.title}</span>
                <strong>{loadingStats ? '—' : Number(stat.value).toLocaleString()}</strong>
                <small>Registered records</small>
              </div>
              <span className="admin-kpi-accent" />
            </article>
          ))}
          {!loadingStats && stats.length === 0 && (
            <div className="admin-empty-note">School statistics are currently unavailable.</div>
          )}
        </div>
      </section>

      <section className="admin-dashboard-grid">
        <article className="admin-panel admin-chart-panel">
          <div className="admin-panel-heading">
            <div>
              <h3>School records comparison</h3>
              <p>Current totals by category · live database values</p>
            </div>
            <span className="admin-chart-mark">▥</span>
          </div>

          {loadingStats ? (
            <div className="admin-chart-empty">Loading school records…</div>
          ) : stats.length ? (
            <div className="admin-bar-chart" role="img" aria-label="Horizontal bar chart comparing current student, teacher, class and subject record totals">
              {stats.map((stat) => {
                const value = Number(stat.value) || 0
                const width = value > 0 ? Math.max((value / maxValue) * 100, 2) : 0
                return (
                  <div className="admin-bar-row" key={stat.title}>
                    <div className="admin-bar-label">
                      <span>{stat.title.replace('Total ', '')}</span>
                      <strong>{value.toLocaleString()}</strong>
                    </div>
                    <div className="admin-bar-track">
                      <span className={`admin-bar-fill ${stat.color}`} style={{ width: `${width}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="admin-chart-empty">No school records are available to display yet.</div>
          )}
          <div className="admin-chart-footnote">This chart compares current totals only; it does not represent historical growth.</div>
        </article>

        <article className="admin-panel admin-actions-panel">
          <div className="admin-panel-heading">
            <div>
              <h3>Quick access</h3>
              <p>Go directly to a management module</p>
            </div>
            <span className="admin-chart-mark">↗</span>
          </div>
          <div className="admin-quick-links">
            {quickActions.map((item) => (
              <button type="button" className="admin-quick-link" key={item.name} onClick={() => openPage(item.name)}>
                <span className={`admin-quick-icon ${item.color}`}>{item.icon}</span>
                <span className="admin-quick-copy">
                  <strong>{item.name}</strong>
                  <small>{item.description}</small>
                </span>
                <b>›</b>
              </button>
            ))}
          </div>
        </article>
      </section>

      <section className="admin-analytics-grid">
        <article className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h3>Admission application status</h3>
              <p>Current applications by status · live records</p>
            </div>
            <span className="admin-chart-mark">▤</span>
          </div>
          {loadingAnalytics ? (
            <div className="admin-chart-empty">Loading admission data…</div>
          ) : analytics.admissions.length ? (
            <div className="admin-analytics-bars">
              {admissionStatuses.map((item) => (
                <div className="admin-analytics-row" key={item.label}>
                  <div className="admin-bar-label"><span>{item.label}</span><strong>{item.value}</strong></div>
                  <div className="admin-bar-track"><span className={`admin-analytics-fill ${item.label.toLowerCase()}`} style={{ width: `${(item.value / maxAdmissionCount) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          ) : (
            <div className="admin-chart-empty">No admission applications available yet.</div>
          )}
        </article>

        <article className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h3>Monthly fee collection</h3>
              <p>Payments received in the last six months</p>
            </div>
            <span className="admin-chart-mark">৳</span>
          </div>
          {loadingAnalytics ? (
            <div className="admin-chart-empty">Loading payment data…</div>
          ) : analytics.payments.length ? (
            <div className="admin-analytics-bars">
              {paymentMonths.map((item) => (
                <div className="admin-analytics-row" key={item.key}>
                  <div className="admin-bar-label">
                    <span>{item.label}</span>
                    <strong>৳{item.value.toLocaleString('en-BD', { maximumFractionDigits: 0 })}</strong>
                  </div>
                  <div className="admin-bar-track"><span className="admin-analytics-fill collection" style={{ width: `${(item.value / maxPaymentAmount) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          ) : (
            <div className="admin-chart-empty">No payment records available yet.</div>
          )}
        </article>

        <article className="admin-panel admin-fee-summary-panel">
          <div className="admin-panel-heading">
            <div>
              <h3>Fee collection summary</h3>
              <p>Paid and outstanding amounts from assigned student fees</p>
            </div>
            <span className="admin-chart-mark">৳</span>
          </div>
          {loadingAnalytics ? (
            <div className="admin-chart-empty">Loading fee summary…</div>
          ) : analytics.fees.length ? (
            <>
              <div className="admin-fee-total">৳{totalPaid.toLocaleString('en-BD', { maximumFractionDigits: 0 })}<small> collected</small></div>
              <div className="admin-fee-progress">
                <span className="admin-fee-paid" style={{ width: `${feeBase ? (totalPaid / feeBase) * 100 : 0}%` }} />
                <span className="admin-fee-outstanding" style={{ width: `${feeBase ? (totalOutstanding / feeBase) * 100 : 0}%` }} />
              </div>
              <div className="admin-fee-legend">
                <span><i className="paid" /> Paid: ৳{totalPaid.toLocaleString('en-BD', { maximumFractionDigits: 0 })}</span>
                <span><i className="outstanding" /> Outstanding: ৳{totalOutstanding.toLocaleString('en-BD', { maximumFractionDigits: 0 })}</span>
              </div>
            </>
          ) : (
            <div className="admin-chart-empty">No assigned student fee records available yet.</div>
          )}
        </article>
      </section>

      <section className="admin-bottom-strip">
        <div className="admin-bottom-icon">✓</div>
        <div>
          <strong>All key modules in one place</strong>
          <p>Your access is based on the Admin role. Use the sidebar for the complete set of management features.</p>
        </div>
        <span className="admin-role-chip">ADMIN</span>
      </section>

      <footer className="dashboard-footer">
        <span>© 2026 EduManage School Management System</span>
        <span>Admin Portal</span>
      </footer>
    </div>
  )
}

function App() {
  const [activeMenu, setActiveMenu] = useState('Dashboard')
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)

  const [stats, setStats] = useState([])
  const [loadingStats, setLoadingStats] = useState(false)
  const [dashboardRefreshKey, setDashboardRefreshKey] = useState(0)

  // ================= USER ROLE =================

  const userRole = user?.role?.toLowerCase() || ''

  const menuGroups = roleMenuGroups[userRole] || []

  const allowedMenus = menuGroups.flatMap(group =>
    group.items.map(item => item.name)
  )

  const displayRole = userRole
    ? userRole.charAt(0).toUpperCase() + userRole.slice(1)
    : 'User'

  const canViewAcademicStats = ['admin', 'teacher'].includes(userRole)

  // ================= AUTHENTICATION =================

  useEffect(() => {
    const verifyLogin = async () => {
      const token = sessionStorage.getItem('token')

      if (!token) {
        setAuthLoading(false)
        return
      }

      try {
        const response = await API.get('/auth/me')
        setUser(response.data.user)
      } catch (error) {
        sessionStorage.removeItem('token')
        setUser(null)
      } finally {
        setAuthLoading(false)
      }
    }

    verifyLogin()
  }, [])

  const handleLogin = (loggedInUser) => {
    setUser(loggedInUser)
    setActiveMenu('Dashboard')
  }

  const handleLogout = () => {
    sessionStorage.removeItem('token')
    setUser(null)
    setStats([])
    setActiveMenu('Dashboard')
  }

  // ================= PAGE NAVIGATION =================

  const openPage = (page) => {
    if (allowedMenus.includes(page)) {
      setActiveMenu(page)
    }
  }

  // Keep active page valid when user changes
  useEffect(() => {
    if (user && !allowedMenus.includes(activeMenu)) {
      setActiveMenu('Dashboard')
    }
  }, [user, activeMenu, allowedMenus])

  // ================= DASHBOARD STATISTICS =================

  useEffect(() => {
    if (authLoading || !user || activeMenu !== 'Dashboard') {
      return
    }

    let isMounted = true

    const fetchDashboardStats = async () => {
      if (!canViewAcademicStats) {
        setStats([])
        setLoadingStats(false)
        return
      }

      setLoadingStats(true)

      try {
        const [students, teachers, classes, subjects] =
          await Promise.all([
            API.get('/students'),
            API.get('/teachers'),
            API.get('/classes'),
            API.get('/subjects')
          ])

        if (!isMounted) return

        setStats([
          {
            title: 'Total Students',
            value: students.data.data.length,
            icon: '♟',
            color: 'blue'
          },
          {
            title: 'Total Teachers',
            value: teachers.data.data.length,
            icon: '♙',
            color: 'green'
          },
          {
            title: 'Total Classes',
            value: classes.data.data.length,
            icon: '▤',
            color: 'orange'
          },
          {
            title: 'Total Subjects',
            value: subjects.data.data.length,
            icon: '▧',
            color: 'purple'
          }
        ])
      } catch (error) {
        console.error('Dashboard statistics error:', error)
        if (isMounted) setStats([])
      } finally {
        if (isMounted) setLoadingStats(false)
      }
    }

    fetchDashboardStats()

    return () => {
      isMounted = false
    }
  }, [activeMenu, authLoading, user, canViewAcademicStats, dashboardRefreshKey])

  // ================= LOADING =================

  if (authLoading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        fontSize: '18px'
      }}>
        Checking authentication...
      </div>
    )
  }

  // ================= LOGIN =================

  if (!user) {
    return <Login onLogin={handleLogin} />
  }

  // ================= MAIN LAYOUT =================

  return (
    <div className="app-container">

      {/* SIDEBAR */}

      <aside className="sidebar">

        <div className="brand">
          <div className="brand-icon">E</div>

          <div className="brand-text">
            <h2>EduManage</h2>
            <p>School Management</p>
          </div>
        </div>

        <div className="sidebar-navigation">

          {menuGroups.map((group) => (
            <div className="menu-group" key={group.title}>

              <p className="menu-heading">{group.title}</p>

              <nav className="sidebar-menu">

                {group.items.map((item) => (
                  <button
                    key={item.name}
                    className={`menu-item ${
                      activeMenu === item.name ? 'active' : ''
                    }`}
                    onClick={() => openPage(item.name)}
                  >
                    <span className="menu-icon">{item.icon}</span>
                    <span>{item.name}</span>

                    {activeMenu === item.name && (
                      <span className="active-indicator"></span>
                    )}
                  </button>
                ))}

              </nav>
            </div>
          ))}

        </div>

        {/* SIDEBAR FOOTER */}

        <div className="sidebar-bottom">

          <div className="sidebar-help">
            <div className="help-icon">?</div>

            <div>
              <strong>Need Help?</strong>
              <p>Contact system support</p>
            </div>
          </div>

          <div className="sidebar-footer">

            <div className="admin-avatar">
              {user?.full_name?.charAt(0).toUpperCase()}
            </div>

            <div className="admin-info">
              <strong>{user?.full_name}</strong>
              <p>{displayRole.toUpperCase()}</p>
            </div>

            <button
              className="logout-button"
              onClick={handleLogout}
              title="Logout"
            >
              ↪
            </button>

          </div>

        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="main-content">

        {/* TOPBAR */}

        <header className="topbar">

          <div className="topbar-title">
            <div className="mobile-brand">EduManage</div>
            <h2>{activeMenu}</h2>
            <p>Welcome to your school management system</p>
          </div>

          <div className="topbar-right">

            <div className="system-status">
              <span className="online-dot"></span>
              System Online
            </div>

            <button
              className="notification-btn"
              aria-label="Notifications"
              title="Notifications"
            >
              ♧
              <span className="notification-dot"></span>
            </button>

            <div className="topbar-divider"></div>

            <div className="topbar-profile">

              <div className="admin-avatar">
                {user?.full_name?.charAt(0).toUpperCase()}
              </div>

              <div className="topbar-profile-info">
                <strong>{user?.full_name}</strong>
                <p>{displayRole}</p>
              </div>

              <span className="profile-arrow">⌄</span>

            </div>

          </div>

        </header>

        {/* ================= DASHBOARD ================= */}

        {activeMenu === 'Dashboard' ? (

          // ================= STAFF DASHBOARD =================

          userRole === 'admin' ? (

            <AdminDashboard
              user={user}
              stats={stats}
              loadingStats={loadingStats}
              openPage={openPage}
              allowedMenus={allowedMenus}
              refreshToken={dashboardRefreshKey}
              onRefresh={() => setDashboardRefreshKey((value) => value + 1)}
            />

          ) : userRole === 'staff' ? (

            <div className="dashboard-content">

              <section className="welcome-banner">

                <div className="welcome-text">

                  <span className="welcome-label">
                    STAFF DASHBOARD
                  </span>

                  <h1>Welcome back, {user?.full_name}!</h1>

                  <p>
                    Welcome to your personal staff dashboard.
                    Manage your account and view your information.
                  </p>

                  <button
                    className="welcome-button"
                    onClick={() => openPage('Change Password')}
                  >
                    Change Password <span>→</span>
                  </button>

                </div>

                <div className="welcome-decoration">
                  <div className="decoration-circle circle-one"></div>
                  <div className="decoration-circle circle-two"></div>
                  <div className="welcome-building">👨‍💼</div>
                </div>

              </section>

              <section className="dashboard-main-grid">

                {/* MY ACCOUNT INFORMATION */}

                <div className="dashboard-card system-card">

                  <div className="card-heading">
                    <div>
                      <h3>My Account Information</h3>
                      <p>Your personal account details</p>
                    </div>
                  </div>

                  <div className="system-info-list">

                    <div className="system-info-row">
                      <span>Full Name</span>
                      <strong>{user?.full_name || 'Not available'}</strong>
                    </div>

                    <div className="system-info-row">
                      <span>Email</span>
                      <strong>{user?.email || 'Not available'}</strong>
                    </div>

                    <div className="system-info-row">
                      <span>Role</span>
                      <strong>Staff</strong>
                    </div>

                    <div className="system-info-row">
                      <span>Account Status</span>
                      <strong className="active-status">Logged In</strong>
                    </div>

                  </div>

                </div>

                {/* ACCOUNT SECURITY */}

                <div className="dashboard-card system-card">

                  <div className="card-heading">
                    <div>
                      <h3>Account Security</h3>
                      <p>Keep your account secure</p>
                    </div>
                  </div>

                  <p>
                    You can change your password to protect
                    your personal account.
                  </p>

                  <button
                    className="welcome-button"
                    onClick={() => openPage('Change Password')}
                  >
                    Update Password →
                  </button>

                </div>

              </section>

              <footer className="dashboard-footer">
                <span>© 2026 EduManage School Management System</span>
                <span>Staff Portal</span>
              </footer>

            </div>

          ) : (

            // ================= OTHER ROLE DASHBOARDS =================

            <div className="dashboard-content">

              {/* WELCOME SECTION */}

              <section className="welcome-banner">

                <div className="welcome-text">

                  <span className="welcome-label">
                    {displayRole.toUpperCase()} DASHBOARD
                  </span>

                  <h1>Welcome back, {user?.full_name}!</h1>

                  <p>
                    Here's what's happening at your school.
                    Manage everything from one place.
                  </p>

                  {allowedMenus.includes('Students') && (
                    <button
                      className="welcome-button"
                      onClick={() => openPage('Students')}
                    >
                      Manage Students <span>→</span>
                    </button>
                  )}

                  {userRole === 'accountant' && (
                    <button
                      className="welcome-button"
                      onClick={() => openPage('Fees & Accounts')}
                    >
                      Manage Accounts <span>→</span>
                    </button>
                  )}

                </div>

                <div className="welcome-decoration">
                  <div className="decoration-circle circle-one"></div>
                  <div className="decoration-circle circle-two"></div>
                  <div className="welcome-building">🏫</div>
                </div>

              </section>

              {/* OVERVIEW HEADING */}

              {canViewAcademicStats && (
                <div className="dashboard-section-heading">

                  <div>
                    <h2>School Overview</h2>
                    <p>A quick look at your school's key statistics</p>
                  </div>

                  <span className="overview-badge">
                    <span className="online-dot"></span>
                    Live overview
                  </span>

                </div>
              )}

              {/* STATISTICS */}

              {canViewAcademicStats && (
                <section className="stats-grid">

                  {stats.map((stat) => (
                    <div className="stat-card" key={stat.title}>

                      <div className="stat-card-top">
                        <div className={`stat-icon ${stat.color}`}>
                          {stat.icon}
                        </div>

                        <span className="stat-menu">•••</span>
                      </div>

                      <div className="stat-card-bottom">
                        <p>{stat.title}</p>

                        <h2>
                          {loadingStats ? '...' : stat.value}
                        </h2>

                        <span className="stat-description">
                          Current registered records
                        </span>
                      </div>

                    </div>
                  ))}

                </section>
              )}

              {/* MAIN DASHBOARD GRID */}

              <section className="dashboard-main-grid">

                {/* QUICK ACTIONS */}

                <div className="dashboard-card quick-actions-card">

                  <div className="card-heading">
                    <div>
                      <h3>Quick Actions</h3>
                      <p>Frequently used management tools</p>
                    </div>
                  </div>

                  <div className="quick-actions-grid">

                    {[
                      { name: 'Students', icon: '♟', color: 'blue', description: 'Manage students' },
                      { name: 'Teachers', icon: '♙', color: 'green', description: 'Manage teachers' },
                      { name: 'Classes', icon: '▤', color: 'orange', description: 'Manage classes' },
                      { name: 'Sections', icon: '▣', color: 'purple', description: 'Manage sections' }
                    ]
                      .filter(action => allowedMenus.includes(action.name))
                      .map(action => (
                        <button
                          key={action.name}
                          className="quick-action"
                          onClick={() => openPage(action.name)}
                        >
                          <span className={`quick-action-icon ${action.color}`}>
                            {action.icon}
                          </span>

                          <span>
                            <strong>{action.name}</strong>
                            <small>{action.description}</small>
                          </span>

                          <b>→</b>
                        </button>
                      ))}

                    {userRole === 'accountant' && (
                      <button
                        className="quick-action"
                        onClick={() => openPage('Fees & Accounts')}
                      >
                        <span className="quick-action-icon orange">৳</span>
                        <span>
                          <strong>Fees & Accounts</strong>
                          <small>Manage accounts</small>
                        </span>
                        <b>→</b>
                      </button>
                    )}

                    {userRole === 'student' && (
                      <button
                        className="quick-action"
                        onClick={() => openPage('Fees & Accounts')}
                      >
                        <span className="quick-action-icon orange">৳</span>
                        <span>
                          <strong>Fees & Accounts</strong>
                          <small>View your fees and payments</small>
                        </span>
                        <b>→</b>
                      </button>
                    )}

                    {(userRole === 'parent' || userRole === 'student') && (
                      <>
                        <button
                          className="quick-action"
                          onClick={() => openPage('Attendance')}
                        >
                          <span className="quick-action-icon green">✓</span>
                          <span>
                            <strong>Attendance</strong>
                            <small>View attendance</small>
                          </span>
                          <b>→</b>
                        </button>

                        <button
                          className="quick-action"
                          onClick={() => openPage('Results')}
                        >
                          <span className="quick-action-icon purple">▥</span>
                          <span>
                            <strong>Results</strong>
                            <small>View results</small>
                          </span>
                          <b>→</b>
                        </button>
                      </>
                    )}

                  </div>

                </div>

                {/* SYSTEM INFORMATION */}

                <div className="dashboard-card system-card">

                  <div className="card-heading">
                    <div>
                      <h3>System Information</h3>
                      <p>Current system details</p>
                    </div>

                    <span className="system-card-icon">⌘</span>
                  </div>

                  <div className="system-info-list">

                    <div className="system-info-row">
                      <span>Academic Year</span>
                      <strong>2026</strong>
                    </div>

                    <div className="system-info-row">
                      <span>System Status</span>
                      <strong className="active-status">
                        <span className="online-dot"></span>
                        Active
                      </strong>
                    </div>

                    <div className="system-info-row">
                      <span>User Role</span>
                      <strong>{displayRole}</strong>
                    </div>

                    <div className="system-info-row">
                      <span>Platform</span>
                      <strong>EduManage</strong>
                    </div>

                  </div>

                </div>

              </section>

              {/* BOTTOM DASHBOARD GRID */}

              <section className="dashboard-bottom-grid">

                {/* RECENT ACTIVITIES */}

                <div className="dashboard-card activity-card">

                  <div className="card-heading">
                    <div>
                      <h3>Recent Activities</h3>
                      <p>Latest updates from your school</p>
                    </div>

                    <span className="card-heading-icon">◷</span>
                  </div>

                  <div className="empty-state">
                    <div className="empty-state-icon">▤</div>

                    <strong>No recent activities yet</strong>

                    <p>
                      New student, teacher and academic updates
                      will appear here.
                    </p>
                  </div>

                </div>

                {/* AI INSIGHTS */}

                <div className="dashboard-card ai-card">

                  <div className="ai-card-heading">

                    <div className="ai-icon">✦</div>

                    <div>
                      <h3>AI Insights</h3>
                      <p>Intelligent school monitoring</p>
                    </div>

                    <span className="ai-coming-soon">AI</span>

                  </div>

                  <div className="ai-content">
                    <div className="ai-content-icon">✧</div>

                    <strong>AI student analysis is available</strong>

                    <p>
                      Review attendance patterns, published-result performance,
                      progress summaries and ask the academic assistant.
                    </p>
                    {allowedMenus.includes('AI Insights') && (
                      <button
                        className="welcome-button"
                        onClick={() => openPage('AI Insights')}
                      >
                        Open AI Insights →
                      </button>
                    )}
                  </div>

                </div>

              </section>

              {/* FOOTER */}

              <footer className="dashboard-footer">
                <span>© 2026 EduManage School Management System</span>
                <span>Designed for smarter school management</span>
              </footer>

            </div>

          )

        ) : activeMenu === 'AI Insights' ? (

          <AIInsights userRole={userRole} />

        ) : activeMenu === 'Students' ? (

          <Students />

        ) : activeMenu === 'Teachers' ? (

          <Teachers />

        ) : activeMenu === 'Parent–Student Linking' ? (

          <ParentStudentLinks />

        ) : activeMenu === 'Teacher Assignment' ? (

          <TeacherAssignment />

        ) : activeMenu === 'Staff Management' ? (

          <Staff />

        ) : activeMenu === 'Classes' ? (

          <Classes />

        ) : activeMenu === 'Sections' ? (

          <Sections />

        ) : activeMenu === 'Subjects' ? (

          <Subjects />

        ) : activeMenu === 'Examinations' ? (

          <Examinations />

        ) : activeMenu === 'Exam Schedule' ? (

          <ExamSchedule />

        ) : activeMenu === 'Marks Entry' ? (

          <MarksEntry />

        ) : activeMenu === 'Grade & GPA' ? (

          <GradeGPA />

        ) : activeMenu === 'Results' ? (

          ['student', 'parent', 'teacher'].includes(userRole) ? <StudentResult userRole={userRole} /> : <Results />

        ) : activeMenu === 'Result Publication' ? (

          <ResultPublication />

        ) : activeMenu === 'Student Result' ? (

          <StudentResult userRole={userRole} />

        ) : activeMenu === 'Attendance' ? (

          <StudentAttendance userRole={userRole} />

        ) : activeMenu === 'Notices' ? (

          <Notices user={user} />

        ) : activeMenu === 'Holidays' ? (

          <Holidays user={user || { role: userRole }} />

        ) : activeMenu === 'Class Routine' ? (

          <Routine userRole={userRole} />

        ) : activeMenu === 'Fees & Accounts' ? (

          <Accounts user={user} />

        ) : activeMenu === 'Leave Management' ? (

          <Leave user={user} />

        ) : activeMenu === 'General Accounts' ? (

          <GeneralAccounts />

        ) : activeMenu === 'Online Admission' ? (

          <Admission />

        ) : activeMenu === 'User Management' ? (

          <Users />

        ) : activeMenu === "Accessories" ? (

          <Accessories user={user} />  

        ) : activeMenu === 'Change Password' ? (

          <ChangePassword onLogout={handleLogout} />

        ) : activeMenu === 'Settings' ? (

          <InstituteSettings />

        ) : (

          <div className="dashboard-content">

            <div className="dashboard-card page-placeholder">

              <div className="placeholder-icon">⚙</div>

              <h2>{activeMenu} Management</h2>

              <p>
                This module will be developed with backend API integration.
              </p>

              <button
                className="placeholder-button"
                onClick={() => openPage('Dashboard')}
              >
                ← Back to Dashboard
              </button>

            </div>

          </div>

        )}

      </main>

    </div>
  )
}

export default App
