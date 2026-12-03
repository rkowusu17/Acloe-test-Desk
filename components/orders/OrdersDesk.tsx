'use client'
import { useEffect } from 'react'
import { describeError } from '@/lib/client/api'
import { LAST_LIST_KEY, useListParams, useOrders } from '@/lib/client/hooks'
import { toSearchString } from '@/lib/listParams'
import { formatTime } from '@/lib/format'
import { STATUS_LABELS } from '@/lib/orders'
import { Button } from '@/components/ui/Button'
import { Pagination } from '@/components/ui/Pagination'
import { EmptyState, ErrorState, LoadingState, Spinner } from '@/components/ui/States'
import { OrdersTable } from './OrdersTable'
import { OrdersToolbar } from './OrdersToolbar'
import { StatusTabs } from './StatusTabs'

export function OrdersDesk() {
  const { params, setParams } = useListParams()
  const query = useOrders(params)
  const { data, error, isPending, isFetching, isPlaceholderData, refetch } = query

  // Remember this view so "Back to orders" from an order returns to the same search and page.
  useEffect(() => {
    try {
      sessionStorage.setItem(LAST_LIST_KEY, toSearchString(params))
    } catch {
      /* storage unavailable: Back still goes to the full list */
    }
  }, [params])

  const filtered = Boolean(params.q || params.status)
  const caption = [
    'Orders',
    params.status && `with status ${STATUS_LABELS[params.status]}`,
    params.q && `matching “${params.q}”`,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section aria-labelledby="orders-heading" className="desk">
      <div className="desk__head">
        <h1 id="orders-heading">Orders</h1>
        <div className="desk__refresh">
          {data && (
            <span className="muted">
              Updated {formatTime(data.fetchedAt)}
              {isFetching && !isPending && <Spinner label="Refreshing" />}
            </span>
          )}
          <Button variant="ghost" onClick={() => refetch()} disabled={isFetching}>
            Refresh
          </Button>
        </div>
      </div>

      <StatusTabs value={params.status} counts={data?.counts} onChange={(status) => setParams({ status })} />
      <OrdersToolbar params={params} onChange={(patch) => setParams(patch)} />

      <p className="result-count" aria-live="polite">
        {data && !isPlaceholderData && `${data.total} ${data.total === 1 ? 'order' : 'orders'}${filtered ? ' found' : ''}`}
      </p>

      {isPending && <LoadingState />}

      {error && !data && <ErrorState message={describeError(error)} onRetry={() => refetch()} />}

      {/* A failed refresh must not look like fresh data, whether it failed here or on our server. */}
      {((error && data) || data?.stale) && (
        <div className="notice notice--error" role="alert">
          <p>
            Could not refresh. These orders are from {formatTime(data!.fetchedAt)} and may be out of date.
          </p>
          <Button variant="ghost" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      )}

      {data && data.orders.length === 0 && (
        <EmptyState title={filtered ? 'No orders match.' : 'No orders yet.'}>
          {filtered && (
            <Button onClick={() => setParams({ q: '', status: '' })}>Clear search and filter</Button>
          )}
        </EmptyState>
      )}

      {data && data.orders.length > 0 && (
        <div className={isPlaceholderData ? 'is-stale' : undefined} aria-busy={isPlaceholderData}>
          <OrdersTable
            orders={data.orders}
            params={params}
            caption={caption}
            onSort={(sort, dir) => setParams({ sort, dir })}
          />
          <Pagination
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            disabled={isPlaceholderData}
            onChange={(page) => {
              setParams({ page })
              window.scrollTo({ top: 0 })
            }}
          />
        </div>
      )}
    </section>
  )
}
