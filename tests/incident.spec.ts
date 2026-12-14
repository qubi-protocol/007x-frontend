import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { investigate, replay } from '@qubi-protocol/007x'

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
