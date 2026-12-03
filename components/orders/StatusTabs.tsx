'use client'
// Status filter as a row of tabs with counts, so packers see at a glance how many are waiting.
// They are toggle buttons (aria-pressed), not ARIA tabs: they filter one list rather than switch panels.
import { TAB_LABELS } from '@/lib/orders'
import type { OrderStatus, StatusCounts } from '@/lib/types'

const TABS: (OrderStatus | '')[] = ['', 'paid', 'new', 'on_hold', 'part_refunded', 'fulfilled', 'cancelled', 'unknown']

interface Props {
  value: OrderStatus | ''
  counts?: StatusCounts
  onChange: (status: OrderStatus | '') => void
}

export function StatusTabs({ value, counts, onChange }: Props) {
  return (
    <div className="tabs" role="group" aria-label="Show orders by status">
      {TABS.map((s) => {
        const count = counts ? counts[s || 'all'] : undefined
        // "Check status" only appears when the system actually sent something unrecognised.
        if (s === 'unknown' && !count && value !== 'unknown') return null
        const label = s ? TAB_LABELS[s] : 'All'
        return (
          <button
            key={s || 'all'}
            type="button"
            className={`tab ${s ? `tab--${s}` : ''}`}
            aria-pressed={value === s}
            onClick={() => onChange(s)}
          >
            {label}
            {count !== undefined && <span className="tab__count">{count}</span>}
          </button>
        )
      })}
    </div>
  )
}
