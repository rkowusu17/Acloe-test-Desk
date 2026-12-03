// Shapes of the Orders API v1 (see docs/desk-api-notes.md) and of what our own /api routes return.

export const ORDER_STATUSES = ['new', 'paid', 'fulfilled', 'cancelled'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const SORT_FIELDS = ['createdAt', 'total', 'customer', 'status'] as const
export type SortField = (typeof SORT_FIELDS)[number]
export type SortDir = 'asc' | 'desc'

export type Channel = 'web' | 'whatsapp' | 'pos'

/** An order exactly as the upstream API sends it. Server-side only: it contains the customer's phone. */
export interface UpstreamOrder {
  id: string
  number: number
  customerName: string
  phone: string
  status: OrderStatus
  total: number
  itemCount: number
  createdAt: string
  channel: Channel
  version: number
}

export interface OrderLine {
  name: string
  qty: number
  /** Price of the whole line, already multiplied by qty. */
  lineTotal: number
}

export interface Address {
  line1: string
  area: string
}

export interface UpstreamOrderDetail extends UpstreamOrder {
  currency?: string
  lines: OrderLine[]
  address: Address | null
  notes: string
  fulfilledAt: string | null
}

/** What the desk is allowed to see: the phone number never leaves our server. */
export type Order = Omit<UpstreamOrder, 'phone'>
export type OrderDetail = Omit<UpstreamOrderDetail, 'phone'>

export interface OrdersPage {
  orders: Order[]
  page: number
  pageSize: number
  total: number
  /** When our server fetched this, by the server's clock (packers' phone clocks can be wrong). */
  fetchedAt: string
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
