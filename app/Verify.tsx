'use client'

import { useEffect, useState } from 'react'
import { inspect, receipt, restore, type Journal } from '@qubi-protocol/007x'
import {
  ArrowUpRight,
  CircleCheck,
  Fingerprint,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  Server,
  TriangleAlert,
} from 'lucide-react'
import styles from './Verify.module.css'

const api = (process.env.NEXT_PUBLIC_API_URL || 'https://007x-backend.vercel.app').replace(/\/+$/, '')
type Check = 'inspect' | 'qubi'
type Result = {
  elapsedMs: number
  summary: string
  requestId: string
  digest: string
  inspection?: {
    eventCount: number
    submissions: number
    decision: ReturnType<typeof inspect>
    receipt: ReturnType<typeof receipt>
  }
  audit?: { batchDigest: string; signature: string; encapsulation: string; sealedBytes: number }
}
type Status =
  { phase: 'idle' | 'pending' } | { phase: 'error'; error: string } | { phase: 'ok'; result: Result }

class CheckError extends Error {}

function matches(reported: unknown, expected: object | null) {
  if (!expected) return reported === null
  if (!reported || typeof reported !== 'object') return false
  return Object.entries(expected).every(
    ([key, value]) => (reported as Record<string, unknown>)[key] === value,
  )
}

async function check(kind: Check, body: string, signal: AbortSignal): Promise<Result> {
  const started = performance.now()
  if (!globalThis.crypto?.subtle) throw new CheckError('Open over HTTPS or localhost to compare digests.')
  const bytes = new TextEncoder().encode(body)
  if (bytes.length > 65_536) throw new CheckError('This journal exceeds the 64 KiB API limit.')
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  const digest = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
  signal.throwIfAborted()
  const response = await fetch(api + '/v1/' + kind, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    signal,
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  })
  if (response.status === 429) throw new CheckError('Audit limit reached. Try again in a minute.')
  if (!response.ok)
    throw new CheckError(`API returned HTTP ${response.status}. Your local result is unchanged.`)
  const data = await response.json()
  if (
    data?.mode !== 'simulation' ||
    data.sha256 !== digest ||
    typeof data.requestId !== 'string' ||
    !data.requestId
  ) {
    throw new CheckError('The API response did not match the local journal.')
  }
  const result = { requestId: data.requestId, digest }
  if (kind === 'qubi') {
    if (
      data.qubiVersion !== '0.1.2' ||
      data.algorithms?.signature !== 'ML-DSA-65' ||
      data.algorithms?.encapsulation !== 'ML-KEM-768' ||
      data.verified !== true ||
      data.tamperRejected !== true ||
      data.plaintextBytes !== bytes.length ||
      !Number.isSafeInteger(data.sealedBytes) ||
      data.sealedBytes <= bytes.length ||
      typeof data.acceptedDigest !== 'string' ||
      !/^[0-9a-f]{96}$/.test(data.acceptedDigest)
    ) {
      throw new CheckError('The server could not confirm the qubi audit.')
    }
    return {
      ...result,
      elapsedMs: Math.round(performance.now() - started),
      audit: {
        batchDigest: data.acceptedDigest,
        signature: data.algorithms.signature,
        encapsulation: data.algorithms.encapsulation,
        sealedBytes: data.sealedBytes,
      },
      summary: `qubi ${data.qubiVersion} recovered ${bytes.length} bytes. A one-byte change was rejected.`,
    }
  }

  const local = restore(body)
  const decision = inspect(local)
  let sameJournal = false
  try {
    sameJournal = JSON.stringify(restore(JSON.stringify(data.journal))) === body
  } catch {
    /* invalid evidence */
  }
  if (
    !sameJournal ||
    data.scenario !== local.scenario ||
    data.eventCount !== local.events.length ||
    data.submissions !== decision.submissions ||
    !matches(data.decision, decision) ||
    !matches(data.receipt, receipt(local))
  ) {
    throw new CheckError('The server replay differs from the local evidence.')
  }
  return {
    ...result,
    inspection: {
      eventCount: data.eventCount,
      submissions: data.submissions,
      decision: data.decision,
      receipt: data.receipt,
    },
    elapsedMs: Math.round(performance.now() - started),
    summary: `Replay and SHA-256 match · ${local.events.length} events · ${decision.state}`,
  }
}

