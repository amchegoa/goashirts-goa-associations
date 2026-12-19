import { chromium, devices } from 'playwright'
import { mkdir } from 'node:fs/promises'

const BASE = process.env.PREVIEW_URL ?? 'http://127.0.0.1:4173'
const OUT = '/opt/cursor/artifacts'

const PUZZLE_1 = {
  breads: ['POEE', 'PAV', 'UNDE', 'KANKON'],
  pork: ['SORPOTEL', 'VINDALOO', 'CHORIS', 'BALCHAO'],
  curries: ['XACUTI', 'CAFREAL', 'RECHEADO', 'CALDIN'],
  shack: ['CHORIS PAV', 'ROZ OMELETTE', 'FISH THALI', 'PRAWN FRY'],
}

async function dismissHowTo(page) {
  const play = page.getByRole('button', { name: "Let's play" })
  if (await play.isVisible().catch(() => false)) {
    await play.click()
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
  await page.waitForTimeout(250)
}

async function assertNoScroll(page, label) {
  const metrics = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    clientHeight: document.documentElement.clientHeight,
    bodyScroll: document.body.scrollHeight,
    innerHeight: window.innerHeight,
  }))
  if (metrics.scrollHeight > metrics.clientHeight + 1 || metrics.bodyScroll > metrics.innerHeight + 1) {
    throw new Error(`${label} overflow: ${JSON.stringify(metrics)}`)
  }
  return metrics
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
  await dismissHowTo(page)
  await page.waitForSelector('[data-word]')
  await assertNoScroll(page, 'iphone-initial')
  await page.screenshot({ path: `${OUT}/iphone_initial_board.png` })

  await solveGroup(page, PUZZLE_1.breads)
  await solveGroup(page, PUZZLE_1.pork)
  await page.getByRole('button', { name: 'Hint' }).click()
  await page.locator('.hint-strip').waitFor()
  await page.getByRole('button', { name: 'Hint' }).click()
  await page.locator('.tile.hinted').first().waitFor()
  await page.waitForTimeout(1500)
  await tapWords(page, ['XACUTI', 'CAFREAL', 'RECHEADO', 'CHORIS PAV'])
  await page.getByRole('button', { name: 'Submit' }).click()
  await page.getByText('One away!').waitFor()
  await page.waitForTimeout(150)
  await assertNoScroll(page, 'iphone-midgame')
  await page.screenshot({ path: `${OUT}/iphone_midgame_one_away_hint.png` })

  await page.getByRole('button', { name: 'Deselect' }).click()
  await solveGroup(page, PUZZLE_1.curries)
  await solveGroup(page, PUZZLE_1.shack)
  await page.getByText('Share on WhatsApp / Copy Result').waitFor()
  await page.screenshot({ path: `${OUT}/iphone_win_results.png` })

  await page.getByRole('button', { name: 'See the board' }).click()
  await page.getByRole('button', { name: 'Open levels' }).click()
  await page.getByText('Play Goa').waitFor()
  await page.screenshot({ path: `${OUT}/iphone_levels_archive.png` })
  await phone.close()

  const desktop = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  })
  const desk = await desktop.newPage()
  await desk.goto(BASE, { waitUntil: 'networkidle' })
  await desk.evaluate(() => localStorage.clear())
  await desk.reload({ waitUntil: 'networkidle' })
  await dismissHowTo(desk)
  await desk.waitForSelector('[data-word]')
  await desk.screenshot({ path: `${OUT}/desktop_board.png` })
  await desktop.close()

  await browser.close()
  console.log('screenshots saved')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
