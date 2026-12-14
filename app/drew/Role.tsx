'use client'

import { useState } from 'react'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { investigate, replay, scenarios } from '@qubi-protocol/007x'
import EvmEvidence from '../EvmEvidence'
import { useJournalCheck } from '../Verify'
import styles from './case.module.css'

const repo = 'https://github.com/qubi-protocol/007x'
const source = repo + '/blob/main/'
const docs = source + 'docs/'
const review = docs + 'design-review.md'
const backend = repo + '-backend/blob/main/'
const runbook = backend + 'docs/incident.md'
const veyro = 'https://github.com/veyro-real/.github/blob/8f97e10afddb6210c2634938dcb7b6c75e70e281/profile/README.md'
const api = (process.env.NEXT_PUBLIC_API_URL || 'https://007x-backend.vercel.app').replace(/\/+$/, '')

type Example = {
  title: string
  text: string
  demo?: 'api' | 'timing' | 'incident' | 'refund' | 'approval' | 'diagram'
  links: [string, string][]
}

const groups: { name: string; examples: Example[] }[] = [
  {
    name: 'What you’ll do',
    examples: [
      {
        title: 'Build a trading API',
        text: 'I started with a wallet support question. Has the customer already paid? I shipped an API that rebuilds a simulated transfer and tells the wallet what to do next.',
        demo: 'api',
        links: [
          ['API docs', api],
          ['OpenAPI', api + '/openapi.json'],
          ['SDK example', docs + 'sdk.md'],
        ],
      },
      {
        title: 'Extend support for chains and bridges',
        text: 'I separated provider data from the recovery rules. Here a swap finishes before a bridge expires. The customer gets USDC back even though they started with WETH. My design review proposes how to add another bridge.',
        demo: 'refund',
        links: [
          ['Read the adapter', source + 'packages/sdk/src/observer.ts'],
          ['Bridge rollout plan', review],
        ],
      },
      {
        title: 'Keep the API reliable on call',
        text: 'I set request limits and timeouts. Expensive audits have a separate limit so status checks can continue. Each request gets an ID for support.',
        demo: 'timing',
        links: [
          ['On-call guide', runbook],
          ['Timing check', backend + 'scripts/check-replay.mjs'],
          ['Limit tests', backend + 'test/http.test.mjs'],
        ],
      },
      {
        title: 'Investigate a stuck transfer',
        text: 'The wallet went offline first. The delay came later, when the call on Arbitrum ran out of gas. I kept that cause in the report even after delivery.',
        demo: 'incident',
        links: [
          ['See a permanent failure', '/recovery'],
          ['Investigate the events', '/#incident'],
          ['Compare chain receipts', docs + 'sdk.md#optional-server-side-observations'],
        ],
      },
      {
        title: 'Work with product, legal and GTM',
        text: 'Support needs a way to find the request. I log its ID and outcome while keeping payment details out of application logs. My launch plan covers privacy review, customer messaging and partner escalation.',
        links: [
          ['Launch decisions', review],
          ['Logging code', backend + 'src/index.ts'],
        ],
      },
      {
        title: 'Write designs and review changes',
        text: 'I documented the decision to resume tracking. My review checklist asks whether a change could allow a second submission or display a receipt too early.',
        demo: 'diagram',
        links: [
          ['Design review', review],
          ['PR checklist', review + '#pull-request-checks'],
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
        ],
      },
      {
        title: 'Build for developers',
        text: 'The SDK, CLI and API can replay the same events. A developer can reproduce a support case locally without a wallet or API key.',
        links: [
          ['Use the SDK', docs + 'sdk.md'],
          ['Run the CLI', docs + 'tools.md'],
          ['API tests', backend + 'test/http.test.mjs'],
        ],
      },
      {
        title: 'Understand EVM approvals and gas',
        text: 'I decode the approval from contract calldata and calculate the fee from a sample receipt. Try adding the smallest possible unit to the allowance.',
        demo: 'approval',
        links: [
          ['Inspect the code', repo + '-frontend/blob/main/app/EvmEvidence.tsx'],
          ['Approval tests', repo + '-frontend/blob/main/tests/evm.spec.ts'],
        ],
      },
      {
        title: 'Design for growth',
        text: 'The browser can still explain a transfer when the API goes offline. I documented where the current per-instance audit limit breaks down and how I would enforce a shared limit across replicas.',
        links: [
          ['Scaling plan', review + '#on-call-and-at-scale'],
          ['Request flow', '/architecture.svg'],
        ],
      },
      {
        title: 'Use AI with engineering judgment',
        text: 'I built four read-only MCP tools so an assistant can investigate a transfer. Rust evaluates the event order. The SDK checks for a settlement amount and transaction hash before it shows a receipt.',
        links: [
          ['MCP tools', docs + 'tools.md#connect-an-mcp-client'],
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
        text: 'I keep simulations clearly labeled. If the API disagrees with a local replay, the interface reports the mismatch. If the report check fails, the download stays unavailable.',
        links: [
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
          ['Try the three missions', '/'],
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
          ['Rust engine', source + 'programs/recovery/src/lib.rs'],
          ['TypeScript SDK', source + 'packages/sdk/src/journal.ts'],
          ['Integration tests', source + 'packages/sdk/test/incident.test.mjs'],
        ],
      },
    ],
  },
]

const original = replay('retry')
const pending = investigate({ ...original, events: original.events.slice(0, 7) })
const delivered = investigate(original)
const refund = investigate(replay('refund'))
function ApiResult({ timing }: { timing: boolean }) {
  const { status, run } = useJournalCheck(
    'inspect',
    JSON.stringify(timing ? original : pending.journal),
    true,
  )
  return (
    <div className={styles.result} role="status">
      {status.phase === 'pending' && 'Checking the live API…'}
      {status.phase === 'error' && (
        <>
          {status.error} <button onClick={run}>Try again</button>
        </>
      )}
      {status.phase === 'ok' && (
        <>
          <strong>
            {timing
              ? status.result.elapsedMs + ' ms · One check from this browser'
              : 'Live API matched · One submission · Retry in progress'}
          </strong>
          <span>
            {timing
              ? 'Includes network time and browser verification. This is one sample.'
              : 'The sender can wait. No new signature is needed.'}
          </span>
          <code>Request ID {status.result.requestId}</code>
        </>
      )}
    </div>
  )
}

function Sample({ demo }: { demo: Example['demo'] }) {
  switch (demo) {
    case 'timing':
    case 'api':
      return <ApiResult timing={demo === 'timing'} />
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
      return (
        <div className={styles.result}>
          <span>Event 3 · Connection lost</span>
          <span>
            Event {pending.diagnosis.evidenceStep} · {pending.diagnosis.headline}
          </span>
          <strong>
            Event {original.events.length} · Delivered on {delivered.receipt?.chain} ·{' '}
            {delivered.decision.submissions} submission
          </strong>
        </div>
      )
    default:
      return null
  }
}

export default function Role() {
  const [group, choose] = useState(0)
  const [active, expand] = useState<number | null>(null)
  return (
    <div className={styles.rows}>
      <div className={styles.switcher} role="group" aria-label="Sections of the 0x role">
        {groups.map(({ name }, i) => (
          <button
            key={name}
            aria-pressed={group === i}
            onClick={() => {
              choose(i)
              expand(null)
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
              <button aria-expanded={open} aria-controls={id} onClick={() => expand(open ? null : index)}>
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
