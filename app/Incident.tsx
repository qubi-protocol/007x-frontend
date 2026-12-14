'use client'

import { useEffect, useRef, useState } from 'react'
import { describe, investigate, replay, scenarios, type ScenarioId } from '@qubi-protocol/007x'
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Download,
  Fingerprint,
  LoaderCircle,
  LockKeyhole,
  ReceiptText,
  TriangleAlert,
} from 'lucide-react'
import styles from './Incident.module.css'

const api = (process.env.NEXT_PUBLIC_API_URL || 'https://007x-backend.vercel.app').replace(/\/+$/, '')
type Report = ReturnType<typeof investigate>
type Audited = {
  requestId: string
  mode: 'simulation'
  report: Report
  sha256: string
  audit: {
    qubiVersion: '0.1.2'
    algorithms: { signature: 'ML-DSA-65'; encapsulation: 'ML-KEM-768' }
    verified: true
    tamperRejected: true
    plaintextBytes: number
    sealedBytes: number
    acceptedDigest: string
  }
}

type AuditState =
  | { phase: 'idle' | 'pending' }
  | { phase: 'error'; message: string }
  | { phase: 'verified'; data: Audited }

class AuditError extends Error {}

async function auditReport(report: Report, signal: AbortSignal): Promise<Audited> {
  if (!globalThis.crypto?.subtle)
    throw new AuditError('Open over HTTPS or localhost to verify the report.')
  const compact = JSON.stringify(report)
  const bytes = new TextEncoder().encode(compact)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  const digest = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
  signal.throwIfAborted()
  const response = await fetch(api + '/v1/incidents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(report.journal),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    cache: 'no-store',
    signal,
  })
  if (response.status === 429) throw new AuditError('Audit limit reached. Try again in a minute.')
  if (!response.ok) throw new AuditError('The audit service returned HTTP ' + response.status + '.')
  const data = await response.json()
  if (
    data?.mode !== 'simulation' ||
    typeof data.requestId !== 'string' ||
    !data.requestId.trim() ||
    JSON.stringify(data.report) !== compact ||
    data.sha256 !== digest
  ) {
    throw new AuditError('The server report or its SHA-256 digest differs from this replay.')
  }
  const audit = data.audit
  if (
    audit?.qubiVersion !== '0.1.2' ||
    audit.algorithms?.signature !== 'ML-DSA-65' ||
    audit.algorithms?.encapsulation !== 'ML-KEM-768' ||
    audit.verified !== true ||
    audit.tamperRejected !== true ||
    audit.plaintextBytes !== bytes.length ||
    !Number.isSafeInteger(audit.sealedBytes) ||
    audit.sealedBytes <= bytes.length ||
    typeof audit.acceptedDigest !== 'string' ||
    !/^[0-9a-f]{96}$/.test(audit.acceptedDigest)
  ) {
    throw new AuditError('The qubi result is missing or inconsistent. The report was not verified.')
  }
  return data
}

function download(data: Audited) {
  const { scenario, events } = data.report.journal
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  link.download = '007x-' + scenario + '-step-' + events.length + '-report.json'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function IncidentAudit({ report, simple = false }: { report: Report; simple?: boolean }) {
  const [state, setState] = useState<AuditState>({ phase: 'idle' })
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])

  async function submit() {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setState({ phase: 'pending' })
    const timer = window.setTimeout(() => {
      if (controller.signal.aborted) return
      controller.abort()
      active.current = null
      setState({ phase: 'error', message: 'The audit timed out. Try again when connected.' })
    }, 15_000)
    try {
      const data = await auditReport(report, controller.signal)
      if (!controller.signal.aborted) setState({ phase: 'verified', data })
    } catch (error) {
      if (!controller.signal.aborted) {
        setState({
          phase: 'error',
          message:
            error instanceof AuditError
              ? error.message
              : 'Could not verify the response. Check your connection.',
        })
      }
    } finally {
      window.clearTimeout(timer)
      if (active.current === controller) active.current = null
    }
  }

  const pending = state.phase === 'pending'
  const result = state.phase === 'verified' ? state.data : null
  return (
    <section className={styles.audit} aria-label="Report audit">
      <div className={styles.outcome} aria-live="polite" aria-busy={pending}>
        {state.phase === 'error' && (
          <div role="alert" className={styles.error}>
            <TriangleAlert size={17} aria-hidden="true" /> {state.message}
          </div>
        )}
        {result && (
          <>
            <strong className={styles.success}>
              <CheckCircle2 size={18} aria-hidden="true" /> Report verified
            </strong>
            {simple ? (
              <p>Original accepted. Changed copy rejected.</p>
            ) : (
              <p>
                The server matched the local report and its SHA-256 digest. qubi recovered all{' '}
                {result.audit.plaintextBytes} bytes and rejected a one-byte change.
              </p>
            )}
            <details className={styles.proof}>
              <summary>View audit evidence</summary>
              <dl>
                <dt>Signature and key encapsulation</dt>
                <dd>
                  {result.audit.algorithms.signature} / {result.audit.algorithms.encapsulation}
                </dd>
                <dt>Report SHA-256</dt>
                <dd>{result.sha256}</dd>
                <dt>qubi batch digest</dt>
                <dd>{result.audit.acceptedDigest}</dd>
                <dt>Sealed report</dt>
                <dd>{result.audit.sealedBytes} bytes</dd>
                <dt>Request ID</dt>
                <dd>{result.requestId}</dd>
              </dl>
            </details>
          </>
        )}
      </div>
      {result ? (
        <button type="button" className={styles.action} onClick={() => download(result)}>
          <Download size={17} aria-hidden="true" /> Download report
        </button>
      ) : (
        <button type="button" className={styles.action} onClick={submit} disabled={pending}>
          {pending ? (
            <LoaderCircle size={17} aria-hidden="true" className={styles.spin} />
          ) : (
            <LockKeyhole size={17} aria-hidden="true" />
          )}
          {pending ? 'Auditing report…' : 'Audit report with qubi'}
        </button>
      )}
      <p className={styles.note}>
        {result
          ? 'The download contains plain JSON and the audit result. This check covers the report only.'
          : simple
            ? 'The server checks the simulated report for changes.'
            : 'The server receives this simulated journal through the selected step. It uses fresh keys to test post-quantum protection of the report. This check cannot prove settlement.'}
      </p>
    </section>
  )
}

