import 'server-only'
// One shared, short-lived copy of all of today's orders, used by every packer's desk.
//
// Why: on the live platform the API's sort is unreliable, its search is fuzzy, it refuses bursts of
// requests (429), and new orders arriving mid-paging shift rows between pages. With about 150 orders
// a day, reading every page (3-4 requests), cleaning each page as it arrives, and then searching and
// sorting ourselves is cheap and gives every packer the same, consistent view.
//
// - Shared: six phones refreshing cost the API one load every few seconds, not six.
// - Single-flight: requests arriving during a load wait for that load instead of starting another.
// - Stale-on-error: if a refresh fails we keep serving the last good copy, marked as stale, so the
//   desk can say "may be out of date" rather than showing nothing or pretending it is fresh.
import { normaliseOrder } from '@/lib/normalise'
import type { Order, UpstreamOrder } from '@/lib/types'
import { serverNow, upstream, UpstreamError } from './ordersApi'

const TTL_MS = 5000
const UPSTREAM_PAGE_SIZE = 50 // the API's maximum

export interface Snapshot {
  orders: Order[]
  fetchedAt: string
}

let current: Snapshot | null = null
let loadedAtMs = 0
let inflight: Promise<Snapshot> | null = null

interface UpstreamPage {
  orders: UpstreamOrder[]
  total: number
}

async function fetchPage(page: number): Promise<UpstreamPage> {
  const qs = new URLSearchParams({
    page: String(page),
    pageSize: String(UPSTREAM_PAGE_SIZE),
    sort: 'createdAt',
    dir: 'desc',
  })
  const { status, body } = await upstream(`/orders?${qs}`)
  const data = body as Partial<UpstreamPage> | null
  if (status !== 200 || !data || !Array.isArray(data.orders)) throw new UpstreamError(status, body)
  return { orders: data.orders, total: Number(data.total) || 0 }
}

async function loadAll(): Promise<Snapshot> {
  const byId = new Map<string, Order>()
  // Clean each page the moment it arrives. If an order shows up twice (rows shift as new orders
  // arrive), keep the newest version of it.
  const add = (page: UpstreamPage) => {
    for (const raw of page.orders) {
      const o = normaliseOrder(raw)
      const prev = byId.get(o.id)
      if (!prev || o.version >= prev.version) byId.set(o.id, o)
    }
  }

  const first = await fetchPage(1)
  add(first)
  let total = first.total
  const pages = Math.ceil(total / UPSTREAM_PAGE_SIZE)

  await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) =>
      fetchPage(i + 2).then((p) => {
        add(p)
        total = Math.max(total, p.total)
      }),
    ),
  )

  // Orders that arrived while we were reading push rows onto a page we did not ask for. If we are
  // short, read up to two more pages.
  for (let extra = pages + 1; byId.size < total && extra <= pages + 2; extra++) {
    const p = await fetchPage(extra)
    add(p)
    total = Math.max(total, p.total)
    if (p.orders.length === 0) break
  }
  if (byId.size < total) console.warn(`Order snapshot has ${byId.size} of ${total} orders`)

  return { orders: [...byId.values()], fetchedAt: serverNow() }
}

function refresh(): Promise<Snapshot> {
  inflight ??= loadAll()
    .then((snap) => {
      current = snap
      loadedAtMs = Date.now()
      return snap
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

export async function getSnapshot(opts: { fresh?: boolean } = {}): Promise<{ snap: Snapshot; stale: boolean }> {
  if (!opts.fresh && current && Date.now() - loadedAtMs < TTL_MS) return { snap: current, stale: false }
  try {
    return { snap: await refresh(), stale: false }
  } catch (err) {
    if (current) {
      console.error('Order refresh failed, serving last good copy:', err)
      return { snap: current, stale: true }
    }
    throw err
  }
}

/** Keeps the shared copy in step after we learn something newer (a fulfil, or an order page read). */
export function rememberOrder(o: Order): void {
  if (!current) return
  const i = current.orders.findIndex((x) => x.id === o.id)
  // Only the list fields: details like lines are not kept in the list snapshot.
  const listOrder: Order = {
    id: o.id,
    number: o.number,
    customerName: o.customerName,
    status: o.status,
    ...(o.rawStatus !== undefined ? { rawStatus: o.rawStatus } : {}),
    total: o.total,
    itemCount: o.itemCount,
    createdAt: o.createdAt,
    channel: o.channel,
    version: o.version,
    problems: o.problems.filter((p) => p !== 'line_unreadable'),
  }
  if (i === -1) current.orders = [...current.orders, listOrder]
  else if (current.orders[i].version <= o.version) {
    current.orders = current.orders.map((x, j) => (j === i ? listOrder : x))
  }
}

/** For tests only. */
export function resetOrderStore(): void {
  current = null
  loadedAtMs = 0
  inflight = null
}
