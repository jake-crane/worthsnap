import { useState } from 'react'
import { changeColorClass } from '../lib/colors'
import { formatChange, formatCurrency } from '../lib/format'

// Made-up numbers. Each row has one amount per month; debts are negative, as
// they are in real snapshots.
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
const items: { description: string; amounts: number[] }[] = [
  { description: 'Checking', amounts: [2900, 3400, 4100, 2600, 3650, 4200] },
  { description: '401(k)', amounts: [52300, 54100, 56800, 55900, 58900, 61800] },
  { description: 'Car', amounts: [14000, 13500, 13000, 12500, 12000, 11500] },
  { description: 'Student loan', amounts: [-21400, -20800, -20200, -19600, -19000, -18400] },
  { description: 'Credit card', amounts: [-1600, -1100, -700, -1900, -900, -1350] },
]
const totals = months.map((_, m) => items.reduce((sum, item) => sum + item.amounts[m], 0))

// Where each snapshot sits on the chart, in percent. Months are equal-width
// columns, so the points line up with the buttons below them.
const low = Math.min(...totals)
const high = Math.max(...totals)
const points = totals.map((total, m) => ({
  x: ((m + 0.5) / months.length) * 100,
  y: 84 - ((total - low) / (high - low)) * 68,
}))

function changeSince(amounts: number[], month: number): number | null {
  return month === 0 ? null : amounts[month] - amounts[month - 1]
}

/** An example for people who haven't signed in: pick a month, see its snapshot. */
export default function ExampleSnapshots() {
  const [month, setMonth] = useState(months.length - 1)
  const change = changeSince(totals, month)

  return (
    <section
      aria-label="Example with made-up numbers"
      className="rounded-2xl bg-white p-4 text-slate-900 sm:p-6"
    >
      <div className="flex items-start justify-between gap-4" aria-live="polite">
        <div>
          <p className="text-sm text-slate-600">Net worth, {months[month]} 1</p>
          <p className="font-display text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
            {formatCurrency(totals[month])}
          </p>
          <p className={`text-sm ${change === null ? 'text-slate-600' : 'text-emerald-700'}`}>
            {change === null ? (
              'First snapshot'
            ) : (
              <span className={change < 0 ? 'text-rose-600' : undefined}>
                {formatChange(change)} since {months[month - 1]}
              </span>
            )}
          </p>
        </div>
        <p className="text-sm text-slate-600">Example</p>
      </div>

      <div className="relative mt-1 h-20 sm:h-32" aria-hidden="true">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible stroke-slate-900"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline
            points={points.map((p) => `${p.x},${p.y}`).join(' ')}
            vectorEffect="non-scaling-stroke"
            strokeWidth={5}
          />
        </svg>
        {points.map((p, m) => (
          <span
            key={months[m]}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-slate-900 ${
              m === month ? 'size-6 border-[5px] bg-emerald-brand' : 'size-3.5 bg-slate-900'
            }`}
          />
        ))}
      </div>

      <div role="group" aria-label="Choose a snapshot" className="grid grid-cols-6">
        {months.map((name, m) => (
          <button
            key={name}
            type="button"
            aria-pressed={m === month}
            onClick={() => setMonth(m)}
            className="group flex min-h-11 items-center justify-center text-sm font-medium focus-visible:outline-none"
          >
            <span className="rounded-md px-2.5 py-1 text-slate-600 group-hover:bg-slate-100 group-focus-visible:outline-3 group-focus-visible:outline-emerald-600 group-aria-pressed:bg-slate-900 group-aria-pressed:text-white">
              {name}
            </span>
          </button>
        ))}
      </div>

      <table className="mt-1 w-full text-sm tabular-nums">
        <thead className="sr-only">
          <tr>
            <th>Description</th>
            <th>Amount</th>
            <th>Change</th>
          </tr>
        </thead>
        <tbody>
          {items.map(({ description, amounts }) => {
            const itemChange = changeSince(amounts, month)
            return (
              <tr key={description} className="border-t border-slate-200">
                <td className="py-1.5 font-medium sm:py-2.5">{description}</td>
                <td className="py-1.5 text-right sm:py-2.5">{formatCurrency(amounts[month])}</td>
                <td
                  className={`w-20 py-1.5 text-right sm:w-28 sm:py-2.5 ${changeColorClass(itemChange)}`}
                >
                  {formatChange(itemChange)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
