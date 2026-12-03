// The business rules that cost money or mislead a packer if they are wrong.
import { describe, expect, it } from 'vitest'
import { canFulfil, findExactNumber, fulfilBlockedReason, linesMismatch, parseOrderNumber } from '@/lib/orders'
import { formatDateTime, formatMoney } from '@/lib/format'
import { upstreamOrders } from './fixtures'

describe('fulfilling', () => {
  it('only a paid order can be fulfilled', () => {
    expect(canFulfil({ status: 'paid' })).toBe(true)
    expect(canFulfil({ status: 'new' })).toBe(false)
    expect(canFulfil({ status: 'fulfilled' })).toBe(false)
    expect(canFulfil({ status: 'cancelled' })).toBe(false)
  })

  it('explains in plain words why an order cannot be fulfilled', () => {
    expect(fulfilBlockedReason('paid')).toBeNull()
    expect(fulfilBlockedReason('new')).toMatch(/not paid/i)
    expect(fulfilBlockedReason('cancelled')).toMatch(/do not pack/i)
  })
})

describe('scanning', () => {
  it('reads what the scanner types', () => {
    expect(parseOrderNumber('2273')).toBe(2273)
    expect(parseOrderNumber(' #2273\n')).toBe(2273)
    expect(parseOrderNumber('Ben Wright')).toBeNull()
    expect(parseOrderNumber('22 73')).toBeNull()
    expect(parseOrderNumber('')).toBeNull()
  })

  it('opens the exact order, not the first partial match', () => {
    // The API search for "221" also returns 2210-2219; the scan must open #221x only if it is exact.
    const partials = upstreamOrders.filter((o) => String(o.number).includes('221'))
    expect(partials.length).toBeGreaterThan(1)
    expect(findExactNumber(partials, 2215)?.number).toBe(2215)
    expect(findExactNumber(partials, 221)).toBeUndefined()
  })
})

describe('money and dates', () => {
  it('lineTotal already includes quantity, so lines add up to the total without multiplying', () => {
    const order = {
      total: 88,
      lines: [
        { name: 'Peony bouquet', qty: 1, lineTotal: 22 },
        { name: 'Olive oil 500ml', qty: 2, lineTotal: 44 },
        { name: 'Gift hamper', qty: 1, lineTotal: 22 },
      ],
    }
    expect(linesMismatch(order)).toBe(0) // the PR's lineTotal * qty would have shown £132
    expect(linesMismatch({ ...order, total: 90 })).toBe(-2)
  })

  it('formats pounds and shows times in shop time whatever the device time zone', () => {
    expect(formatMoney(1401.99)).toBe('£1,401.99')
    expect(formatMoney(79.5)).toBe('£79.50')
    // 12:56 UTC on 11 Nov is 12:56 in London (GMT); in summer it would show +1h.
    expect(formatDateTime('2026-11-11T12:56:00.000Z')).toBe('Wed 11 Nov, 12:56')
    expect(formatDateTime('2026-07-01T12:00:00.000Z')).toBe('Wed 1 Jul, 13:00')
  })
})
