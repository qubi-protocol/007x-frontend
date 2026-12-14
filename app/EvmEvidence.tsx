'use client'

import { useState } from 'react'
import type { Scenario } from '@qubi-protocol/007x'
import { Binary, CheckCircle2, ChevronDown, TriangleAlert } from 'lucide-react'
import styles from './EvmEvidence.module.css'

// Independent sample inputs. Decode the bytes first, then compare against the SDK's mission limit.
const fixtures = {
  million: {
    token: 'USDC',
    decimals: 6,
    amountWord: 'e8d4a51000',
    gasUsed: '0xb50e',
    effectiveGasPrice: '0xb71b00',
  },
  refund: {
    token: 'WETH',
    decimals: 18,
    amountWord: '15af1d78b58c40000',
    gasUsed: '0xb330',
    effectiveGasPrice: '0xf42400',
  },
  retry: {
    token: 'USDC',
    decimals: 6,
    amountWord: '3a35294400',
    gasUsed: '0xb63a',
    effectiveGasPrice: '0xe4e1c0',
  },
} as const
const approvedSpender = '0x' + '0070'.repeat(10)
const prefix = '0x095ea7b3' + '0'.repeat(24) + '0070007000700070007000700070007000700070'

function decodeApproval(data: string) {
  // ERC-20 approve(address,uint256) has a four-byte selector and two 32-byte words.
  if (!/^0x095ea7b30{24}[0-9a-f]{104}$/.test(data)) throw new Error('Malformed approval fixture')
  return {
    selector: data.slice(0, 10),
    spender: '0x' + data.slice(34, 74),
    units: BigInt('0x' + data.slice(74)),
  }
}

function decimal(value: bigint, digits: number) {
  const scale = 10n ** BigInt(digits)
  const fraction = (value % scale).toString().padStart(digits, '0').replace(/0+$/, '')
  return (value / scale).toLocaleString('en-US') + (fraction ? '.' + fraction : '')
}

export default function EvmEvidence({
  scenario,
  expanded = false,
}: {
  scenario: Scenario
  expanded?: boolean
}) {
  const [over, setOver] = useState(false)
  const fixture = fixtures[scenario.id]
  const word = over ? (BigInt('0x' + fixture.amountWord) + 1n).toString(16) : fixture.amountWord
  const calldata = prefix + word.padStart(64, '0')
  const { selector, spender, units } = decodeApproval(calldata)
  const limit = BigInt(scenario.sellAmount) * 10n ** BigInt(fixture.decimals)
  const exact =
    scenario.origin === 'Base' &&
    scenario.sellToken === fixture.token &&
    spender === approvedSpender &&
    units === limit
  const gas = BigInt(fixture.gasUsed)
  const price = BigInt(fixture.effectiveGasPrice)
  const fee = gas * price

  return (
    <details className={styles.panel} open={expanded || undefined}>
      <summary>
        <Binary size={20} aria-hidden="true" /> EVM evidence
        <span>Base · Simulation</span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <div className={styles.content}>
        <p>
          This separate ERC-20 example uses a fictional spender and a synthetic receipt. An approval sets
          an allowance. It does not prove settlement or add a submission to the journal.
        </p>
        <div className={styles.scope}>
          <div aria-live="polite" className={exact ? styles.pass : styles.warn}>
            {exact ? (
              <CheckCircle2 size={17} aria-hidden="true" />
            ) : (
              <TriangleAlert size={17} aria-hidden="true" />
            )}
            {exact ? 'Exact match' : 'Outside scope'} · {decimal(units, fixture.decimals)} {fixture.token}
          </div>
          <button type="button" aria-pressed={over} onClick={() => setOver((value) => !value)}>
            Compare +1 base unit
          </button>
        </div>
        <div className={styles.grid}>
          <section>
            <h3>Decoded approval</h3>
            <dl>
              <dt>Method</dt>
              <dd>approve(address,uint256) · {selector}</dd>
              <dt>Illustrative spender</dt>
              <dd>{spender}</dd>
              <dt>Allowance in base units · {fixture.decimals} decimals</dt>
              <dd>{units.toString()}</dd>
              <dt>Mission limit on Base · Chain 8453</dt>
              <dd>
                {decimal(limit, fixture.decimals)} {scenario.sellToken}
              </dd>
            </dl>
          </section>
          <section>
            <h3>Sample receipt</h3>
            <dl>
              <dt>gasUsed × effectiveGasPrice</dt>
              <dd>
                {gas.toLocaleString('en-US')} × {price.toLocaleString('en-US')} wei
              </dd>
              <dt>L2 execution fee</dt>
              <dd>
                {fee.toLocaleString('en-US')} wei · {decimal(fee, 18)} ETH
              </dd>
            </dl>
            <p>
              This calculation excludes L1 data and operator fees. The receipt stays fixed while you
              compare allowances.
            </p>
          </section>
        </div>
        <h3>Calldata · 68 bytes</h3>
        <code aria-label="Synthetic approval calldata">
          <span>{selector}</span>
          {calldata.slice(10, 74)}
          <span>{calldata.slice(74)}</span>
        </code>
      </div>
    </details>
  )
}
