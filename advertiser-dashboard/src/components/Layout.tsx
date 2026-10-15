import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { PulseLogo } from './icons'

export function Layout() {
  const { advertiser, logout } = useAuth()

  return (
    <div className="app-shell">
      <header className="app-nav">
        <span className="app-brand">
          <span className="app-brand-mark">
            <PulseLogo />
          </span>
          AdPulse
          <span className="app-brand-caption">Advertiser workspace</span>
        </span>
        <nav aria-label="Main navigation">
          <NavLink to="/dashboard" end>
            Dashboard
          </NavLink>
          <NavLink to="/campaigns">Campaigns</NavLink>
        </nav>
        <div className="app-nav-right">
          {advertiser && (
            <span className="app-advertiser">
              <span className="app-advertiser-avatar">{advertiser.name.charAt(0).toUpperCase()}</span>
              <span className="app-advertiser-name">{advertiser.name}</span>
            </span>
          )}
          <button type="button" className="secondary" onClick={logout}>
            Log out
          </button>
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
