import { useEffect, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import Snapshots from './pages/Snapshots'
import NewSnapshot from './pages/NewSnapshot'
import SnapshotDetail from './pages/SnapshotDetail'
import Home from './pages/Home'
import Login from './pages/Login'
import {
  fetchCurrentUser,
  lastSignedOut,
  logout,
  savedCurrentUser,
  type CurrentUser,
} from './lib/auth'
import { beginRefresh, OfflineError, readSaved, useConnection } from './lib/offline'
import { formatDateTime } from './lib/format'

// Links are 44px tall on phones, the minimum comfortable tap target.
const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center px-3 rounded-md text-sm font-medium transition-colors sm:min-h-9 ${
    isActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`

function OfflineBanner() {
  const { offline, savedAt } = useConnection()
  if (!offline) return null
  return (
    // Fades in after 3 seconds. A failure right after launch is often just
    // the phone's network waking up, and clears before then.
    <div
      role="status"
      className="animate-[appear_200ms_ease-out_3s_both] border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900"
    >
      <span className="font-medium">You're offline.</span>{' '}
      {savedAt
        ? `Showing data saved ${formatDateTime(savedAt)}.`
        : 'Showing data saved on this device.'}{' '}
      Changes need a connection.
    </div>
  )
}

/** Shown while saved data is on screen and fresh data is on its way. */
function RefreshingNote() {
  const { refreshing, offline } = useConnection()
  if (!refreshing || offline) return null
  return (
    // Fades in after a second, so quick refreshes don't flash it.
    <span
      role="status"
      className="flex animate-[appear_200ms_ease-out_1s_both] items-center gap-1.5 text-xs font-normal text-slate-400"
    >
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-slate-400" />
      Updating…
    </span>
  )
}

/**
 * Shown when there's no account saved on this device and the server can't be
 * reached: offline, or still failing after retrying while it wakes up.
 */
function UnreachableScreen({
  reason,
  onRetry,
}: {
  reason: 'offline' | 'unavailable'
  onRetry: () => void
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm space-y-4 rounded-lg border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-xl font-semibold text-slate-900">
          {reason === 'offline' ? "You're offline" : "Can't reach WorthSnap"}
        </h1>
        <p className="text-sm text-slate-500">
          {reason === 'offline'
            ? 'Connect to the internet and sign in once. After that, WorthSnap opens without a connection.'
            : "The server isn't answering right now. Try again in a minute."}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Try again
        </button>
      </div>
    </div>
  )
}

function SignedOutPages() {
  // Someone the server signed out already knows what WorthSnap is, so opening
  // it goes to the sign-in page, which says why. The logo there still leads
  // to the home page.
  const { state } = useLocation()
  const skipHome = lastSignedOut() !== null && !state?.showHome
  return (
    <Routes>
      <Route path="/" element={skipHome ? <Navigate to="/sign-in" replace /> : <Home />} />
      {/* /sign-in, and any page that needs an account. */}
      <Route path="*" element={<Login />} />
    </Routes>
  )
}

type UserState = CurrentUser | null | 'loading' | 'offline' | 'unavailable'

export default function App() {
  // Open with the account saved on this device, on the very first frame,
  // rather than waiting for the server, which can be slow to wake up. The
  // server's answer replaces it, or sends you to sign in if the session has
  // ended.
  const [user, setUser] = useState<UserState>(() => savedCurrentUser() ?? 'loading')
  const { offline, reconnects } = useConnection()

  function loadUser() {
    let answered = false
    if (savedCurrentUser() === undefined) {
      // Not kept on the device yet (say, saved by an older version): the
      // service worker may still have a copy.
      readSaved<CurrentUser>('/api/me').then((saved) => {
        if (saved && !answered) setUser((u) => (typeof u === 'string' ? saved : u))
      })
    }
    const endRefresh = beginRefresh()
    fetchCurrentUser()
      .then((fresh) => {
        answered = true
        setUser(fresh)
      })
      .catch((e) =>
        setUser((u) =>
          typeof u === 'object' && u !== null
            ? u // Keep showing the saved account; the banner explains if offline.
            : e instanceof OfflineError
              ? 'offline'
              : 'unavailable',
        ),
      )
      .finally(endRefresh)
  }

  // Check on launch, and again whenever the connection comes back.
  useEffect(loadUser, [reconnects])

  if (user === 'loading') {
    // Only seen on a first visit, before anything is kept on the device.
    return (
      <div className="animate-[appear_200ms_ease-out_500ms_both] p-8 text-center text-slate-500">
        Loading…
      </div>
    )
  }

  if (user === 'offline' || user === 'unavailable') {
    return <UnreachableScreen reason={user} onRetry={loadUser} />
  }

  if (user === null) {
    return <SignedOutPages />
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sticky and solid white on purpose: iOS 26 colors the status bar
          from a fixed or sticky element at the top of the page. Without one,
          it lays frosted glass over whatever is scrolled up there. */}
      <div className="sticky top-0 z-30">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto grid max-w-5xl grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:flex sm:justify-between">
            <span className="flex items-center gap-3 text-lg font-semibold text-slate-900">
              WorthSnap
              <RefreshingNote />
            </span>
            <nav className="col-span-2 row-start-2 flex items-center gap-1 sm:ml-auto">
              <NavLink to="/" end className={navLinkClass}>
                Dashboard
              </NavLink>
              <NavLink to="/snapshots" className={navLinkClass}>
                Snapshots
              </NavLink>
            </nav>
            <div className="flex min-w-0 items-center gap-2 sm:border-l sm:border-slate-200 sm:pl-3">
              {user.avatarUrl && (
                <img
                  src={user.avatarUrl}
                  alt={user.name ?? user.email ?? ''}
                  title={user.name ?? user.email ?? undefined}
                  className="h-7 w-7 shrink-0 rounded-full sm:h-6 sm:w-6"
                />
              )}
              <span
                className={`truncate text-sm whitespace-nowrap text-slate-500 ${
                  user.avatarUrl ? 'hidden sm:inline' : 'max-w-[10rem]'
                }`}
              >
                {user.name ?? user.email}
              </span>
              <button
                type="button"
                onClick={() => logout()}
                disabled={offline}
                title={offline ? 'Connect to the internet to sign out' : undefined}
                className="-mr-2 min-h-11 shrink-0 px-2 text-sm font-medium whitespace-nowrap text-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0"
              >
                Sign out
              </button>
            </div>
          </div>
        </header>
        <OfflineBanner />
      </div>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/sign-in" element={<Navigate to="/" replace />} />
          <Route path="/snapshots" element={<Snapshots />} />
          <Route path="/snapshots/new" element={<NewSnapshot />} />
          <Route path="/snapshots/:id" element={<SnapshotDetail />} />
        </Routes>
      </main>
    </div>
  )
}
