import { Button } from './Button'

interface Props {
  page: number
  pageSize: number
  total: number
  onChange: (page: number) => void
  disabled?: boolean
}

export function Pagination({ page, pageSize, total, onChange, disabled }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (total === 0) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  return (
    <nav className="pagination" aria-label="Pages">
      <Button onClick={() => onChange(page - 1)} disabled={disabled || page <= 1}>
        <span aria-hidden="true">← </span>Previous
      </Button>
      <p className="pagination__info">
        {from}–{to} of {total} · page {page} of {pages}
      </p>
      <Button onClick={() => onChange(page + 1)} disabled={disabled || page >= pages}>
        Next<span aria-hidden="true"> →</span>
      </Button>
    </nav>
  )
}
