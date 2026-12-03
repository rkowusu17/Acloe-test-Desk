import Link from 'next/link'
import { Suspense } from 'react'
import { ScanBar } from '@/components/orders/ScanBar'

export function AppHeader() {
  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Link href="/" className="brand">
          Kerbwise <span className="brand__sub">Order desk</span>
        </Link>
        <Suspense fallback={null}>
          <ScanBar />
        </Suspense>
      </div>
    </header>
  )
}
