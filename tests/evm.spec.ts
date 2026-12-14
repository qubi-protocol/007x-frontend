import { expect, test } from '@playwright/test'

for (const scenario of [
  {
    name: /missing million/i,
    amount: '1,000,000 USDC',
    raw: 1_000_000_000_000n,
    gas: 46350n,
    price: 12000000n,
    extra: '1,000,000.000001 USDC',
  },
  {
    name: /wrong currency/i,
    amount: '25 WETH',
    raw: 25_000_000_000_000_000_000n,
    gas: 45872n,
    price: 16000000n,
    extra: '25.000000000000000001 WETH',
  },
  {
    name: /second chance/i,
    amount: '250,000 USDC',
    raw: 250_000_000_000n,
    gas: 46650n,
    price: 15000000n,
    extra: '250,000.000001 USDC',
  },
]) {
  test('EVM allowance and execution fee match ' + scenario.amount, async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: scenario.name }).click()
    await page.getByRole('button', { name: /start mission/i }).click()
    await page.getByRole('button', { name: 'Pause' }).click()
    const panel = page.locator('details').filter({ hasText: 'EVM evidence' })
    await panel.locator('summary').click()
    await expect(panel).toContainText('Exact match · ' + scenario.amount)
    await expect(panel).toContainText('approve(address,uint256) · 0x095ea7b3')
    await expect(panel).toContainText('0x' + '0070'.repeat(10))
    await expect(panel).toContainText(scenario.raw.toString())
    await expect(panel).toContainText((scenario.gas * scenario.price).toLocaleString('en-US') + ' wei')
    const bytes = panel.getByLabel('Synthetic approval calldata')
    const original = (await bytes.textContent())!
    expect(original).toHaveLength(138)
    expect(original.slice(0, 74)).toEqual('0x095ea7b3' + '0'.repeat(24) + '0070'.repeat(10))
    expect(BigInt('0x' + original.slice(74))).toBe(scenario.raw)
    const compare = panel.getByRole('button', { name: 'Compare +1 base unit' })
    await compare.click()
    await expect(panel).toContainText('Outside scope · ' + scenario.extra)
    expect(BigInt('0x' + (await bytes.textContent())!.slice(74))).toBe(scenario.raw + 1n)
    expect(await panel.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true)
    await compare.click()
    await expect(bytes).toHaveText(original)
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
  })
}
