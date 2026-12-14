// Run from the frontend checkout with node scripts/check-recovery.mjs.
// Inspect the browser's actual API responses so each request ID belongs to the displayed result.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { parseArgs } from 'node:util'
import { chromium, expect } from '@playwright/test'

const { values } = parseArgs({
  options: {
    'frontend-revision': { type: 'string', default: process.env.FRONTEND_REVISION },
    'backend-revision': { type: 'string', default: process.env.BACKEND_REVISION },
  },
})
const frontend = 'https://007x-frontend.vercel.app'
const backend = 'https://007x-backend.vercel.app'
const cases = {
  failed: ['failed', 'support', true],
  'refund-incomplete': ['review', 'review', false],
  stargate: ['retrying', 'poll', false],
  xbridge: ['support', 'support', false],
  ambiguous: ['review', 'review', false],
  delivered: ['delivered', 'done', true],
  destination: ['delivered', 'done', true],
  unrelated: ['review', 'review', false],
  contradictory: ['review', 'review', false],
  'provider-only': ['review', 'review', false],
}

function verifyDigest(payload, sha256) {
  assert.equal(createHash('sha256').update(JSON.stringify(payload)).digest('hex'), sha256)
}

async function capture(page, method, apiUrl, trigger) {
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.url() === apiUrl && r.request().method() === method),
    trigger(),
  ])
  assert.equal(response.status(), 200, apiUrl)
  const data = await response.json()
  assert.equal(data.mode, 'simulation')
  assert.match(data.requestId, /^[a-f0-9-]{36}$/i)
  assert.equal(await response.headerValue('x-request-id'), data.requestId)
  assert.equal(data.decision.submissions, 1)
  if (method === 'POST') assert.deepEqual(response.request().postDataJSON(), data.journal)
  return data
}

async function checkCase(page, id, expected) {
  const url = frontend + '/recovery?case=' + id
  const apiUrl = backend + '/v1/recovery/' + id
  const { requestId, mode, sha256, ...sample } = await capture(page, 'GET', apiUrl, () =>
    page.goto(url, { waitUntil: 'domcontentloaded' }),
  )
  assert.equal(page.url(), url)
  verifyDigest(sample, sha256)
  assert.equal(sample.id, id)
  const { decision, receipt, polling } = sample
  const { state, action, terminal, zid, bridge } = decision
  assert.deepEqual([state, action, terminal], expected, id)
  assert.equal(polling, action === 'poll')
  if (id === 'failed') assert.equal(zid, 'sim-007x-arb-01')
  if (id === 'xbridge') assert.equal(zid, 'sim-007x-xbridge-02')
  if (state !== 'delivered') assert.equal(receipt, null)
  else {
    assert.deepEqual([receipt.amount, receipt.token, receipt.chainId], ['250000', 'USDC', 42161])
    assert.match(receipt.txHash, /^0x[a-f0-9]{64}$/i)
    if (id === 'destination') assert.equal(receipt.txHash, '0x' + 'b703'.repeat(16))
  }

  const panel = page.getByRole('region', { name: 'Case result' })
  await expect(panel.getByRole('link', { name: 'Raw API JSON' })).toHaveAttribute('href', apiUrl)
  await expect(panel.locator('p')).toHaveText([sample.walletText, sample.evidence])
  for (const text of [
    '1 submission',
    polling ? 'Keep polling' : 'Polling stopped',
    receipt ? 'Settlement receipt' : 'No settlement receipt',
    zid,
    receipt?.txHash,
    receipt && '250,000 USDC on Arbitrum',
  ].filter(Boolean)) {
    await expect(panel.getByText(text, { exact: true })).toBeVisible()
  }
  await panel.locator('summary').click()
  await expect(panel.locator('dd')).toHaveText([
    state + (terminal ? ' · terminal' : ' · nonterminal'),
    action,
    decision.reason,
    ...(bridge ? [bridge] : []),
    requestId,
    sha256,
  ])
  return { url, apiUrl, response: { requestId, mode, ...sample, sha256 } }
}

async function checkWalkthrough(page) {
  const url = frontend + '/drew'
  const apiUrl = backend + '/v1/inspect'
  await page.goto(url)
  assert.equal(page.url(), url)
  const panel = page.getByRole('region', { name: 'Transfer status' })
  const click = (name) => panel.getByRole('button', { name, exact: true }).click()
  const stages = ['Connection lost', 'Destination ran out of gas', 'Delivered']
  for (const [i, title] of stages.entries()) {
    if (i > 0) await click(i === 1 ? 'Reconnect' : 'Check retry')
    await expect(panel.getByRole('heading', { name: title, exact: true })).toBeVisible()
    await expect(panel.getByText('1 submission', { exact: true })).toBeVisible()
    await expect(panel.getByText(i < 2 ? 'No receipt yet' : '250,000 USDC on Arbitrum')).toBeVisible()
  }
  const result = await capture(page, 'POST', apiUrl, () => click('Check with API'))
  const { requestId, sha256, decision, journal, receipt } = result
  verifyDigest(journal, sha256)
  assert.equal(journal.scenario, 'retry')
  assert.equal(result.eventCount, journal.events.length)
  assert.equal(journal.events.length, 8)
  assert.equal(journal.events.filter((e) => e.kind === 'submitted').length, 1)
  assert.deepEqual([decision.state, decision.terminal, result.submissions], ['delivered', true, 1])
  assert.deepEqual([receipt.amount, receipt.token, receipt.chain], ['250000', 'USDC', 'Arbitrum'])
  await expect(panel.getByText('The API matches this step.', { exact: true })).toBeVisible()
  return { url, apiUrl, requestId, sha256, stages, submissions: result.submissions, receipt }
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' })
  const walkthrough = await checkWalkthrough(page)
  const recovery = []
  for (const [id, expected] of Object.entries(cases)) recovery.push(await checkCase(page, id, expected))
  console.log(
    JSON.stringify(
      {
        verifiedAtUtc: new Date().toISOString(),
        mode: 'simulation',
        revisions: {
          source: 'Git revisions supplied by the release operator',
          frontend: values['frontend-revision'] ?? null,
          backend: values['backend-revision'] ?? null,
        },
        walkthrough,
        recovery,
      },
      null,
      2,
    ),
  )
} finally {
  await browser.close()
}
