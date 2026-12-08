import { Link, useParams } from 'react-router-dom'
import { useApiData } from '../lib/data'
import { changeColorClass } from '../lib/colors'
import { formatChange, formatCurrency, formatDateTime, formatPercent } from '../lib/format'
import type { SnapshotDetail as SnapshotDetailType } from '../types'

function LineItemRow({ item }: { item: SnapshotDetailType['lineItems'][number] }) {
  return (
    <tr className="border-t border-slate-100">
      <td className="px-2 py-3 first:pl-4 last:pr-4 sm:px-4 font-medium text-slate-900">{item.description}</td>
      <td className="px-2 py-3 first:pl-4 last:pr-4 sm:px-4 text-right text-slate-900">
        {formatCurrency(item.amount)}
      </td>
      <td className={`px-2 py-3 first:pl-4 last:pr-4 sm:px-4 text-right ${changeColorClass(item.change)}`}>
        {formatChange(item.change)}
      </td>
      <td className={`px-2 py-3 first:pl-4 last:pr-4 sm:px-4 text-right ${changeColorClass(item.change)}`}>
        {formatPercent(item.percentChange)}
      </td>
    </tr>
  )
}

export default function SnapshotDetail() {
  const { id } = useParams()
  const { data: snapshot, error } = useApiData<SnapshotDetailType>(`/snapshots/${id}`)

  if (error) return <p className="text-red-600">Failed to load: {error}</p>
  if (!snapshot) return <p className="animate-[appear_200ms_ease-out_500ms_both] text-slate-500">Loading…</p>

  return (
    <div className="space-y-6">
      <div>
        <Link to="/snapshots" className="text-sm text-slate-500 hover:underline">
          ← All snapshots
        </Link>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="text-sm font-medium text-slate-500">
          {formatDateTime(snapshot.snapshotDate)}
        </div>
        <div className="mt-1 text-3xl font-semibold text-slate-900">
          {formatCurrency(snapshot.netWorth)}
        </div>
        {snapshot.netWorthChange !== null && (
          <div className={`mt-1 text-sm ${changeColorClass(snapshot.netWorthChange)}`}>
            {formatChange(snapshot.netWorthChange)} (
            {formatPercent(snapshot.netWorthPercentChange)}) since previous snapshot
          </div>
        )}
        {snapshot.notes && (
          <p className="mt-3 text-sm text-slate-600">{snapshot.notes}</p>
        )}
      </div>

      {snapshot.lineItems.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                <th className="px-2 py-2 whitespace-nowrap first:pl-4 last:pr-4 sm:px-4 font-medium">Description</th>
                <th className="px-2 py-2 whitespace-nowrap first:pl-4 last:pr-4 sm:px-4 text-right font-medium">Amount</th>
                <th className="px-2 py-2 whitespace-nowrap first:pl-4 last:pr-4 sm:px-4 text-right font-medium">Change</th>
                <th className="px-2 py-2 whitespace-nowrap first:pl-4 last:pr-4 sm:px-4 text-right font-medium">% Change</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.lineItems.map((item) => (
                <LineItemRow key={item.description} item={item} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
