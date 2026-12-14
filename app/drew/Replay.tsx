'use client'

import { useState } from 'react'
import { evaluate, investigate, recheckDelayMs, replay, restore, walletGuidance } from '@qubi-protocol/007x'
import { useJournalCheck } from '../Verify'
import styles from './case.module.css'

const sample = replay('retry')
const checkpoints = [
  [3, 'Offline'],
  [5, 'Base confirmed'],
  [7, 'Gas failure'],
  [8, 'Delivered'],
] as const

function reportAt(step: number) {
  return investigate({ ...sample, events: sample.events.slice(0, step) })
}

function Checkpoint({ step }: { step: number }) {
  const { journal, decision, receipt, diagnosis } = reportAt(step)
  const body = JSON.stringify(journal)
  const { status, run } = useJournalCheck('inspect', body)
  return (
    <>
      <div className={styles.result} aria-live="polite">
        <code>Event {step} · {decision.submissions} submission · {receipt ? 'Receipt available' : 'No receipt'}</code>
        <strong>{diagnosis.next}</strong>
        {receipt && <span>{Number(receipt.amount).toLocaleString('en-US')} {receipt.token} on {receipt.chain}</span>}
        <span>Evidence at event {diagnosis.evidenceStep} · {diagnosis.headline}</span>
      </div>
      <button className={styles.runCheck} onClick={run} disabled={status.phase === 'pending'}>
        {status.phase === 'pending' ? 'Checking…' : status.phase === 'ok' ? 'Run again' : 'Run live API check'}
      </button>
      <div role="status">
        {status.phase === 'error' && <span>{status.error}</span>}
        {status.phase === 'ok' && (
          <>
            <strong>API matches the SDK · {status.result.elapsedMs} ms</strong>
            <code>Request ID {status.result.requestId}</code>
          </>
        )}
      </div>
      <details>
        <summary>POST /v1/inspect · {status.phase === 'ok' ? 'Request and response' : 'Request body'}</summary>
        <pre>{JSON.stringify(journal, null, 2)}</pre>
        {status.phase === 'ok' && (
          <>
            <span>Verified response fields</span>
            <pre>{JSON.stringify({
              requestId: status.result.requestId,
              sha256: status.result.digest,
              ...status.result.inspection,
            }, null, 2)}</pre>
          </>
        )}
      </details>
    </>
  )
}

export function Replay({ initialStep = 7 }: { initialStep?: number }) {
  const [step, setStep] = useState(initialStep)
  return (
    <div className={styles.lab}>
      <div className={styles.labLabel}>Simulation · Inspect one transfer</div>
      <div className={styles.options} role="group" aria-label="Transfer checkpoints">
        {checkpoints.map(([n, name]) => (
          <button key={n} aria-pressed={step === n} onClick={() => setStep(n)}>{name}</button>
        ))}
      </div>
      <Checkpoint key={step} step={step} />
    </div>
  )
}

const bridges = [
  ['stargate', 'Stargate'],
  ['xbridge', 'xBridge'],
  [undefined, 'Unknown'],
] as const

export function BridgeCheck() {
  const [bridge, select] = useState<string | undefined>('stargate')
  const decision = evaluate([
    { kind: 'submitted', at: 0 },
    {
      kind: 'status',
      at: 1000,
      status: 'bridge_failed',
      failure: { status: 'manual_action_required', reason: 'out_of_gas' },
      bridge,
      zid: 'sim-demo-001',
    },
  ])
  const delay = recheckDelayMs(decision)
  return (
    <div className={styles.lab}>
      <div className={styles.labLabel}>Simulation · Change only the bridge</div>
      <div className={styles.options} role="group" aria-label="Bridge identity">
        {bridges.map(([id, name]) => (
          <button key={name} aria-pressed={bridge === id} onClick={() => select(id)}>{name}</button>
        ))}
      </div>
      <div className={styles.result} role="status">
        <strong>{walletGuidance(decision)}</strong>
        <span>{decision.submissions} submission · {delay ? `Recheck after ${delay / 1000} seconds` : 'Needs review'}</span>
        <code>manual_action_required → {decision.action}</code>
      </div>
    </div>
  )
}

function validateDuplicate() {
  const { journal } = reportAt(7)
  // Verify the control before checking the altered copy through the same SDK entry point.
  restore(JSON.stringify(journal))
  const duplicate = { kind: 'submitted', at: 14000 }
  try {
    restore(JSON.stringify({ ...journal, events: [...journal.events, duplicate] }))
    return 'Unexpected result. The SDK accepted the duplicate submission.'
  } catch (error) {
    if (error instanceof Error && error.message === 'Unexpected journal event') {
      return 'Original accepted. The SDK rejected the copy with a second submission.'
    }
    return 'The check was inconclusive. Review the SDK result.'
  }
}

export function ToolCheck() {
  const [result, setResult] = useState('')
  return (
    <div className={styles.lab}>
      <div className={styles.labLabel}>Local SDK check · Simulated data</div>
      <span>What if an assistant recommends paying twice? Add a second submission to a copy of the journal.</span>
      <button className={styles.runCheck} onClick={() => setResult(validateDuplicate())}>
        Test a duplicate submission
      </button>
      <div role="status">{result}</div>
    </div>
  )
}
