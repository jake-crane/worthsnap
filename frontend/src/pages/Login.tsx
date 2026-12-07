import { useEffect, useState, type ReactNode } from 'react'
import { lastSignedOut } from '../lib/auth'
import { formatDateTime } from '../lib/format'

const reasons: Record<string, string> = {
  'no-cookie': "this device didn't send its sign-in cookie",
  'unknown-session': 'the server no longer had your session',
  'not-signed-in': "the server's session wasn't signed in",
}

const providers: { id: string; name: string; logo: ReactNode }[] = [
  {
    id: 'google',
    name: 'Google',
    logo: (
      <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
    ),
  },
  {
    id: 'github',
    name: 'GitHub',
    logo: (
      <svg viewBox="0 0 16 16" className="size-5" fill="currentColor" aria-hidden="true">
        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
      </svg>
    ),
  },
]

type Point = [x: number, y: number]

// The line from the app icon, in percent of the space it fills. The first
// point is off the left edge.
const widePoints: Point[] = [[-2, 88], [10, 78], [36, 54], [56, 62], [88, 24]]
const narrowPoints: Point[] = [[-4, 94], [10, 82], [36, 48], [56, 60], [88, 12]]

/** The icon's line, stretched to fill its container, with white below it. */
function WorthLine({ points, className }: { points: Point[]; className: string }) {
  const line = points.map((p) => p.join(',')).join(' ')
  const [endX, endY] = points[points.length - 1]
  // Stretching would squash circles. A zero-length stroke with round caps
  // stays round, because its width doesn't scale.
  const dot = (x: number, y: number) => `M${x} ${y}h0.001`
  const svgProps = {
    viewBox: '0 0 100 100',
    preserveAspectRatio: 'none',
    className: 'absolute inset-0 h-full w-full',
  }
  return (
    <div aria-hidden="true" className={`pointer-events-none overflow-hidden ${className}`}>
      <svg {...svgProps}>
        <polygon points={`${line} 101,${endY} 101,101 -2,101`} className="fill-white" />
      </svg>
      <svg
        {...svgProps}
        className={`${svgProps.className} stroke-slate-900 motion-safe:animate-[draw-line_900ms_cubic-bezier(0.65,0,0.35,1)_both]`}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline
          points={line}
          vectorEffect="non-scaling-stroke"
          className="[stroke-width:8px] xl:[stroke-width:12px]"
        />
        <path
          d={dot(endX, endY)}
          vectorEffect="non-scaling-stroke"
          className="[stroke-width:26px] xl:[stroke-width:40px]"
        />
      </svg>
    </div>
  )
}

/** Colors the browser's own bar to match the page while it's showing. */
function useThemeColor(color: string) {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) return
    const before = meta.content
    meta.content = color
    return () => {
      meta.content = before
    }
  }, [color])
}

export default function Login() {
  // Helps track down unexpected sign-outs. Only set when the server signed
  // out an account this device had been using.
  const signedOut = lastSignedOut()

  // The server can take several seconds to wake up and answer, so say that
  // the tap worked.
  const [opening, setOpening] = useState<string | null>(null)
  useEffect(() => {
    // Coming back with the Back button can restore the page as it was left.
    const reset = () => setOpening(null)
    window.addEventListener('pageshow', reset)
    return () => window.removeEventListener('pageshow', reset)
  }, [])

  useThemeColor('#10b981')

  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-white text-slate-900 xl:min-h-[max(100dvh,45rem)] xl:justify-between xl:bg-emerald-brand">
      {/* iOS 26 colors the status bar from a fixed element at the top. */}
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-10 h-3 bg-emerald-brand" />
      <WorthLine points={widePoints} className="absolute inset-0 -z-10 hidden xl:block" />

      <header className="flex grow flex-col bg-emerald-brand px-6 pt-8 sm:px-10 xl:grow-0 xl:bg-transparent xl:px-16 xl:pt-12">
        <p className="font-display text-2xl font-bold tracking-tight">WorthSnap</p>
        {/* Lines get shorter going down, out of the way of the rising line. */}
        <h1 className="mt-auto pt-10 font-display text-[clamp(2.25rem,min(12.5vw,9vh),5.5rem)] leading-[0.95] font-extrabold tracking-[-0.03em] xl:mt-0 xl:pt-[7vh] xl:text-[clamp(4rem,7vw,8rem)]">
          <span className="block">Your net worth, </span>
          <span className="block">one snapshot </span>
          <span className="block">at a time</span>
        </h1>
      </header>

      <WorthLine
        points={narrowPoints}
        className="relative h-[clamp(6rem,22vh,13rem)] shrink-0 bg-emerald-brand xl:hidden"
      />

      <main className="w-full max-w-md px-6 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-10 xl:w-[26rem] xl:self-end xl:pt-0 xl:pr-16 xl:pb-[max(3rem,calc(20vh-7rem))] xl:pl-0">
        <h2 className="mb-4 font-display text-2xl font-bold tracking-tight">Sign in</h2>
        {signedOut && (
          <p className="mb-5 text-sm text-slate-600">
            You were signed out {formatDateTime(signedOut.at)} because{' '}
            {(signedOut.reason && reasons[signedOut.reason]) ?? 'the server said so'}.
          </p>
        )}
        <div className="space-y-3">
          {providers.map((p) => (
            <a
              key={p.id}
              href={`/oauth2/authorization/${p.id}`}
              onClick={(e) => {
                // Opening in a new tab leaves this page where it is.
                if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) setOpening(p.id)
              }}
              className="flex min-h-13 items-center gap-3 rounded-xl bg-slate-900 px-5 font-medium text-white hover:bg-slate-700 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-emerald-600"
            >
              {p.logo}
              {opening === p.id ? `Opening ${p.name}…` : `Continue with ${p.name}`}
            </a>
          ))}
        </div>
        <p className="mt-4 text-sm text-slate-600">
          New here? Continuing creates your account.
        </p>
        <p role="status" className="sr-only">
          {opening && `Opening ${providers.find((p) => p.id === opening)?.name}…`}
        </p>
      </main>
    </div>
  )
}
