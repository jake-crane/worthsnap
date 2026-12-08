import { Link } from 'react-router-dom'
import ExampleSnapshots from '../components/ExampleSnapshots'
import { useThemeColor } from '../lib/themeColor'

const focusClass =
  'focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-slate-900'

/** What people see before signing in: what WorthSnap does, with an example. */
export default function Home() {
  useThemeColor('#10b981')

  return (
    <div
      data-page="home" // Colors the background behind it, in index.css.
      className="flex min-h-dvh flex-col bg-emerald-brand text-slate-900"
    >
      {/* iOS 26 colors the status bar from a fixed element at the top. */}
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-10 h-3 bg-emerald-brand" />

      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 pt-4 sm:px-10 lg:pt-8">
        <p className="font-display text-2xl font-bold tracking-tight">WorthSnap</p>
        <Link
          to="/sign-in"
          className={`-mr-3 inline-flex min-h-11 items-center rounded-xl px-3 font-medium underline-offset-4 hover:underline ${focusClass}`}
        >
          Sign in
        </Link>
      </header>

      {/* On phones the example comes straight after the introduction, so it's
          on the first screen. */}
      <main className="mx-auto grid w-full max-w-7xl gap-x-16 gap-y-5 px-5 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-10 sm:pt-8 lg:my-auto lg:grid-cols-2 lg:grid-rows-[1fr_auto_auto_1fr] lg:py-8">
        <div className="lg:row-start-2">
          <h1 className="font-display text-[clamp(2rem,9.5vw,3.5rem)] leading-[0.95] font-extrabold tracking-[-0.03em] text-balance lg:text-[clamp(3.5rem,5.6vw,5.25rem)]">
            Your net worth, one snapshot at a time
          </h1>
          <p className="mt-3 max-w-[34rem] leading-snug text-pretty sm:text-lg lg:mt-6 lg:text-xl">
            List what you own and what you owe. WorthSnap adds it up, and each new snapshot shows
            what changed.
          </p>
          <Link
            to="/sign-in"
            className={`mt-4 inline-flex min-h-12 items-center rounded-xl bg-slate-900 px-6 font-medium text-white hover:bg-slate-700 lg:mt-8 ${focusClass}`}
          >
            Get started
          </Link>
        </div>

        <div className="min-w-0 lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:self-center">
          <ExampleSnapshots />
        </div>

        <p className="max-w-[34rem] text-pretty lg:row-start-3">
          You type in the amounts yourself, so there's no bank to connect. Next time, your list is
          already there and you only enter the new amounts.
        </p>
      </main>
    </div>
  )
}
