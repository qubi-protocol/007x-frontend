// Run from the frontend checkout with node scripts/check-recovery.mjs.
// Inspect the browser's actual API responses so each request ID belongs to the displayed result.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { parseArgs } from 'node:util'
import { readFile } from 'node:fs/promises'
import { assertRelease } from './check-release.mjs'
import { chromium, expect } from '@playwright/test'

const { values } = parseArgs({
  options: {
    'frontend-revision': { type: 'string', default: process.env.FRONTEND_REVISION },
    'backend-revision': { type: 'string', default: process.env.BACKEND_REVISION },
  },
})
const frontend = 'https://007x-frontend.vercel.app'
const backend = 'https://007x-backend.vercel.app'
const expected = { frontend: values['frontend-revision'], backend: values['backend-revision'] }
for (const revision of Object.values(expected)) assert.match(revision ?? '', /^[a-f0-9]{40}$/, 'Pass both expected full release revisions')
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
  assert.equal(await response.headerValue('x-007x-revision'), expected.backend)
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
  assert.equal(polling, action === 'poll' || id === 'xbridge')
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

async function checkWalkthrough(page, apiRelease) {
  const url = frontend + '/drew'
  const apiUrl = backend + '/v1/inspect'
  await page.goto(frontend + '/')
  await expect(page.getByRole('link', { name: 'Explore the 0x role' })).toHaveAttribute('href', '/drew#role')
  const evidence = page.getByRole('region', { name: 'Engineering evidence' })
  await expect(evidence.getByRole('rowheader')).toHaveCount(5)
  const qubi = evidence.getByRole('row', { name: /Developer SDKs & security/ })
  await expect(qubi.getByRole('link', { name: 'SDK on npm' })).toHaveAttribute('href', 'https://www.npmjs.com/package/@qubi-protocol/sdk')
  const demo = page.getByRole('link', { name: 'Try the two-click demo' })
  await expect(demo).toBeInViewport()
  await demo.click()
  await page.waitForURL(url)
  assert.equal(page.url(), url)
  const engine = page.getByTestId('loaded-engine')
  await expect(engine).toHaveText(/^[0-9a-f]{64}$/)
  const release = assertRelease({
    wasmSha256: await engine.textContent(),
    revision: await engine.getAttribute('data-revision'),
    source: await engine.getAttribute('data-source'),
    manifestSha256: await engine.getAttribute('data-manifest'),
  }, apiRelease, expected)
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
  const [auditResponse] = await Promise.all([
    page.waitForResponse(r => r.url() === backend + '/v1/incidents' && r.request().method() === 'POST'),
    click('Audit report with qubi'),
  ])
  assert.equal(auditResponse.status(), 200)
  const sealed = await auditResponse.json()
  assert.equal(await auditResponse.headerValue('x-request-id'), sealed.requestId)
  assert.equal(await auditResponse.headerValue('x-007x-revision'), expected.backend)
  assert.deepEqual(sealed.report.journal, journal)
  assert.equal(sealed.audit.verified, true)
  assert.equal(sealed.audit.tamperRejected, true)
  assert.equal(sealed.audit.qubiVersion, '0.1.2')
  assert.deepEqual(sealed.audit.algorithms, {signature: 'ML-DSA-65', encapsulation: 'ML-KEM-768'})
  await expect(panel.getByText('Report verified', { exact: true })).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), click('Download report')])
  const downloaded = JSON.parse(await readFile(await download.path(), 'utf8'))
  assert.deepEqual(downloaded, sealed)
  verifyDigest(downloaded.report, sealed.sha256)
  const diagnosis = await page.request.post(backend + '/v1/diagnose', { data: journal })
  assert.equal(diagnosis.status(), 200)
  const plain = await diagnosis.json()
  assert.equal(diagnosis.headers()['x-007x-revision'], expected.backend)
  assert.equal(plain.requestId, diagnosis.headers()['x-request-id'])
  assert.equal(plain.sha256, sealed.sha256)
  assert.deepEqual(plain.report, sealed.report)

  // The role explorer starts one observation before delivery in the same simulation.
  await page.getByRole('link', { name: 'See how my work fits the role' }).click()
  const role = page.locator('#role')
  const pending = await capture(page, 'POST', apiUrl, () =>
    role.getByRole('button', { name: 'Run live API check' }).click())
  verifyDigest(pending.journal, pending.sha256)
  assert.deepEqual(pending.journal, { ...journal, events: journal.events.slice(0, 7) })
  assert.deepEqual([pending.decision.state, pending.submissions, pending.receipt], ['retrying', 1, null])
  await expect(role.getByText('Request ID ' + pending.requestId, { exact: true })).toBeVisible()
  const checkpoint = { requestId: pending.requestId, sha256: pending.sha256, decision: pending.decision, receipt: pending.receipt }
  return { release, audit: { ...sealed, downloadedSha256: downloaded.sha256, diagnosisRequestId: plain.requestId },
    walkthrough: { url, apiUrl, requestId, sha256, stages, submissions: result.submissions, receipt, checkpoint } }
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' })
  const health = await page.request.get(backend + '/health')
  assert.equal(health.status(), 200)
  const healthBody = await health.json()
  assert.equal(healthBody.requestId, health.headers()['x-request-id'])
  const { release, audit, walkthrough } = await checkWalkthrough(page, healthBody.release)
  const recovery = []
  for (const [id, expected] of Object.entries(cases)) recovery.push(await checkCase(page, id, expected))
  console.log(
    JSON.stringify(
      {
        verifiedAtUtc: new Date().toISOString(),
        mode: 'simulation',
        release,
        healthRequestId: healthBody.requestId,
        audit,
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
