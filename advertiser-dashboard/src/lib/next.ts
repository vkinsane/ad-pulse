/**
 * Where to go after logging in: the `next` query param if it's a same-app
 * path, else the dashboard. Rejects absolute and protocol-relative URLs
 * ("//evil.example") so the param can't be used as an open redirect.
 */
export function nextPath(search: string): string {
  const next = new URLSearchParams(search).get('next')
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/login') ? next : '/dashboard'
}

export function loginUrl(from: string, expired = false): string {
  const params = new URLSearchParams()
  if (expired) params.set('expired', '1')
  if (from && from !== '/' && from !== '/dashboard') params.set('next', from)
  const query = params.toString()
  return query ? `/login?${query}` : '/login'
}
