// Test data comes from docs/orders.json: the same orders the calm server sends, with fixed times.
import data from '../docs/orders.json'
import { normaliseOrder, normaliseOrderDetail } from '@/lib/normalise'
import type { Order, OrderDetail, UpstreamOrder } from '@/lib/types'

export const upstreamOrders = data.orders as UpstreamOrder[]
/** Fixed "now" just after the fixtures' times, so no fixture date counts as in the future. */
export const FIXTURE_NOW = Date.parse('2026-11-12T13:30:00.000Z')
export const cleanOrders: Order[] = upstreamOrders.map((o) => normaliseOrder(o, FIXTURE_NOW))

export function upstreamByNumber(n: number): UpstreamOrder {
  const o = upstreamOrders.find((x) => x.number === n)
  if (!o) throw new Error(`fixture #${n} missing`)
  return o
}

export function firstWithStatus(status: string): UpstreamOrder {
  const o = upstreamOrders.find((x) => x.status === status)
  if (!o) throw new Error(`no ${status} fixture`)
  return o
}

/** A clean detail view built from a fixture (what the desk receives). */
export function detailOf(o: UpstreamOrder, overrides: Partial<OrderDetail> = {}): OrderDetail {
  const detail = normaliseOrderDetail(
    {
      ...o,
      lines: [{ name: 'Sourdough loaf', qty: 1, lineTotal: o.total }],
      address: { line1: '1 Mare Street', area: 'Hackney, London' },
      notes: '',
      fulfilledAt: null,
    },
    FIXTURE_NOW,
  )
  return { ...detail, ...overrides }
}

/** A fake Orders API that serves `orders` in pages of 50, like the real one. */
export function fakeOrdersApi(orders: unknown[], opts: { busyFirst?: number } = {}) {
  let busy = opts.busyFirst ?? 0
  const calls: string[] = []
  const fetchMock = async (input: string | URL | Request) => {
    const url = new URL(String(input))
    calls.push(url.pathname + url.search)
    if (busy > 0) {
      busy--
      return new Response(JSON.stringify({ code: 'slow_down' }), { status: 429, headers: { 'Retry-After': '0' } })
    }
    const page = Number(url.searchParams.get('page') ?? 1)
    const size = Number(url.searchParams.get('pageSize') ?? 20)
    const slice = orders.slice((page - 1) * size, page * size)
    return new Response(JSON.stringify({ orders: slice, page, pageSize: size, total: orders.length }), { status: 200 })
  }
  return { fetchMock, calls }
}
