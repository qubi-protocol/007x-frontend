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
          I traced Across deposit 6551136 from Base to Arbitrum. The sender deposited 8.78 USDC.
          The original call requested 8.773803 USDC for the recipient, and the transfer log shows
          exactly that amount. The original 0x quote and status are unavailable.
        </p>
        <div className={styles.lab}>
          <div className={styles.labLabel}>Historical receipts · Gas used</div>
          <a href="https://basescan.org/tx/0x74b46b366da887384e37df6fb88f6b7d1f173fd7176bd902c73d09cf29b6d7ca" target="_blank" rel="noreferrer">
            Base approval · 55,437 ↗
          </a>
          <a href="https://basescan.org/tx/0x6dd38bdfa38b2dd71f45df8137249c728fc3c2f0c3a14b5ad540aa7af3e2596b" target="_blank" rel="noreferrer">
            Base deposit · 73,709 ↗
          </a>
          <a href="https://arbiscan.io/tx/0xfa2217c8a617b8f564c0c0c8e7b405baf6939421cf97b5f90760851c61c7ed7c" target="_blank" rel="noreferrer">
            Arbitrum delivery · 106,719 ↗
          </a>
          <details>
            <summary>Decoded calldata and transfer log</summary>
            <span>ERC-20 approve · 0x095ea7b3 · 8,780,000 base units</span>
            <code>Spender 0x09aea4b2242abc8bb4bb78d537a67a245a7bec64</code>
            <span>Across deposit · 0xad5425c6 · destination chain 42161</span>
            <span>Arbitrum fillRelay · 0xdeff4b24 · transfer log 1 · 8,773,803 base units</span>
            <code>Recipient 0x43244df83f1650c0ee034028c4c9add6fa16f651</code>
          </details>
        </div>
        <a href="https://github.com/qubi-protocol/007x/blob/44d11bd39a84e1fa33c9e1e27783042402cef377/docs/evm-transfer.md">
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
