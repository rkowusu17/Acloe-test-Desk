// Turns whatever the Orders API sends into one clean shape, one order at a time, as each page
// arrives. Rule: fix what has one obvious meaning ("Paid" is paid, "1,233.00" is 1233), and flag
// what does not, rather than guess. A guessed total or status is worse than a visible warning.
import { ORDER_STATUSES } from './types'
import type {
  DataProblem,
  Order,
  OrderDetail,
  OrderLine,
  OrderStatus,
  UpstreamOrder,
  UpstreamOrderDetail,
} from './types'

const KNOWN = new Set<string>(ORDER_STATUSES.filter((s) => s !== 'unknown'))

/** "Paid", " paid ", "PAID" -> "paid". "On hold" / "on-hold" -> "on_hold". Unrecognised -> "unknown". */
export function normaliseStatus(raw: unknown): { status: OrderStatus; rawStatus?: string } {
  const key = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
  if (KNOWN.has(key)) return { status: key as OrderStatus }
  return { status: 'unknown', rawStatus: String(raw ?? '') }
}

/** 88, "88.00", "1,233.00", "£1,233.00" -> pounds rounded to pence. Anything else -> null. */
export function normaliseMoney(raw: unknown): number | null {
  let n: number
  if (typeof raw === 'number') n = raw
  else if (typeof raw === 'string' && /^\s*£?\s*-?[\d,]*\.?\d+\s*$/.test(raw)) n = Number(raw.replace(/[£,\s]/g, ''))
  else return null
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null
}

// Anything before 2000 or more than a day in the future is not a real order time.
const MIN_MS = Date.UTC(2000, 0, 1)
const MAX_AHEAD_MS = 24 * 60 * 60 * 1000

/** ISO strings, Unix seconds (1796289047) and Unix milliseconds -> ISO string, or null. */
export function normaliseDate(raw: unknown, now = Date.now()): string | null {
  let ms: number
  if (typeof raw === 'number') ms = raw < 1e12 ? raw * 1000 : raw
  else if (typeof raw === 'string' && /^\d{9,13}$/.test(raw.trim())) {
    const n = Number(raw.trim())
    ms = n < 1e12 ? n * 1000 : n
  } else if (typeof raw === 'string') ms = Date.parse(raw)
  else return null
  if (!Number.isFinite(ms) || ms < MIN_MS || ms > now + MAX_AHEAD_MS) return null
  return new Date(ms).toISOString()
}

/** Trims and collapses spaces. Empty or missing -> null (the desk shows "No name given"). */
export function normaliseName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const s = raw.replace(/\s+/g, ' ').trim()
  return s.length ? s.slice(0, 200) : null
}

function toInt(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? ''), 10)
  return Number.isFinite(n) ? n : 0
}

/** One clean order without the phone number. Used for list rows. */
export function normaliseOrder(o: UpstreamOrder, now = Date.now()): Order {
  const problems: DataProblem[] = []
  const { status, rawStatus } = normaliseStatus(o.status)
  if (status === 'unknown') problems.push('status_unknown')
  const total = normaliseMoney(o.total)
  if (total === null) problems.push('total_unreadable')
  const createdAt = normaliseDate(o.createdAt, now)
  if (createdAt === null) problems.push('date_unreadable')

  return {
    id: String(o.id),
    number: toInt(o.number),
    customerName: normaliseName(o.customerName),
    status,
    ...(rawStatus !== undefined ? { rawStatus } : {}),
    total,
    itemCount: toInt(o.itemCount),
    createdAt,
    channel: o.channel,
    version: toInt(o.version),
    problems,
  }
}

/** One clean order with its lines. Used for the order page and after a fulfil. */
export function normaliseOrderDetail(o: UpstreamOrderDetail, now = Date.now()): OrderDetail {
  const base = normaliseOrder(o, now)
  const lines: OrderLine[] = (Array.isArray(o.lines) ? o.lines : []).map((l) => ({
    name: normaliseName(l?.name) ?? 'Unnamed item',
    qty: toInt(l?.qty),
    lineTotal: normaliseMoney(l?.lineTotal),
  }))
  if (lines.some((l) => l.lineTotal === null || l.qty <= 0)) base.problems.push('line_unreadable')
  return {
    ...base,
    lines,
    address: o.address && (o.address.line1 || o.address.area) ? o.address : null,
    notes: typeof o.notes === 'string' ? o.notes : '',
    fulfilledAt: o.fulfilledAt == null ? null : normaliseDate(o.fulfilledAt, now),
  }
}
