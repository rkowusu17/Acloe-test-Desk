// Formatting for display. Dates are always shown in shop time (London), whatever the phone's own
// time zone or clock says, and never as "x minutes ago" (that would use the phone's clock).

const SHOP_TIME_ZONE = 'Europe/London'

const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' })

export function formatMoney(pounds: number): string {
  return money.format(pounds)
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

export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : dateTime.format(d)
}

export function formatTime(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : timeOnly.format(d)
}

export const CHANNEL_LABELS: Record<string, string> = {
  web: 'Website',
  whatsapp: 'WhatsApp',
  pos: 'Till',
}
