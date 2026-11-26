import { useEffect, useState } from 'react'
import { BASE_URL } from '../api/client'
import { getAccessToken } from '../api/tokenStore'
import type { LiveMetric } from '../api/types'

const HISTORY_LIMIT = 60

/**
 * Native EventSource can't send custom headers, so it can't authenticate
 * to /api/v1/stream/metrics -- this hand-rolls the SSE wire format over a
 * plain fetch + ReadableStream instead, sending the Authorization header
 * like any other call. One read() is not guaranteed to be one complete
 * event, so partial lines are buffered across chunks.
 */
export function useLiveMetrics() {
  const [metric, setMetric] = useState<LiveMetric | null>(null)
  // Rolling window of recent snapshots (~2s apart) for the live charts.
  const [history, setHistory] = useState<{ at: number; metric: LiveMetric }[]>([])
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false

    async function connectOnce() {
      const token = getAccessToken()
      const res = await fetch(BASE_URL + '/api/v1/stream/metrics', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal: controller.signal,
      })
      if (!res.ok || !res.body) {
        throw new Error(`stream request failed: ${res.status}`)
      }

      setConnected(true)
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let dataLines: string[] = []

      while (!cancelled) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        let newlineIndex: number
        while ((newlineIndex = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, newlineIndex).replace(/\r$/, '')
          buffer = buffer.slice(newlineIndex + 1)

          if (line === '') {
            if (dataLines.length > 0) {
              try {
                const next = JSON.parse(dataLines.join('\n')) as LiveMetric
                setMetric(next)
                setHistory((prev) => [...prev, { at: Date.now(), metric: next }].slice(-HISTORY_LIMIT))
              } catch {
                // malformed event -- skip it, next one will come in ~2s
              }
              dataLines = []
            }
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trimStart())
          }
          // "event:" lines are ignored -- this endpoint only ever sends "metrics"
        }
      }
    }

    async function loop() {
      while (!cancelled) {
        try {
          await connectOnce()
        } catch {
          // connection dropped or never opened -- fall through to retry
        }
        setConnected(false)
        if (cancelled) return
        await new Promise((resolve) => setTimeout(resolve, 2000))
      }
    }

    loop()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [])

  return { metric, history, connected }
}
