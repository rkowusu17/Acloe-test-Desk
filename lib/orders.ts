// Business rules for orders. Kept pure so they are easy to test and reuse on server and client.
import type { Order, OrderDetail, OrderStatus } from './types'

/** The one rule that costs money: only a paid order can be fulfilled. */
export function canFulfil(order: Pick<Order, 'status'>): boolean {
  return order.status === 'paid'
}

/** Plain-words reason why an order cannot be fulfilled, or null if it can. */
export function fulfilBlockedReason(status: OrderStatus): string | null {
  switch (status) {
    case 'paid':
      return null
    case 'new':
      return 'Not paid yet. Do not pack it until it shows as paid.'
    case 'fulfilled':
      return 'Already fulfilled.'
    case 'cancelled':
      return 'Cancelled. Do not pack it.'
  }
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'Not paid',
  paid: 'Paid, to pack',
  fulfilled: 'Fulfilled',
  cancelled: 'Cancelled',
}

/**
 * Reads what the barcode scanner (or a person) typed and returns an order number, or null if it
 * is not one. Accepts "2273", "#2273", " 2273 " and the trailing newline some scanners send.
 */
export function parseOrderNumber(input: string): number | null {
  const cleaned = input.trim().replace(/^#/, '')
  if (!/^\d{1,9}$/.test(cleaned)) return null
  return Number(cleaned)
}

/** The search API matches parts of numbers ("227" finds 2270-2279), so pick the exact one. */
export function findExactNumber<T extends Pick<Order, 'number'>>(orders: T[], number: number): T | undefined {
  return orders.find((o) => o.number === number)
}

/**
 * The lines should add up to the order total. lineTotal already includes the quantity,
 * so it must NOT be multiplied by qty again. Returns the difference in pounds (0 when fine).
 */
export function linesMismatch(order: Pick<OrderDetail, 'lines' | 'total'>): number {
  const pence = order.lines.reduce((sum, l) => sum + Math.round(l.lineTotal * 100), 0)
  return (pence - Math.round(order.total * 100)) / 100
}
