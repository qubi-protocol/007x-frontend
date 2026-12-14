import { createHash } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { inspect, restore } from '@qubi-protocol/007x'

test.use({ reducedMotion: 'no-preference' })
test('the audit link opens a completed sample and rejects unexpected key types', async ({ page }) => {
  await page.route('**/v1/inspect', (route) => route.abort())
  let attempts = 0
  await page.route('**/v1/qubi', async (route) => {
    const body = route.request().postData()!
    expect(inspect(restore(body)).terminal).toBe(true)
    attempts++
    await route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: {
        requestId: 'audit-test',
        mode: 'simulation',
        sha256: createHash('sha256').update(body).digest('hex'),
        algorithms: { signature: attempts === 1 ? 'unknown' : 'ML-DSA-65', encapsulation: 'ML-KEM-768' },
        qubiVersion: '0.1.2',
        verified: true,
        tamperRejected: true,
        plaintextBytes: Buffer.byteLength(body),
        sealedBytes: Buffer.byteLength(body) + 6400,
        acceptedDigest: 'a'.repeat(96),
      },
    })
  })
  await page.goto('/#qubi')
  const dialog = page.getByRole('dialog', { name: 'qubi audit' })
  await expect(dialog).toBeVisible()
  await expect(page.getByRole('dialog', { name: '007X intro' })).toHaveCount(0)
  expect(attempts).toBe(0)
  await dialog.getByRole('button', { name: 'Run qubi audit' }).click()
  await expect(dialog).toContainText('could not confirm the qubi audit')
  await dialog.getByRole('button', { name: 'Retry qubi audit' }).click()
  await dialog.getByText(/one-byte change was rejected/).click()
  await expect(dialog.getByText('ML-DSA-65 / ML-KEM-768')).toBeVisible()
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(page).toHaveURL('/')
  await page.getByRole('navigation', { name: 'Main' }).getByText('qubi').click()
  await expect(dialog).toBeVisible()
  expect(attempts).toBe(2)
})
