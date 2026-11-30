import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from '../api/client'
import { beginRefresh, OfflineError, readSaved, useConnection } from './offline'

// Data loading that doesn't wait on the server. The backend can take a while
// to wake up, so a page shows what it has right away and swaps in the fresh
// data when it arrives.
//
// "On hand" data comes from this session, or from localStorage, where the
// latest copy of each GET is kept. localStorage is read synchronously, so a
// page renders with data on its very first frame: no "Loading…", and no
// waiting for the service worker to start or a cache read to finish. The
// service worker's saved copies (Cache Storage) are the fallback.

const STORE_PREFIX = 'worthsnap:data:' // cleared on sign-out with other worthsnap: keys
// While the server is waking up, Cloud Run or the Vercel proxy can answer
// with a 5xx. Keep trying for about a minute before giving up.
const WAKE_RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 15_000, 30_000]

/** The latest data per API path in this session. */
const recent = new Map<string, unknown>()

/** Data on hand for a GET path under /api, without waiting. */
export function onHand<T>(path: string): T | undefined {
  if (recent.has(path)) return recent.get(path) as T
  try {
    const raw = localStorage.getItem(STORE_PREFIX + path)
    if (raw !== null) {
      const data = JSON.parse(raw) as T
      recent.set(path, data)
      return data
    }
  } catch {
    // Storage unavailable or corrupt: fall back to the service worker's copy.
  }
  return undefined
}

/** Keeps the latest data for a path, in this session and on the device. */
export function remember(path: string, data: unknown) {
  recent.set(path, data)
  try {
    localStorage.setItem(STORE_PREFIX + path, JSON.stringify(data))
  } catch {
    // Storage full or unavailable: this session still has it.
  }
}

/** Forgets this session's copies (on sign-out or an ended session). */
export function forgetRecent() {
  recent.clear()
}

/** Data on hand, or else the service worker's saved copy. Null if neither. */
export async function readOnHand<T>(path: string): Promise<T | null> {
  const data = onHand<T>(path)
  return data !== undefined ? data : readSaved<T>(`/api${path}`)
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Runs `attempt`, retrying while the server answers with a 5xx (it's still
 * waking up). Anything else, including a network failure, is thrown at once:
 * network failures are handled as being offline, and pages reload their data
 * when the connection comes back.
 */
export async function retryWhileWaking<T>(attempt: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await attempt()
    } catch (e) {
      const waking = e instanceof ApiError && e.status >= 500
      if (!waking || i >= WAKE_RETRY_DELAYS_MS.length) throw e
      await sleep(WAKE_RETRY_DELAYS_MS[i])
    }
  }
}

/** A fresh copy of a GET path under /api, kept for next time. */
export async function getFresh<T>(path: string): Promise<T> {
  const data = await retryWhileWaking(() => api.get<T>(path))
  remember(path, data)
  return data
}

/** Data for a GET path under /api: whatever is on hand first, then a fresh copy. */
export async function loadThenRefresh<T>(
  path: string,
  show: (data: T) => void,
): Promise<T> {
  let fresh = false
  const now = onHand<T>(path)
  if (now !== undefined) show(now)
  else
    readSaved<T>(`/api${path}`).then((saved) => {
      if (saved !== null && !fresh) show(saved)
    })

  const endRefresh = beginRefresh()
  try {
    const data = await getFresh<T>(path)
    fresh = true
    show(data)
    return data
  } finally {
    endRefresh()
  }
}

interface Result<T> {
  path: string
  data?: T
  error?: string
}

/**
 * Loads a GET path under /api for a page. `data` is undefined until there's
 * something to show; `error` is set only when there's nothing to show.
 */
export function useApiData<T>(path: string) {
  const { reconnects } = useConnection()
  const [result, setResult] = useState<Result<T>>(() => ({
    path,
    data: onHand<T>(path),
  }))

  useEffect(() => {
    let cancelled = false
    loadThenRefresh<T>(path, (data) => {
      if (!cancelled) setResult({ path, data })
    }).catch((e) => {
      if (cancelled) return
      // Showing saved data offline is fine: the banner says so.
      setResult((prev) =>
        prev.path === path && prev.data !== undefined
          ? prev
          : { path, error: e instanceof OfflineError ? e.message : String(e) },
      )
    })
    return () => {
      cancelled = true
    }
  }, [path, reconnects])

  /** Updates the data on screen after a change made here (e.g. a delete). */
  const update = useCallback(
    (change: (data: T) => T) => {
      setResult((prev) => {
        if (prev.path !== path || prev.data === undefined) return prev
        const data = change(prev.data)
        remember(path, data)
        return { path, data }
      })
    },
    [path],
  )

  const current: Omit<Result<T>, 'path'> =
    result.path === path ? result : { data: onHand<T>(path) }
  return { data: current.data, error: current.error, update }
}
