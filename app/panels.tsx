import { useEffect, useRef, useState } from 'react'
import {
  Check,
  Copy,
  ExternalLink,
  X,
  ShieldCheck,
  RadioTower,
  Braces,
  Terminal,
  Fingerprint,
} from 'lucide-react'
import { inspect, replay, type Scenario } from '@qubi-protocol/007x'
import Verify from './Verify'
import Incident from './Incident'
import Proof from './Proof'
import Tour from './Tour'

export type Panel =
  | 'Protocol'
  | 'SDK & CLI'
  | 'Console'
  | 'Mission brief'
  | 'qubi audit'
  | 'Incident desk'
  | 'Public proof'
  | 'Guided tour'
const guide =
  'https://docs.0x.org/cross-chain/cross-chain-api/key-concepts/handling-failures-and-recovery'
export const api = process.env.NEXT_PUBLIC_API_URL || 'https://007x-backend.vercel.app'

export function Code({ value }: { value: string }) {
  const [copy, setCopy] = useState('Copy')
  return (
    <div className="code">
      <button
        className="copy"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value)
            setCopy('Copied')
          } catch {
            setCopy('Select text')
          }
          setTimeout(() => setCopy('Copy'), 1800)
        }}
      >
        {copy === 'Copied' ? <Check size={14} /> : <Copy size={14} />} {copy}
      </button>
      <pre>{value}</pre>
    </div>
  )
}
function Protocol() {
  return (
    <>
      <p>
        007X is an independent recovery simulator for the 0x Cross-Chain API. Every mission uses synthetic
        events and funds.
      </p>
      <h3>
        <RadioTower /> One transfer, one journal
      </h3>
      <p>
        The SDK saves the origin chain, transaction hash and quote ID. A connection loss pauses status
        checks. Reconnecting uses those same identifiers.
      </p>
      <h3>
        <Braces /> Rust decisions in every client
      </h3>
      <p>
        The browser, Express, CLI and MCP server use the same WebAssembly build. It rejects a second
        submission in one journal and keeps a pending refund separate from delivery.
      </p>
      <h3>
        <ShieldCheck /> Independent checks
      </h3>
      <p>
        At the finish, compare the local decision and journal digest with a replay on Express. The qubi
        check seals a copy, recovers the exact bytes and tests a changed copy. This protects the journal
        only.
      </p>
      <p className="links">
        <a href={guide} target="_blank" rel="noreferrer">
          0x recovery guide <ExternalLink />
        </a>
        <a href={api} target="_blank" rel="noreferrer">
          Express API <ExternalLink />
        </a>
      </p>
      <p className="links">
        <a href="https://github.com/qubi-protocol/007x" target="_blank" rel="noreferrer">
          Protocol & SDK <ExternalLink />
        </a>
        <a href="https://github.com/qubi-protocol/007x-backend" target="_blank" rel="noreferrer">
          Server <ExternalLink />
        </a>
        <a href="https://github.com/qubi-protocol/007x-frontend" target="_blank" rel="noreferrer">
          Simulator <ExternalLink />
        </a>
      </p>
      <p className="credit">
        Built by Drew Raines ·{' '}
        <a
          href="https://aws.amazon.com/security/security-bulletins/2026-075-aws/"
          target="_blank"
          rel="noreferrer"
        >
          AWS MCP disclosure credit <ExternalLink />
        </a>
      </p>
    </>
  )
}
function Audit({ scenario }: { scenario: Scenario }) {
  return (
    <>
      <h3>
        <ShieldCheck /> Post-quantum journal protection
      </h3>
      <p>
        Can you change a single byte and get away with it? Run the test on the completed sample from
        <strong> {scenario.title}</strong>. The server opens the encrypted original, then tries again with
        a modified copy.
      </p>
      <Verify journal={replay(scenario.id)} />
      <h3>
        <Fingerprint /> What the keys do
      </h3>
      <p>
        <strong>ML-DSA-65</strong> signs the list of approved files. <strong>ML-KEM-768</strong>{' '}
        establishes a shared secret for the recipient. Expand a result to compare the journal and delivery
        fingerprints.
      </p>
      <p className="credit">
        This research demo creates fresh keys inside one server process. It tests delivery of a simulated
        journal only. It makes no claim about wallet or bridge security and produces no zero-knowledge
        proof.
      </p>
      <p className="links">
        <a href="#proof">
          Public proof replay <ExternalLink />
        </a>
        <a
          href="https://github.com/qubi-protocol/007x-backend/blob/main/src/qubi.ts"
          target="_blank"
          rel="noreferrer"
        >
          Audit code <ExternalLink />
        </a>
        <a
          href="https://github.com/qubi-protocol/007x/blob/main/docs/architecture.md"
          target="_blank"
          rel="noreferrer"
        >
          Architecture <ExternalLink />
        </a>
      </p>
    </>
  )
}
function Developers({ id }: { id: Scenario['id'] }) {
  const [tab, set] = useState('SDK')
  return (
    <>
      <div className="modes">
        {['SDK', 'CLI', 'MCP', 'qubi'].map((t) => (
          <button key={t} aria-pressed={t === tab} onClick={() => set(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === 'SDK' && (
        <>
          <p>
            From the 007X protocol checkout, run <code>npm ci</code> and <code>npm run sdk</code>. In a
            Node ES module, compare event 3 with the final receipt.
          </p>
          <Code
            value={`import { replay, inspect, receipt } from '@qubi-protocol/007x'

const journal = replay('${id}')
console.log(inspect(journal, 3))
console.log(receipt(journal))`}
          />
          <h3>Try the HTTP equivalent</h3>
          <Code value={`curl '${api}/v1/replay/${id}?step=3'`} />
        </>
      )}
      {tab === 'CLI' && (
        <>
          <p>
            Run a deterministic replay or inspect a journal downloaded from a mission. All commands run in
            the protocol checkout.
          </p>
          <Code
            value={`npm ci
npm run build
npm run --silent cli -- replay ${id}
npm run --silent cli -- inspect < journal.json`}
          />
        </>
      )}
      {tab === 'MCP' && (
        <>
          <p>
            The local MCP server exposes four read-only tools. No wallets, file paths or API credentials.
            After <code>npm run build</code>, point your client at the compiled server.
          </p>
          <Code
            value={JSON.stringify(
              {
                mcpServers: {
                  '007x': {
                    command: 'node',
                    args: ['/absolute/path/to/007x/packages/tools/dist/mcp.js'],
                  },
                },
              },
              null,
              2,
            )}
          />
          <p>
            Ask your client to call <code>replay_scenario</code> for <code>{id}</code> at step 3 and
            explain why a second submission would be unsafe.
          </p>
        </>
      )}
      {tab === 'qubi' && (
        <>
          <p>
            The research SDK uses ML-DSA-65 for owner approval and ML-KEM-768 for recipient key
            encapsulation. Run it on a simulated journal in Node 26+.
          </p>
          <Code
            value={`npm ci
npm run build
npm run --silent cli -- replay ${id} --journal | npm run --silent qubi`}
          />
          <p>
            Keys are ephemeral. This is a private audit of encrypted journal delivery. It makes no public
            zero-knowledge proof or claim about the chain’s signatures.
          </p>
        </>
      )}
      <a href={api + '/openapi.json'} target="_blank" rel="noreferrer">
        View OpenAPI schema <ExternalLink />
      </a>
    </>
  )
}
function Console({ scenario }: { scenario: Scenario }) {
  const j = replay(scenario.id)
  const [step, set] = useState(3)
  const decision = inspect(j, step)
  return (
    <>
      <p>{scenario.title} · Built-in replay</p>
      <div className="stepper">
        <label htmlFor="cursor">
          Event {step} / {j.events.length}
        </label>
        <input
          id="cursor"
          type="range"
          min="1"
          max={j.events.length}
          value={step}
          onChange={(e) => set(+e.target.value)}
        />
      </div>
      <h3>
        <Terminal /> Input event
      </h3>
      <Code value={JSON.stringify(j.events[step - 1], null, 2)} />
      <h3>
        <Fingerprint /> Engine decision
      </h3>
      <Code value={JSON.stringify(decision, null, 2)} />
      <p>
        Replay runs locally through the same TypeScript SDK as the mission. Drag the slider to inspect
        each event.
      </p>
    </>
  )
}
export function Drawer({
  panel,
  close,
  scenario,
  start,
  missionAction,
}: {
  panel: Panel
  close: () => void
  scenario: Scenario
  start: () => void
  missionAction: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      aria-label={panel}
      className={panel === 'Guided tour' ? 'drawer tourDrawer' : 'drawer'}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <article>
        <button aria-label="Close" className="circle close" onClick={close}>
          <X size={20} />
        </button>
        <div className="kicker">007X / {panel === 'Guided tour' ? 'API Products' : 'Recovery lab'}</div>
        <h2>{panel}</h2>
        {panel === 'Protocol' ? (
          <Protocol />
        ) : panel === 'Guided tour' ? (
          <Tour finish={close} />
        ) : panel === 'Public proof' ? (
          <Proof />
        ) : panel === 'Incident desk' ? (
          <Incident />
        ) : panel === 'qubi audit' ? (
          <Audit scenario={scenario} />
        ) : panel === 'SDK & CLI' ? (
          <Developers id={scenario.id} />
        ) : panel === 'Console' ? (
          <Console scenario={scenario} />
        ) : (
          <>
            <img className="brief" src={'/' + scenario.id + '.webp'} alt="" />
            <h3>{scenario.title}</h3>
            <p>{scenario.description}</p>
            <ol>
              <li>Start the simulated transfer. No wallet is required.</li>
              <li>Cut the connection mid-transfer. You can refresh the page to test recovery.</li>
              <li>
                Reconnect and follow the original transaction. Compare the receipt and submission count on
                the server.
              </li>
            </ol>
            <button className="primary" onClick={start}>
              {missionAction}
            </button>
          </>
        )}
      </article>
    </dialog>
  )
}
