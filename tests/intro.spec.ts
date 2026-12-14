import { expect, test } from '@playwright/test'

test.use({ reducedMotion: 'no-preference' })

test('the first visit and reload go straight to the demo and evidence, without a splash', async ({ page }) => {
  const docs = 'https://github.com/qubi-protocol/007x/blob/main/docs'
  const report =
    'https://github.com/qubi-protocol/007x/blob/44d11bd39a84e1fa33c9e1e27783042402cef377/docs/release-review.md'
  const demo = page.getByRole('link', { name: 'Try the two-click demo' })
  const evidence = page.getByRole('region', { name: 'Engineering evidence' })
  const missions = page.getByRole('region', { name: 'Choose a mission' })

  await page.goto('/')
  for (const visit of ['first', 'reload']) {
    if (visit === 'reload') await page.reload()
    await page.waitForLoadState('networkidle')
    await expect(page.getByRole('dialog', { name: '007X intro' })).toHaveCount(0)
    await expect(page.locator('[inert]')).toHaveCount(0)
    await expect(demo).toBeInViewport()
  }
  await expect(page.getByRole('heading', { name: 'Drew Raines · 007X', level: 1 })).toBeVisible()
  await expect(page.locator('main strong').first()).toHaveText('Should I send it again?')
  await expect(demo).toHaveAttribute('href', '/drew')
  await expect(evidence.getByRole('rowheader')).toHaveCount(5)
  const qubi = evidence.getByRole('row', { name: /Developer SDKs & security/ })
  await expect(qubi).toContainText('I built qubi, a Post-Quantum Zero-Knowledge Proof Protocol & SDK.')
  await expect(qubi).toContainText('1 billion simulations')
  await expect(qubi.getByRole('link', { name: 'SDK on npm' })).toHaveAttribute('href', 'https://www.npmjs.com/package/@qubi-protocol/sdk')
  await expect(evidence).toContainText('All 40 staging diagnoses succeeded')
  for (const [name, href] of [
    ['API docs', 'https://007x-backend.vercel.app/'],
    ['Protocol', 'https://github.com/qubi-protocol/protocol'],
    ['SDK example', docs + '/sdk.md'],
    ['Verify the transfer', docs + '/evm-transfer.md'],
    ['Explore 10 recovery cases', '/recovery'],
    ['See the measurements', report + '#what-happened-under-load'],
    ['Engineering design decisions', docs + '/design-review.md'],
    ['Four read-only MCP tools', docs + '/tools.md#connect-an-mcp-client'],
    ['All seven verified release checks', report],
  ]) {
    await expect(evidence.getByRole('link', { name, exact: true })).toHaveAttribute('href', href)
  }
  const box = await evidence.boundingBox()
  expect(box!.y).toBeGreaterThan((await demo.boundingBox())!.y)
  expect(box!.y + box!.height).toBeLessThanOrEqual((await missions.boundingBox())!.y)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await demo.click()
  await expect(page).toHaveURL(/\/drew$/)
  await expect(page.getByRole('button', { name: 'Reconnect', exact: true })).toBeVisible()
})

test('mission controls keep their place below the evidence', async ({ page }) => {
  await page.goto('/')
  const missions = page.getByRole('region', { name: 'Choose a mission' })
  await page.getByText('Missions', { exact: true }).filter({ visible: true }).click()
  await expect(missions).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(missions.getByRole('button', { name: /Wrong Currency/i })).toHaveAttribute('aria-pressed', 'true')
  await missions.getByRole('button', { name: 'Start mission' }).click()
  await page.getByRole('button', { name: 'Back to missions' }).click()
  await expect(missions).toBeFocused()
  await expect(missions.getByRole('button', { name: 'Start mission' })).toBeInViewport()
  await expect(missions.getByRole('button', { name: /Wrong Currency/i })).toHaveAttribute('aria-pressed', 'true')
})

test('a saved mission stays resumable without hiding the homepage on a fresh visit', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start mission' }).click()
  await page.getByRole('button', { name: 'Kill connection' }).click()
  await expect(page.getByRole('button', { name: 'Reconnect' })).toBeVisible()
  await page.goto('/drew')
  await page.getByRole('link', { name: '007X simulator' }).click()
  await expect(page.getByRole('link', { name: 'Try the two-click demo' })).toBeInViewport()
  await page.getByRole('button', { name: 'Resume mission' }).click()
  await expect(page.getByRole('button', { name: 'Reconnect' })).toBeVisible()
})
