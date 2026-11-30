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
      await forgetAccount('data')
      return null
    }
    if (!res.ok) throw new ApiError(res.status, `${res.status} ${res.statusText}`)
    const user = (await res.json()) as CurrentUser
    remember(ME_PATH, user)
    return user
  })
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
