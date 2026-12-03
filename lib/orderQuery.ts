// Search, filter, sort and page a set of clean orders. This used to be the API's job, but on the
// live platform its sort is unreliable and its search is fuzzy, so our server does it on a full,
// consistent snapshot. Pure function: easy to test, no network.
import { ORDER_STATUSES, type ListParams, type Order, type OrderStatus, type StatusCounts } from './types'

const STATUS_ORDER: Record<OrderStatus, number> = Object.fromEntries(ORDER_STATUSES.map((s, i) => [s, i])) as Record<
  OrderStatus,
  number
>

/** Lowercase, no accents, single spaces: "  Renée  D’Souza " matches "renee d'souza". */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[’‘]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function matches(o: Order, q: string): boolean {
  if (!q) return true
  const digits = q.replace(/^#/, '')
  if (/^\d+$/.test(digits)) return String(o.number).includes(digits)
  return o.customerName !== null && fold(o.customerName).includes(fold(q))
}

// Missing values (unreadable total or date, no name) always go to the end, whichever direction.
function compare(a: Order, b: Order, p: ListParams): number {
  const dir = p.dir === 'asc' ? 1 : -1
  const nullsLast = (x: unknown, y: unknown) => (x === null ? 1 : 0) - (y === null ? 1 : 0)
  let c = 0
  switch (p.sort) {
    case 'total':
      c = nullsLast(a.total, b.total) || dir * ((a.total ?? 0) - (b.total ?? 0))
      break
    case 'createdAt':
      c =
        nullsLast(a.createdAt, b.createdAt) ||
        dir * (Date.parse(a.createdAt ?? '') - Date.parse(b.createdAt ?? '') || 0)
      break
    case 'customer':
      c =
        nullsLast(a.customerName, b.customerName) ||
        dir * (a.customerName ?? '').localeCompare(b.customerName ?? '', 'en-GB', { sensitivity: 'base' })
      break
    case 'status':
      c = dir * (STATUS_ORDER[a.status] - STATUS_ORDER[b.status])
      break
  }
  // Ties broken by order number (newest first) so the order is stable between refreshes.
  return c || b.number - a.number
}

function emptyCounts(): StatusCounts {
  return Object.fromEntries([['all', 0], ...ORDER_STATUSES.map((s) => [s, 0])]) as StatusCounts
}

export function queryOrders(all: Order[], p: ListParams, pageSize: number) {
  const searched = all.filter((o) => matches(o, p.q))

  const counts = emptyCounts()
  for (const o of searched) {
    counts.all++
    counts[o.status]++
  }

  const filtered = p.status ? searched.filter((o) => o.status === p.status) : searched
  const q = p.q.replace(/^#/, '')
  const exact = /^\d+$/.test(q) ? Number(q) : null
  const sorted = [...filtered].sort((a, b) => {
    // A typed or scanned number shows the exact order first.
    if (exact !== null && (a.number === exact) !== (b.number === exact)) return a.number === exact ? -1 : 1
    return compare(a, b, p)
  })

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const page = Math.min(p.page, pages)
  return {
    orders: sorted.slice((page - 1) * pageSize, page * pageSize),
    page,
    total: sorted.length,
    counts,
  }
}
