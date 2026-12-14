import { expect, test, type Page, type Route } from '@playwright/test'

const url = '**/v1/recovery/*'
const headers = { 'Access-Control-Allow-Origin': '*' }
const receipt = {
  chain: 'Arbitrum',
  chainId: 42161,
  token: 'USDC',
  amount: '250000',
  txHash: '0x' + 'b703'.repeat(16),
}

function sample(id: string) {
  const settled = id === 'destination' || id === 'delivered'
  const failed = id === 'failed'
  const support = failed || id === 'xbridge'
  const polling = id === 'stargate' || id === 'xbridge'
  const zid = failed ? 'sim-007x-arb-01' : id === 'xbridge' ? 'sim-007x-xbridge-02' : undefined
  const walletText = support
    ? 'Do not send again. Contact 0x support. Reference (zid) ' + zid + '.'
    : polling
      ? '0x is retrying delivery.'
      : settled
        ? 'The bridge reports delivery.'
        : 'Review this transfer.'
  return {
    id,
    mode: 'simulation',
    requestId: 'test-' + id,
    sha256: '0'.repeat(64),
    walletText,
    evidence: 'Evidence for ' + id,
    decision: {
      zid,
      bridge: id === 'xbridge' ? 'xbridge' : undefined,
      submissions: 1,
      reason: 'Reason for ' + id,
      terminal: failed || settled,
      state: failed
        ? 'failed'
        : support
          ? 'support'
          : polling
            ? 'retrying'
            : settled
              ? 'delivered'
              : 'review',
      action: support ? 'support' : polling ? 'poll' : settled ? 'done' : 'review',
    },
    polling,
    receipt: settled ? receipt : null,
  }
}

function respond(route: Route) {
  expect(route.request().method()).toBe('GET')
  const id = route.request().url().split('/').pop()!
  return route.fulfill({ headers, json: sample(id) })
}

async function choose(page: Page, id: string, name: string) {
  const select = page.getByRole('combobox', { name: 'Recovery case' })
  if (await select.isVisible()) {
    await select.selectOption(id)
  } else {
    await page.getByRole('button', { name: new RegExp(name, 'i') }).click()
  }
}

test('a terminal failure stops polling and uses the provider reference for support', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value: string) => {
          document.body.dataset.copied = value
        },
      },
    })
  })
  await page.route(url, respond)
  await page.goto('/recovery')
  const panel = page.getByRole('region', { name: 'Case result' })
  await expect(panel.getByText(sample('failed').walletText, { exact: true })).toBeVisible()
  await expect(panel).toContainText('Polling stopped')
  await expect(panel).toContainText('1 submission')
  await expect(panel).toContainText('No settlement receipt')
  await panel.getByRole('button', { name: 'Copy support reference' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-copied', 'sim-007x-arb-01')
  await panel.getByText('API details').click()
  await expect(panel).toContainText('failed · terminal')
  await expect(panel).toContainText('test-failed')
  await expect(panel.getByRole('link', { name: 'Raw API JSON' })).toHaveAttribute(
    'href',
    /\/v1\/recovery\/failed$/,
  )
  await panel.getByRole('button', { name: 'Next case' }).click()
  await expect(page).toHaveURL(/\/recovery\?case=refund-incomplete$/)
  await expect(panel).toContainText('Evidence for refund-incomplete')
  await expect(panel).not.toContainText('sim-007x-arb-01')
  await choose(page, 'stargate', 'Stargate retry')
  await expect(panel).toContainText('Keep polling')
  await page.goBack()
  await expect(panel).toContainText('Evidence for refund-incomplete')
})

test('a direct support link and destination examples distinguish a match from partial evidence', async ({
  page,
}) => {
  await page.route(url, respond)
  await page.goto('/recovery?case=xbridge')
  const panel = page.getByRole('region', { name: 'Case result' })
  await expect(panel.getByText('sim-007x-xbridge-02', { exact: true })).toBeVisible()
  await expect(panel).toContainText('Keep polling')
  for (const id of [
    'ambiguous',
    'delivered',
    'destination',
    'unrelated',
    'contradictory',
    'provider-only',
  ]) {
    await panel.getByRole('button', { name: 'Next case' }).click()
    await expect(panel).toContainText('Evidence for ' + id)
    if (id === 'destination' || id === 'delivered') {
      await expect(panel).toContainText('250,000 USDC on Arbitrum')
      await expect(panel).toContainText(receipt.txHash)
    } else {
      await expect(panel).toContainText('No settlement receipt')
      await expect(panel).not.toContainText(receipt.txHash)
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0)
  }
})

