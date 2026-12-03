'use client'
import { TAB_LABELS } from '@/lib/orders'
import type { ListParams, OrderStatus, SortDir, SortField, StatusCounts } from '@/lib/types'

// Status options in the order packers need them. "Check status" only appears when the order
// system has actually sent a status the desk does not recognise.
const STATUS_OPTIONS: (OrderStatus | '')[] = ['', 'paid', 'new', 'on_hold', 'part_refunded', 'fulfilled', 'cancelled', 'unknown']

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'createdAt:desc', label: 'Newest first' },
  { value: 'createdAt:asc', label: 'Oldest first' },
  { value: 'total:desc', label: 'Total, highest first' },
  { value: 'total:asc', label: 'Total, lowest first' },
  { value: 'customer:asc', label: 'Customer, A to Z' },
  { value: 'customer:desc', label: 'Customer, Z to A' },
]

interface Props {
  params: ListParams
  /** Orders per status for the current search, shown in the options: "To pack (66)". */
  counts?: StatusCounts
  onChange: (patch: Partial<ListParams>) => void
}

export function OrdersToolbar({ params, counts, onChange }: Props) {
  const sortValue = `${params.sort}:${params.dir}`
  const sortKnown = SORT_OPTIONS.some((o) => o.value === sortValue)

  return (
    <div className="toolbar">
      <div className="field">
        <label htmlFor="status-filter">Show</label>
        <select
          id="status-filter"
          value={params.status}
          onChange={(e) => onChange({ status: e.target.value as OrderStatus | '' })}
        >
          {STATUS_OPTIONS.map((s) => {
            const count = counts ? counts[s || 'all'] : undefined
            if (s === 'unknown' && !count && params.status !== 'unknown') return null
            const label = s ? TAB_LABELS[s] : 'All orders'
            return (
              <option key={s || 'all'} value={s}>
                {count !== undefined ? `${label} (${count})` : label}
              </option>
            )
          })}
        </select>
      </div>
      <div className="field">
        <label htmlFor="sort-by">Sort by</label>
        <select
          id="sort-by"
          value={sortValue}
          onChange={(e) => {
            const [sort, dir] = e.target.value.split(':') as [SortField, SortDir]
            onChange({ sort, dir })
          }}
        >
          {!sortKnown && <option value={sortValue}>Status</option>}
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