// A new component is mounted for each journal so a past check cannot follow a new step.
export function useJournalCheck(kind: Check, body: string, autoStart = false) {
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<Status>({ phase: autoStart ? 'pending' : 'idle' })

  useEffect(() => {
    if (!autoStart && attempt === 0) return
    const controller = new AbortController()
    const timeout = window.setTimeout(() => {
      controller.abort()
      setStatus({ phase: 'error', error: 'The API took too long to respond.' })
    }, 15_000)

    check(kind, body, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setStatus({ phase: 'ok', result })
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setStatus({
            phase: 'error',
            error:
              error instanceof CheckError
                ? error.message
                : 'Could not verify the API response. Check your connection.',
          })
      })
      .finally(() => window.clearTimeout(timeout))

    return () => {
      controller.abort()
      window.clearTimeout(timeout)
    }
  }, [autoStart, attempt, body, kind])

  function run() {
    setStatus({ phase: 'pending' })
    setAttempt((n) => n + 1)
  }
  return { status, run }
}

function CheckRow({ kind, body }: { kind: Check; body: string }) {
  const audit = kind === 'qubi'
  const { status, run } = useJournalCheck(kind, body, !audit)
  const busy = status.phase === 'pending'
  const failed = status.phase === 'error'
  const Icon = busy ? LoaderCircle : failed ? RefreshCw : audit ? LockKeyhole : Server
  const action = audit ? 'Run qubi audit' : 'Verify via API'
  return (
    <div className={styles.row}>
      <button className={styles.action} type="button" disabled={busy} onClick={run}>
        <Icon size={16} aria-hidden="true" className={busy ? styles.spin : undefined} />
        {busy
          ? audit
            ? 'Auditing…'
            : 'Verifying…'
          : failed
            ? audit
              ? 'Retry qubi audit'
              : 'Retry API check'
            : action}
      </button>
      <div className={styles.outcome} aria-live="polite" aria-busy={busy}>
        {status.phase === 'idle' &&
          'Test post-quantum delivery of this journal with ML-DSA-65 and ML-KEM-768.'}
        {busy &&
          (audit
            ? 'Testing encrypted delivery on the server…'
            : 'Comparing local evidence with the API replay…')}
        {status.phase === 'error' && (
          <span className={styles.error}>
            <TriangleAlert size={16} aria-hidden="true" />
            {status.error}
          </span>
        )}
        {status.phase === 'ok' && (
          <details className={styles.details}>
            <summary>
              <CircleCheck size={16} aria-hidden="true" />
              {status.result.summary}
            </summary>
            <dl>
              <dt>Journal SHA-256</dt>
              <dd>{status.result.digest}</dd>
              {status.result.audit && (
                <>
                  <dt>Signature / key encapsulation</dt>
                  <dd>
                    {status.result.audit.signature} / {status.result.audit.encapsulation}
                  </dd>
                  <dt>Sealed delivery</dt>
                  <dd>{status.result.audit.sealedBytes} bytes</dd>
                  <dt>qubi batch digest</dt>
                  <dd>{status.result.audit.batchDigest}</dd>
                </>
              )}
              <dt>Request ID</dt>
              <dd>{status.result.requestId}</dd>
            </dl>
          </details>
        )}
      </div>
    </div>
  )
}

export default function Verify({ journal }: { journal: Journal }) {
  // Rebuild a known synthetic fixture before any request. Never forward unknown fields or raw storage.
  let body: string
  try {
    const local = restore(JSON.stringify(journal))
    if (!inspect(local).terminal) return null
    body = JSON.stringify(local)
  } catch {
    return <p className={styles.error}>Journal validation failed. No data sent.</p>
  }
  return (
    <section className={styles.panel} aria-label="Journal checks" key={body}>
      <div className={styles.top}>
        <h3>
          <Fingerprint size={20} aria-hidden="true" />
          Journal checks
        </h3>
        <nav aria-label="Recovery API references">
          <a href={api + '/'} target="_blank" rel="noopener noreferrer">
            API docs <ArrowUpRight size={13} aria-hidden="true" />
          </a>
          <a href={api + '/openapi.json'} target="_blank" rel="noopener noreferrer">
            OpenAPI <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        </nav>
      </div>
      <CheckRow kind="inspect" body={body} />
      <CheckRow kind="qubi" body={body} />
    </section>
  )
}
