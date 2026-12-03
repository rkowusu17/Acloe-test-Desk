// Formatting for display. Dates are always shown in shop time (London), whatever the phone's own
// time zone or clock says, and never as "x minutes ago" (that would use the phone's clock).

const SHOP_TIME_ZONE = 'Europe/London'

const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' })

/** null means the order system sent a total we could not read: say so, never show £NaN or £0. */
export function formatMoney(pounds: number | null): string {
  return pounds === null || !Number.isFinite(pounds) ? 'Check total' : money.format(pounds)
}

const dateTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: SHOP_TIME_ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

const timeOnly = new Intl.DateTimeFormat('en-GB', {
  timeZone: SHOP_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
})

export function formatDateTime(iso: string | null): string {
  const d = new Date(iso ?? NaN)
  return Number.isNaN(d.getTime()) ? 'Date unknown' : dateTime.format(d)
}

export function formatTime(iso: string | null): string {
  const d = new Date(iso ?? NaN)
  return Number.isNaN(d.getTime()) ? '—' : timeOnly.format(d)
}

export const NO_NAME = 'No name given'

export const CHANNEL_LABELS: Record<string, string> = {
  web: 'Website',
  whatsapp: 'WhatsApp',
  pos: 'Till',
}
