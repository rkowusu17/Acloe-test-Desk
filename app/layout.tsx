import type { Metadata, Viewport } from 'next'
import { AppHeader } from '@/components/layout/AppHeader'
import { Providers } from './providers'
import './globals.css'

export const metadata: Metadata = {
  title: 'Order desk · Kerbwise',
  description: 'Find, check and fulfil shop orders.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'dark',
  themeColor: '#14161a',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        <a href="#main" className="skip-link">
          Skip to orders
        </a>
        <Providers>
          <AppHeader />
          <main id="main" className="main" tabIndex={-1}>
            {children}
          </main>
        </Providers>
      </body>
    </html>
  )
}
