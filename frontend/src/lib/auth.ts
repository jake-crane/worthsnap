import { ApiError } from '../api/client'
import { forgetRecent, onHand, remember, retryWhileWaking } from './data'
import { apiFetch, clearOfflineData } from './offline'

export interface CurrentUser {
  id: number
  name: string | null
  email: string | null
  avatarUrl: string | null
}

const ME_PATH = '/me'

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'))
  return match ? decodeURIComponent(match[1]) : null
}

/** The account last signed in on this device, without waiting. */
export function savedCurrentUser(): CurrentUser | undefined {
  return onHand<CurrentUser>(ME_PATH)
}

/** Removes this account's data from the device and this session. */
async function forgetAccount(scope: 'all' | 'data') {
  forgetRecent()
  await clearOfflineData(scope)
}

/**
 * Checks session state without the generic API client's redirect-on-401 behavior, since a 401
 * here just means "not logged in yet" rather than a session that expired mid-use. Retries while
 * the server is waking up.
 */
export async function fetchCurrentUser(): Promise<CurrentUser | null> {
  return retryWhileWaking(async () => {
    const res = await apiFetch('/api/me')
    if (res.status === 401) {
      // Signed out, or the session ended: their data shouldn't stay.
      const wasSignedIn = savedCurrentUser() !== undefined
      await forgetAccount('data')
      if (wasSignedIn) noteSignedOut(res.headers.get('X-WorthSnap-Signed-Out'))
      return null
    }
    if (!res.ok) throw new ApiError(res.status, `${res.status} ${res.statusText}`)
    const user = (await res.json()) as CurrentUser
    remember(ME_PATH, user)
    noteSignedOut(null)
    return user
  })
}

// Why this device was last signed out by the server, shown on the sign-in
// page. Kept until the next sign-in; a manual sign-out clears it.
const SIGNED_OUT_KEY = 'worthsnap:signed-out'

export interface SignedOutNote {
  /** From the server: no-cookie, unknown-session or not-signed-in. */
  reason: string | null
  at: string
}

function noteSignedOut(reason: string | null) {
  try {
    if (reason === null) localStorage.removeItem(SIGNED_OUT_KEY)
    else
      localStorage.setItem(
        SIGNED_OUT_KEY,
        JSON.stringify({ reason, at: new Date().toISOString() } satisfies SignedOutNote),
      )
  } catch {
    // Storage unavailable: nothing to show.
  }
}

export function lastSignedOut(): SignedOutNote | null {
  try {
    const raw = localStorage.getItem(SIGNED_OUT_KEY)
    return raw ? (JSON.parse(raw) as SignedOutNote) : null
  } catch {
    return null
  }
}

export async function logout(): Promise<void> {
  // Saved copies of this account's data shouldn't outlive the session.
  await forgetAccount('all')
  const csrfToken = getCookie('XSRF-TOKEN')
  await fetch('/logout', {
    method: 'POST',
    headers: csrfToken ? { 'X-XSRF-TOKEN': csrfToken } : {},
  })
  window.location.href = '/'
}
