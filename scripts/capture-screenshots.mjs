import { chromium, devices } from 'playwright'
import { mkdir } from 'node:fs/promises'

const BASE = process.env.PREVIEW_URL ?? 'http://127.0.0.1:3000'
const OUT = '/opt/cursor/artifacts'

async function dismissCoach(page) {
  for (let i = 0; i < 3; i += 1) {
    const next = page.getByRole('button', { name: /Next|Got it/ })
    if (await next.isVisible().catch(() => false)) await next.click()
  }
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
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/hub_iphone_daily_board.png` })

  await page.getByRole('button', { name: 'Levels' }).click()
  await page.getByText('All (360)').waitFor()
  await page.screenshot({ path: `${OUT}/hub_iphone_levels.png` })

  await page.getByRole('button', { name: 'Games', exact: true }).click()
  await page.getByText('goashirts games').waitFor()
  await page.getByText('Play Today’s Puzzle').waitFor()
  await page.screenshot({ path: `${OUT}/hub_iphone_games.png` })

  await phone.close()
  await browser.close()
  console.log('screenshots saved')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
