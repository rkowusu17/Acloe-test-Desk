import { STATUS_LABELS } from '@/lib/orders'
import type { OrderStatus } from '@/lib/types'

// Each status has its own symbol and words as well as a colour, so it reads correctly for
// colour-blind packers (Joe) and from across the room.
const SYMBOLS: Record<OrderStatus, string> = {
  paid: '£',
  new: '○',
  on_hold: '❚❚',
  part_refunded: '↺',
  fulfilled: '✓',
  cancelled: '✕',
  unknown: '?',
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`badge badge--${status}`}>
      <span aria-hidden="true" className="badge__symbol">
        {SYMBOLS[status]}
      </span>
      {STATUS_LABELS[status]}
    </span>
  )
}
