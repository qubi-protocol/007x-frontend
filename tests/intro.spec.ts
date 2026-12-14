import { expect, test } from '@playwright/test'
test.use({ reducedMotion: 'no-preference' })
test('intro can be skipped and runs only once per session', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Skip intro' }).click()
  await expect(page.getByRole('button', { name: 'Start mission' })).toBeVisible()
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.getByRole('dialog', { name: '007X intro' })).toHaveCount(0)
})
