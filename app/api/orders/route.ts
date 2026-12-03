// GET /api/orders: the desk's list endpoint. Whitelists the query, always asks for pages of 50,
// adds the key on the server and removes phone numbers before anything reaches the browser.
import { NextResponse, type NextRequest } from 'next/server'
import { parseListParams, PAGE_SIZE } from '@/lib/listParams'
import { failure, sanitiseErrorBody, serverNow, toPublicOrder, upstream } from '@/lib/server/ordersApi'
import type { OrdersPage, UpstreamOrder } from '@/lib/types'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const p = parseListParams(req.nextUrl.searchParams)
  const qs = new URLSearchParams({ sort: p.sort, dir: p.dir, page: String(p.page), pageSize: String(PAGE_SIZE) })
  if (p.q) qs.set('q', p.q)
  if (p.status) qs.set('status', p.status)

  try {
    const { status, body } = await upstream(`/orders?${qs}`)
    if (status !== 200) return NextResponse.json(sanitiseErrorBody(body), { status })

    const data = body as { orders: UpstreamOrder[]; page: number; pageSize: number; total: number }
    const result: OrdersPage = {
      orders: data.orders.map((o) => toPublicOrder(o)),
      page: data.page,
      pageSize: data.pageSize,
      total: data.total,
      fetchedAt: serverNow(),
    }
    return NextResponse.json(result)
  } catch (err) {
    return failure(err)
  }
}
