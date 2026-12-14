'use client'

import { useEffect, useState } from 'react'
import { loadedEngineBytes } from '@qubi-protocol/007x-core'
import pin from '../../release.lock.json'
import manifest from '../../vendor/manifest.json'
import styles from './case.module.css'

export default function Release() {
  const [hash, setHash] = useState('')
  useEffect(() => {
    // Measure the input to WebAssembly.Module in the wallet's own SDK instance.
    async function measure() {
      const bytes = Uint8Array.from(loadedEngineBytes())
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
      setHash(Array.from(digest, b => b.toString(16).padStart(2, '0')).join(''))
    }
    void measure().catch(() => setHash('unavailable'))
  }, [])
  const match = hash === manifest.sha256['recovery.wasm']
  return (
    <section className={styles.background} id="release" aria-label="Transfer and release evidence">
      <div>
        <h2>A real USDC transfer</h2>
        <p>
          A sender deposited 8.78 USDC on Base. The recipient received 8.773803 USDC on Arbitrum.
          Check the approval and both transactions from public records. The original 0x quote is unavailable.
        </p>
        <a href="https://github.com/qubi-protocol/007x/blob/main/docs/evm-transfer.md">
          Verify the transfer ↗
        </a>
      </div>
      <div>
        <h2>Which engine ran here?</h2>
        <p aria-live="polite">{!hash ? 'Checking the browser engine…' : match
          ? 'Your browser loaded the Rust engine in release ' + pin.tag + '. Compare its SHA-256 with the API and the signed manifest.'
          : 'The browser could not confirm the release. Check the engine before relying on this result.'}</p>
        <code className={styles.hash} data-testid="loaded-engine" data-source={pin.source}
          data-manifest={pin.manifestSha256} data-revision={process.env.NEXT_PUBLIC_007X_REVISION}>
          {hash}
        </code>
        <div className={styles.links}>
          <a href={'https://github.com/qubi-protocol/007x/releases/tag/' + pin.tag}>Signed release ↗</a>
          <a href="https://007x-backend.vercel.app/health">API fingerprint ↗</a>
          <a href="https://007x-backend.vercel.app/v1/proofs/v14">Archived qubi result ↗</a>
        </div>
      </div>
    </section>
  )
}
