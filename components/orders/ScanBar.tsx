'use client'
// One box for the barcode scanner and for typing. The scanner types the number and presses Enter:
// Enter opens the order with exactly that number. Typing on the list page also filters as you go.
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError, describeError, fetchOrders } from '@/lib/client/api'
import { useListParams } from '@/lib/client/hooks'
import { DEFAULT_PARAMS } from '@/lib/listParams'
import { findExactNumber, parseOrderNumber } from '@/lib/orders'
import { Button } from '@/components/ui/Button'

export const SCAN_INPUT_ID = 'scan-input'

type Feedback = { kind: 'missing'; number: number } | { kind: 'error'; message: string } | null

function isTextField(el: Element | null): boolean {
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement).isContentEditable
}

export function ScanBar() {
  const router = useRouter()
  const pathname = usePathname()
  const onList = pathname === '/'
  const { params, setParams } = useListParams()
  const [value, setValue] = useState(onList ? params.q : '')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const debounce = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Keep the box in step with the URL (e.g. after Back), unless the person is typing in it.
  useEffect(() => {
    if (document.activeElement !== inputRef.current) setValue(onList ? params.q : '')
  }, [params.q, onList])

  // Scanner guard: if a digit is typed while focus is on a button or link, send it to this box.
  // Otherwise a scan's Enter could press whatever button happens to be focused (e.g. "Mark fulfilled").
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || isTextField(document.activeElement)) return
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault()
        inputRef.current?.focus()
        setValue(e.key)
        setFeedback(null)
      } else if (e.key === '/') {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])

  useEffect(() => () => clearTimeout(debounce.current), [])

  function onChange(next: string) {
    setValue(next)
    setFeedback(null)
    if (!onList) return
    clearTimeout(debounce.current)
    debounce.current = setTimeout(() => setParams({ q: next.trim() }, { replace: true }), 300)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    clearTimeout(debounce.current)
    const text = value.trim()
    const number = parseOrderNumber(text)

    if (number === null) {
      // Not an order number: treat it as a search by customer.
      if (onList) setParams({ q: text })
      else router.push(text ? `/?q=${encodeURIComponent(text)}` : '/')
      return
    }

    setBusy(true)
    setFeedback(null)
    try {
      const page = await fetchOrders({ ...DEFAULT_PARAMS, q: String(number) })
      const match = findExactNumber(page.orders, number)
      if (match) {
        setValue('') // ready for the next scan
        router.push(`/orders/${match.id}`)
      } else {
        setFeedback({ kind: 'missing', number })
      }
    } catch (err) {
      setFeedback({ kind: 'error', message: err instanceof ApiError ? describeError(err) : 'Could not look that up.' })
    } finally {
      setBusy(false)
      inputRef.current?.focus()
    }
  }

  function showPartialMatches(number: number) {
    setFeedback(null)
    setValue(String(number))
    if (onList) setParams({ q: String(number) })
    else router.push(`/?q=${number}`)
  }

  return (
    <div className="scan">
      <form role="search" onSubmit={onSubmit} className="scan__form">
        <label htmlFor={SCAN_INPUT_ID} className="scan__label">
          Scan or search
        </label>
        <div className="scan__row">
          <input
            ref={inputRef}
            id={SCAN_INPUT_ID}
            className="scan__input"
            type="search"
            inputMode="search"
            autoComplete="off"
            spellCheck={false}
            placeholder="Order number or customer"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-describedby="scan-hint scan-feedback"
          />
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? 'Finding…' : 'Find'}
          </Button>
        </div>
        <p id="scan-hint" className="visually-hidden">
          Scan a parcel or type an order number and press Enter to open it. Type a name to search.
        </p>
      </form>
      <div id="scan-feedback" aria-live="polite">
        {feedback?.kind === 'missing' && (
          <div className="notice notice--warn">
            <p>
              <strong>No order #{feedback.number}.</strong> Check the number on the parcel.
            </p>
            <Button variant="ghost" onClick={() => showPartialMatches(feedback.number)}>
              Show orders containing {feedback.number}
            </Button>
          </div>
        )}
        {feedback?.kind === 'error' && (
          <div className="notice notice--error">
            <p>{feedback.message}</p>
          </div>
        )}
      </div>
    </div>
  )
}
