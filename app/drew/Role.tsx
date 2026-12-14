'use client'

import { useState } from 'react'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { investigate, replay, scenarios } from '@qubi-protocol/007x'
import EvmEvidence from '../EvmEvidence'
import { useJournalCheck } from '../Verify'
import { BridgeCheck, Replay, ToolCheck } from './Replay'
import styles from './case.module.css'

const repo = 'https://github.com/qubi-protocol/007x'
const source = repo + '/blob/main/'
const docs = source + 'docs/'
const review = docs + 'design-review.md'
const archive = repo + '/blob/44d11bd39a84e1fa33c9e1e27783042402cef377/docs/'
const measurements = archive + 'release-review.md#what-happened-under-load'
const transferReport = archive + 'evm-transfer.md'
const backend = repo + '-backend/blob/main/'
const runbook = backend + 'docs/incident.md'
const veyro = 'https://github.com/veyro-real/.github/blob/8f97e10afddb6210c2634938dcb7b6c75e70e281/profile/README.md'
const api = (process.env.NEXT_PUBLIC_API_URL || 'https://007x-backend.vercel.app').replace(/\/+$/, '')

type Example = {
  title: string
  text: string
  demo?: 'api' | 'timing' | 'incident' | 'refund' | 'approval' | 'diagram' | 'tools' | 'policy' | 'bridge'
  links: [string, string][]
}

