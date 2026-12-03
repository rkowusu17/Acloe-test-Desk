// Shapes of the Orders API v1 (see docs/desk-api-notes.md) and of what our own /api routes return.

/** Statuses the desk understands. The live API also sends on_hold and part_refunded, which the
 *  notes never mention, and mixed spellings ("Paid", "new "). Anything else becomes "unknown". */
export const ORDER_STATUSES = ['paid', 'new', 'on_hold', 'part_refunded', 'fulfilled', 'cancelled', 'unknown'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const SORT_FIELDS = ['createdAt', 'total', 'customer', 'status'] as const
export type SortField = (typeof SORT_FIELDS)[number]
export type SortDir = 'asc' | 'desc'

export type Channel = 'web' | 'whatsapp' | 'pos'

/** An order as the upstream API sends it. Server-side only. Fields are typed loosely on purpose:
 *  the live API sends totals as text, dates as seconds and names as null. */
export interface UpstreamOrder {
  id: string
  number: number | string
  customerName: string | null
  phone?: string
  status: string
  total: number | string
  itemCount: number
  createdAt: string | number
  channel: Channel
  version: number
}

export interface UpstreamOrderLine {
  name: string
  qty: number | string
  lineTotal: number | string
}

export interface Address {
  line1: string
  area: string
}

export interface UpstreamOrderDetail extends UpstreamOrder {
  currency?: string
  lines: UpstreamOrderLine[]
  address: Address | null
  notes: string | null
  fulfilledAt: string | number | null
}

/** Something we could not read and refused to guess. The desk shows a warning instead of a value. */
export type DataProblem = 'total_unreadable' | 'date_unreadable' | 'status_unknown' | 'line_unreadable'

/** A clean order: what the desk sees. No phone number, consistent types. */
export interface Order {
  id: string
  number: number
  customerName: string | null
  status: OrderStatus
  /** The status exactly as the API sent it, kept only when we did not recognise it. */
  rawStatus?: string
  /** Pounds, or null when the API sent something we could not read. */
  total: number | null
  itemCount: number
  /** ISO 8601, or null when unreadable. */
  createdAt: string | null
  channel: Channel
  version: number
  problems: DataProblem[]
}

export interface OrderLine {
  name: string
  qty: number
  /** Price of the whole line, already multiplied by qty. */
  lineTotal: number | null
}

export interface OrderDetail extends Order {
  lines: OrderLine[]
  address: Address | null
  notes: string
  fulfilledAt: string | null
}

export type StatusCounts = Record<OrderStatus | 'all', number>

export interface OrdersPage {
  orders: Order[]
  page: number
  pageSize: number
  /** Orders matching the search and status. */
  total: number
  /** Orders per status for the current search, for the tabs. */
  counts: StatusCounts
  /** When our server last read the orders, by the server's clock (phone clocks can be wrong). */
  fetchedAt: string
  /** True when the latest refresh failed and these orders are the last good copy. */
  stale: boolean
}

export interface OrderResponse {
  order: OrderDetail
  fetchedAt: string
}

export interface ListParams {
  q: string
  status: OrderStatus | ''
  sort: SortField
  dir: SortDir
  page: number
}
