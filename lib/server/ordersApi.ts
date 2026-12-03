import 'server-only'
// The only place that talks to the Orders API. It holds the platform key, so it must never be
// imported by browser code ('server-only' makes that a build error).
import { NextResponse } from 'next/server'
import { normaliseOrderDetail } from '@/lib/normalise'
import type { UpstreamOrderDetail } from '@/lib/types'

const TIMEOUT_MS = 8000
/** The live API asks for 3 seconds when it is busy. We wait up to this long, never more. */
const MAX_RETRY_WAIT_MS = 3500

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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function retryAfterMs(res: Response): number {
  const s = Number(res.headers.get('retry-after'))
  return Number.isFinite(s) && s > 0 ? Math.min(s * 1000, MAX_RETRY_WAIT_MS) : 1000
}

interface UpstreamOptions extends RequestInit {
  /** How many times to wait and retry after a 429. A 429 means the request was NOT applied, so
   *  retrying is safe even for a PATCH. */
  retries429?: number
}

/** Calls the Orders API with the key. Throws only when the API cannot be reached at all. */
export async function upstream(path: string, { retries429 = 2, ...init }: UpstreamOptions = {}): Promise<UpstreamResult> {
  const { baseUrl, key } = config()
  for (let attempt = 0; ; attempt++) {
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
    if (res.status === 429 && attempt < retries429) {
      await res.body?.cancel()
      await sleep(retryAfterMs(res))
      continue
    }
    const text = await res.text()
    let body: unknown = null
    try {
      body = text ? JSON.parse(text) : null
    } catch {
      body = { code: 'bad_upstream_response' }
    }
    return { status: res.status, body }
  }
}

/** Error bodies that carry an order (a 409 "stale" includes `current`) are cleaned like any order. */
export function sanitiseErrorBody(body: unknown): unknown {
  if (body && typeof body === 'object' && 'current' in body) {
    const b = body as { current?: UpstreamOrderDetail }
    if (b.current) return { ...b, current: normaliseOrderDetail(b.current) }
  }
  return body
}

export function serverNow(): string {
  return new Date().toISOString()
}

export function isTimeout(err: unknown): boolean {
  return err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')
}

/** Turns anything that went wrong reaching the API into a response the desk can explain. */
export function failure(err: unknown): NextResponse {
  if (err instanceof ConfigError) {
    console.error(err.message)
    return NextResponse.json({ code: 'server_misconfigured' }, { status: 500 })
  }
  console.error('Orders API unreachable:', err)
  return NextResponse.json({ code: isTimeout(err) ? 'upstream_timeout' : 'upstream_unreachable' }, { status: 502 })
}

/** Raised when the API answered, but not with a usable list. */
export class UpstreamError extends Error {
  constructor(
    public status: number,
    public body: unknown,
  ) {
    super(`Orders API answered ${status}`)
  }
}