const groups: { name: string; examples: Example[] }[] = [
  {
    name: 'What you’ll do',
    examples: [
      {
        title: 'Build a trading API',
        text: 'I built a recovery endpoint for stalled swaps. Pick a moment to compare the local Rust engine with the deployed API.',
        demo: 'api',
        links: [
          ['API docs', api],
          ['OpenAPI', api + '/openapi.json'],
          ['SDK example', docs + 'sdk.md'],
        ],
      },
      {
        title: 'Extend support for chains and bridges',
        text: 'The same status can mean different things on different bridges. I extended the SDK to distinguish a Stargate retry from an xBridge support case. Both keep tracking one payment. I also kept older saved transfers readable.',
        demo: 'bridge',
        links: [
          ['Try Stargate', '/recovery?case=stargate'],
          ['Try xBridge', '/recovery?case=xbridge'],
          ['SDK compatibility', docs + 'sdk.md#keeping-earlier-exports-usable'],
          ['Bridge rollout plan', review + '#proposed-change--add-a-bridge'],
        ],
      },
      {
        title: 'Keep the API reliable on call',
        text: 'I separated diagnosis from the more expensive audit. When an audit is rate limited, support can still get the same report and digest. I published the first failed replay request alongside the repeat run.',
        demo: 'timing',
        links: [
          ['On-call guide', runbook],
          ['Targets and results', measurements],
          ['First run', archive + 'evidence/v013/staging-first.json'],
          ['Repeat run', archive + 'evidence/v013/staging-repeat.json'],
        ],
      },
      {
        title: 'Investigate a stuck transfer',
        text: 'The wallet went offline first. The delay came later, when the call on Arbitrum ran out of gas. I kept that cause in the report even after delivery.',
        demo: 'incident',
        links: [
          ['See a permanent failure', '/recovery'],
          ['Investigate the events', '/#incident'],
          ['Trace a real payment', transferReport],
        ],
      },
      {
        title: 'Work with product, legal and GTM',
        text: 'A support agent needs to trace a failed request. A customer needs a clear next step. I designed the API to connect those answers without putting the payment history in application logs.',
        demo: 'policy',
        links: [
          ['Launch decisions', review],
          ['Logging code', backend + 'src/index.ts'],
        ],
      },
      {
        title: 'Write designs and review changes',
        text: 'A review caught a case where a failure on someone else’s transfer could close yours. I changed the adapter to check the route and original transaction first. A mismatch now leaves the case open and hides the unrelated support ID.',
        demo: 'diagram',
        links: [
          ['Design review', review],
          ['PR checklist', review + '#pull-request-checks'],
          ['Regression test', repo + '/blob/7741a2cd3fd554847dcc569802d8bd98dd3b8842/packages/sdk/test/observer.test.mjs#L81-L110'],
          ['Full architecture', docs + 'architecture.md'],
        ],
      },
    ],
  },
  {
    name: 'Who you are',
    examples: [
      {
        title: 'Own the full product',
        text: 'I have 30+ years in software engineering. For 007X I took one cross-chain support problem from the recovery rules through the SDK, web API, tests and deployed interface.',
        links: [
          ['Protocol', repo],
          ['Backend', repo + '-backend'],
          ['Frontend', repo + '-frontend'],
          ['Deployed checks', repo + '-frontend/actions/workflows/deployed.yml'],
        ],
      },
      {
        title: 'Build for developers',
        text: 'The SDK, CLI and API can replay the same events. A developer can reproduce a support case locally without a wallet or API key.',
        links: [
          ['Use the SDK', docs + 'sdk.md'],
          ['Run the CLI', archive + 'tools.md#run-the-cli'],
          ['API contract', api + '/openapi.json'],
          ['API tests', backend + 'test/http.test.mjs'],
        ],
      },
      {
        title: 'Understand EVM approvals and gas',
        text: 'I decode the approval from contract calldata and calculate the fee from a sample receipt. Try adding the smallest possible unit to the allowance.',
        demo: 'approval',
        links: [
          ['Real approval and gas', transferReport + '#1-approval'],
          ['Inspect the code', repo + '-frontend/blob/main/app/EvmEvidence.tsx'],
          ['Approval tests', repo + '-frontend/blob/main/tests/evm.spec.ts'],
        ],
      },
      {
        title: 'Design for growth',
        text: 'The browser can still explain a transfer when the API goes offline. I documented where the current per-instance audit limit breaks down and how I would enforce a shared limit across replicas.',
        links: [
          ['Scaling plan', review + '#on-call-and-at-scale'],
          ['Staging measurements', measurements],
          ['Request flow', '/architecture.svg'],
        ],
      },
      {
        title: 'Use AI with engineering judgment',
        text: 'I use AI to suggest failure cases and turn them into repeatable tests. My four read-only MCP tools let an assistant inspect a transfer. The SDK checks the event history, and the tools have no signing or broadcast capability.',
        demo: 'tools',
        links: [
          ['MCP tools', docs + 'tools.md#connect-an-mcp-client'],
          ['MCP implementation', source + 'packages/tools/src/mcp.ts'],
          ['MCP tests', source + 'packages/tools/tests/mcp.test.mjs'],
        ],
      },
      {
        title: 'Explain tradeoffs clearly',
        text: 'A missing confirmation does not tell you that a payment failed. I show the sender what to do, then give support the event and request ID behind that answer.',
        demo: 'incident',
        links: [
          ['Plain-English walkthrough', '/recovery.svg'],
          ['Operator guide', runbook],
        ],
      },
      {
        title: 'Ship responsibly',
        text: 'I published both staging runs, including the first error. If a qubi audit is unavailable, the wallet can still offer a verified plain diagnosis. A mismatch blocks the download. Every example identifies what the evidence establishes.',
        links: [
          ['Both staging runs', measurements],
          ['Test the failure paths', repo + '-frontend/blob/main/tests/incident.spec.ts'],
          ['Check the builds', repo + '/actions'],
        ],
      },
    ],
  },
  {
    name: 'Nice to have',
    examples: [
      {
        title: 'Cross-chain transfers',
        text: 'I modeled delivery on Arbitrum, a retry after a gas failure and a refund on Base. The SDK checks the bridge step against the intended destination. It can compare the token, recipient and amount with a destination receipt through a separate RPC connection.',
        demo: 'refund',
        links: [
          ['Check destination evidence', '/recovery?case=destination'],
          ['Try the three missions', '/#missions'],
          ['Decode the Across payment', transferReport],
          ['Read-only checks', docs + 'sdk.md#optional-server-side-observations'],
        ],
      },
      {
        title: 'Solana and Veyro',
        text: 'I built Veyro’s SDK and CLI on Solana for delegated spending limits and safe retries. I brought the same question to 007X. How can a wallet resume tracking without submitting a second payment?',
        links: [
          ['Read the Veyro design', veyro],
          ['007X recovery rules', docs + 'protocol.md'],
        ],
      },
      {
        title: 'Rust and TypeScript',
        text: 'I compiled the Rust recovery engine to WebAssembly. The TypeScript SDK uses it in the browser, Express service, CLI and MCP server.',
        links: [
          ['Signed release', repo + '/releases/tag/v0.1.3'],
          ['Rust engine', source + 'programs/recovery/src/lib.rs'],
          ['TypeScript SDK', source + 'packages/sdk/src/journal.ts'],
          ['Integration tests', source + 'packages/sdk/test/incident.test.mjs'],
        ],
      },
    ],
  },
]

