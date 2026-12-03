// GET /api/orders: the desk's list. Searches, filters, sorts and pages (50 at a time) the shared,
// cleaned snapshot of all orders. No phone numbers ever leave the server.
import { NextResponse, type NextRequest } from 'next/server'
import { parseListParams, PAGE_SIZE } from '@/lib/listParams'
import { queryOrders } from '@/lib/orderQuery'
import { failure, sanitiseErrorBody, UpstreamError } from '@/lib/server/ordersApi'
import { getSnapshot } from '@/lib/server/orderStore'
import type { OrdersPage } from '@/lib/types'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const params = parseListParams(req.nextUrl.searchParams)
  try {
    const { snap, stale } = await getSnapshot()
    const result: OrdersPage = {
      ...queryOrders(snap.orders, params, PAGE_SIZE),
      pageSize: PAGE_SIZE,
      fetchedAt: snap.fetchedAt,
      stale,
    }
    return NextResponse.json(result)
  } catch (err) {
    if (err instanceof UpstreamError) return NextResponse.json(sanitiseErrorBody(err.body), { status: err.status })
    return failure(err)
  }
}
