// Browser-side calls. They only ever talk to our own /api routes, never to the Orders API directly.
import { toSearchString } from '@/lib/listParams'
import type { ListParams, Order, OrderDetail, OrderResponse, OrdersPage } from '@/lib/types'

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public body: unknown,
  ) {
    super(`${status} ${code}`)
  }
  /** For a 409 "stale", the API includes the order as it is now. */
  get current(): OrderDetail | undefined {
    return (this.body as { current?: OrderDetail } | null)?.current
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...init?.headers } })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new ApiError(0, 'network', null)
  }
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, (body as { code?: string } | null)?.code ?? 'unknown', body)
  return body as T
}

export function fetchOrders(params: ListParams, signal?: AbortSignal) {
  return request<OrdersPage>(`/api/orders${toSearchString(params)}`, { signal })
}

export function fetchOrder(id: string, signal?: AbortSignal) {
  return request<OrderResponse>(`/api/orders/${encodeURIComponent(id)}`, { signal })
}

/** What a scan does: the order with exactly this number, or an ApiError 404. */
export function lookupOrder(number: number) {
  return request<{ order: Order }>(`/api/orders/lookup?number=${number}`)
}

export function fulfilOrder(id: string, version: number) {
  return request<OrderResponse>(`/api/orders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'fulfilled', version }),
  })
}

/** Plain-words message for an error, for people packing orders, not engineers. */
export function describeError(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Something went wrong. Try again.'
  switch (err.code) {
    case 'network':
      return 'Cannot reach the desk. Check the Wi-Fi and try again.'
    case 'upstream_unreachable':
    case 'upstream_timeout':
      return 'The order system is not answering right now. Try again in a moment.'
    case 'server_misconfigured':
      return 'The desk is not set up correctly. Tell the person who installed it.'
  }
  if (err.status === 404) return 'This order does not exist.'
  if (err.status === 429) return 'The order system is busy. Wait a few seconds and try again.'
  if (err.status === 401 || err.status === 403) return 'The desk is not allowed to read orders. Tell the person who installed it.'
  return 'Something went wrong. Try again.'
}
