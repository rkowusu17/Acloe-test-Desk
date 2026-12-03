// GET /api/orders/lookup?number=2273: what a scan does. Finds the order with exactly that number.
// Checks the shared snapshot first (instant); if it is not there - it may have arrived in the last
// few seconds - asks the API directly before saying "No order".
import { NextResponse, type NextRequest } from 'next/server'
import { normaliseOrder } from '@/lib/normalise'
import { findExactNumber, parseOrderNumber } from '@/lib/orders'
import { failure, upstream, UpstreamError } from '@/lib/server/ordersApi'
import { getSnapshot, rememberOrder } from '@/lib/server/orderStore'
import type { UpstreamOrder } from '@/lib/types'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const number = parseOrderNumber(req.nextUrl.searchParams.get('number') ?? '')
  if (number === null) return NextResponse.json({ code: 'invalid_number' }, { status: 422 })

  try {
    const { snap } = await getSnapshot()
    const known = findExactNumber(snap.orders, number)
    if (known) return NextResponse.json({ order: known })

    const { status, body } = await upstream(`/orders?q=${number}&pageSize=50`)
    if (status !== 200) return NextResponse.json({ code: 'lookup_failed' }, { status: status === 429 ? 429 : 502 })
    const found = ((body as { orders?: UpstreamOrder[] })?.orders ?? []).map((o) => normaliseOrder(o))
    const match = findExactNumber(found, number)
    if (!match) return NextResponse.json({ code: 'not_found', number }, { status: 404 })
    rememberOrder(match)
    return NextResponse.json({ order: match })
  } catch (err) {
    if (err instanceof UpstreamError) return NextResponse.json({ code: 'lookup_failed' }, { status: 502 })
    return failure(err)
  }
}
