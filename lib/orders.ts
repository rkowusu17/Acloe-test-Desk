// Business rules for orders. Kept pure so they are easy to test and reuse on server and client.
import type { Order, OrderDetail, OrderStatus } from './types'

/** The one rule that costs money: only a paid order can be fulfilled. */
export function canFulfil(order: Pick<Order, 'status'>): boolean {
  return order.status === 'paid'
}

/** Plain-words reason why an order cannot be fulfilled, or null if it can. Shown after the status
 *  label ("Not paid. ..."), so it does not repeat it. */
export function fulfilBlockedReason(status: OrderStatus): string | null {
  switch (status) {
    case 'paid':
      return null
    case 'new':
      return 'Do not pack it until it shows as paid.'
    case 'on_hold':
      return 'Do not pack it.'
    case 'part_refunded':
      return 'It cannot be fulfilled from the desk. Check with the shop owner.'
    case 'fulfilled':
      return 'Do not pack it again.'
    case 'cancelled':
      return 'Do not pack it.'
    case 'unknown':
      return 'The order system sent a status the desk does not recognise. Do not pack it.'
  }
}

/** Orders a packer must cross-check with the shop before doing anything, and why. */
export function crossCheckWarning(order: Pick<Order, 'status' | 'rawStatus'>): { title: string; body: string } | null {
  switch (order.status) {
    case 'on_hold':
      return {
        title: 'This order is on hold.',
        body: 'Do not pack it. Cross-check with the shop owner first: they may be waiting on payment, stock or the customer.',
      }
    case 'part_refunded':
      return {
        title: 'Part of this order was refunded.',
        body: 'Some items below may no longer be wanted. Cross-check with the shop owner before packing anything.',
      }
    case 'unknown':
      return {
        title: `Unrecognised status${order.rawStatus ? ` (“${order.rawStatus}”)` : ''}.`,
        body: 'Do not pack it. Cross-check with the shop owner.',
      }
    default:
      return null
  }
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  paid: 'Paid, to pack',
  new: 'Not paid',
  on_hold: 'On hold',
  part_refunded: 'Part refunded',
  fulfilled: 'Fulfilled',
  cancelled: 'Cancelled',
  unknown: 'Check status',
}

/** Shorter names for the status tabs. */
export const TAB_LABELS: Record<OrderStatus, string> = {
  paid: 'To pack',
  new: 'Not paid',
  on_hold: 'On hold',
  part_refunded: 'Part refunded',
  fulfilled: 'Fulfilled',
  cancelled: 'Cancelled',
  unknown: 'Check status',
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

/** Search matches parts of numbers ("227" finds 2270-2279), so pick the exact one. */
export function findExactNumber<T extends Pick<Order, 'number'>>(orders: T[], number: number): T | undefined {
  return orders.find((o) => o.number === number)
}

/**
 * The lines should add up to the order total. lineTotal already includes the quantity,
 * so it must NOT be multiplied by qty again. Returns the difference in pounds (0 when fine),
 * or null when a line or the total could not be read.
 */
export function linesMismatch(order: Pick<OrderDetail, 'lines' | 'total'>): number | null {
  if (order.total === null || order.lines.some((l) => l.lineTotal === null)) return null
  const pence = order.lines.reduce((sum, l) => sum + Math.round((l.lineTotal as number) * 100), 0)
  return (pence - Math.round(order.total * 100)) / 100
}
