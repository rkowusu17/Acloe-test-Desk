// The fulfil control, used the way a packer would.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FulfilPanel } from '@/components/orders/FulfilPanel'
import { detailOf, firstWithStatus } from './fixtures'
import type { OrderDetail } from '@/lib/types'

function renderPanel(order: OrderDetail) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(['order', order.id], { order, fetchedAt: '2026-11-12T13:30:00.000Z' })
  return render(
    <QueryClientProvider client={client}>
      <FulfilPanel order={order} />
    </QueryClientProvider>,
  )
}

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('FulfilPanel', () => {
  it('offers no fulfil button for an order that is not paid', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderPanel(detailOf(firstWithStatus('new')))

    expect(screen.queryByRole('button', { name: /fulfilled/i })).not.toBeInTheDocument()
    expect(screen.getByText(/until it shows as paid/i)).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('fulfils a paid order, sending the version it was looking at', async () => {
    const order = detailOf(firstWithStatus('paid'))
    const fetchMock = vi.fn(async () =>
      jsonResponse(200, { order: { ...order, status: 'fulfilled', version: order.version + 1 }, fetchedAt: 'x' }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    const { rerender } = renderPanel(order)

    await user.click(screen.getByRole('button', { name: `Mark #${order.number} fulfilled` }))

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(`/api/orders/${order.id}`)
    expect(init.method).toBe('PATCH')
    expect(JSON.parse(init.body as string)).toEqual({ status: 'fulfilled', version: order.version })

    // The parent re-renders with the server's answer; only then does it say "fulfilled".
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <FulfilPanel order={{ ...order, status: 'fulfilled' }} />
      </QueryClientProvider>,
    )
    expect(screen.queryByRole('button', { name: /mark/i })).not.toBeInTheDocument()
  })

  it('tells the packer when someone else fulfilled it first, instead of fulfilling twice', async () => {
    const order = detailOf(firstWithStatus('paid'))
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(409, { code: 'stale', current: { ...order, status: 'fulfilled', version: order.version + 1 } }),
      ),
    )
    const user = userEvent.setup()
    renderPanel(order)

    await user.click(screen.getByRole('button', { name: /fulfilled/i }))

    // Neutral wording: it may have been this packer's own earlier tap.
    expect(await screen.findByRole('alert')).toHaveTextContent(/already marked fulfilled.*do not pack it twice/i)
  })
})
