'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { recheckDelayMs } from '@qubi-protocol/007x'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Copy,
  Headphones,
  RefreshCw,
  Search,
  TriangleAlert,
} from 'lucide-react'
import { api, cases, matches, type CaseId, type Outcome, type Result } from './cases'
import styles from './desk.module.css'

const steps = {
  support: { label: 'Contact support', Icon: Headphones },
  poll: { label: 'Track the retry', Icon: RefreshCw },
  review: { label: 'Review the evidence', Icon: Search },
  done: { label: 'Receipt available', Icon: CircleCheck },
}

type Lookup =
  | { phase: 'loading' }
  | { phase: 'ready'; result: Result; rechecks: number; paused?: string }
  | { phase: 'error'; message: string }

function Reference({ zid }: { zid: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle')
  async function copy() {
    try {
      await navigator.clipboard.writeText(zid)
      setStatus('copied')
    } catch {
      setStatus('manual')
    }
  }
  return (
    <div className={styles.reference}>
      <div>
        <span>Support reference</span>
        <code>{zid}</code>
      </div>
      <button type="button" onClick={copy} aria-label="Copy support reference">
        {status === 'copied' ? <Check size={16} /> : <Copy size={16} />}
        {status === 'copied' ? 'Copied' : 'Copy'}
      </button>
      {status === 'manual' && <small role="status">Select the reference and copy it manually.</small>}
    </div>
  )
}

function Finding({ result, rechecks, paused }: Extract<Lookup, { phase: 'ready' }>) {
  const { decision, receipt } = result
  const { label, Icon } = steps[decision.action]
  return (
    <div className={styles.finding} data-action={decision.action}>
      <div className={styles.action}>
        <Icon size={19} aria-hidden="true" /> {label}
      </div>
      <p className={styles.message}>{result.walletText}</p>
      {decision.zid && <Reference zid={decision.zid} />}
      <div className={styles.facts}>
        <span>{decision.submissions} submission</span>
        <span>{paused ? 'Still unresolved' : result.polling ? 'Keep polling' : 'Polling stopped'}</span>
        <span>{receipt ? 'Settlement receipt' : 'No settlement receipt'}</span>
      </div>
      {receipt && (
        <div className={styles.receipt}>
          <strong>
            {Number(receipt.amount).toLocaleString('en-US')} {receipt.token} on {receipt.chain}
          </strong>
          <span>
            {result.id === 'destination' || result.id === 'xbridge'
              ? 'Matched against simulated destination logs'
              : 'From the original transfer simulation'}
          </span>
          <code>{receipt.txHash}</code>
        </div>
      )}
      <h3>What the evidence shows</h3>
      <p className={styles.evidence}>{result.evidence}</p>
      {result.id === 'xbridge' && result.polling && (
        <div className={styles.followup}>
          <span>{paused ?? `Rechecks completed ${rechecks} of 2. Keeping the same submission.`}</span>
          <strong>Simulate the next status</strong>
          <div>
            <button onClick={() => window.history.pushState(null, '', '/recovery?case=xbridge&outcome=delivered')}>
              Simulate delivery
            </button>
            <button onClick={() => window.history.pushState(null, '', '/recovery?case=xbridge&outcome=failed')}>
              Simulate failure
            </button>
          </div>
        </div>
      )}
      <details className={styles.details}>
        <summary>API details</summary>
        <dl>
          <dt>State</dt>
          <dd>
            {decision.state} · {decision.terminal ? 'terminal' : 'nonterminal'}
          </dd>
          <dt>Action</dt>
          <dd>{decision.action}</dd>
          <dt>Reason</dt>
          <dd>{decision.reason}</dd>
          {decision.bridge && (
            <>
              <dt>Bridge</dt>
              <dd>{decision.bridge}</dd>
            </>
          )}
          <dt>Request ID</dt>
          <dd>{result.requestId}</dd>
          <dt>SHA-256</dt>
          <dd>{result.sha256}</dd>
        </dl>
      </details>
    </div>
  )
}

function LookupCase({ id, url, outcome }: { id: CaseId; url: string; outcome: Outcome | null }) {
  const [lookup, setLookup] = useState<Lookup>({ phase: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let deadline: number
    let next: number
    function failed(message: string) {
      setLookup(previous => previous.phase === 'ready'
        ? { ...previous, paused: 'Recheck unavailable. Keep this reference and contact support.' }
        : { phase: 'error', message })
    }
    async function read(rechecks: number) {
      deadline = window.setTimeout(() => {
        controller.abort()
        failed('The check timed out. The transfer status is unknown.')
      }, 12_000)
      try {
        const response = await fetch(url, {
          signal,
          credentials: 'omit',
          cache: 'no-store',
          referrerPolicy: 'no-referrer',
          redirect: 'error',
        })
        if (!response.ok) throw new Error()
        const result: unknown = await response.json()
        if (signal.aborted) return
        if (!matches(result, id, outcome)) return failed('The response does not match this case. Status withheld.')
        if (id === 'xbridge' && result.polling) {
          const delay = recheckDelayMs(result.decision, rechecks)
          if (delay === null) {
            setLookup({ phase: 'ready', result, rechecks, paused: 'Still open after two rechecks. Give the reference above to 0x support.' })
            return
          }
          next = window.setTimeout(() => void read(rechecks + 1), delay)
        }
        setLookup({ phase: 'ready', result, rechecks })
      } catch {
        if (!signal.aborted) {
          failed('Could not read the API. The transfer status is unknown.')
        }
      } finally {
        window.clearTimeout(deadline)
      }
    }
    void read(0)
    return () => {
      window.clearTimeout(deadline)
      window.clearTimeout(next)
      controller.abort()
    }
  }, [id, url, attempt, outcome])

  if (lookup.phase === 'ready') return <Finding {...lookup} />
  if (lookup.phase === 'loading') return <p className={styles.wait}>Checking the simulated transfer…</p>
  return (
    <div className={styles.wait} role="alert">
      <TriangleAlert size={24} />
      <p>{lookup.message} No new payment was sent.</p>
      <button
        type="button"
        onClick={() => {
          setLookup({ phase: 'loading' })
          setAttempt(attempt + 1)
        }}
      >
        <RefreshCw size={16} /> Retry check
      </button>
    </div>
  )
}

function number(index: number) {
  return String(index + 1).padStart(2, '0')
}

export default function Desk() {
  const params = useSearchParams()
  const query = params.getAll('case')
  const outcomes = params.getAll('outcome')
  const outcome = outcomes[0] ?? null
  const index = cases.findIndex(({ id }) => id === (query[0] ?? 'failed') && query.length <= 1)
  const current = cases[index]
  function choose(i: number) {
    if ((i !== index || outcome !== null) && cases[i]) {
      window.history.pushState(null, '', '/recovery?case=' + cases[i].id)
    }
  }
  if (!current || outcomes.length > 1 || (outcome !== null &&
    (current.id !== 'xbridge' || (outcome !== 'delivered' && outcome !== 'failed')))) {
    return (
      <section className={styles.wait}>
        <h2>Unknown case</h2>
        <button onClick={() => choose(0)}>
          Open the first case <ArrowRight size={16} />
        </button>
      </section>
    )
  }
  const url = api + '/v1/recovery/' + current.id + (outcome ? '?outcome=' + outcome : '')
  const next = (index + 1) % cases.length
  return (
    <div className={styles.grid}>
      <nav className={styles.list} aria-label="Recovery cases">
        {cases.map(({ id, name }, i) => (
          <button type="button" key={id} onClick={() => choose(i)} aria-pressed={index === i}>
            <span>{number(i)}</span>
            {name}
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        ))}
      </nav>
      <div className={styles.picker}>
        <select
          aria-label="Recovery case"
          value={current.id}
          onChange={(e) => choose(e.target.selectedIndex)}
        >
          {cases.map(({ id, name }, i) => (
            <option key={id} value={id}>
              {number(i)} · {name}
            </option>
          ))}
        </select>
        <ChevronDown size={18} aria-hidden="true" />
      </div>
      <section aria-label="Case result" className={styles.panel}>
        <div className={styles.ticket}>
          <h2>{current.name}</h2>
          <span>
            Case {number(index)} / {cases.length}
          </span>
        </div>
        <div aria-live="polite">
          <LookupCase key={url} id={current.id} url={url} outcome={outcome} />
        </div>
        <div className={styles.controls}>
          <a href={url} target="_blank" rel="noreferrer">
            Raw API JSON <ArrowUpRight size={15} />
          </a>
          <button type="button" onClick={() => choose(next)}>
            {next === 0 ? 'First case' : 'Next case'} <ArrowRight size={17} />
          </button>
        </div>
      </section>
    </div>
  )
}
