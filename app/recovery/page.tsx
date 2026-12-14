import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ArrowUpRight } from 'lucide-react'
import Brand from '../Brand'
import Desk from './Desk'
import styles from './desk.module.css'

export const metadata: Metadata = {
  title: 'Recovery desk · 007X',
  description:
    'A transfer failed. What should the wallet say? Compare ten simulated cases, from a support handoff to a matched destination receipt.',
  openGraph: { images: ['/refund.webp'] },
}

export default function RecoveryPage() {
  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <div className={styles.bar}>
          <a href="/" aria-label="007X simulator">
            <Brand />
          </a>
          <a href="/drew">
            Drew’s walkthrough <ArrowUpRight size={16} />
          </a>
        </div>
        <div className={styles.intro}>
          <div className={styles.kicker}>
            <i /> Simulation · No funds move
          </div>
          <h1>
            Recovery <span>desk</span>
          </h1>
          <p>Choose a case to see what the wallet should tell the sender.</p>
        </div>
        <Suspense fallback={<p role="status">Opening the recovery desk…</p>}>
          <Desk />
        </Suspense>
      </div>
    </main>
  )
}
