import type { AuthResponse, ProblemDetail } from './types'
import { clearSession, getAccessToken, getRefreshToken, setAccessToken } from './tokenStore'

export const BASE_URL = 'http://localhost:8080'

export class ApiError extends Error {
  status: number
  problem: ProblemDetail

  constructor(status: number, problem: ProblemDetail) {
    super(problem.detail ?? `Request failed with status ${status}`)
    this.status = status
    this.problem = problem
  }
}

interface RequestOptions {
  method?: string
  body?: unknown
  auth?: boolean
}

async function parseProblem(res: Response): Promise<ProblemDetail> {
  try {
    return (await res.json()) as ProblemDetail
  } catch {
    return { title: res.statusText, status: res.status }
  }
}

async function rawFetch(path: string, options: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {}
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  if (options.auth) {
    const token = getAccessToken()
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
  }

  return fetch(BASE_URL + path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })
}

/** Refreshes the access token once, using the stored refresh token. Null if there's nothing to refresh with or the refresh itself failed. */
async function tryRefresh(): Promise<boolean> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) {
    return false
  }
  const res = await rawFetch('/api/v1/auth/refresh', { method: 'POST', body: { refreshToken } })
  if (!res.ok) {
    return false
  }
  const auth = (await res.json()) as AuthResponse
  setAccessToken(auth.accessToken)
  return true
}

/**
 * Every authenticated call goes through here. A 401 triggers exactly one
 * silent refresh+retry -- a 401 from the refresh call itself (or from this
 * retry) is terminal: the session is cleared and the app is sent back to
 * /login via a full reload, which is the simplest reliable way to reset
 * all React state cleanly for a learning-project dashboard.
 */
export async function apiFetch<T>(path: string, options: RequestOptions = { auth: true }): Promise<T> {
  let res = await rawFetch(path, options)

  if (res.status === 401 && options.auth && path !== '/api/v1/auth/refresh') {
    const refreshed = await tryRefresh()
    if (refreshed) {
      res = await rawFetch(path, options)
    } else {
      clearSession()
      window.location.href = '/login'
      throw new ApiError(401, { detail: 'Session expired' })
    }
  }

  if (res.status === 204) {
    return undefined as T
  }

  if (!res.ok) {
    throw new ApiError(res.status, await parseProblem(res))
  }

  return (await res.json()) as T
}
