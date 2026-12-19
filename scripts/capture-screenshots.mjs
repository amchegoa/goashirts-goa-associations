import { chromium, devices } from 'playwright'
import { mkdir } from 'node:fs/promises'

const BASE = process.env.PREVIEW_URL ?? 'http://127.0.0.1:3000'
const OUT = '/opt/cursor/artifacts'

const PUZZLE_2 = [
  ['HOOMAN', 'AMBADE', 'TONAK', 'CALDINE'],
  ['MODAK', 'SHEERA', 'PATOLEO', 'DOCE'],
  ['POHA', 'SANNA', 'UPMA', 'CHAI'],
  ['KISMUR', 'PAPAD', 'PICKLE', 'SOLKADI'],
]

async function dismissCoach(page) {
  for (let i = 0; i < 3; i += 1) {
    const next = page.getByRole('button', { name: /Next|Got it/ })
    if (await next.isVisible().catch(() => false)) await next.click()
  }
}

async function solveGroup(page, words) {
  for (const word of words) {
    await page.locator(`[data-word="${word}"]`).click()
  }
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
  await page.getByText('Goan Kitchen').waitFor()
  await page.screenshot({ path: `${OUT}/v2g_iphone_daily_kitchen.png` })

  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Levels' }).click()
  await page.getByRole('button', { name: /2\. Goan Kitchen/ }).click()
  await dismissCoach(page)
  for (const group of PUZZLE_2) await solveGroup(page, group)
  await page.getByRole('button', { name: 'Tap to open' }).waitFor()
  await page.getByRole('button', { name: 'Tap to open' }).click()
  await page.getByRole('button', { name: 'Add to binder' }).waitFor()
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${OUT}/v2g_iphone_kitchen_card.png` })

  await phone.close()
  await browser.close()
  console.log('screenshots saved')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
