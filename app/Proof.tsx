'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  CircleX,
  Columns2,
  Fingerprint,
  LoaderCircle,
  TriangleAlert,
} from 'lucide-react'
import styles from './Proof.module.css'

// Public metadata from research/v14/README.md and results/SHA256SUMS.
// Matching this manifest does not execute the native proof verifier.
const revision = '1dfb060e777ef41011745008b9a9222dc17c20a6'
const imageId = '92dda4eb733a5a76f12ba0b73d9283181991eb5343fb4998097b9c9b15d1df29'
const parameters = '845fdbd075885618df947dbd97d955440b1eb3b06cdd7146f1b87deed50a2023'
const checksums = {
  generic: '68ea371f4e672d10f3dbcf0da89139f4a808e350a530a49fd8d83f82ab3ab0a5',
  grouped: 'a292fabf23a0bd49663208cf494905583b9ec07f09367bd56e36c66fffe72a71',
}
const receipts = ['generic', 'grouped'] as const
const upstream = 'https://github.com/qubi-protocol/protocol/blob/' + revision
const archive = upstream + '/research/v14'
const instructions = 'https://github.com/qubi-protocol/007x/blob/main/docs/proof.md'

type Receipt = {
  accepted_primary: true
  rejected_alternate: true
  proofBytes: number
  sha256: string
}
type RecordV14 = {
  revision: string
  imageId: string
  parameters: string
  generic: Receipt
  grouped: Receipt
}
type View = { phase: 'idle' | 'loading' | 'error' } | { phase: 'ready'; record: RecordV14 }

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function matchesArchive(value: unknown): value is RecordV14 {
  if (
    !object(value) ||
    value.revision !== revision ||
    value.imageId !== imageId ||
    value.parameters !== parameters
  ) {
    return false
  }
  return receipts.every((name) => {
    const receipt = value[name]
    return (
      object(receipt) &&
      receipt.sha256 === checksums[name] &&
      receipt.proofBytes === 3_051_165 &&
      receipt.accepted_primary === true &&
      receipt.rejected_alternate === true
    )
  })
}

function Reference({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight aria-hidden="true" />
    </a>
  )
}

function Comparison({ record }: { record: RecordV14 }) {
  return (
    <div className={styles.comparison}>
      <div className={styles.statements}>
        {(['primary', 'alternate'] as const).map((statement) => {
          const primary = statement === 'primary'
          return (
            <section className={styles.statement} key={statement} data-slot={primary ? 0 : 1}>
              <div className={styles.label}>Slot {primary ? '0' : '1'}</div>
              <h3>{primary ? 'Primary statement' : 'Alternate statement'}</h3>
              {receipts.map((name) => (
                <div className={styles.row} key={name}>
                  <span>{name === 'generic' ? 'Generic' : 'Grouped'}</span>
                  {primary && record[name].accepted_primary && (
                    <strong>
                      <CheckCircle2 size={14} aria-hidden="true" />
                      ACCEPTED
                    </strong>
                  )}
                  {!primary && record[name].rejected_alternate && (
                    <strong>
                      <CircleX size={14} aria-hidden="true" />
                      REJECTED
                    </strong>
                  )}
                </div>
              ))}
            </section>
          )
        })}
      </div>
      <p>
        Both receipts covered the first delivery. The second had a valid approval of its own, but its journal
        differed. The native verifier rejected the mismatch before checking the proof.
      </p>
      <details className={styles.details}>
        <summary>
          <Fingerprint size={17} aria-hidden="true" /> Verifier inputs and checksums
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <p>RISC Zero 3.1.0 · Composite receipts · Developer mode disabled</p>
        <dl>
          {receipts.map((name) => (
            <div key={name}>
              <dt>{name === 'generic' ? 'Generic' : 'Grouped'} receipt JSON · SHA-256</dt>
              <dd>{record[name].sha256}</dd>
              <dt>Decoded proof</dt>
              <dd>{record[name].proofBytes.toLocaleString('en-US')} bytes</dd>
            </div>
          ))}
          <dt>Guest image ID</dt>
          <dd>{record.imageId}</dd>
          <dt>Verifier parameter ID</dt>
          <dd>{record.parameters}</dd>
          <dt>Source revision</dt>
          <dd>{record.revision}</dd>
        </dl>
        <Reference href="/v14.json">Replay record</Reference>
      </details>
    </div>
  )
}

export default function Proof() {
  const [view, setView] = useState<View>({ phase: 'idle' })
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  async function compare() {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setView({ phase: 'loading' })
    const timeout = window.setTimeout(() => {
      if (controller.signal.aborted) return
      controller.abort()
      active.current = null
      setView({ phase: 'error' })
    }, 12_000)
    try {
      const response = await fetch('/v14.json', {
        signal: controller.signal,
        credentials: 'omit',
        redirect: 'error',
        cache: 'no-store',
      })
      if (!response.ok) throw new Error()
      const record: unknown = await response.json()
      if (!matchesArchive(record)) throw new Error()
      if (!controller.signal.aborted) setView({ phase: 'ready', record })
    } catch {
      if (!controller.signal.aborted) setView({ phase: 'error' })
    } finally {
      window.clearTimeout(timeout)
      if (active.current === controller) active.current = null
    }
  }

  const loading = view.phase === 'loading'
  return (
    <section className={styles.proof} aria-label="qubi V14 public replay">
      <div className={styles.label}>
        qubi V14 <span>Archived research</span>
      </div>
      <h3>Does a receipt work for a different delivery?</h3>
      <p>
        The experiment used one synthetic file and one recipient per delivery. A native verifier tested two
        archived receipts against the original delivery and a second, separately approved delivery.
      </p>
      <div className={styles.context}>
        This page displays the recorded results. Your browser does not run the verifier or create a new proof.
      </div>
      {view.phase !== 'ready' && (
        <button type="button" className={styles.action} onClick={compare} disabled={loading}>
          {loading ? (
            <LoaderCircle size={18} aria-hidden="true" className={styles.spin} />
          ) : (
            <Columns2 size={18} aria-hidden="true" />
          )}
          {loading ? 'Loading replay…' : 'Compare statements'}
        </button>
      )}
      <div role="status" aria-label="Native replay results" aria-busy={loading} aria-live="polite">
        {view.phase === 'ready' && <Comparison record={view.record} />}
      </div>
      {view.phase === 'error' && (
        <div role="alert" className={styles.error}>
          <TriangleAlert size={18} aria-hidden="true" />
          The replay record is unavailable or differs from the pinned archive. Try again or check the original
          receipts below.
        </div>
      )}
      <h3>What this checks</h3>
      <p>
        <strong>Public replay.</strong> Anyone can repeat the V14 comparison with the public files and native
        verifier. The receipts apply to that archived example only.
      </p>
      <p>
        <strong>Incident audits.</strong> The 007X server uses a private recipient key to open each sealed
        report and compare its bytes. These audits produce no public proof of a report or payment.
      </p>
      <p className={styles.limits}>
        Two questions remain open for quantum attackers. Could one make the verifier accept a false claim?
        Could one learn private information beyond what the proof is meant to reveal?
      </p>
      <nav className={styles.links} aria-label="Public proof resources">
        <Reference href={instructions}>Reproduce the replay</Reference>
        <Reference href={archive + '/results/generic-receipt.json'}>Generic receipt</Reference>
        <Reference href={archive + '/results/grouped-receipt.json'}>Grouped receipt</Reference>
        <Reference href={archive + '/results/public.json'}>Public inputs</Reference>
        <Reference href={upstream + '/SECURITY.md'}>Research limits</Reference>
      </nav>
    </section>
  )
}
