// @vitest-environment node
// Our server routes: they hold the key, strip phone numbers and never let a fulfil through without a version.
import { describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { GET as listOrders } from '@/app/api/orders/route'
import { PATCH as patchOrder } from '@/app/api/orders/[id]/route'
import { orderByNumber, upstreamOrders } from './fixtures'

function mockUpstream(status: number, body: unknown) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('ORDERS_API_URL', 'http://orders.test')
  vi.stubEnv('ORDERS_API_KEY', 'secret-key')
  return fetchMock
}

describe('GET /api/orders', () => {
  it('adds the key on the server, asks for pages of 50 and removes phone numbers', async () => {
    const fetchMock = mockUpstream(200, { orders: upstreamOrders.slice(0, 50), page: 1, pageSize: 50, total: 148 })

    const res = await listOrders(new NextRequest('http://desk.test/api/orders?q=ben&status=bogus&sort=total&dir=asc'))
    const body = await res.json()

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    const sent = new URL(url)
    expect(sent.searchParams.get('pageSize')).toBe('50')
    expect(sent.searchParams.get('q')).toBe('ben')
    expect(sent.searchParams.has('status')).toBe(false) // unknown values are dropped, not forwarded
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer secret-key')

    expect(body.total).toBe(148)
    expect(body.orders).toHaveLength(50)
    expect(body.orders.some((o: object) => 'phone' in o)).toBe(false)
    expect(JSON.stringify(body)).not.toContain('secret-key')
  })

  it('says the system is unreachable instead of crashing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('fetch failed'))))
    vi.stubEnv('ORDERS_API_URL', 'http://orders.test')
    vi.stubEnv('ORDERS_API_KEY', 'secret-key')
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

  it('refuses to fulfil without a version (the upstream would skip its conflict check)', async () => {
    const fetchMock = mockUpstream(200, {})
    const res = await patch({ status: 'fulfilled' })
    expect(res.status).toBe(422)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('only allows fulfilling, not other status changes', async () => {
    const fetchMock = mockUpstream(200, {})
    const res = await patch({ status: 'cancelled', version: 1 })
    expect(res.status).toBe(422)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('passes a 409 conflict through with the current order, minus the phone number', async () => {
    const current = { ...orderByNumber(2273), lines: [], address: null, notes: '', fulfilledAt: null }
    mockUpstream(409, { code: 'stale', current })
    const res = await patch({ status: 'fulfilled', version: 1 })
    const body = await res.json()
    expect(res.status).toBe(409)
    expect(body.code).toBe('stale')
    expect(body.current.number).toBe(2273)
    expect(body.current).not.toHaveProperty('phone')
  })
})
