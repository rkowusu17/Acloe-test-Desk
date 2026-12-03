// Test data comes from docs/orders.json: the same orders the calm server sends, with fixed times.
import data from '../docs/orders.json'
import type { OrderDetail, UpstreamOrder } from '@/lib/types'

export const upstreamOrders = data.orders as UpstreamOrder[]

export function orderByNumber(n: number): UpstreamOrder {
  const o = upstreamOrders.find((x) => x.number === n)
  if (!o) throw new Error(`fixture #${n} missing`)
  return o
}

export function firstWithStatus(status: UpstreamOrder['status']): UpstreamOrder {
  const o = upstreamOrders.find((x) => x.status === status)
  if (!o) throw new Error(`no ${status} fixture`)
  return o
}

/** A detail view built from a fixture, without the phone (what the desk receives). */
export function detailOf(o: UpstreamOrder, overrides: Partial<OrderDetail> = {}): OrderDetail {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { phone, ...rest } = o
  return {
    ...rest,
    lines: [{ name: 'Sourdough loaf', qty: 1, lineTotal: o.total }],
    address: { line1: '1 Mare Street', area: 'Hackney, London' },
    notes: '',
    fulfilledAt: null,
    ...overrides,
  }
}
