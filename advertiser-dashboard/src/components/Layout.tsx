import { Code2, LayoutDashboard, LogOut, Megaphone, Store } from 'lucide-react'
import type { ComponentType } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { AdvertiserSwitcher, Avatar } from './AdvertiserSwitcher'
import { PulseLogo } from './icons'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const NAV: { to: string; label: string; icon: ComponentType<{ className?: string }>; end?: boolean }[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/campaigns', label: 'Campaigns', icon: Megaphone },
  { to: '/sdk', label: 'SDK & keys', icon: Code2 },
]

function navClass({ isActive }: { isActive: boolean }) {
  return cn(
    'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors [&_svg]:size-4',
    isActive ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
  )
}

function roleLabel(role: string | undefined) {
  return role === 'MARKETPLACE_ADMIN' ? 'Marketplace admin' : 'Advertiser'
}

export function Layout() {
  const { session, advertiser, isMarketplaceAdmin, logout } = useAuth()
  const { pathname } = useLocation()
  // A marketplace with no advertisers yet can still install the SDK, but has nothing else to show.
  const needsAdvertiser = isMarketplaceAdmin && !advertiser && pathname !== '/sdk'

  return (
    <div className="flex min-h-svh">
      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r bg-card/40 md:flex">
        <div className="flex h-16 items-center border-b px-5">
          <Link to="/dashboard" aria-label="AdPulse home">
            <Brand />
          </Link>
        </div>
        {session?.marketplace && (
          <Link
            to="/sdk"
            title="Install the SDK on this marketplace"
            className="mx-3 mt-4 flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2.5 transition-colors hover:border-foreground/30 hover:bg-secondary"
          >
            <Store aria-hidden="true" className="size-4 text-muted-foreground" />
            <span className="min-w-0 leading-tight">
              <span className="block text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Marketplace</span>
              <span className="block truncate text-sm font-semibold">{session.marketplace.name}</span>
            </span>
          </Link>
        )}
        <nav aria-label="Main navigation" className="flex flex-col gap-1 p-3">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={navClass}>
              <Icon aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto border-t p-3">
          <div className="mb-2 px-2 leading-tight">
            <p className="truncate text-sm font-medium">{session?.email}</p>
            <p className="text-xs text-muted-foreground">{roleLabel(session?.role)}</p>
          </div>
          <Button variant="outline" size="sm" className="w-full" onClick={logout}>
            <LogOut aria-hidden="true" />
            Log out
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
          <div className="flex h-16 items-center gap-4 px-4 md:px-8">
            <Link to="/dashboard" className="md:hidden" aria-label="AdPulse home">
              <Brand />
            </Link>
            <div className="ml-auto flex items-center gap-3">
              {isMarketplaceAdmin ? (
                <AdvertiserSwitcher />
              ) : (
                advertiser && (
                  <Link to="/sdk" title="Your advertiser key" className="flex items-center gap-2 rounded-md px-1.5 py-1 text-sm transition-colors hover:bg-secondary">
                    <Avatar name={advertiser.name} />
                    <span className="hidden font-medium sm:inline">{advertiser.name}</span>
                  </Link>
                )
              )}
              <Button variant="outline" size="icon" className="md:hidden" onClick={logout} aria-label="Log out">
                <LogOut aria-hidden="true" />
              </Button>
            </div>
          </div>
          <nav aria-label="Main navigation" className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={navClass}>
                <Icon aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        </header>
        <main className="w-full px-4 py-8 md:px-8">
          {needsAdvertiser ? (
            <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
              This marketplace has no advertisers yet. Install the SDK from <strong>SDK &amp; keys</strong> in the meantime.
            </p>
          ) : (
            // Keyed by advertiser so switching remounts every page: fresh queries and a fresh live stream.
            <div key={advertiser?.id ?? 'none'}>
              <Outlet />
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

export function Brand({ caption }: { caption?: string }) {
  return (
    <span className="flex items-center gap-2 font-semibold tracking-tight">
      <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground [&_svg]:size-4">
        <PulseLogo />
      </span>
      AdPulse
      {caption && <span className="hidden text-xs font-normal text-muted-foreground md:inline">{caption}</span>}
    </span>
  )
}
