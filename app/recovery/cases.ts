export const cases = [
  { id: 'failed', name: 'Recovery failed' },
  { id: 'refund-incomplete', name: 'Incomplete refund' },
  { id: 'stargate', name: 'Stargate retry' },
  { id: 'xbridge', name: 'xBridge support' },
  { id: 'ambiguous', name: 'Unknown bridge' },
  { id: 'delivered', name: 'Delivery confirmed' },
  { id: 'destination', name: 'Destination match' },
  { id: 'unrelated', name: 'Unrelated receipt' },
  { id: 'contradictory', name: 'Wrong recipient' },
  { id: 'provider-only', name: 'Provider report only' },
] as const

export type CaseId = (typeof cases)[number]['id']
export type Outcome = 'delivered' | 'failed'
export const api = (process.env.NEXT_PUBLIC_API_URL || 'https://007x-backend.vercel.app').replace(
  /\/+$/,
  '',
)

export type Result = {
  id: CaseId
  requestId: string
  mode: 'simulation'
  decision: {
    state: string
    action: 'support' | 'review' | 'poll' | 'done'
    terminal: boolean
    submissions: 1
    zid?: string
    bridge?: string
    reason: string
  }
  receipt: {
    chain: 'Arbitrum'
    chainId: 42161
    token: 'USDC'
    amount: string
    txHash: string
  } | null
  walletText: string
  evidence: string
  polling: boolean
  sha256: string
}

function record(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function text(v: unknown, max = 1024): v is string {
  return typeof v === 'string' && v.length <= max && v.trim().length > 0
}

// This desk only understands the published simulations. Never attach a verdict from
// another case, a second submission or an unsupported receipt to the selected example.
export function matches(value: unknown, id: CaseId, outcome: Outcome | null = null): value is Result {
  if (
    !record(value) ||
    value.id !== id ||
    value.mode !== 'simulation' ||
    !text(value.requestId, 128) ||
    !text(value.sha256) ||
    !/^[0-9a-f]{64}$/.test(value.sha256) ||
    !text(value.walletText) ||
    !text(value.evidence)
  )
    return false

  const d = value.decision
  if (
    !record(d) ||
    !text(d.state, 64) ||
    !text(d.reason) ||
    d.submissions !== 1 ||
    (d.zid !== undefined && !text(d.zid, 128)) ||
    (d.bridge !== undefined && !text(d.bridge, 64)) ||
    value.polling !== (d.action === 'poll' || (id === 'xbridge' && d.state === 'support'))
  )
    return false

  if (outcome && d.state !== outcome) return false
  if (id === 'xbridge' && (d.bridge !== 'xbridge' || d.zid !== 'sim-007x-xbridge-02')) return false
  const receipt = value.receipt
  if (id === 'delivered' || id === 'destination' || (id === 'xbridge' && d.state === 'delivered')) {
    return (
      d.state === 'delivered' &&
      d.action === 'done' &&
      d.terminal === true &&
      record(receipt) &&
      receipt.chain === 'Arbitrum' &&
      receipt.chainId === 42161 &&
      receipt.token === 'USDC' &&
      receipt.amount === '250000' &&
      text(receipt.txHash) &&
      receipt.txHash === '0x' + 'b703'.repeat(16)
    )
  }
  if (receipt !== null || d.terminal !== (d.state === 'failed')) return false
  if (id === 'failed') {
    return d.state === 'failed' && d.action === 'support' && d.zid === 'sim-007x-arb-01'
  }
  if (id === 'xbridge') {
    return (d.state === 'failed' || d.state === 'support') && d.action === 'support'
  }
  if (id === 'stargate') return d.state === 'retrying' && d.action === 'poll'
  return (d.state === 'review' || d.state === 'unknown') && d.action === 'review'
}
