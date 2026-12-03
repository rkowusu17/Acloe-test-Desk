// Search, filter, sort and paging, now done on our server because the live API's are unreliable.
import { describe, expect, it } from 'vitest'
import { DEFAULT_PARAMS } from '@/lib/listParams'
import { queryOrders } from '@/lib/orderQuery'
import type { Order } from '@/lib/types'
import { cleanOrders } from './fixtures'

const order = (n: number, patch: Partial<Order> = {}): Order => ({
  id: `ord_${n}`,
  number: n,
  customerName: 'Ann Lee',
  status: 'paid',
  total: 10,
  itemCount: 1,
  createdAt: '2026-12-03T09:00:00.000Z',
  channel: 'web',
  version: 1,
  problems: [],
  ...patch,
})

describe('queryOrders', () => {
  it('pages all 148 fixture orders in pages of 50', () => {
    const p3 = queryOrders(cleanOrders, { ...DEFAULT_PARAMS, page: 3 }, 50)
    expect(p3.total).toBe(148)
    expect(p3.orders).toHaveLength(48)
    expect(queryOrders(cleanOrders, { ...DEFAULT_PARAMS, page: 99 }, 50).page).toBe(3) // clamps
  })

  it('sorts totals as numbers, highest first, with unreadable totals last', () => {
    const rows = [order(1, { total: 9.5 }), order(2, { total: null }), order(3, { total: 1233 }), order(4, { total: 70 })]
    const desc = queryOrders(rows, { ...DEFAULT_PARAMS, sort: 'total', dir: 'desc' }, 50).orders.map((o) => o.number)
    const asc = queryOrders(rows, { ...DEFAULT_PARAMS, sort: 'total', dir: 'asc' }, 50).orders.map((o) => o.number)
    expect(desc).toEqual([3, 4, 1, 2])
    expect(asc).toEqual([1, 4, 3, 2])
  })

  it('sorts by date newest first', () => {
    const rows = [
      order(1, { createdAt: '2026-12-03T08:00:00.000Z' }),
      order(2, { createdAt: null }),
      order(3, { createdAt: '2026-12-03T09:30:00.000Z' }),
    ]
    expect(queryOrders(rows, DEFAULT_PARAMS, 50).orders.map((o) => o.number)).toEqual([3, 1, 2])
  })

  it('searches names without caring about case, accents or extra spaces', () => {
    const rows = [order(1, { customerName: 'Renée D’Souza-Hughes' }), order(2, { customerName: null }), order(3)]
    expect(queryOrders(rows, { ...DEFAULT_PARAMS, q: 'renee d' }, 50).orders.map((o) => o.number)).toEqual([1])
  })

  it('shows the exact order first when a number is typed', () => {
    const rows = [order(2293), order(2273), order(12273)]
    const res = queryOrders(rows, { ...DEFAULT_PARAMS, q: '2273' }, 50)
    expect(res.orders.map((o) => o.number)).toEqual([2273, 12273]) // 2293 is not a match at all
  })

  it('counts every status for the tabs, including on hold and part refunded', () => {
    const rows = [order(1), order(2, { status: 'on_hold' }), order(3, { status: 'part_refunded' }), order(4, { status: 'new' })]
    const res = queryOrders(rows, { ...DEFAULT_PARAMS, status: 'on_hold' }, 50)
    expect(res.orders.map((o) => o.number)).toEqual([2])
    expect(res.counts).toMatchObject({ all: 4, paid: 1, on_hold: 1, part_refunded: 1, new: 1 })
  })
})
