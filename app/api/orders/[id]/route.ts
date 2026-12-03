// GET  /api/orders/:id  one order with its lines (no phone number)
// PATCH /api/orders/:id  mark it fulfilled. The desk can only fulfil, and always sends the version
//                        it last saw, so the API can refuse if someone else changed the order first.
import { NextResponse, type NextRequest } from 'next/server'
import { failure, sanitiseErrorBody, serverNow, toPublicOrder, upstream } from '@/lib/server/ordersApi'
import type { OrderResponse, UpstreamOrderDetail } from '@/lib/types'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

// Only well-formed ids are passed on, so nothing odd can be smuggled into the upstream URL.
const ID_PATTERN = /^ord_\d{1,12}$/

function okOrder(body: unknown, status = 200) {
  const result: OrderResponse = { order: toPublicOrder(body as UpstreamOrderDetail), fetchedAt: serverNow() }
  return NextResponse.json(result, { status })
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { id } = await params
  if (!ID_PATTERN.test(id)) return NextResponse.json({ code: 'not_found' }, { status: 404 })
  try {
    const { status, body } = await upstream(`/orders/${id}`)
    if (status !== 200) return NextResponse.json(sanitiseErrorBody(body), { status })
    return okOrder(body)
  } catch (err) {
    return failure(err)
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params
  if (!ID_PATTERN.test(id)) return NextResponse.json({ code: 'not_found' }, { status: 404 })

  let input: { status?: unknown; version?: unknown }
  try {
    input = await req.json()
  } catch {
    return NextResponse.json({ code: 'invalid_body' }, { status: 422 })
  }
  // The upstream accepts a PATCH with no version and skips its conflict check. We never allow that.
  if (input.status !== 'fulfilled' || !Number.isInteger(input.version)) {
    return NextResponse.json({ code: 'invalid_body' }, { status: 422 })
  }

  try {
    const { status, body } = await upstream(`/orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'fulfilled', version: input.version }),
    })
    if (status !== 200) return NextResponse.json(sanitiseErrorBody(body), { status })
    return okOrder(body)
  } catch (err) {
    return failure(err)
  }
}
