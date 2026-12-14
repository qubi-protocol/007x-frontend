'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, CheckCircle2, RotateCcw, Unplug, RefreshCw } from 'lucide-react'
import { investigate, replay } from '@qubi-protocol/007x'
import { IncidentAudit } from '../Incident'
import { useJournalCheck } from '../Verify'
import { Network } from '../Brand'
import styles from './case.module.css'

const journey = [
  {
    step: 3,
    Icon: Unplug,
    action: 'Reconnect',
    detail: 'Your wallet went offline after you hit send. Check the original transfer first.',
  },
  {
    step: 7,
    Icon: RefreshCw,
    action: 'Check retry',
    detail:
      'No. The Stargate call on Arbitrum ran out of gas. 0x is retrying it. No new signature is needed.',
  },
  {
    step: 8,
    Icon: CheckCircle2,
    action: 'Replay',
    detail: 'The money arrived. The tracking number stayed the same. You paid once.',
  },
]
const source = replay('retry')
const api = (process.env.NEXT_PUBLIC_API_URL || 'https://007x-backend.vercel.app').replace(/\/+$/, '')

function Compare({ body, step, ready }: { body: string; step: number; ready: boolean }) {
  const { status, run } = useJournalCheck('inspect', body)
  return (
    <div className={styles.compare}>
      <button type="button" onClick={run} disabled={!ready || status.phase === 'pending'}>
        {status.phase === 'pending'
          ? 'Checking…'
          : status.phase === 'error'
            ? 'Retry API check'
            : 'Check with API'}
      </button>
      <div role="status">
        {status.phase === 'ok' && <strong>The API matches this step.</strong>}
        {status.phase === 'error' && <span>{status.error}</span>}
      </div>
      {status.phase !== 'idle' && (
        <a href={api + '/v1/replay/retry?step=' + step} target="_blank" rel="noreferrer">
          View replay JSON ↗
        </a>
      )}
    </div>
  )
}

export default function Recovery() {
  // The server renders the wallet before the browser can handle the first tap.
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const [position, setPosition] = useState(0)
  const { step, Icon, action, detail } = journey[position]
  const report = investigate({ ...source, events: source.events.slice(0, step) })
  const { journal, decision, diagnosis, receipt } = report
  const hash = journal.originTxHash
  return (
    <section className={styles.case} aria-label="Transfer status">
      <div className={styles.caseHeader}>
        <span>Try it · simulation</span>
        <span>{position + 1} / 3</span>
      </div>
      <div className={styles.progress} aria-hidden="true">
        {journey.map((item, i) => (
          <i key={item.step} data-complete={i <= position} />
        ))}
      </div>
      <h2>Should I send it again?</h2>
      <div className={styles.route}>
        <Network chain="Base" />
        <ArrowRight size={14} />
        <Network chain="Arbitrum" />
        <span>250,000 USDC</span>
      </div>
      <div aria-live="polite" aria-atomic="true" className={styles.finding}>
        <h3 data-done={decision.terminal}>
          <Icon size={21} />
          {receipt ? 'Delivered' : diagnosis.headline}
        </h3>
        <p>{detail}</p>
        <div className={styles.receipt}>
          {receipt
            ? Number(receipt.amount).toLocaleString('en-US') +
              ' ' +
              receipt.token +
              ' on ' +
              receipt.chain
            : 'No receipt yet'}
        </div>
      </div>
      <div className={styles.id}>
        <span title={hash}>
          {hash.slice(0, 10)}…{hash.slice(-6)}
        </span>
        <strong>{decision.submissions} submission</strong>
      </div>
      {!receipt && (
        <button className={styles.mainAction} disabled={!ready} onClick={() => setPosition(position + 1)}>
          {action} <ArrowRight size={19} />
        </button>
      )}
      {receipt && (
        <>
          <p className={styles.hint}>Can qubi catch a one-byte change?</p>
          <IncidentAudit report={report} simple />
        </>
      )}
      <div className={styles.support}>
        <Compare key={step} step={step} body={JSON.stringify(journal)} ready={ready} />
        {receipt && (
          <button onClick={() => setPosition(0)}>
            <RotateCcw size={14} /> Replay
          </button>
        )}
      </div>
    </section>
  )
}
