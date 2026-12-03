'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { describeError } from '@/lib/client/api'
import { LAST_LIST_KEY, useOrder } from '@/lib/client/hooks'
import { CHANNEL_LABELS, formatDateTime, formatTime, NO_NAME } from '@/lib/format'
import { crossCheckWarning } from '@/lib/orders'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { ErrorState, LoadingState } from '@/components/ui/States'
import { Button } from '@/components/ui/Button'
import { FulfilPanel } from './FulfilPanel'
import { OrderLines } from './OrderLines'

export function OrderDetail({ id }: { id: string }) {
  const router = useRouter()
  const { data, error, isPending, refetch } = useOrder(id)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [backHref, setBackHref] = useState('/')

  useEffect(() => {
    try {
      setBackHref('/' + (sessionStorage.getItem(LAST_LIST_KEY) ?? ''))
    } catch {
      /* no storage: plain list */
    }
  }, [])

  // Escape goes back to the list (unless the person is typing somewhere). The listener is removed
  // when the page closes, so it can never pile up.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      const tag = (document.activeElement?.tagName ?? '').toUpperCase()
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      router.push(backHref)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [router, backHref])

  const order = data?.order
  const warning = order ? crossCheckWarning(order) : null

  return (
    <article className="detail" aria-labelledby="order-heading">
      <Link href={backHref} className="back-link">
        <span aria-hidden="true">← </span>Back to orders
      </Link>

      {isPending && <LoadingState message="Loading order…" />}
      {error && !order && <ErrorState message={describeError(error)} onRetry={() => refetch()} />}

      {order && (
        <>
          {error && (
            <div className="notice notice--error" role="alert">
              <p>Could not refresh this order. It is shown as it was at {formatTime(data.fetchedAt)}.</p>
              <Button variant="ghost" onClick={() => refetch()}>
                Try again
              </Button>
            </div>
          )}

          <header className="detail__head">
            <h1 id="order-heading" ref={headingRef} tabIndex={-1}>
              Order #{order.number}
            </h1>
            <StatusBadge status={order.status} />
          </header>

          {warning && (
            <div className="crosscheck" role="alert">
              <p className="crosscheck__title">
                <span aria-hidden="true">⚠ </span>
                {warning.title}
              </p>
              <p>{warning.body}</p>
            </div>
          )}

          <dl className="facts">
            <div>
              <dt>Customer</dt>
              <dd>{order.customerName ?? <span className="muted-text">{NO_NAME}</span>}</dd>
            </div>
            <div>
              <dt>Placed</dt>
              <dd>
                {order.createdAt ? (
                  <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
                ) : (
                  formatDateTime(null)
                )}
              </dd>
            </div>
            <div>
              <dt>Channel</dt>
              <dd>{CHANNEL_LABELS[order.channel] ?? order.channel}</dd>
            </div>
            <div>
              <dt>Delivery</dt>
              <dd>
                {order.address ? (
                  <>
                    {order.address.line1}, {order.address.area}
                  </>
                ) : (
                  'No address: collected at the till'
                )}
              </dd>
            </div>
            {order.notes && (
              <div className="facts__notes">
                <dt>Customer note</dt>
                {/* Rendered as text, never as HTML. */}
                <dd>{order.notes}</dd>
              </div>
            )}
          </dl>

          <h2 className="detail__sub">
            {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
          </h2>
          <OrderLines order={order} />

          <FulfilPanel order={order} />

          <p className="muted detail__updated">Updated {formatTime(data.fetchedAt)}</p>
        </>
      )}
    </article>
  )
}
