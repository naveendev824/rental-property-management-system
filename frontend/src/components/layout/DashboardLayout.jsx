import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { getApiError } from '../../api/client'
import { homeForRole, useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { Icon } from '../common'

const navigation = {
  Admin: [
    { label: 'Overview', path: '/admin', icon: 'home', end: true },
    { label: 'User management', path: '/admin/users', icon: 'users' },
  ],
  Owner: [
    { label: 'Overview', path: '/owner', icon: 'home', end: true },
    { label: 'Properties', path: '/owner/properties', icon: 'building' },
    { label: 'Tenants', path: '/owner/tenants', icon: 'users' },
    { label: 'Agreements', path: '/owner/agreements', icon: 'file' },
    { label: 'Payments', path: '/owner/payments', icon: 'card' },
    { label: 'Maintenance', path: '/owner/maintenance', icon: 'wrench' },
  ],
  Tenant: [
    { label: 'Overview', path: '/tenant', icon: 'home', end: true },
    { label: 'My agreements', path: '/tenant/agreements', icon: 'file' },
    { label: 'Payments', path: '/tenant/payments', icon: 'card' },
    { label: 'Maintenance', path: '/tenant/maintenance', icon: 'wrench' },
  ],
}

export function DashboardLayout() {
  const { user, logout } = useAuth()
  const notify = useToast()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [todayLabel] = useState(() => new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date()))
  const navigate = useNavigate()
  const location = useLocation()
  const links = navigation[user?.role] || []
  const activePage = [...links].reverse().find((item) =>
    item.end ? location.pathname === item.path : location.pathname.startsWith(item.path)
  )

  async function handleLogout() {
    try {
      await logout()
    } catch (error) {
      notify(`Signed out locally. ${getApiError(error)}`, 'error')
    } finally {
      navigate('/login', { replace: true })
    }
  }

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <button
          type="button"
          className="mobile-backdrop"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <NavLink className="brand" to={homeForRole(user?.role)} onClick={() => setSidebarOpen(false)}>
          <span className="brand-mark"><span /></span>
          <span className="brand-copy"><strong>Haven</strong><small>PROPERTY CARE</small></span>
        </NavLink>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {links.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.end}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <span className="help-mark"><Icon name="shield" size={16} /></span>
            <strong>Your records, organized.</strong>
            <p>Keep every property detail in one calm, clear place.</p>
          </div>
          <div className="sidebar-user">
            <span className="avatar">{user?.name?.trim()?.[0]?.toUpperCase() || 'U'}</span>
            <span className="user-copy">
              <strong>{user?.name || 'Account'}</strong>
              <small>{user?.role || 'Member'}</small>
            </span>
            <button type="button" className="sidebar-logout" onClick={handleLogout} aria-label="Sign out">
              <Icon name="logout" size={17} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <button
            type="button"
            className="icon-button mobile-menu"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
          >
            <Icon name="menu" />
          </button>
          <div className="breadcrumb">
            <span>{user?.role || 'Workspace'}</span>
            <Icon name="chevron" size={14} />
            <strong>{activePage?.label || 'Overview'}</strong>
          </div>
          <div className="topbar-right">
            <span className="today-label">{todayLabel}</span>
            <span className="topbar-divider" />
            <span className="avatar avatar-small">{user?.name?.trim()?.[0]?.toUpperCase() || 'U'}</span>
          </div>
        </header>
        <main className="main-content">
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>Haven Property Management</span>
          <span>Made for more peace of mind.</span>
        </footer>
      </div>
    </div>
  )
}
