import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Icon } from './icons'
import integrowtechLogo from '../assets/integrowtech-logo.png'

const GROUPS = [
  {
    title: 'Workspace',
    items: [
      { label: 'Dashboard', to: '/', icon: 'home', end: true },
      { label: 'Leads & Clients', to: '/history', icon: 'users' },
      { label: 'New Client', to: '/clients/new', icon: 'userPlus' },
      { label: 'Follow-ups', to: '/management?view=follow-ups', icon: 'bell' },
      { label: 'Sales Pipeline', to: '/management?view=pipeline', icon: 'columns' },
    ],
  },
  {
    title: 'Services & Sales',
    items: [
      { label: 'Service Catalogue', to: '/services', icon: 'grid' },
      { label: 'Package Builder', to: '/package-builder', icon: 'layers' },
      { label: 'Quotation Generator', to: '/quotation-generator', icon: 'fileText' },
      { label: 'Proposals', to: '/management?view=proposals', icon: 'send' },
    ],
  },
  {
    title: 'Management',
    items: [
      { label: 'Payments', to: '/management?view=payments', icon: 'creditCard' },
      { label: 'Sales Reports', to: '/management?view=reports', icon: 'barChart' },
      { label: 'Activity History', to: '/management?view=activity', icon: 'history' },
      { label: 'Audit Logs', to: '/admin?tab=audit', icon: 'fileText', adminOnly: true },
      { label: 'Settings', to: '/admin', icon: 'settings', adminOnly: true },
    ],
  },
]

const MOBILE_TABS = [
  { label: 'Home', to: '/', icon: 'home', end: true },
  { label: 'Services', to: '/services', icon: 'grid' },
  { label: 'New', to: '/clients/new', icon: 'plus', center: true },
  { label: 'Clients', to: '/history', icon: 'users' },
  { label: 'Follow-ups', to: '/management?view=follow-ups', icon: 'bell' },
]

const initialsOf = (name = 'Demo User') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'DU'

