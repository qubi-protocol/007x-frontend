import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { investigate, replay } from '@qubi-protocol/007x'

for (const status of [429, 503]) {
  test('keep diagnosis and provide a plain download on audit HTTP ' + status, async ({ page }) => {
    const journal = replay('retry')
    const report = investigate(journal)
    const sha256 = createHash('sha256').update(JSON.stringify(report)).digest('hex')
    const expected = { mode: 'simulation', requestId: 'plain-request', sha256, report }
    let calls = 0
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Retry-After' }
    await page.route('**/v1/incidents', async route => {
      expect(route.request().postDataJSON()).toEqual(journal)
      calls++
      await route.fulfill({
        status,
        headers: status === 429 ? { ...cors, 'Retry-After': '23' } : cors,
        json: { requestId: 'audit-request', error: { code: status === 429 ? 'RATE_LIMITED' : 'AUDIT_UNAVAILABLE' } },
      })
    })
    await page.route('**/v1/diagnose', async route => {
      expect(route.request().postDataJSON()).toEqual(journal)
      await route.fulfill({ headers: cors, json: expected })
    })
    await page.goto('/#incident')
    const panel = page.getByRole('dialog', { name: 'Incident desk' })
    await panel.getByRole('button', { name: 'Step 8' }).click()
    const audit = panel.getByRole('button', { name: 'Audit report with qubi' })
    await audit.click()
    await expect(panel).toContainText('Diagnosis available without an audit')
    await expect(panel).toContainText('Evidence · Step 7')
    await expect(panel).toContainText('250,000 USDC on Arbitrum')
    await expect(panel).not.toContainText('Report verified')
    if (status === 429) {
      await expect(panel).toContainText('23 seconds')
      await expect(audit).toHaveCount(0)
    } else await expect(audit).toBeEnabled()
    await panel.getByText('View diagnosis evidence').click()
    await expect(panel.getByText(sha256, { exact: true })).toBeVisible()
    const download = panel.getByRole('button', { name: 'Download plain diagnosis' })
    const pending = page.waitForEvent('download')
    await download.click()
    const file = await pending
    expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toEqual(expected)
    await panel.getByRole('button', { name: 'Step 7' }).click()
    await expect(download).toHaveCount(0)
    expect(calls).toBe(1)
  })
}

test('a substituted fallback digest cannot produce a plain download', async ({ page }) => {
  const journal = replay('retry')
  const report = investigate({ ...journal, events: journal.events.slice(0, 7) })
  const headers = { 'Access-Control-Allow-Origin': '*' }
  await page.route('**/v1/incidents', route => route.fulfill({ status: 503, headers }))
  await page.route('**/v1/diagnose', route => route.fulfill({
    headers, json: { mode: 'simulation', requestId: 'wrong-digest', sha256: '0'.repeat(64), report },
  }))
  await page.goto('/#incident')
  const panel = page.getByRole('dialog', { name: 'Incident desk' })
  await panel.getByRole('button', { name: 'Audit report with qubi' }).click()
  await expect(panel.getByRole('alert')).toContainText('differs')
  await expect(panel.getByRole('button', { name: 'Download plain diagnosis' })).toHaveCount(0)
  await expect(panel).toContainText('Destination ran out of gas')
})

test('incident desk separates connection loss, retry evidence and settlement', async ({ page }) => {
  const requests: string[] = []
  await page.route('**/v1/incidents', (r) => {
    requests.push(r.request().url())
    return r.abort()
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Incident desk' }).click()
  const panel = page.getByRole('dialog', { name: 'Incident desk' })
  await expect(panel).toContainText('Destination ran out of gas')
  await expect(panel).toContainText('No settlement receipt')
  await panel.getByRole('button', { name: 'Step 3' }).click()
  await expect(panel).toContainText('Connection lost')
  await expect(panel).not.toContainText('Destination ran out of gas')
  await panel.getByRole('button', { name: 'Step 8' }).click()
  await expect(panel).toContainText('250,000 USDC on Arbitrum')
  await expect(panel).toContainText('Evidence · Step 7')
  await panel.getByRole('combobox').selectOption('refund')
  await expect(panel).toContainText('75,000 USDC on Base')
  expect(requests).toHaveLength(0)
  await panel.getByRole('button', { name: 'Audit report with qubi' }).click()
  await expect(panel.getByRole('alert')).toContainText('Could not verify')
  await expect(panel.getByRole('button', { name: 'Download report' })).toHaveCount(0)
})

test('send only observed events, reject substituted report and invalidate download on cursor change', async ({
  page,
}) => {
  let calls = 0
  const journal = replay('retry')
  journal.events = journal.events.slice(0, 7)
  const report = investigate(journal)
  const bytes = JSON.stringify(report)
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  await page.route('**/v1/incidents', async (route) => {
    expect(route.request().postDataJSON()).toEqual(journal)
    calls++
    const audit = {
      qubiVersion: '0.1.2',
      algorithms: { signature: 'ML-DSA-65', encapsulation: 'ML-KEM-768' },
      verified: true,
      tamperRejected: calls !== 2,
      plaintextBytes: Buffer.byteLength(bytes),
      sealedBytes: Buffer.byteLength(bytes) + 6500,
      acceptedDigest: 'a'.repeat(96),
    }
    await route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: {
        requestId: 'sample-incident',
        mode: 'simulation',
        report: calls === 1 ? investigate(replay('retry')) : report,
        sha256,
        audit,
      },
    })
  })
  await page.goto('/#incident')
  const panel = page.getByRole('dialog', { name: 'Incident desk' })
  const audit = panel.getByRole('button', { name: 'Audit report with qubi' })
  const download = panel.getByRole('button', { name: 'Download report' })
  await audit.click()
  await expect(panel.getByRole('alert')).toContainText('differs')
  await expect(download).toHaveCount(0)
  await audit.click()
  await expect(panel.getByRole('alert')).toContainText('inconsistent')
  await expect(download).toHaveCount(0)
  await audit.click()
  await expect(panel).toContainText('Report verified')
  const pending = page.waitForEvent('download')
  await download.click()
  const file = await pending
  const data = JSON.parse(await readFile(await file.path(), 'utf8'))
  expect(data.report).toEqual(report)
  expect(data.sha256).toBe(sha256)
  await panel.getByRole('button', { name: 'Step 8' }).click()
  await expect(download).toHaveCount(0)
  await panel.getByRole('button', { name: 'Close' }).click()
  await expect(page).toHaveURL('/')
})
