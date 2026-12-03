'use client'
// A real <table> on wide screens; on phones the same rows are restyled as cards (see globals.css),
// so there is only one set of markup to keep accessible.
import Link from 'next/link'
import { formatDateTime, formatMoney, NO_NAME } from '@/lib/format'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { ListParams, Order, SortDir, SortField } from '@/lib/types'

interface Props {
  orders: Order[]
  params: ListParams
  onSort: (sort: SortField, dir: SortDir) => void
  caption: string
}

// The first click on a column gives the order most people want: biggest/newest first, names A to Z.
const FIRST_DIR: Record<SortField, SortDir> = { createdAt: 'desc', total: 'desc', customer: 'asc', status: 'asc' }

// Declared outside OrdersTable so React keeps the same button between renders and keyboard focus
// stays on it after sorting.
function SortHeader({
  field,
  children,
  className,
  params,
  onSort,
}: {
  field: SortField
  children: string
  className?: string
  params: ListParams
  onSort: Props['onSort']
}) {
  const active = params.sort === field
  const nextDir: SortDir = active ? (params.dir === 'asc' ? 'desc' : 'asc') : FIRST_DIR[field]
  return (
    <th
      scope="col"
      className={className}
      aria-sort={active ? (params.dir === 'asc' ? 'ascending' : 'descending') : undefined}
    >
      <button type="button" className="sort-btn" onClick={() => onSort(field, nextDir)}>
        {children}
        <span aria-hidden="true" className="sort-btn__icon">
          {active ? (params.dir === 'asc' ? '▲' : '▼') : '↕'}
        </span>
      </button>
    </th>
  )
}

export function OrdersTable({ orders, params, onSort, caption }: Props) {
  const sortProps = { params, onSort }
  return (
    <table className="orders">
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Order</th>
          <SortHeader field="customer" {...sortProps}>
            Customer
          </SortHeader>
          <SortHeader field="total" className="num" {...sortProps}>
            Total
          </SortHeader>
          <th scope="col">Status</th>
          <SortHeader field="createdAt" {...sortProps}>
            Date
          </SortHeader>
        </tr>
      </thead>
      <tbody>
        {orders.map((o) => (
          <tr key={o.id} className={`orders__row orders__row--${o.status}`}>
            <td data-label="Order" className="orders__number">
              <Link href={`/orders/${o.id}`} className="row-link">
                #{o.number}
              </Link>
            </td>
            <td data-label="Customer" className="orders__customer">
              {o.customerName ?? <span className="muted-text">{NO_NAME}</span>}
            </td>
            <td data-label="Total" className={`num ${o.total === null ? 'is-unreadable' : ''}`}>
              {o.total === null && <span aria-hidden="true">⚠ </span>}
              {formatMoney(o.total)}
            </td>
            <td data-label="Status">
              <StatusBadge status={o.status} />
            </td>
            <td data-label="Date" className="orders__date">
              {o.createdAt ? <time dateTime={o.createdAt}>{formatDateTime(o.createdAt)}</time> : formatDateTime(null)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
