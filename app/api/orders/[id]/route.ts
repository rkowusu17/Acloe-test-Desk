// GET   /api/orders/:id  one order with its lines, read live (never from the shared copy), cleaned.
// PATCH /api/orders/:id  mark it fulfilled. The desk can only fulfil, and always sends the version
//                        it is showing, so the API refuses if someone changed the order first.
import { NextResponse, type NextRequest } from 'next/server'
import { normaliseOrderDetail } from '@/lib/normalise'
import { failure, isTimeout, sanitiseErrorBody, serverNow, upstream } from '@/lib/server/ordersApi'
import { rememberOrder } from '@/lib/server/orderStore'
import type { OrderDetail, OrderResponse, UpstreamOrderDetail } from '@/lib/types'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

// Only well-formed ids are passed on, so nothing odd can be smuggled into the upstream URL.
const ID_PATTERN = /^ord_\d{1,12}$/

function okOrder(order: OrderDetail, extra: Record<string, unknown> = {}) {
  rememberOrder(order)
  const result: OrderResponse = { order, fetchedAt: serverNow() }
  return NextResponse.json({ ...result, ...extra })
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { id } = await params
  if (!ID_PATTERN.test(id)) return NextResponse.json({ code: 'not_found' }, { status: 404 })
  try {
    const { status, body } = await upstream(`/orders/${id}`)
    if (status !== 200) return NextResponse.json(sanitiseErrorBody(body), { status })
    return okOrder(normaliseOrderDetail(body as UpstreamOrderDetail))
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
    // A 429 means the API did not apply the change, so one wait-and-retry is safe. If the order
    // changed meanwhile, the version check turns the retry into a 409 rather than a double fulfil.
    const { status, body } = await upstream(`/orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'fulfilled', version: input.version }),
      retries429: 1,
    })
    if (status === 200) return okOrder(normaliseOrderDetail(body as UpstreamOrderDetail))
    const clean = sanitiseErrorBody(body) as { current?: OrderDetail }
    if (clean?.current) rememberOrder(clean.current)
    return NextResponse.json(clean, { status })
  } catch (err) {
    if (!isTimeout(err)) return failure(err)
    return resolveUnknownOutcome(id, input.version as number)
  }
}

/**
 * The fulfil timed out: the API may or may not have applied it. Never guess. Read the order again
 * and report what is actually true, so the packer neither packs twice nor leaves it unrecorded.
 */
async function resolveUnknownOutcome(id: string, sentVersion: number) {
  try {
    const { status, body } = await upstream(`/orders/${id}`)
    if (status !== 200) throw new Error(`re-read answered ${status}`)
    const now = normaliseOrderDetail(body as UpstreamOrderDetail)
    if (now.status === 'fulfilled') return okOrder(now, { confirmedAfterTimeout: true })
    rememberOrder(now)
    const code = now.version === sentVersion ? 'not_saved' : 'changed'
    return NextResponse.json({ code, current: now }, { status: code === 'not_saved' ? 503 : 409 })
  } catch (err) {
    console.error('Fulfil outcome unknown for', id, err)
    return NextResponse.json({ code: 'outcome_unknown' }, { status: 504 })
  }
}
