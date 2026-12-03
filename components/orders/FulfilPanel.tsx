'use client'
// The money-critical control. Rules:
// - The button only exists for a paid order. Every other status gets a plain reason instead.
// - It sends the version we are looking at, so if someone else changed the order first the API
//   refuses (409) and we show the order as it is now, rather than overwriting their change.
// - The screen changes only when the server confirms; nothing is shown as fulfilled on a guess.
import { useEffect, useRef, useState } from 'react'
import { ApiError, describeError } from '@/lib/client/api'
import { useFulfil } from '@/lib/client/hooks'
import { formatDateTime } from '@/lib/format'
import { canFulfil, fulfilBlockedReason, STATUS_LABELS } from '@/lib/orders'
import type { OrderDetail, OrderResponse } from '@/lib/types'
import { Button } from '@/components/ui/Button'
import { SCAN_INPUT_ID } from './ScanBar'
import { useQueryClient } from '@tanstack/react-query'

type Outcome = { kind: 'done' } | { kind: 'problem'; message: string } | null

export function FulfilPanel({ order }: { order: OrderDetail }) {
  const fulfil = useFulfil(order.id)
  const qc = useQueryClient()
  const [outcome, setOutcome] = useState<Outcome>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  // A different order: forget the last message.
  useEffect(() => setOutcome(null), [order.id])

  function onFulfil() {
    if (!canFulfil(order) || fulfil.isPending) return
    setOutcome(null)
    fulfil.mutate(order.version, {
      onSuccess: () => {
        setOutcome({ kind: 'done' })
        // Ready for the next parcel: the scanner types into the scan box.
        document.getElementById(SCAN_INPUT_ID)?.focus()
      },
      onError: (err) => {
        setOutcome({ kind: 'problem', message: conflictMessage(err) })
        if (err instanceof ApiError && err.status === 409) {
          // Show the order as it really is now.
          if (err.current) {
            qc.setQueryData<OrderResponse>(['order', order.id], (prev) => ({
              order: err.current!,
              fetchedAt: prev?.fetchedAt ?? new Date().toISOString(),
            }))
          }
          qc.invalidateQueries({ queryKey: ['order', order.id] })
          qc.invalidateQueries({ queryKey: ['orders'] })
        }
        panelRef.current?.focus()
      },
    })
  }

  const blocked = fulfilBlockedReason(order.status)

  return (
    <div className="fulfil" ref={panelRef} tabIndex={-1}>
      <div aria-live="polite" aria-atomic="true">
        {outcome?.kind === 'done' && order.status === 'fulfilled' && (
          <p className="notice notice--ok">
            <span aria-hidden="true">✓ </span>Order #{order.number} is marked fulfilled.
          </p>
        )}
        {outcome?.kind === 'problem' && (
          <p className="notice notice--error" role="alert">
            {outcome.message}
          </p>
        )}
      </div>

      {canFulfil(order) ? (
        <Button variant="primary" className="btn--large" onClick={onFulfil} disabled={fulfil.isPending}>
          {fulfil.isPending ? 'Saving…' : `Mark #${order.number} fulfilled`}
        </Button>
      ) : (
        <p className={`fulfil__blocked fulfil__blocked--${order.status}`}>
          <strong>{STATUS_LABELS[order.status]}.</strong> {blocked}
          {order.status === 'fulfilled' && order.fulfilledAt && <> ({formatDateTime(order.fulfilledAt)})</>}
        </p>
      )}
    </div>
  )
}

function conflictMessage(err: unknown): string {
  if (err instanceof ApiError && err.status === 409) {
    const now = err.current?.status
    if (now === 'fulfilled') return 'Someone else has already marked this order fulfilled. Do not pack it twice.'
    if (now === 'cancelled') return 'This order was cancelled. Do not pack it.'
    if (err.code === 'invalid_transition') return 'This order cannot be fulfilled in its current state. The page now shows its latest status.'
    return 'Someone changed this order while you had it open. Check the details below, then try again if it is still paid.'
  }
  if (err instanceof ApiError && err.status === 422) return 'The order system did not accept that. Reload the order and try again.'
  return `Not saved. ${describeError(err)}`
}
