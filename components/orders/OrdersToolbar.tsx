'use client'
import type { ListParams, SortDir, SortField } from '@/lib/types'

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
