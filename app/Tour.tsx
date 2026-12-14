'use client'

import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ExternalLink, RadioTower } from 'lucide-react'
import { investigate, replay, scenarios } from '@qubi-protocol/007x'
import Incident from './Incident'
import EvmEvidence from './EvmEvidence'
import Proof from './Proof'
import styles from './Tour.module.css'

const chapters = ['Transfer', 'Approval', 'Incident', 'API', 'Proof']
const repo = 'https://github.com/qubi-protocol/007x'
const api = (process.env.NEXT_PUBLIC_API_URL || 'https://007x-backend.vercel.app').replace(/\/+$/, '')

function Tracking() {
  const [step, set] = useState(3)
  const source = replay('retry')
  const report = investigate({ ...source, events: source.events.slice(0, step) })
  return (
    <>
      <div className={styles.art}>
        <img src="/retry.webp" alt="" />
        <span>Base → Arbitrum · Simulation</span>
        <strong>250,000 USDC</strong>
      </div>
      <h3>Did the money move?</h3>
      <p>
        The sender lost their connection after submitting a transfer. Sending it again could pay twice.
        Follow the original transaction through a destination failure, a retry and a receipt.
      </p>
      <div className={styles.track} aria-live="polite">
        <b>
          <RadioTower size={16} /> Step {step} · {report.decision.state}
        </b>
        <span>
          {step === 3
            ? 'The app lost contact. It still has the original tracking number.'
            : 'The app is back online. The origin network confirmed the transfer. The bridge is still working.'}
        </span>
        <code>
          {report.journal.originTxHash.slice(0, 10)}…{report.journal.originTxHash.slice(-6)} ·{' '}
          {report.decision.submissions} submission
        </code>
        <button onClick={() => set(step === 3 ? 6 : 3)}>
          {step === 3 ? 'Reconnect to original transfer' : 'Replay interruption'}
        </button>
      </div>
      <details className={styles.diagram}>
        <summary>See how recovery works</summary>
        <a href="/recovery.svg" target="_blank" rel="noreferrer">
          <img
            alt="Numbered sequence of saving, reconnecting, waiting for evidence and checking a report"
            src="/recovery.svg"
          />
          Open full diagram <ExternalLink size={14} />
        </a>
      </details>
    </>
  )
}

function Engineering() {
  return (
    <>
      <h3>Trace a support ticket back to the API</h3>
      <p>
        Every audited report includes a request ID. An operator can match it to a log with the route,
        response time, status and diagnosis. The service keeps the journal and keys out of that log.
      </p>
      <div className={styles.references}>
        <a href={api + '/v1/replay/retry?step=7'} target="_blank" rel="noreferrer">
          Read the pending response <ExternalLink size={16} />
        </a>
        <a href={api + '/v1/replay/retry?step=8'} target="_blank" rel="noreferrer">
          Compare the receipt <ExternalLink size={16} />
        </a>
        <a href={api + '/openapi.json'} target="_blank" rel="noreferrer">
          Inspect the OpenAPI contract <ExternalLink size={16} />
        </a>
      </div>
      <h3>Reproduce the decision</h3>
      <p>
        The TypeScript SDK calls a Rust engine compiled to WebAssembly. These two commands run offline
        from a built protocol checkout.
      </p>
      <pre>
        {'npm run --silent cli -- replay retry --step 7\nnpm run --silent cli -- replay retry --step 8'}
      </pre>
      <p>
        The same journal works in a read-only MCP session. To investigate an existing transfer outside the
        simulator, the SDK can compare a 0x status with the original chain’s transaction receipt using
        operator-supplied credentials.
      </p>
      <div className={styles.references}>
        <a href={repo + '/blob/main/docs/sdk.md'} target="_blank" rel="noreferrer">
          SDK and EVM reads <ExternalLink size={16} />
        </a>
        <a href={repo + '/blob/main/docs/tools.md'} target="_blank" rel="noreferrer">
          CLI and MCP setup <ExternalLink size={16} />
        </a>
        <a href={repo + '-backend/blob/main/docs/incident.md'} target="_blank" rel="noreferrer">
          On-call guide and timing data <ExternalLink size={16} />
        </a>
        <a href={repo + '/blob/main/docs/architecture.md'} target="_blank" rel="noreferrer">
          Explore the Mermaid architecture <ExternalLink size={16} />
        </a>
        <a href="/architecture.svg" target="_blank" rel="noreferrer">
          Open the full request sequence <ExternalLink size={16} />
        </a>
      </div>
    </>
  )
}

export default function Tour({ finish }: { finish: () => void }) {
  const [index, setIndex] = useState(() =>
    typeof window !== 'undefined' && window.location.hash === '#approval' ? 1 : 0,
  )
  const ref = useRef<HTMLDivElement>(null)
  function move(i: number) {
    if (i >= chapters.length) return finish()
    setIndex(i)
    ref.current?.closest('dialog')?.scrollTo({ top: 0 })
    ref.current?.focus({ preventScroll: true })
  }
  const next = index === chapters.length - 1 ? 'Finish tour' : 'Next · ' + chapters[index + 1]
  return (
    <div className={styles.tour} ref={ref} tabIndex={-1}>
      <nav aria-label="Tour chapters" className={styles.chapters}>
        {chapters.map((chapter, i) => (
          <button key={chapter} aria-current={index === i ? 'step' : undefined} onClick={() => move(i)}>
            {chapter}
          </button>
        ))}
      </nav>
      <div className={styles.controls}>
        <button disabled={index === 0} aria-label="Previous chapter" onClick={() => move(index - 1)}>
          <ArrowLeft size={17} />
        </button>
        <span aria-live="polite">
          {index + 1} / {chapters.length} · {chapters[index]}
        </span>
        <button onClick={() => move(index + 1)}>
          {next} <ArrowRight size={16} />
        </button>
      </div>
      {index === 0 && <Tracking />}
      {index === 1 && (
        <>
          <h3>What did the sender authorize?</h3>
          <p>
            An allowance limits how much an app can spend. Open the sample below and add one tiny unit.
            The decoded amount now exceeds the intended limit.
          </p>
          <EvmEvidence
            expanded={typeof window !== 'undefined' && window.location.hash === '#approval'}
            scenario={scenarios.find((s) => s.id === 'retry')!}
          />
          <p>
            The sample also separates the cost of running code from the transfer amount. An approval alone
            can’t tell you whether anyone got paid.
          </p>
        </>
      )}
      {index === 2 && (
        <>
          <h3>What held up delivery?</h3>
          <p>
            At step 7 the destination ran out of gas, the budget for running its code. Audit the report,
            then try step 8. Compare the cause with the outcome. Choose Wrong Currency? to investigate a
            refund.
          </p>
          <Incident />
        </>
      )}
      {index === 3 && <Engineering />}
      {index === 4 && (
        <>
          <Proof />
          <p className="credit">
            Drew Raines reports running more than one billion simulations during qubi research. The two
            public receipts above can be checked independently. They do not establish the simulation
            count.
          </p>
        </>
      )}
      <button className={styles.continue} onClick={() => move(index + 1)}>
        {index === chapters.length - 1 ? 'Return to simulator' : 'Continue to ' + chapters[index + 1]}
        <ArrowRight size={16} />
      </button>
    </div>
  )
}
