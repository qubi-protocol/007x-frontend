import { Activity, ArrowDown, ArrowRight, ArrowUpRight, CodeXml, Network, Play, Search, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import styles from './Overview.module.css'

const docs = 'https://github.com/qubi-protocol/007x/blob/main/docs'
const report =
  'https://github.com/qubi-protocol/007x/blob/44d11bd39a84e1fa33c9e1e27783042402cef377/docs/release-review.md'

function Reference({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children} <ArrowUpRight size={15} aria-hidden="true" />
    </a>
  )
}

export default function Overview() {
  return (
    <>
      <section className={styles.cover} aria-labelledby="author">
        <div className={`scene ${styles.backdrop}`}>
          <img src="/million.webp" alt="" fetchPriority="high" />
        </div>
        <div className={`frame hero ${styles.lead}`}>
          <h1 id="author" className="kicker">
            <i className="slashes" /> Drew Raines · 007X
          </h1>
          <p>
            <strong className="headline">Should I send <em>it again?</em></strong>
            When a wallet loses connection after a payment, that’s the question the sender needs
            answered. I built the Rust engine, TypeScript SDK, and recovery API that let the wallet
            follow the original transfer and tell the sender what happened.
          </p>
          <div className="actions">
            <a className="primary" href="/drew">
              <Play fill="currentColor" size={17} aria-hidden="true" /> Try the two-click demo
            </a>
            <a className={`ghost ${styles.role}`} href="/drew#role">
              Explore the 0x role <ArrowRight size={16} aria-hidden="true" />
            </a>
            <a className={`ghost ${styles.jump}`} href="#missions">
              Missions <ArrowDown size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
      <section className={`frame ${styles.evidence}`} aria-label="Engineering evidence">
        <table aria-label="What 0x needs and what I shipped">
          <thead>
            <tr>
              <th scope="col">What 0x needs</th>
              <th scope="col">What I shipped</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">
                <span><CodeXml aria-hidden="true" /> Developer-facing APIs</span>
              </th>
              <td>
                I shipped a recovery API and SDK that developers can use to replay a transfer and
                inspect the result.{' '}
                <Reference href="https://007x-backend.vercel.app/">API docs</Reference>
                {' · '}
                <Reference href={`${docs}/sdk.md`}>SDK example</Reference>
              </td>
            </tr>
            <tr>
              <th scope="row">
                <span><Network aria-hidden="true" /> Cross-chain and EVM expertise</span>
              </th>
              <td>
                I traced a real <strong>8.78 USDC</strong> deposit on Base to its{' '}
                <strong>8.773803 USDC</strong> payout on Arbitrum using calldata and transaction
                receipts. <Reference href={`${docs}/evm-transfer.md`}>Verify the transfer</Reference>
              </td>
            </tr>
            <tr>
              <th scope="row">
                <span><Search aria-hidden="true" /> Incident investigation</span>
              </th>
              <td>
                I built a desk that shows why a transfer stalled, whether it settled, and what
                support should tell the sender.{' '}
                <a href="/recovery">
                  Explore 10 recovery cases <ArrowRight size={15} aria-hidden="true" />
                </a>
              </td>
            </tr>
            <tr>
              <th scope="row">
                <span><Activity aria-hidden="true" /> Reliable services</span>
              </th>
              <td>
                All <strong>40 staging diagnoses</strong> succeeded while the audit service was
                under pressure. I published both runs, including the first run’s transport error.{' '}
                <Reference href={`${report}#what-happened-under-load`}>See the measurements</Reference>
              </td>
            </tr>
            <tr>
              <th scope="row">
                <span><ShieldCheck aria-hidden="true" /> Developer SDKs &amp; security</span>
              </th>
              <td>
                <strong>I built qubi, a Post-Quantum Zero-Knowledge Proof Protocol &amp; SDK.</strong>{' '}
                I ran <strong>1 billion simulations</strong> during the research. The 007X backend uses
                the SDK to sign and encrypt incident reports.{' '}
                <Reference href="https://github.com/qubi-protocol/protocol">Protocol</Reference>
                {' · '}
                <Reference href="https://www.npmjs.com/package/@qubi-protocol/sdk">SDK on npm</Reference>
              </td>
            </tr>
          </tbody>
        </table>
        <div className={styles.resources}>
          <Reference href={`${docs}/design-review.md`}>Engineering design decisions</Reference>
          <Reference href={`${docs}/tools.md#connect-an-mcp-client`}>Four read-only MCP tools</Reference>
          <Reference href={report}>All seven verified release checks</Reference>
        </div>
      </section>
    </>
  )
}
