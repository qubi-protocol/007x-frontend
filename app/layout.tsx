import type { Metadata } from 'next'
import './style.css'

export const metadata: Metadata = {
  metadataBase: new URL(
    'https://' + (process.env.VERCEL_PROJECT_PRODUCTION_URL || '007x-frontend.vercel.app'),
  ),
  title: 'Drew Raines · 007X',
  description:
    'Should I send it again? Follow a stalled payment through the Rust engine, TypeScript SDK, and recovery API.',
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
