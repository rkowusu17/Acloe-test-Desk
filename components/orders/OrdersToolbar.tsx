'use client'
import { STATUS_LABELS } from '@/lib/orders'
import { ORDER_STATUSES, type ListParams, type OrderStatus, type SortDir, type SortField } from '@/lib/types'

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
  onChange: (patch: Partial<ListParams>) => void
}

export function OrdersToolbar({ params, onChange }: Props) {
  const sortValue = `${params.sort}:${params.dir}`
  const sortKnown = SORT_OPTIONS.some((o) => o.value === sortValue)

  return (
    <div className="toolbar">
      <div className="field">
        <label htmlFor="status-filter">Status</label>
        <select
          id="status-filter"
          value={params.status}
          onChange={(e) => onChange({ status: e.target.value as OrderStatus | '' })}
        >
          <option value="">All orders</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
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
