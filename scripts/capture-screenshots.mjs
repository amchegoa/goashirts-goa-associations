import { chromium, devices } from 'playwright'
import { mkdir } from 'node:fs/promises'

const BASE = process.env.PREVIEW_URL ?? 'http://127.0.0.1:3000'
const OUT = '/opt/cursor/artifacts'

const PUZZLE_1 = {
  beaches: ['MORJIM', 'ASHWEM', 'MANDREM', 'ARAMBOL'],
  food: ['FISH THALI', 'SOLKADI', 'KHATKHATE', 'POEE'],
  festivals: ['SHIGMO', 'NARKASUR', 'CHAVATH', 'SAO JOAO'],
  everyday: ['SUSEGAD', 'SCOOTER', 'PAACH MINTAN', 'SHACK'],
}

async function dismissCoach(page) {
  for (let i = 0; i < 3; i += 1) {
    const next = page.getByRole('button', { name: /Next|Got it/ })
    if (await next.isVisible().catch(() => false)) await next.click()
  }
}

async function tapWords(page, words) {
  for (const word of words) {
    await page.locator(`[data-word="${word}"]`).click()
  }
}

async function solveGroup(page, words) {
  await tapWords(page, words)
  await page.getByRole('button', { name: 'Submit' }).click()
  await page.waitForTimeout(280)
}

async function main() {
  await mkdir(OUT, { recursive: true })
  const browser = await chromium.launch()
  const phone = await browser.newContext({
    ...devices['iPhone 14'],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  })
  const page = await phone.newPage()
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await dismissCoach(page)
  await page.waitForSelector('[data-word]')
  await page.screenshot({ path: `${OUT}/v2f_iphone_daily_dusk.png` })
  await page.getByRole('button', { name: 'Levels' }).click()
  await page.getByRole('button', { name: /1\. Welcome to Goa/ }).click()
  await dismissCoach(page)
  await page.waitForSelector('[data-word="MORJIM"]')
  await page.screenshot({ path: `${OUT}/v2f_iphone_board.png` })

  await solveGroup(page, PUZZLE_1.beaches)
  await page.locator('.pack-strip').waitFor()
  await page.screenshot({ path: `${OUT}/v2f_iphone_pack_strip.png` })

  await tapWords(page, ['FISH THALI', 'SOLKADI', 'KHATKHATE', 'SUSEGAD'])
  await page.getByRole('button', { name: 'Submit' }).click()
  await page.getByText('One away!').waitFor()
  await page.screenshot({ path: `${OUT}/v2f_iphone_one_away.png` })
  await page.getByRole('button', { name: 'Deselect' }).click()

  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Levels' }).click()
  await page.getByRole('button', { name: /1\. Welcome to Goa/ }).click()
  await dismissCoach(page)
  await solveGroup(page, PUZZLE_1.beaches)
  await solveGroup(page, PUZZLE_1.food)
  await solveGroup(page, PUZZLE_1.festivals)
  await solveGroup(page, PUZZLE_1.everyday)
  await page.getByRole('button', { name: 'Tap to open' }).waitFor()
  await page.screenshot({ path: `${OUT}/v2f_iphone_pack.png` })
  await page.getByRole('button', { name: 'Tap to open' }).click()
  await page.getByRole('button', { name: 'Add to binder' }).waitFor()
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${OUT}/v2f_iphone_card_reveal.png` })
  await page.getByRole('button', { name: 'Add to binder' }).click()
  await page.getByRole('button', { name: 'See the board' }).click()

  await page.getByRole('button', { name: 'Binder' }).click()
  await page.getByText('Card Binder').waitFor()
  await page.waitForTimeout(1800)
  await page.screenshot({ path: `${OUT}/v2f_iphone_binder.png` })
  await page.locator('.binder-slot').first().click()
  await page.getByText('Trade Ready · Recorded on Ledger').waitFor()
  await page.screenshot({ path: `${OUT}/v2f_iphone_card_inspect.png` })
  await page.getByRole('button', { name: 'Close' }).click()

  await page.getByRole('button', { name: 'Sign in' }).click()
  const stamp = Date.now().toString().slice(-6)
  const username = `patrao${stamp}`
  await page.getByPlaceholder('Email').fill(`${username}@example.com`)
  await page.getByPlaceholder('@username').fill(username)
  await page.getByPlaceholder('Password').fill('susegad')
  await page.getByRole('button', { name: 'Sign up' }).click()
  await page.locator('.account-btn', { hasText: `@${username}` }).waitFor()
  await page.getByRole('button', { name: 'Ranks' }).click()
  await page.getByText('Leaderboard').waitFor()
  await page.getByText(`@${username}`).waitFor()
  await page.screenshot({ path: `${OUT}/v2f_iphone_leaderboard.png` })

  await phone.close()
  await browser.close()
  console.log('screenshots saved')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
