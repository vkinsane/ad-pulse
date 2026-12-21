import { Code2, LayoutDashboard, LogOut, Megaphone, Store } from 'lucide-react'
import { Suspense, type ComponentType } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { OnboardAdvertiserForm } from './OnboardAdvertiserForm'
import { Section } from './Page'
import { AdvertiserSwitcher, Avatar } from './AdvertiserSwitcher'
import { PulseLogo } from './icons'
import { LoadingSkeleton } from './QueryState'
import { RouteProgress, ViewTransition } from './RouteProgress'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const NAV: { to: string; label: string; icon: ComponentType<{ className?: string }>; end?: boolean }[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/campaigns', label: 'Campaigns', icon: Megaphone },
  { to: '/sdk', label: 'SDK & keys', icon: Code2 },
]
// Marketplace admins only: the marketplace-wide report.
const ADMIN_NAV: typeof NAV = [{ to: '/marketplace', label: 'Marketplace', icon: Store }]

function navClass({ isActive }: { isActive: boolean }) {
  return cn(
    'flex shrink-0 items-center gap-3 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors [&_svg]:size-4',
    isActive ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
  )
}

function roleLabel(role: string | undefined) {
  return role === 'MARKETPLACE_ADMIN' ? 'Marketplace admin' : 'Advertiser'
}

export function Layout() {
  const { session, advertiser, isMarketplaceAdmin, logout } = useAuth()
  const navigate = useNavigate()
  // Go to a plain /login first: otherwise RequireAuth sees the signed-out state and
  // remembers this page as `next`, sending whoever logs in next to the old user's page.
  function signOut() {
    navigate('/login', { replace: true })
    logout()
  }
  const { pathname } = useLocation()
  // A marketplace with no advertisers yet can still install the SDK, but has nothing else to show.
  // These two pages are about the marketplace itself, so they work with no advertiser picked.
  const needsAdvertiser = isMarketplaceAdmin && !advertiser && pathname !== '/sdk' && pathname !== '/marketplace'
  const nav = isMarketplaceAdmin ? [...NAV, ...ADMIN_NAV] : NAV

  return (
    <div className="flex min-h-svh">
      {/* First tab stop: lets keyboard users jump past the sidebar and header on every page. */}
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r bg-card/40 md:flex">
        <div className="flex h-16 items-center border-b px-5">
          <Link to="/dashboard" aria-label="AdPulse home">
            <Brand />
          </Link>
        </div>
        {session?.marketplace && (
          <Link
            to="/marketplace"
            title="Marketplace report"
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
          {nav.map(({ to, label, icon: Icon, end }) => (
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
          <Button variant="outline" size="sm" className="w-full" onClick={signOut}>
            <LogOut aria-hidden="true" />
            Log out
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
          <div className="flex h-16 items-center gap-4 px-4 md:px-8">
            <Link to="/dashboard" className="shrink-0 md:hidden" aria-label="AdPulse home">
              <Brand compact />
            </Link>
            <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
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
              <Button variant="outline" size="icon" className="md:hidden" onClick={signOut} aria-label="Log out">
                <LogOut aria-hidden="true" />
              </Button>
            </div>
          </div>
          <nav aria-label="Main navigation" className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden">
            {nav.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={navClass}>
                <Icon aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        </header>
        <RouteProgress viewKey={`${pathname}:${advertiser?.id ?? ''}`} />
        <main id="main" tabIndex={-1} className="w-full px-4 py-8 outline-none md:px-8">
          {needsAdvertiser ? (
            // Every other page is advertiser-scoped, so onboarding the first one is the only way forward.
            <Section
              title="Add your first advertiser"
              description="Campaigns, reports and keys all belong to an advertiser. Add one to start; you can install the SDK from SDK & keys meanwhile."
            >
              <OnboardAdvertiserForm />
            </Section>
          ) : (
            // Keyed by advertiser so switching remounts every page: fresh queries and a fresh live stream.
            <div key={advertiser?.id ?? 'none'}>
              {advertiser?.status === 'SUSPENDED' && (
                // Campaigns can still look ACTIVE while nothing serves; say why up front on every page.
                <p role="status" className="mb-6 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                  <strong>{advertiser.name} is suspended</strong>, so none of its ads are serving.{' '}
                  {isMarketplaceAdmin ? (
                    <Link to="/sdk" className="underline underline-offset-4">Reactivate it under SDK &amp; keys → Manage.</Link>
                  ) : (
                    'Contact your marketplace to reactivate it.'
                  )}
                </p>
              )}
              <ViewTransition viewKey={pathname}>
                <Suspense fallback={<LoadingSkeleton />}>
                  <Outlet />
                </Suspense>
              </ViewTransition>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

/** `compact` hides the wordmark below `sm`, where the header has no room for it. */
export function Brand({ caption, compact = false }: { caption?: string; compact?: boolean }) {
  return (
    <span className="flex items-center gap-2 font-semibold tracking-tight">
      <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground [&_svg]:size-4">
        <PulseLogo />
      </span>
      <span className={compact ? 'hidden sm:inline' : undefined}>AdPulse</span>
      {caption && <span className="hidden text-xs font-normal text-muted-foreground md:inline">{caption}</span>}
    </span>
  )
}