for (const outcome of ['delivered', 'failed', 'unresolved']) {
  test('xBridge rechecks the same submission and handles ' + outcome, async ({ page }) => {
    await page.clock.install()
    let reads = 0
    await page.route(url, route => {
      expect(route.request().method()).toBe('GET')
      expect(route.request().url()).toMatch(/\/v1\/recovery\/xbridge$/)
      const initial = sample('xbridge')
      if (++reads === 1 || outcome === 'unresolved') return route.fulfill({ headers, json: initial })
      const final = sample(outcome)
      final.id = 'xbridge'
      final.decision.zid = initial.decision.zid
      final.decision.bridge = 'xbridge'
      final.walletText = outcome === 'failed' ? 'Recovery failed. Do not send again.' : 'Delivery verified.'
      return route.fulfill({ headers, json: final })
    })
    await page.goto('/recovery?case=xbridge')
    const panel = page.getByRole('region', { name: 'Case result' })
    await expect(panel).toContainText('Rechecks completed 0 of 2')
    await expect(panel).toContainText('Do not send again')
    await expect(panel).toContainText('Keep polling')
    await page.clock.fastForward(5_000)
    if (outcome === 'unresolved') {
      await expect(panel).toContainText('Rechecks completed 1 of 2')
      await page.clock.fastForward(10_000)
      await expect(panel).toContainText('Still open after two rechecks')
    } else {
      await expect(panel).toContainText('Polling stopped')
    }
    await expect(panel).toContainText('sim-007x-xbridge-02')
    await expect(panel).toContainText('1 submission')
    await expect(panel).toContainText(outcome === 'delivered' ? '250,000 USDC' : 'No settlement receipt')
    await page.clock.fastForward(60_000)
    expect(reads).toBe(outcome === 'unresolved' ? 3 : 2)
  })
}

test('xBridge discards a foreign failure during recheck and keeps the last known reference', async ({ page }) => {
  await page.clock.install()
  let reads = 0
  await page.route(url, route => {
    const report = sample('xbridge')
    if (++reads > 1) {
      report.decision.zid = 'wrong-transfer'
      report.decision.terminal = true
      report.decision.state = 'failed'
      report.polling = false
    }
    return route.fulfill({ headers, json: report })
  })
  await page.goto('/recovery?case=xbridge')
  const panel = page.getByRole('region', { name: 'Case result' })
  await expect(panel).toContainText('Keep polling')
  await page.clock.fastForward(5_000)
  await expect(panel).toContainText('Recheck unavailable')
  await expect(panel).toContainText('sim-007x-xbridge-02')
  await expect(panel).not.toContainText('wrong-transfer')
  await expect(panel).toContainText('Still unresolved')
})

test('unknown IDs never reach the service and mismatched answers fail closed until a valid retry', async ({
  page,
}) => {
  let attempts = 0
  await page.route(url, (route) => {
    attempts++
    const valid = sample('provider-only')
    if (attempts === 1) return route.fulfill({ headers, status: 503 })
    if (attempts === 2) return route.fulfill({ headers, json: sample('destination') })
    if (attempts === 3) return route.fulfill({ headers, json: { ...valid, receipt } })
    return route.fulfill({ headers, json: valid })
  })
  await page.goto('/recovery?case=other')
  await expect(page.getByRole('heading', { name: 'Unknown case' })).toBeVisible()
  expect(attempts).toBe(0)
  await page.goto('/recovery?case=provider-only')
  const alert = page.getByRole('region', { name: 'Case result' }).getByRole('alert')
  await expect(alert).toContainText('Could not read')
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Retry check' }).click()
    await expect(alert).toContainText('Status withheld')
    await expect(page.getByText(receipt.txHash)).toHaveCount(0)
  }
  await page.getByRole('button', { name: 'Retry check' }).click()
  await expect(page.getByText('Evidence for provider-only')).toBeVisible()
})

test('switching cases while a request is pending discards the old result', async ({ page }) => {
  const blocked = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  const finished = Promise.withResolvers<void>()
  await page.route(url, async (route) => {
    if (!route.request().url().endsWith('/failed')) return respond(route)
    blocked.resolve()
    await release.promise
    try {
      await respond(route)
    } finally {
      finished.resolve()
    }
  })
  await page.goto('/recovery')
  await blocked.promise
  await choose(page, 'destination', 'Destination match')
  const match = page.getByText('Evidence for destination')
  await expect(match).toBeVisible()
  release.resolve()
  await finished.promise
  await expect(match).toBeVisible()
  await expect(page.getByText('Evidence for failed')).toHaveCount(0)
})
