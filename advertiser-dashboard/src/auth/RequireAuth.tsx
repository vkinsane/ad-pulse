import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { loginUrl, nextPath } from '../lib/next'
import { useAuth } from './AuthContext'
import { Button } from '@/components/ui/button'

export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <div className="grid min-h-svh place-items-center text-sm text-muted-foreground">Loading…</div>
  }
  if (status === 'unreachable') {
    return (
      <div className="grid min-h-svh place-items-center px-4 text-center">
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Couldn't reach the AdPulse server. You're still signed in.</p>
          <Button variant="outline" onClick={() => window.location.reload()}>
            Try again
          </Button>
        </div>
      </div>
    )
  }
  if (status === 'unauthenticated') {
    // Remember where they were going, so logging in lands them back there.
    return <Navigate to={loginUrl(location.pathname + location.search)} replace />
  }
  return <Outlet />
}

/** Login and register are for signed-out visitors; a signed-in user goes to the dashboard instead. */
export function GuestOnly() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'authenticated') {
    return <Navigate to={nextPath(location.search)} replace />
  }
  return <Outlet />
}