const refund = investigate(replay('refund'))
function Reliability() {
  const { status, run } = useJournalCheck('inspect', JSON.stringify(replay('retry')), true)
  return (
    <div className={styles.lab}>
      <div className={styles.labLabel}>Two staging runs · Simulated transfers</div>
      <strong>40 of 40 diagnoses succeeded under audit pressure.</strong>
      <span>Three audit requests were throttled. One of 20 replays had a transport error in the first run. All 20 passed on repeat.</span>
      <details>
        <summary>Compare p95 response times</summary>
        <table>
          <thead><tr><th>Route</th><th>First</th><th>Repeat</th></tr></thead>
          <tbody>
            <tr><th>Replay</th><td>639 ms</td><td>384 ms</td></tr>
            <tr><th>Diagnosis</th><td>327 ms</td><td>358 ms</td></tr>
            <tr><th>Audit</th><td>333 ms</td><td>336 ms</td></tr>
          </tbody>
        </table>
        <span>95% of successful requests finished within the listed time. Each run used 20 replays and 20 diagnoses at concurrency 3, plus 10 audits at concurrency 2. These samples describe staging only.</span>
      </details>
      <div className={styles.result} role="status">
        {status.phase === 'pending' && 'Checking the live API…'}
        {status.phase === 'error' && <span>{status.error}</span>}
        {status.phase === 'ok' && (
          <>
            <strong>{status.result.elapsedMs} ms · One live browser check</strong>
            <span>Includes the network and local verification of a simulated transfer.</span>
            <code>Request ID {status.result.requestId}</code>
          </>
        )}
      </div>
      <button className={styles.runCheck} onClick={run} disabled={status.phase === 'pending'}>
        Check latency again
      </button>
    </div>
  )
}

function Sample({ demo }: { demo: Example['demo'] }) {
  switch (demo) {
    case 'timing':
      return <Reliability />
    case 'api':
      return <Replay />
    case 'bridge':
      return <BridgeCheck />
    case 'tools':
      return <ToolCheck />
    case 'policy':
      return (
        <div className={styles.result}>
          <strong>Launch plan · Simulated gas failure</strong>
          <span>Wallet copy — “Delivery is retrying. You don’t need to send again.”</span>
          <span>Support — Look up the request ID, state and duration. Escalate a permanent failure with the provider reference.</span>
          <span>Privacy review — Agree on retention and export access before onboarding a partner.</span>
        </div>
      )
    case 'diagram':
      return (
        <a className={styles.diagram} target="_blank" href="/recovery.svg" rel="noreferrer">
          <img src="/recovery.svg" alt="Expand the recovery sequence diagram" />
        </a>
      )
    case 'approval':
      return <EvmEvidence expanded scenario={scenarios.find((s) => s.id === 'retry')!} />
    case 'refund':
      return (
        <div className={styles.result}>
          <strong>
            Simulated refund · {Number(refund.receipt?.amount).toLocaleString('en-US')}{' '}
            {refund.receipt?.token} on {refund.receipt?.chain}
          </strong>
          <span>
            {refund.diagnosis.headline} · {refund.decision.submissions} submission
          </span>
        </div>
      )
    case 'incident':
      return <Replay initialStep={8} />
    default:
      return null
  }
}

export default function Role() {
  const [group, choose] = useState(0)
  const [active, expand] = useState<number | null>(0)
  return (
    <div className={styles.rows}>
      <div className={styles.switcher} role="group" aria-label="Sections of the 0x role">
        {groups.map(({ name }, i) => (
          <button
            key={name}
            aria-pressed={group === i}
            onClick={() => {
              choose(i)
              expand(0)
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {groups[group].examples.map(({ title, text, demo, links }, index) => {
        const open = active === index
        const id = 'example-' + group + '-' + index
        return (
          <div key={id} className={styles.row}>
            <h3>
              <button
                aria-expanded={open}
                aria-controls={id}
                onClick={(event) => {
                  const heading = event.currentTarget
                  expand(open ? null : index)
                  // Collapsing a long example above can move this heading off screen.
                  requestAnimationFrame(() => {
                    if (heading.getBoundingClientRect().top < 0) heading.scrollIntoView()
                  })
                }}
              >
                {title}
                <ChevronDown size={18} aria-hidden="true" />
              </button>
            </h3>
            <div id={id} hidden={!open}>
              {open && (
                <>
                  <p>{text}</p>
                  <Sample demo={demo} />
                  <div className={styles.links}>
                    {links.map(([label, href]) => (
                      <a key={label} href={href} target="_blank" rel="noreferrer">
                        {label} <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