function duration(ms: number | null) {
  return ms === null ? '—' : ms / 1000 + 's'
}

export default function Incident() {
  const [scenario, setScenario] = useState<ScenarioId>('retry')
  const [step, setStep] = useState(7)
  const replayed = replay(scenario)
  // The diagnosis, evidence and remote audit all see exactly this prefix.
  const report = investigate({ ...replayed, events: replayed.events.slice(0, step) })
  const { journal, decision, diagnosis, metrics, receipt } = report
  const event = journal.events[diagnosis.evidenceStep - 1]
  const observed = describe(event)
  const settled = receipt !== null
  return (
    <div className={styles.desk}>
      <div className={styles.top}>
        <label htmlFor="incident-scenario">Incident scenario</label>
        <span>Simulation</span>
      </div>
      <div className={styles.picker}>
        <select
          id="incident-scenario"
          value={scenario}
          onChange={(e) => setScenario(e.currentTarget.value as ScenarioId)}
        >
          {scenarios.map(({ id, title }) => (
            <option value={id} key={id}>
              {title}
            </option>
          ))}
        </select>
        <ChevronDown size={18} aria-hidden="true" />
      </div>
      <div className={styles.steps}>
        <label htmlFor="incident-step">
          Step {step} / {replayed.events.length}
        </label>
        <input
          id="incident-step"
          aria-label="Incident step"
          type="range"
          min={1}
          max={replayed.events.length}
          value={step}
          onChange={(e) => setStep(e.currentTarget.valueAsNumber)}
        />
      </div>
      <div role="group" aria-label="Jump to step" className={styles.shortcuts}>
        {[3, 7, 8].map((n) => (
          <button type="button" key={n} aria-pressed={step === n} onClick={() => setStep(n)}>
            Step {n}
          </button>
        ))}
      </div>
      <section
        className={styles.case}
        aria-label="Incident diagnosis"
        aria-live="polite"
        data-settled={settled}
      >
        <div className={styles.status}>
          <span>{decision.state}</span>
          <span>
            Base <ArrowRight size={13} aria-hidden="true" /> Arbitrum
          </span>
        </div>
        <h3>{diagnosis.headline}</h3>
        <p>{diagnosis.detail}</p>
        <div className={styles.next}>
          <strong>Next action</strong>
          <span>{diagnosis.next}</span>
        </div>
        <div className={styles.receipt}>
          <ReceiptText size={17} aria-hidden="true" />
          {receipt ? (
            <strong>
              {decision.state === 'refunded' ? 'Refunded' : 'Delivered'} ·{' '}
              {Number(receipt.amount).toLocaleString('en-US')} {receipt.token} on {receipt.chain}
            </strong>
          ) : (
            'No settlement receipt at this step'
          )}
        </div>
      </section>
      <dl className={styles.metrics}>
        {[
          ['Elapsed', duration(metrics.elapsedMs)],
          ['Offline', duration(metrics.offlineMs)],
          ['Status age', duration(metrics.lastStatusAgeMs)],
          ['Status checks', metrics.observations],
          ['Submissions', decision.submissions],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <details className={styles.evidence}>
        <summary>
          <Fingerprint size={18} aria-hidden="true" />
          <span>
            Evidence · Step {diagnosis.evidenceStep} · {observed.title}
          </span>
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <pre>{JSON.stringify(event, null, 2)}</pre>
      </details>
      <IncidentAudit report={report} key={scenario + '-' + step} />
    </div>
  )
}
