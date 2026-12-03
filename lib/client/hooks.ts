'use client'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useMemo } from 'react'
import { fetchOrder, fetchOrders, fulfilOrder } from './api'
import { parseListParams, toSearchString } from '@/lib/listParams'
import type { ListParams, OrderResponse } from '@/lib/types'

/** New orders arrive through the day, so lists and orders refresh every minute while the page is visible. */
export const REFRESH_MS = 60_000

export const LAST_LIST_KEY = 'desk:last-list'

/** The list state lives in the URL: refresh, Back and shared links all keep the same view. */
export function useListParams() {
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const params = useMemo(() => parseListParams(sp), [sp])

  const setParams = useCallback(
    (patch: Partial<ListParams>, opts: { replace?: boolean } = {}) => {
      // Any change other than the page itself starts again from page 1.
      const next = { ...params, ...patch, page: 'page' in patch ? (patch.page ?? 1) : 1 }
      const url = pathname + toSearchString(next)
      if (opts.replace) router.replace(url, { scroll: false })
      else router.push(url, { scroll: false })
    },
    [params, pathname, router],
  )

  return { params, setParams }
}

export function useOrders(params: ListParams) {
  return useQuery({
    queryKey: ['orders', params],
    queryFn: ({ signal }) => fetchOrders(params, signal),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  })
}

export function useOrder(id: string) {
  return useQuery({
    queryKey: ['order', id],
    queryFn: ({ signal }) => fetchOrder(id, signal),
    refetchInterval: REFRESH_MS,
  })
}

export function useFulfil(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (version: number) => fulfilOrder(id, version),
    // Never retry automatically: a retry of a write is a decision, not a reflex.
    retry: false,
    onSuccess: (data: OrderResponse) => {
      qc.setQueryData(['order', id], data)
      qc.invalidateQueries({ queryKey: ['orders'] })
    },
  })
}
