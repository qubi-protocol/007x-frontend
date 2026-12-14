import { readFile } from 'node:fs/promises'
import { test, expect, type Page } from '@playwright/test'
import { inspect, receipt, restore } from '@qubi-protocol/007x'

const button = (page: Page, name: RegExp) => page.getByRole('button', { name })

test.beforeEach(async ({ page }) => {
  // The local replay must work even if the independent verification service is unavailable.
  await page.route('**/v1/inspect', (route) => route.abort())
  await page.goto('/')
})

async function finish(page: Page, state: 'delivered' | 'refunded') {
  await button(page, /next event/i).click()
  await expect(page.getByRole('heading', { name: new RegExp(state, 'i') })).toBeVisible({
    timeout: 20_000,
  })
  const download = page.waitForEvent('download')
  await button(page, /export journal/i).click()
  const journal = restore(await readFile(await (await download).path(), 'utf8'))
  expect(journal.events.filter((event) => event.kind === 'submitted')).toHaveLength(1)
  expect(inspect(journal)).toMatchObject({ state, submissions: 1, terminal: true })
  return journal
}

test('a disconnected transfer survives reload and settles once', async ({ page }) => {
  await button(page, /start mission/i).click()
  await button(page, /kill connection/i).click()
  await expect(button(page, /reconnect/i)).toBeVisible()
  await page.reload()
  await button(page, /reconnect/i).click()
  const journal = await finish(page, 'delivered')
  expect(journal.events.filter((e) => e.kind !== 'status').map((e) => e.kind)).toEqual([
    'submitted',
    'disconnected',
    'reconnected',
  ])
  expect(receipt(journal)).toMatchObject({ chain: 'Arbitrum', token: 'USDC', amount: '1000000' })
  await button(page, /back to missions/i).click()
  await expect(button(page, /start mission/i)).toBeVisible()
})

for (const mission of [
  {
    name: /wrong currency/i,
    id: 'refund',
    state: 'refunded',
    chain: 'Base',
    amount: '75000',
    pending: 'refund_pending',
  },
  {
    name: /second chance/i,
    id: 'retry',
    state: 'delivered',
    chain: 'Arbitrum',
    amount: '250000',
    pending: 'manual_action_required',
  },
] as const) {
  test(`${mission.id} preserves recovery evidence through completion`, async ({ page }) => {
    await button(page, mission.name).click()
    await button(page, /start mission/i).click()
    const journal = await finish(page, mission.state)
    expect(journal.scenario).toBe(mission.id)
    const pending = journal.events.findIndex(
      (e) => e.kind === 'status' && e.failure?.status === mission.pending,
    )
    expect(pending).toBeGreaterThan(0)
    expect(receipt(journal, pending + 1)).toBeNull()
    expect(receipt(journal)).toMatchObject({
      chain: mission.chain,
      token: 'USDC',
      amount: mission.amount,
    })
  })
}

test('inspect a replay and open the developer guides', async ({ page }) => {
  for (const name of [/console/i, /sdk & cli/i, /protocol/i]) {
    await button(page, name).click()
    const dialog = page.getByRole('dialog', { name })
    await expect(dialog).toBeVisible()
    if (name.test('Console')) {
      await expect(dialog).toContainText('disconnected')
      await dialog.getByRole('slider').press('End')
      await expect(dialog).toContainText('delivered')
    }
    await dialog.getByRole('button', { name: /close/i }).click()
    await expect(dialog).toBeHidden()
  }
})
