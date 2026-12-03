import { Suspense } from 'react'
import { OrdersDesk } from '@/components/orders/OrdersDesk'
import { LoadingState } from '@/components/ui/States'

export default function OrdersPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <OrdersDesk />
    </Suspense>
  )
}
