import { createHash } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { investigate, replay } from '@qubi-protocol/007x'

test('role walkthrough compares only the selected evidence and drops stale API decisions', async ({ page }) => {
  const journal = replay('retry')
  const requests: number[] = []
  await page.route('**/v1/inspect', async (route) => {
    const body = route.request().postDataJSON()
    const step = body.events.length
    const expected = { ...journal, events: journal.events.slice(0, step) }
    expect(body).toEqual(expected)
    const { decision, receipt } = investigate(expected)
    requests.push(step)
    await route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: {
        mode: 'simulation',
        requestId: 'role-check-' + step,
        scenario: journal.scenario,
        eventCount: step,
        journal: expected,
        submissions: decision.submissions,
        decision,
        // A receipt belonging to a later step must never pass verification.
        receipt: step === 5 ? investigate(journal).receipt : receipt,
        sha256: createHash('sha256').update(JSON.stringify(expected)).digest('hex'),
      },
    })
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'Explore the 0x role' }).click()
  await expect(page).toHaveURL(/\/drew#role$/)
  const role = page.locator('#role')
  const click = (name: string) => role.getByRole('button', { name, exact: true }).click()
  await expect(role).toContainText('Event 7 · 1 submission · No receipt')
  expect(requests).toEqual([])
  await click('Run live API check')
  await expect(role).toContainText('Request ID role-check-7')
  await role.getByText('POST /v1/inspect · Request and response').click()
  await expect(role.locator('pre').last()).toContainText('"receipt": null')
  await click('Base confirmed')
  await expect(role).not.toContainText('role-check-7')
  await click('Run live API check')
  await expect(role).toContainText('The server replay differs from the local evidence.')
  await expect(role).not.toContainText('role-check-5')
  await click('Offline')
  await expect(role).toContainText('Reconnect to check the original transfer.')
  await click('Delivered')
  await expect(role).toContainText('Event 8 · 1 submission · Receipt available')
  await expect(role).toContainText('Evidence at event 7 · Destination ran out of gas')
  await click('Run live API check')
  await expect(role).toContainText('Request ID role-check-8')
  await role.getByText('POST /v1/inspect · Request and response').click()
  await expect(role.locator('pre').last()).toContainText('"amount": "250000"')
  expect(requests).toEqual([7, 5, 8])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('bridge advice, the audit fallback and the SDK boundary are independently inspectable', async ({ page }) => {
  await page.route('**/v1/inspect', (route) => route.abort())
  await page.goto('/drew#role')
  const role = page.locator('#role')
  const click = (name: string) => role.getByRole('button', { name, exact: true }).click()
  await click('Extend support for chains and bridges')
  await expect(role.getByRole('status')).toContainText('0x is retrying delivery')
  await click('xBridge')
  await expect(role.getByRole('status')).toContainText('Contact 0x support')
  await expect(role.getByRole('status')).toContainText('Recheck after 5 seconds')
  await click('Unknown')
  await expect(role.getByRole('status')).toContainText('Needs review')
  await expect(role.getByRole('status')).not.toContainText('0x is retrying')
  await click('Keep the API reliable on call')
  await expect(role).toContainText('Could not verify the API response')
  await expect(role).toContainText('40 of 40 diagnoses')
  await role.getByText('Compare p95 response times').click()
  await expect(role.getByRole('table')).toContainText('384 ms')
  await click('Who you are')
  await click('Use AI with engineering judgment')
  await click('Test a duplicate submission')
  await expect(role.getByRole('status')).toContainText('Original accepted. The SDK rejected the copy')
  await click('Nice to have')
  await expect(role.getByRole('link', { name: 'Try the three missions' })).toHaveAttribute('href', '/#missions')
  const transfer = page.locator('#release')
  await expect(transfer.locator('a[href^="https://basescan.org/tx/"]')).toHaveCount(2)
  await expect(transfer.locator('a[href^="https://arbiscan.io/tx/"]')).toHaveCount(1)
  await transfer.getByText('Decoded calldata and transfer log').click()
  await expect(transfer).toContainText('8,773,803 base units')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
