import { test, expect } from '@playwright/test'

test.use({ reducedMotion: 'no-preference' })

test('guided tour covers the stuck transfer, approval, incident, API and pinned public replay', async ({
  page,
}) => {
  await page.goto('/#tour')
  const tour = page.getByRole('dialog', { name: 'Guided tour' })
  const button = (name: string) => tour.getByRole('button', { name, exact: true })
  await expect(tour).toBeVisible()
  await expect(page.getByText('Skip intro')).toHaveCount(0)
  await button('Reconnect to original transfer').click()
  await expect(tour).toContainText('1 submission')
  await tour.getByText('See how recovery works').click()
  await expect(tour.locator('img[src="/recovery.svg"]')).toBeVisible()
  await button('Next · Approval').click()
  await tour.getByText('EVM evidence').click()
  await tour.getByRole('button', { name: /Compare \+1 base unit/ }).click()
  await expect(tour).toContainText('Outside scope')
  await button('Next · Incident').click()
  await expect(tour).toContainText('Destination ran out of gas')
  await button('Step 8').click()
  await expect(tour).toContainText('250,000 USDC on Arbitrum')
  await button('Next · API').click()
  await expect(tour.getByText('Inspect the OpenAPI contract')).toBeVisible()
  await button('Next · Proof').click()
  await button('Compare statements').click()
  const status = tour.getByRole('status', { name: 'Native replay results' })
  await expect(status.getByText('ACCEPTED', { exact: true })).toHaveCount(2)
  await expect(status.getByText('REJECTED', { exact: true })).toHaveCount(2)
  await button('Finish tour').click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('button', { name: 'Start mission' })).toBeVisible()
})

test('the proof view rejects an archive with mismatched pins', async ({ page }) => {
  await page.route('**/v14.json', async (route) => {
    const r = await route.fetch()
    const data = await r.json()
    data.grouped.sha256 = '0'.repeat(64)
    await route.fulfill({ json: data })
  })
  await page.goto('/#proof')
  const proof = page.getByRole('dialog', { name: 'Public proof' })
  await proof.getByRole('button', { name: 'Compare statements' }).click()
  await expect(proof.getByRole('alert')).toContainText('differs from the pinned archive')
  await expect(proof.getByRole('status')).toBeEmpty()
})
