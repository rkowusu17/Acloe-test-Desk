import 'server-only'
// The only place that talks to the Orders API. It holds the platform key, so it must never be
// imported by browser code ('server-only' makes that a build error).
import { NextResponse } from 'next/server'
import type { OrderDetail, UpstreamOrder, UpstreamOrderDetail, Order } from '@/lib/types'

const TIMEOUT_MS = 8000

function config() {
  const baseUrl = process.env.ORDERS_API_URL
  const key = process.env.ORDERS_API_KEY
  if (!baseUrl || !key) {
    throw new ConfigError('ORDERS_API_URL and ORDERS_API_KEY must be set. Copy .env.example to .env.local.')
  }
  return { baseUrl: baseUrl.replace(/\/$/, ''), key }
}

export class ConfigError extends Error {}

export interface UpstreamResult {
  status: number
  body: unknown
}

/** Calls the Orders API with the key. Throws only when the API cannot be reached at all. */
export async function upstream(path: string, init: RequestInit = {}): Promise<UpstreamResult> {
  const { baseUrl, key } = config()
  const res = await fetch(baseUrl + path, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const text = await res.text()
  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = { code: 'bad_upstream_response' }
  }
  return { status: res.status, body }
}

/** Removes personal data the desk does not need. Tomasz: phone numbers are for the owner and customer care only. */
export function toPublicOrder(o: UpstreamOrderDetail): OrderDetail
export function toPublicOrder(o: UpstreamOrder): Order
export function toPublicOrder(o: UpstreamOrder | UpstreamOrderDetail): Order | OrderDetail {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { phone, ...rest } = o
  return rest
}

/** Strips phone numbers from any error body that carries an order (409 "stale" includes `current`). */
export function sanitiseErrorBody(body: unknown): unknown {
  if (body && typeof body === 'object' && 'current' in body) {
    const b = body as { current?: UpstreamOrderDetail }
    if (b.current) return { ...b, current: toPublicOrder(b.current) }
  }
  return body
}

export function serverNow(): string {
  return new Date().toISOString()
}

/** Turns anything that went wrong reaching the API into a response the desk can explain. */
export function failure(err: unknown): NextResponse {
  if (err instanceof ConfigError) {
    console.error(err.message)
    return NextResponse.json({ code: 'server_misconfigured' }, { status: 500 })
  }
  const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')
  console.error('Orders API unreachable:', err)
  return NextResponse.json({ code: timedOut ? 'upstream_timeout' : 'upstream_unreachable' }, { status: 502 })
}
