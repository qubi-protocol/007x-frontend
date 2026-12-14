import type { Metadata } from 'next'
import './style.css'

export const metadata: Metadata = {
  metadataBase: new URL(
    'https://' + (process.env.VERCEL_PROJECT_PRODUCTION_URL || '007x-frontend.vercel.app'),
  ),
  title: '007X — Cross-chain recovery',
  description:
    'Cut the connection. Recover a simulated transfer. Follow every decision across the Rust protocol, TypeScript SDK and Express API.',
  icons: { icon: '/mark.svg' },
  openGraph: { images: ['/million.webp'] },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
