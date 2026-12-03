// @vitest-environment node
// Our server routes: they hold the key, strip phone numbers, survive a busy API, and never let a
// fulfil through without a version.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { GET as listOrders } from '@/app/api/orders/route'
import { PATCH as patchOrder } from '@/app/api/orders/[id]/route'
import { resetOrderStore } from '@/lib/server/orderStore'
import { fakeOrdersApi, upstreamByNumber, upstreamOrders } from './fixtures'

beforeEach(() => {
  resetOrderStore()
  vi.stubEnv('ORDERS_API_URL', 'http://orders.test')
  vi.stubEnv('ORDERS_API_KEY', 'secret-key')
})

describe('GET /api/orders', () => {
  it('reads every page with the key, cleans the orders and removes phone numbers', async () => {
    const messy = upstreamOrders.map((o, i) =>
      i === 0 ? { ...o, status: 'Paid ', total: '1,233.00', createdAt: 1796281847 } : o,
    )
    const api = fakeOrdersApi(messy)
    const fetchSpy = vi.fn(api.fetchMock)
    vi.stubGlobal('fetch', fetchSpy)

    const res = await listOrders(new NextRequest('http://desk.test/api/orders?sort=total&dir=desc'))
    const body = await res.json()

    expect(api.calls.filter((c) => c.startsWith('/orders?'))).toHaveLength(3) // 148 orders = 3 pages of 50
    const init = (fetchSpy.mock.calls[0] as unknown[])[1] as RequestInit
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer secret-key')

    expect(body.total).toBe(148)
    expect(body.orders).toHaveLength(50)
    // Sorted by total as numbers, highest first, including the one that arrived as text.
    const totals = body.orders.map((o: { total: number }) => o.total)
    expect(totals[0]).toBe(1401.99)
    expect(totals).toEqual([...totals].sort((a, b) => b - a))
    const fixed = body.orders.find((o: { id: string }) => o.id === messy[0].id)
    expect(fixed).toMatchObject({ status: 'paid', total: 1233 })
    expect(JSON.stringify(body)).not.toMatch(/phone|secret-key/)
  })

  it('waits and retries when the API says it is busy (429), and shares one load between packers', async () => {
    const api = fakeOrdersApi(upstreamOrders, { busyFirst: 2 })
    vi.stubGlobal('fetch', vi.fn(api.fetchMock))

    // Six packers open the desk at once.
    const responses = await Promise.all(
      Array.from({ length: 6 }, () => listOrders(new NextRequest('http://desk.test/api/orders'))),
    )

    expect(responses.every((r) => r.status === 200)).toBe(true)
    // One shared load: 2 refused attempts + 3 pages, not 6 x 3.
    expect(api.calls).toHaveLength(5)
  })

  it('keeps serving the last good copy, marked stale, when a refresh fails', async () => {
    const api = fakeOrdersApi(upstreamOrders)
    vi.stubGlobal('fetch', vi.fn(api.fetchMock))
    await listOrders(new NextRequest('http://desk.test/api/orders'))

    vi.useFakeTimers({ now: Date.now() + 10_000, toFake: ['Date'] })
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('fetch failed'))))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await listOrders(new NextRequest('http://desk.test/api/orders'))
    vi.useRealTimers()

    const body = await res.json()
    expect(res.status).toBe(200)
    expect(body.stale).toBe(true)
    expect(body.total).toBe(148)
  })

  it('says the system is unreachable when there is no copy at all', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('fetch failed'))))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await listOrders(new NextRequest('http://desk.test/api/orders'))
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ code: 'upstream_unreachable' })
  })
})

describe('PATCH /api/orders/:id', () => {
  const ctx = { params: Promise.resolve({ id: 'ord_2273' }) }
  const patch = (body: unknown) =>
    patchOrder(new NextRequest('http://desk.test/api/orders/ord_2273', { method: 'PATCH', body: JSON.stringify(body) }), ctx)
  const detail = (patch: object = {}) => ({
    ...upstreamByNumber(2273),
    lines: [],
    address: null,
    notes: '',
    fulfilledAt: null,
    ...patch,
  })

  it('refuses to fulfil without a version (the upstream would skip its conflict check)', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    expect((await patch({ status: 'fulfilled' })).status).toBe(422)
    expect((await patch({ status: 'cancelled', version: 1 })).status).toBe(422)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('passes a 409 conflict through with the current order, cleaned and without the phone', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ code: 'stale', current: detail({ status: 'Fulfilled' }) }), { status: 409 })),
    )
    const res = await patch({ status: 'fulfilled', version: 1 })
    const body = await res.json()
    expect(res.status).toBe(409)
    expect(body.current).toMatchObject({ number: 2273, status: 'fulfilled' })
    expect(body.current).not.toHaveProperty('phone')
  })

  it('when the fulfil times out, re-reads the order and reports what is true', async () => {
    const timeout = Object.assign(new Error('timed out'), { name: 'TimeoutError' })
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(timeout) // the PATCH: no answer
      .mockResolvedValueOnce(new Response(JSON.stringify(detail({ status: 'fulfilled', version: 2 })), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const res = await patch({ status: 'fulfilled', version: 1 })
    const body = await res.json()
    expect(res.status).toBe(200) // it did go through: tell the packer it is done, not "failed"
    expect(body.confirmedAfterTimeout).toBe(true)
    expect(body.order.status).toBe('fulfilled')
  })
})
