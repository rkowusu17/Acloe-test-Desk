// Reading and writing the list's search/filter/sort/page. Used by the browser (the URL is the
// source of truth, so Back and refresh keep your place) and by our server route (as a whitelist).
import { ORDER_STATUSES, SORT_FIELDS, type ListParams, type OrderStatus, type SortField } from './types'

export const PAGE_SIZE = 50
export const DEFAULT_PARAMS: ListParams = { q: '', status: '', sort: 'createdAt', dir: 'desc', page: 1 }

type Getter = { get(name: string): string | null }

export function parseListParams(sp: Getter): ListParams {
  const status = sp.get('status') ?? ''
  const sort = sp.get('sort') ?? ''
  const dir = sp.get('dir')
  const page = Number.parseInt(sp.get('page') ?? '', 10)
  return {
    q: (sp.get('q') ?? '').trim().slice(0, 100),
    status: (ORDER_STATUSES as readonly string[]).includes(status) ? (status as OrderStatus) : '',
    sort: (SORT_FIELDS as readonly string[]).includes(sort) ? (sort as SortField) : DEFAULT_PARAMS.sort,
    dir: dir === 'asc' ? 'asc' : 'desc',
    page: Number.isFinite(page) && page >= 1 && page <= 10_000 ? page : 1,
  }
}

/** Only non-default values go in the URL, to keep it short and readable. */
export function toSearchString(p: ListParams): string {
  const sp = new URLSearchParams()
  if (p.q) sp.set('q', p.q)
  if (p.status) sp.set('status', p.status)
  if (p.sort !== DEFAULT_PARAMS.sort) sp.set('sort', p.sort)
  if (p.dir !== DEFAULT_PARAMS.dir) sp.set('dir', p.dir)
  if (p.page !== 1) sp.set('page', String(p.page))
  const s = sp.toString()
  return s ? `?${s}` : ''
}