export default function Layout() {
  const { user, profile, isAdmin, logout } = useAuth()
  const nav = useNavigate()
  const location = useLocation()
  const [theme, setTheme] = useState(() => localStorage.getItem('sales-app-theme') || 'light')
  const [menuOpen, setMenuOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('theme-dark', theme === 'dark')
    localStorage.setItem('sales-app-theme', theme)
  }, [theme])

  // Close the mobile drawer / profile menu whenever the route changes.
  useEffect(() => {
    setMenuOpen(false)
    setProfileOpen(false)
  }, [location.pathname, location.search])

  // Lock page scroll while the mobile drawer is open.
  useEffect(() => {
    if (!menuOpen) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event) => event.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const isActive = (item) => {
    if (item.to === '/admin' && !isAdmin) return false
    const current = `${location.pathname}${location.search}`
    if (item.end) return location.pathname === '/'
    if (item.to.includes('?')) return current === item.to
    if (item.to === '/admin') return location.pathname === '/admin' && !location.search.includes('tab=audit')
    if (item.to === '/services') return location.pathname === '/services'
    return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
  }

  const visibleItems = (group) => group.items.filter((item) => !item.adminOnly || isAdmin)

  const currentTitle =
    GROUPS.flatMap(visibleItems).find((item) => {
      const active = isActive(item)
      return active
    })?.label || 'Dashboard'

  const displayName = profile?.name || user?.displayName || 'Demo User'
  const roleLabel = profile?.role || 'admin'
  const initials = initialsOf(displayName)
  const handleLogout = () => {
    logout()
    nav('/login')
  }

  return (
    <div className="app-shell min-h-screen">
      {/* Desktop sidebar */}
      <aside className="sidebar-panel fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col p-4 lg:flex">
        <div className="sidebar-brand">
          <img src={integrowtechLogo} alt="IntegrowTech" />
        </div>
        <div className="sidebar-tag">IntegrowTech Sales</div>
        <nav className="sidebar-nav min-h-0 flex-1 overflow-y-auto" aria-label="Main navigation">
          {GROUPS.map((group) => (
            <section key={group.title} className="sidebar-group">
              <h2>{group.title}</h2>
              {visibleItems(group).map((item) => (
                <NavLink
                  key={item.label}
                  to={item.to}
                  end={item.end}
                  className={`sidebar-link ${isActive(item) ? 'sidebar-link-active' : ''}`}
                >
                  <span className="sidebar-glyph">
                    <Icon name={item.icon} size={18} />
                  </span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </section>
          ))}
        </nav>
        <div className="grow-card">
          <span className="grow-emoji">
            <Icon name="rocket" size={19} />
          </span>
          <div>
            <b>Grow Together</b>
            <small>Let’s turn more leads into success stories!</small>
          </div>
        </div>
        <p className="sidebar-footnote">www.integrowtech.in</p>
      </aside>

      {/* Sticky top bar */}
      <header className="app-header sticky top-0 z-20 border-b lg:pl-[264px]">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3 lg:hidden">
            <button
              type="button"
              className="mobile-menu-button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation"
              aria-expanded={menuOpen}
            >
              <Icon name="menu" size={22} />
            </button>
            <img src={integrowtechLogo} alt="IntegrowTech" className="h-9 w-32 object-contain object-left" />
          </div>
          <div className="hidden min-w-0 lg:block">
            <p className="header-eyebrow">IntegrowTech Sales Workspace</p>
            <p className="header-title">{currentTitle}</p>
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-2.5">
            <NavLink to="/services" className="header-cta hidden md:inline-flex">
              <Icon name="grid" size={15} />
              <span>Catalogue</span>
            </NavLink>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="theme-toggle"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
              <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <button type="button" onClick={handleLogout} className="logout-button">
              <Icon name="logOut" size={16} />
              <span className="hidden sm:inline">Logout</span>
            </button>

            <div className="relative">
              <button
                type="button"
                className="profile-trigger"
                onClick={() => setProfileOpen((open) => !open)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
              >
                <span className="avatar">{initials}</span>
                <span className="profile-text">
                  <b>{displayName}</b>
                  <small>{roleLabel}</small>
                </span>
                <span className={`profile-chevron ${profileOpen ? 'is-open' : ''}`}>
                  <Icon name="chevronDown" size={15} />
                </span>
              </button>

              {profileOpen && (
                <>
                  <div className="profile-backdrop" onClick={() => setProfileOpen(false)} />
                  <div className="profile-menu" role="menu">
                    <div className="profile-menu-head">
                      <span className="avatar">{initials}</span>
                      <div className="min-w-0">
                        <b>{displayName}</b>
                        <small>{profile?.email || user?.email || 'demo@integrowtech.in'}</small>
                      </div>
                    </div>
                    <span className="profile-role">
                      <Icon name="shield" size={13} /> {roleLabel} access
                    </span>
                    <NavLink to="/services" className="profile-menu-link" onClick={() => setProfileOpen(false)}>
                      <Icon name="grid" size={16} /> Service Catalogue
                    </NavLink>
                    {isAdmin && (
                      <NavLink to="/admin" className="profile-menu-link" onClick={() => setProfileOpen(false)}>
                        <Icon name="settings" size={16} /> Admin Settings
                      </NavLink>
                    )}
                    <a href="https://www.integrowtech.in" target="_blank" rel="noreferrer" className="profile-menu-link">
                      <Icon name="globe" size={16} /> www.integrowtech.in
                    </a>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile slide-in drawer */}
      {menuOpen && (
        <div className="drawer-root lg:hidden">
          <div className="drawer-overlay" onClick={() => setMenuOpen(false)} />
          <aside className="mobile-drawer" aria-label="Mobile navigation">
            <div className="drawer-head">
              <div className="sidebar-brand drawer-brand">
                <img src={integrowtechLogo} alt="IntegrowTech" />
              </div>
              <button type="button" className="drawer-close" onClick={() => setMenuOpen(false)} aria-label="Close navigation">
                <Icon name="x" size={20} />
              </button>
            </div>
            <div className="drawer-profile">
              <span className="avatar">{initials}</span>
              <div className="min-w-0">
                <b>{displayName}</b>
                <small>{profile?.email || user?.email || 'demo@integrowtech.in'}</small>
              </div>
            </div>
            <nav className="sidebar-nav drawer-nav" aria-label="Navigation links">
              {GROUPS.map((group) => (
                <section key={group.title} className="sidebar-group">
                  <h2>{group.title}</h2>
                  {visibleItems(group).map((item) => (
                    <NavLink
                      key={item.label}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMenuOpen(false)}
                      className={`sidebar-link ${isActive(item) ? 'sidebar-link-active' : ''}`}
                    >
                      <span className="sidebar-glyph">
                        <Icon name={item.icon} size={18} />
                      </span>
                      <span>{item.label}</span>
                      <Icon name="chevronRight" size={15} className="ml-auto opacity-40" />
                    </NavLink>
                  ))}
                </section>
              ))}
            </nav>
            <div className="drawer-foot">
              <button type="button" className="drawer-logout" onClick={handleLogout}>
                <Icon name="logOut" size={15} /> Logout
              </button>
              <div className="drawer-foot-row">
                <a href="tel:+918788928766" className="drawer-contact">
                  <Icon name="phone" size={15} /> +91 87889 28766
                </a>
                <span>IntegrowTech · Digital Growth Partners</span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Page content */}
      <main className="app-main min-h-[calc(100vh-60px)] px-4 pb-28 pt-5 sm:px-6 lg:ml-[264px] lg:px-7 lg:pb-10 lg:pt-7">
        <div className="mx-auto max-w-[1600px]">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom tab bar */}
      <nav className="mobile-nav fixed inset-x-0 bottom-0 z-30 lg:hidden" aria-label="Primary navigation">
        <div className="mobile-nav-grid">
          {MOBILE_TABS.map((tab) => {
            const active = isActive(tab)
            return tab.center ? (
              <NavLink key={tab.label} to={tab.to} className={`mobile-new ${active ? 'is-active' : ''}`}>
                <span className="mobile-new-btn">
                  <Icon name="plus" size={22} strokeWidth={2.2} />
                </span>
                <span>{tab.label}</span>
              </NavLink>
            ) : (
              <NavLink key={tab.label} to={tab.to} end={tab.end} className={`mobile-tab ${active ? 'mobile-active' : ''}`}>
                <span className="mobile-tab-icon">
                  <Icon name={tab.icon} size={20} />
                </span>
                <span>{tab.label}</span>
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
