// What the live API actually sent on a busy day (see DECISIONS.md), and what the desk must show.
import { describe, expect, it } from 'vitest'
import { normaliseDate, normaliseMoney, normaliseName, normaliseOrder, normaliseStatus } from '@/lib/normalise'

const NOW = Date.parse('2026-12-03T10:00:00.000Z')

describe('cleaning live API data', () => {
  it('reads every spelling of a status, and refuses to guess unknown ones', () => {
    expect(normaliseStatus('Paid').status).toBe('paid')
    expect(normaliseStatus('new ').status).toBe('new')
    expect(normaliseStatus('On_hold').status).toBe('on_hold')
    expect(normaliseStatus('Part_refunded').status).toBe('part_refunded')
    expect(normaliseStatus('Disputed')).toEqual({ status: 'unknown', rawStatus: 'Disputed' })
    expect(normaliseStatus(null).status).toBe('unknown')
  })

  it('reads totals sent as text, and flags ones it cannot read', () => {
    expect(normaliseMoney(88)).toBe(88)
    expect(normaliseMoney('280.90')).toBe(280.9)
    expect(normaliseMoney('1,233.00')).toBe(1233)
    expect(normaliseMoney('£1,401.99')).toBe(1401.99)
    expect(normaliseMoney('about 40')).toBeNull()
    expect(normaliseMoney(null)).toBeNull()
    expect(normaliseMoney(NaN)).toBeNull()
  })

  it('reads dates sent as Unix seconds, and rejects impossible ones', () => {
    expect(normaliseDate(1796289047, NOW)).toBe('2026-12-03T09:10:47.000Z') // seconds, not 1970
    expect(normaliseDate(1796289047000, NOW)).toBe('2026-12-03T09:10:47.000Z')
    expect(normaliseDate('2026-12-03T08:40:47.129Z', NOW)).toBe('2026-12-03T08:40:47.129Z')
    expect(normaliseDate('yesterday', NOW)).toBeNull()
    expect(normaliseDate(5, NOW)).toBeNull()
  })

  it('tidies names and gives missing ones no fake value', () => {
    expect(normaliseName('  ben  bennett ')).toBe('ben bennett')
    expect(normaliseName(null)).toBeNull()
    expect(normaliseName('   ')).toBeNull()
    expect(normaliseName('Mo <script>alert(1)</script>')).toBe('Mo <script>alert(1)</script>') // React shows it as text
  })

  it('cleans a whole order, drops the phone number and records what it could not read', () => {
    const o = normaliseOrder(
      {
        id: 'ord_2338',
        number: 2338,
        customerName: null,
        phone: '+447700900000',
        status: 'Paid',
        total: 'n/a',
        itemCount: 2,
        createdAt: 1796281847,
        channel: 'web',
        version: 1,
      },
      NOW,
    )
    expect(o).not.toHaveProperty('phone')
    expect(o.status).toBe('paid')
    expect(o.total).toBeNull()
    expect(o.createdAt).toBe('2026-12-03T07:10:47.000Z')
    expect(o.problems).toEqual(['total_unreadable'])
  })
})
