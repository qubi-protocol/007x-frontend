import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { investigate, replay } from '@qubi-protocol/007x'

test('the demo accepts the first tap only when it can handle it', async ({ page }) => {
  const scripts = Promise.withResolvers<void>()
  await page.route('**/_next/static/**/*.js', async (route) => {
    await scripts.promise
    await route.continue()
  })
  const reconnect = page.getByRole('button', { name: 'Reconnect', exact: true })
  const compare = page.getByRole('button', { name: 'Check with API', exact: true })
  try {
    await page.goto('/drew', { waitUntil: 'commit' })
    await expect(reconnect).toBeDisabled()
    await expect(compare).toBeDisabled()
  } finally {
    scripts.resolve()
  }
  await reconnect.click()
  await expect(page.getByRole('button', { name: 'Check retry' })).toBeVisible()
  await expect(compare).toBeEnabled()
})

async function fitsViewport(page: Page) {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement
    return root.scrollWidth - root.clientWidth
  })
  expect(overflow, 'The walkthrough must fit without horizontal scrolling').toBeLessThanOrEqual(0)
}

test('Drew walkthrough tracks one submission, exports the audited report and resets', async ({
  page,
}) => {
  const journal = replay('retry')
  const report = investigate(journal)
  const compact = JSON.stringify(report)
  const response = {
    requestId: 'walkthrough-audit',
    mode: 'simulation',
    report,
    sha256: createHash('sha256').update(compact).digest('hex'),
    audit: {
      qubiVersion: '0.1.2',
      algorithms: { signature: 'ML-DSA-65', encapsulation: 'ML-KEM-768' },
      verified: true,
      tamperRejected: true,
      plaintextBytes: Buffer.byteLength(compact),
      sealedBytes: Buffer.byteLength(compact) + 6500,
      acceptedDigest: 'a'.repeat(96),
    },
  }
  let requests = 0
  await page.route('**/v1/incidents', async (route) => {
    expect(route.request().method()).toBe('POST')
    expect(route.request().postDataJSON()).toEqual(journal)
    requests++
    await route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: response })
  })

  await page.goto('/drew')
  await expect(page.getByRole('heading', { level: 1, name: 'Drew Raines', exact: true })).toBeVisible()
  await expect(
    page.getByRole('heading', { level: 2, name: 'Should I send it again?', exact: true }),
  ).toBeVisible()
  const status = page.getByLabel('Transfer status', { exact: true })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const audit = button('Audit report with qubi')
  const download = button('Download report')
  const verified = page.getByText('Report verified', { exact: true })

  async function checkStage(text: string) {
    await expect(status).toBeVisible()
    await expect(status).toContainText(text)
    await expect(status).toContainText('1 submission')
    await fitsViewport(page)
  }

  await checkStage('Connection lost')
  await expect(audit).toBeHidden()
  await button('Reconnect').click()
  await checkStage('Destination ran out of gas')
  await expect(status).toContainText('No receipt yet')
  await expect(audit).toBeHidden()
  await button('Check retry').click()
  await checkStage('Delivered')
  await expect(status).toContainText('250,000 USDC on Arbitrum')
  await expect(audit).toBeVisible()
  await expect(download).toBeHidden()
  expect(requests).toBe(0)

  await audit.click()
  await expect(verified).toBeVisible()
  await fitsViewport(page)
  const pending = page.waitForEvent('download')
  await download.click()
  const file = await pending
  expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toEqual(response)

  await button('Replay').click()
  await checkStage('Connection lost')
  await expect(button('Reconnect')).toBeVisible()
  await expect(status).not.toContainText('250,000 USDC on Arbitrum')
  await expect(verified).toBeHidden()
  await expect(download).toBeHidden()
  await expect(audit).toBeHidden()
  expect(requests).toBe(1)
})

test('Drew compares each step, recovers locally after a mismatch and shows evidence by role', async ({
  page,
}) => {
  const source = replay('retry')
  let requests = 0
  await page.route('**/v1/inspect', async (route) => {
    const step = ++requests === 1 ? 3 : 7
    const { journal, decision, receipt } = investigate({
      ...source,
      events: source.events.slice(0, step),
    })
    expect(route.request().method()).toBe('POST')
    expect(route.request().postDataJSON()).toEqual(journal)
    await route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: {
        requestId: 'walkthrough-inspect-' + step,
        mode: 'simulation',
        journal,
        scenario: journal.scenario,
        eventCount: step,
        decision,
        receipt,
        sha256: createHash('sha256').update(JSON.stringify(journal)).digest('hex'),
        // Only the submission count is wrong on the second check.
        submissions: step === 3 ? decision.submissions : decision.submissions + 1,
      },
    })
  })

  await page.goto('/drew')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const heading = (name: string) => page.getByRole('heading', { name, exact: true })
  const status = page.getByLabel('Transfer status', { exact: true })
  const match = status.getByText('The API matches this step.', { exact: true })
  const mismatch = status.getByText('The server replay differs from the local evidence.', {
    exact: true,
  })
  await button('Check with API').click()
  await expect(match).toBeVisible()
  await button('Reconnect').click()
  await expect(match).toBeHidden()
  await button('Check with API').click()
  await expect(mismatch).toBeVisible()
  await fitsViewport(page)
  await button('Check retry').click()
  await expect(mismatch).toBeHidden()
  await expect(status).toContainText('Delivered')
  await expect(status).toContainText('1 submission')
  expect(requests).toBe(2)

  const role = page.getByRole('link', { name: 'See how my work fits the role', exact: true })
  const checks = page.getByRole('link', { name: 'See all 7 verified engineering checks', exact: true })
  await expect(checks).toBeVisible()
  await expect(checks).toHaveAttribute(
    'href',
    'https://github.com/qubi-protocol/007x/blob/44d11bd39a84e1fa33c9e1e27783042402cef377/docs/release-review.md',
  )
  await expect(checks).toHaveAttribute('target', '_blank')
  await role.focus()
  await page.keyboard.press('Tab')
  await expect(checks).toBeFocused()
  await role.click()
  await expect(page).toHaveURL(/\/drew#role$/)
  await expect(heading('How my work fits')).toBeVisible()
  await expect(heading('Build a trading API')).toBeVisible()
  for (const [category, title, previous] of [
    ['Who you are', 'Own the full product', 'Build a trading API'],
    ['Nice to have', 'Cross-chain transfers', 'Own the full product'],
    ['What you’ll do', 'Build a trading API', 'Cross-chain transfers'],
  ] as const) {
    await button(category).click()
    await expect(heading(title)).toBeVisible()
    await expect(heading(previous)).toBeHidden()
    await fitsViewport(page)
  }
})

test('browser hashes the instantiated Rust module and links the real transfer evidence', async ({page}) => {
  const manifest = JSON.parse(await readFile('vendor/manifest.json', 'utf8'))
  await page.goto('/drew#release')
  const engine = page.getByTestId('loaded-engine')
  await expect(engine).toHaveText(manifest.sha256['recovery.wasm'])
  await expect(engine).toHaveAttribute('data-source', manifest.source)
  await expect(page.getByRole('link', {name: 'Verify the transfer'})).toHaveAttribute('href', /evm-transfer.md$/)
  await fitsViewport(page)
})
