#!/usr/bin/env node
// Messy real-phone flows E2E for goashirts games (Goa Connect), v30.
// Runs the production build (dist/) through the real Express server with an in-memory store,
// in mobile Chromium via Playwright. Never touches live/trial hosts.
//
// Usage: npm run build && timeout 600 node scripts/e2e-messy-flows.mjs
// Env:   PORT (default 4391), HEADED=1 optional.

import { spawn } from 'node:child_process'
import { readFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PW = '/usr/local/lib/pnpm/5/.pnpm/playwright@1.63.0-alpha-2026-08-31/node_modules/playwright/index.mjs'
const { chromium } = await import(PW)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.PORT || 4391)
const BASE = 'http://127.0.0.1:' + PORT
const SHOTS = process.env.SHOTS_DIR || '/tmp/e2e-messy-shots'
mkdirSync(SHOTS, { recursive: true })
const PUZZLES = JSON.parse(readFileSync(path.join(ROOT, 'src/game/puzzles360.json'), 'utf8'))
const MOBILE = { width: 390, height: 844 }
const SMALL = { width: 360, height: 740 }
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'

const istToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000)
const dailyNumber = daysBetween('2026-12-19', istToday()) + 1
const dailyPuzzleId = 30 + (((dailyNumber - 1) % 330) + 330) % 330 + 1
const puzzleById = (id) => PUZZLES.find((p) => p.id === id)

// ---------- results ----------
const results = []
const notes = []
const pageErrors = []
const consoleErrors = []
function record(scenario, name, pass, detail = '', ms = null) {
  results.push({ scenario, name, pass, detail, ms })
  console.log((pass ? 'PASS ' : 'FAIL ') + '[' + scenario + '] ' + name + (detail ? ' — ' + detail : '') + (ms != null ? ' (' + ms + 'ms)' : ''))
}
function note(text) { notes.push(text); console.log('NOTE  ' + text) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------- server ----------
let server = null
async function startServer() {
  const env = { ...process.env, PORT: String(PORT), NODE_ENV: 'production' }
  delete env.NEON_DATABASE_URL
  delete env.DATABASE_URL
  server = spawn('npx', ['tsx', 'server/index.ts'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true })
  let out = ''
  server.stdout.on('data', (d) => { out += d })
  server.stderr.on('data', (d) => { out += d })
  const t0 = Date.now()
  while (Date.now() - t0 < 30000) {
    try { const r = await fetch(BASE + '/api/health'); if (r.ok) return out } catch {}
    await sleep(200)
  }
  throw new Error('server did not start: ' + out)
}
function stopServer() {
  if (server && server.exitCode === null) { try { process.kill(-server.pid, 'SIGTERM') } catch { try { server.kill('SIGTERM') } catch {} } }
}

// ---------- browser helpers ----------
let browser = null
function watch(page, label) {
  page.on('pageerror', (e) => { pageErrors.push(label + ': ' + (e?.message || String(e))) })
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(label + ': ' + m.text().slice(0, 200)) })
}
async function newContext(viewport = MOBILE) {
  const ctx = await browser.newContext({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: UA, locale: 'en-IN', timezoneId: 'Asia/Kolkata' })
  ctx.setDefaultTimeout(10000)
  return ctx
}
async function openApp(ctx, label, url = BASE + '/') {
  const page = await ctx.newPage()
  watch(page, label)
  await page.goto(url, { waitUntil: 'load' })
  await page.locator('.app-shell').waitFor()
  await dismissRules(page)
  return page
}
async function dismissRules(page) {
  const close = page.locator('.rules-close')
  if (await close.count()) { await close.first().click().catch(() => {}); await sleep(200) }
}
async function dismissAvatarPrompt(page) {
  const skip = page.getByRole('button', { name: 'Skip for now' })
  if (await skip.count()) { await skip.first().click().catch(() => {}); await sleep(200) }
}
async function signedInAs(page) {
  const btn = page.locator('.avatar-btn')
  if (!(await btn.count())) return null
  return (await btn.getAttribute('aria-label')) || ''
}
async function waitSignedIn(page, username, timeout = 12000) {
  const t0 = Date.now()
  while (Date.now() - t0 < timeout) {
    const label = await signedInAs(page)
    if (label && (!username || label.includes('@' + username))) return { ok: true, ms: Date.now() - t0, label }
    await sleep(100)
  }
  return { ok: false, ms: Date.now() - t0, label: await signedInAs(page) }
}
async function coinsOf(page) {
  const pill = page.locator('.header-actions .coins-pill span').first()
  if (!(await pill.count())) return null
  return Number((await pill.innerText()).replace(/[^\d]/g, ''))
}
async function closeResults(page) {
  const c = page.locator('.result-close')
  if (await c.count()) { await c.first().click(); await sleep(250) }
}
async function openAuth(page, mode) {
  await closeResults(page)
  await page.locator('.header-signin').click()
  await page.locator('.auth-modal').waitFor()
  const heading = (await page.locator('.auth-modal h2').first().innerText()).trim()
  const isLogin = heading === 'Welcome back'
  if (mode === 'login' && !isLogin) { await page.getByRole('button', { name: 'Have an account? Sign in' }).click(); await sleep(150) }
  if (mode === 'register' && isLogin) { await page.getByRole('button', { name: 'Need an account? Sign up' }).click(); await sleep(150) }
}
async function signUp(page, { email, username, password }) {
  await openAuth(page, 'register')
  await page.locator('#auth-email').fill(email)
  await page.locator('#auth-username').fill(username)
  await page.locator('#auth-password').fill(password)
  const t0 = Date.now()
  await page.locator('.auth-submit').click()
  await page.locator('.auth-modal').waitFor({ state: 'detached', timeout: 15000 })
  const r = await waitSignedIn(page, username)
  await dismissAvatarPrompt(page)
  return { ...r, ms: Date.now() - t0 }
}
async function signInPassword(page, { email, password }, username) {
  await openAuth(page, 'login')
  await page.locator('#auth-email').fill(email)
  await page.locator('#auth-password').fill(password)
  const t0 = Date.now()
  await page.locator('.auth-submit').click()
  await page.locator('.auth-modal').waitFor({ state: 'detached', timeout: 15000 })
  const r = await waitSignedIn(page, username)
  await dismissAvatarPrompt(page)
  return { ...r, ms: Date.now() - t0 }
}
async function signOut(page) {
  await closeResults(page)
  await page.locator('.avatar-btn').click()
  await page.locator('.profile-dropdown-signout').click()
  await page.locator('.header-signin').waitFor()
}
async function goTab(page, name) {
  await closeResults(page)
  await page.locator('.tabbar button', { hasText: name }).first().click()
  await sleep(300)
}
async function openProfile(page) {
  await closeResults(page)
  await page.locator('.avatar-btn').click()
  await page.locator('.profile-dropdown [role=menuitem]', { hasText: 'Profile' }).click()
  await page.locator('.profile-head h2', { hasText: 'Profile' }).waitFor()
  await sleep(300)
}
async function ensurePlayReachable(page) {
  await closeResults(page)
  if (await page.locator('.levels-panel').count()) return
  if (!(await page.locator('.levels-link').count())) {
    await page.locator('.tabbar button', { hasText: 'Play' }).first().click()
    await sleep(400)
    await closeResults(page)
  }
}
async function openStarter(page, id) {
  await ensurePlayReachable(page)
  if (!(await page.locator('.levels-panel').count())) await page.locator('.levels-link').click()
  await page.locator('.levels-panel').waitFor()
  const starterTab = page.locator('#puzzle-tab-starter')
  if (await starterTab.count()) await starterTab.click()
  await page.locator('.puzzle-row', { hasText: 'Starter #' + id + ' ·' }).first().click()
  await page.locator('.meta-puzzle-no').waitFor()
  await sleep(300)
}
async function openDaily(page) {
  await ensurePlayReachable(page)
  if (!(await page.locator('.levels-panel').count())) await page.locator('.levels-link').click()
  await page.locator('.daily-hero').click()
  await page.locator('.meta-puzzle-no').waitFor()
  await sleep(300)
}
async function puzzleLabel(page) {
  return (await page.locator('.meta-puzzle-no').innerText()).trim()
}
async function boardSnapshot(page) {
  const tiles = await page.locator('.grid .tile').evaluateAll((els) => els.map((e) => e.getAttribute('data-word')))
  const banners = await page.locator('.banners .banner h2').allInnerTexts()
  const label = await puzzleLabel(page)
  return { label, tiles, banners }
}
async function solveGroup(page, words) {
  for (const w of words) {
    const tile = page.locator('.grid .tile[data-word="' + w.replace(/"/g, '\\"') + '"]')
    await tile.waitFor({ state: 'visible' })
    await tile.click()
  }
  const submit = page.locator('.action-btn.submit')
  await submit.waitFor()
  const t0 = Date.now()
  while (await submit.isDisabled()) { if (Date.now() - t0 > 5000) break; await sleep(50) }
  await submit.click()
  await sleep(120)
  const t1 = Date.now()
  while (Date.now() - t1 < 5000) {
    const busy = await page.locator('.grid .tile.gliding').count()
    if (!busy) break
    await sleep(50)
  }
  await sleep(150)
}
async function solvePuzzle(page, puzzleId, { groups = 4 } = {}) {
  const p = puzzleById(puzzleId)
  for (let i = 0; i < groups; i++) await solveGroup(page, p.categories[i].words)
  if (groups === 4) {
    await page.locator('.result-modal').waitFor({ timeout: 8000 })
  }
}
async function waitForSave(page, predicate, timeout = 10000) {
  const t0 = Date.now()
  while (Date.now() - t0 < timeout) {
    if (await predicate()) return Date.now() - t0
    await sleep(100)
  }
  return null
}
async function apiMe(page) {
  // Use the page's own fetch so the session cookie (and service worker) behave like the real app.
  return page.evaluate(async () => { const r = await fetch('/api/auth/me', { credentials: 'include' }); return (await r.json()).profile })
}
async function overflow(page) {
  return page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: document.body.scrollWidth }))
}
async function shot(page, name) { try { await page.screenshot({ path: path.join(SHOTS, name + '.png') }) } catch {} }

const HTML_502 = '<html><head><title>502 Bad Gateway</title></head><body><center><h1>502 Bad Gateway</h1></center><hr><center>cloudflare</center></body></html>'

// ---------- scenarios ----------
const stamp = Date.now().toString(36).slice(-5)
const userA = { email: 'messya' + stamp + '@example.test', username: 'messya' + stamp, password: 'messy-pass-1' }
const userB = { email: 'messyb' + stamp + '@example.test', username: 'messyb' + stamp, password: 'messy-pass-2' }

async function scenario1and2() {
  const ctx = await newContext()
  const page = await openApp(ctx, 's1')
  const t0 = Date.now()
  const su = await signUp(page, userA)
  record('1', 'Sign up fresh user in UI and land signed in', su.ok, 'avatar label=' + su.label + ', coins=' + (await coinsOf(page)), su.ms)
  const before = await apiMe(page)
  await shot(page, 's1-signed-in')

  // Wait for SW to control the page (so the reopen goes through sw.js like a real installed/returning phone).
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 10000 }).catch(() => {})
  const swControlled = await page.evaluate(() => Boolean(navigator.serviceWorker?.controller))

  // Scenario 2: SW registration + cache name
  const sw = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration()
    const keys = await caches.keys()
    return { scope: reg?.scope ?? null, active: reg?.active?.scriptURL ?? null, state: reg?.active?.state ?? null, keys }
  })
  record('2', 'Service worker /sw.js registered and active', Boolean(sw.active && sw.active.endsWith('/sw.js') && sw.state === 'activated'), JSON.stringify(sw) + ', controller=' + swControlled)
  record('2', 'Cache name is goashirts-games-v30', sw.keys.includes('goashirts-games-v30') && sw.keys.every((k) => k === 'goashirts-games-v30'), 'caches=' + JSON.stringify(sw.keys))

  // Scenario 1: close tab, reopen while first 2 /api/auth/me return 502 HTML
  await page.close()
  const meLog = []
  let failLeft = 2
  await ctx.route('**/api/auth/me', async (route) => {
    if (failLeft > 0) { failLeft--; meLog.push({ t: Date.now(), status: 502 }); await route.fulfill({ status: 502, contentType: 'text/html', body: HTML_502 }); return }
    meLog.push({ t: Date.now(), status: 200 })
    await route.continue()
  })
  const tRe = Date.now()
  const page2 = await ctx.newPage()
  watch(page2, 's1-reopen')
  await page2.goto(BASE + '/', { waitUntil: 'load' })
  const back = await waitSignedIn(page2, userA.username, 12000)
  await dismissRules(page2)
  await sleep(500)
  const attempts = meLog.length
  const seq = meLog.map((m) => m.status).join(',')
  const gaps = meLog.slice(1).map((m, i) => m.t - meLog[i].t).join('/')
  record('1', 'App retries /api/auth/me after 502 blips and succeeds on 3rd try', attempts === 3 && seq === '502,502,200', 'attempts=' + attempts + ' statuses=' + seq + ' gaps=' + gaps + 'ms', Date.now() - tRe)
  const after = await apiMe(page2)
  const coins = await coinsOf(page2)
  const guestBtn = await page2.locator('.header-signin').count()
  record('1', 'User stays signed in after reopen (no drop to guest)', back.ok && guestBtn === 0, 'label=' + back.label + ', guest Sign in button visible=' + (guestBtn > 0), back.ms)
  record('1', 'Profile & coins intact after reopen', Boolean(after && before && after.username === before.username && after.coins === before.coins && coins === before.coins), 'before coins=' + before?.coins + ' score=' + before?.totalScore + '; after coins=' + after?.coins + ' header coins=' + coins)
  await shot(page2, 's1-reopen')

  // Longer cold start: first 4 /api/auth/me calls fail with 502, 5th succeeds.
  await ctx.unroute('**/api/auth/me')
  await page2.close()
  let fail4 = 4
  const log4 = []
  await ctx.route('**/api/auth/me', async (route) => {
    if (fail4 > 0) { fail4--; log4.push({ t: Date.now(), s: 502 }); await route.fulfill({ status: 502, contentType: 'text/html', body: HTML_502 }); return }
    log4.push({ t: Date.now(), s: 200 }); await route.continue()
  })
  const tLong = Date.now()
  const page3 = await ctx.newPage()
  watch(page3, 's1-long-blip')
  await page3.goto(BASE + '/', { waitUntil: 'load' })
  const back4 = await waitSignedIn(page3, userA.username, 16000)
  await sleep(500)
  const seq4 = log4.map((m) => m.s).join(',')
  const guest4 = await page3.locator('.header-signin').count()
  const coins4 = await coinsOf(page3)
  record('1', 'Longer cold start (first 4 /api/auth/me = 502) still keeps the user signed in', back4.ok && guest4 === 0 && seq4 === '502,502,502,502,200' && coins4 === before.coins, 'statuses=' + seq4 + '; gaps=' + log4.slice(1).map((m, i) => m.t - log4[i].t).join('/') + 'ms; label=' + back4.label + '; guest button=' + (guest4 > 0) + '; coins=' + coins4, Date.now() - tLong)
  await shot(page3, 's1-long-blip')
  await ctx.unroute('**/api/auth/me')

  // Signed-out response (200, profile null) must stay fast: no retries.
  const ctxOut = await newContext()
  let meCalls = 0
  await ctxOut.route('**/api/auth/me', async (route) => { meCalls++; await route.continue() })
  const pOut = await openApp(ctxOut, 's1-guest')
  await sleep(3000)
  record('1', 'Signed-out /api/auth/me (200, profile null) is not retried', meCalls === 1 && (await pOut.locator('.header-signin').count()) > 0, 'me calls=' + meCalls)
  await ctxOut.close()
  // Wrong-session 401 must not be retried either (client treats <500 as final).
  const ctx401 = await newContext()
  let calls401 = 0
  await ctx401.route('**/api/auth/me', async (route) => { calls401++; await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Unauthorized' }) }) })
  const p401 = await ctx401.newPage(); watch(p401, 's1-401')
  await p401.goto(BASE + '/', { waitUntil: 'load' })
  await sleep(3000)
  record('1', '401 from /api/auth/me is not retried', calls401 === 1, 'me calls=' + calls401)
  await ctx401.close()

  // Scenario 2b: failing /api/ fetch through SW returns 503 JSON
  await page3.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 10000 }).catch(() => {})
  const ctl = await page3.evaluate(() => Boolean(navigator.serviceWorker?.controller))
  await ctx.setOffline(true)
  const off = await page3.evaluate(async () => {
    const out = {}
    for (const p of ['/api/auth/me', '/api/leaderboard?game=goa-connect&scope=all', '/api/does-not-exist']) {
      try { const r = await fetch(p); out[p] = { status: r.status, type: r.headers.get('content-type'), body: (await r.text()).slice(0, 80) } }
      catch (e) { out[p] = { error: String(e) } }
    }
    try { const r = await fetch('/', { headers: { accept: 'text/html' } }); out['/'] = { status: r.status, type: r.headers.get('content-type') } } catch (e) { out['/'] = { error: String(e) } }
    return out
  })
  await ctx.setOffline(false)
  const apiOff = ['/api/auth/me', '/api/leaderboard?game=goa-connect&scope=all', '/api/does-not-exist'].map((p) => off[p])
  const ok503 = ctl && apiOff.every((r) => r.status === 503 && /application\/json/.test(r.type || '') && !/<html/i.test(r.body || ''))
  record('2', 'Failing /api/ fetch (offline) returns 503 JSON, never index.html', ok503, 'controlled=' + ctl + ' ' + JSON.stringify(off))

  await ctx.close()
  return t0
}

async function scenario3and4() {
  // Create account B (the "existing account") in its own context, then sign out.
  const ctxB = await newContext()
  const pb = await openApp(ctxB, 's3-createB')
  const su = await signUp(pb, userB)
  record('3', 'Create existing account @' + userB.username + ' (then sign out)', su.ok, 'coins=' + (await coinsOf(pb)), su.ms)
  await signOut(pb)
  record('3', 'Signed out to guest', (await pb.locator('.header-signin').count()) > 0)
  const page = pb

  // Guest solves Starter #1
  await openStarter(page, 1)
  const lbl = await puzzleLabel(page)
  const tSolve = Date.now()
  await solvePuzzle(page, 1)
  const modalText = (await page.locator('.result-modal').innerText()).replace(/\s+/g, ' ').slice(0, 220)
  record('3', 'Guest solves Starter #1 in UI and win modal appears', lbl.startsWith('Starter #1') && (await page.locator('.result-modal').count()) > 0, 'board=' + lbl + '; modal="' + modalText + '"', Date.now() - tSolve)
  const shareLabel = (await page.locator('.result-modal .result-card-head').count()) ? (await page.locator('.result-modal .result-card-head').innerText()).replace(/\s+/g, ' ').trim() : ''
  record('3', 'Starter win share card says "Starter #1" (matches the board)', /Starter #1\b/.test(shareLabel) && !/Level #/.test(shareLabel), 'share card header="' + shareLabel + '"')
  await shot(page, 's3-guest-win')
  const guestLog = await page.evaluate(() => JSON.parse(localStorage.getItem('goashirts-goa-associations-v2') || '{}').guestLog || [])
  note('Guest log after Starter #1 guest solve: ' + JSON.stringify(guestLog))

  // Password sign-in (NOT sign-up) to existing account B
  let loginBody = null
  page.on('request', (r) => { if (r.url().endsWith('/api/auth/login') && r.method() === 'POST') loginBody = r.postData() })
  const si = await signInPassword(page, userB, userB.username)
  const sentGuest = (() => { try { return JSON.parse(loginBody || '{}').guestProgress } catch { return null } })()
  record('3', 'Password sign-in sends guest solves with the login request', Array.isArray(sentGuest) && sentGuest.some((g) => g.puzzleId === 1), 'guestProgress=' + JSON.stringify(sentGuest))
  const prof = await apiMe(page)
  record('3', 'Signed in with email + password to existing account', si.ok, 'label=' + si.label, si.ms)
  record('3', 'Starter #1 solve & points merged into account', Boolean(prof && prof.totalScore > 0), 'server totalScore=' + prof?.totalScore + ', allTimeRank=' + prof?.allTimeRank + ', coins=' + prof?.coins)
  const headerCoins = await coinsOf(page)
  record('3', 'Coins/profile update cleanly after merge', headerCoins === prof?.coins, 'header coins=' + headerCoins + ', server coins=' + prof?.coins)
  await shot(page, 's3-after-login')

  // Scenario 4: immediately tap Ranks (Leaderboard tab), without playing today's daily
  const tRanks = Date.now()
  await goTab(page, 'Leaderboard')
  await page.locator('.lb-panel').waitFor()
  await page.locator('.lb-your-rank').first().waitFor({ timeout: 8000 }).catch(() => {})
  await sleep(400)
  const todaySelected = await page.locator('.lb-tabs [role=tab][aria-selected=true]').innerText()
  const card = page.locator('.lb-today-alltime')
  const cardText = (await card.count()) ? (await card.innerText()).replace(/\s+/g, ' ') : '(no all-time card) ' + (await page.locator('.lb-panel').innerText()).replace(/\s+/g, ' ').slice(0, 300)
  const meAll = await page.evaluate(async () => (await (await fetch('/api/leaderboard?game=goa-connect&scope=all', { credentials: 'include' })).json()))
  const boardRank = meAll.currentUser?.rank ?? meAll.currentUserRank?.rank ?? null
  const expectRank = 'All-Time #' + boardRank
  const expectPts = (prof?.totalScore ?? 0).toLocaleString('en-IN') + ' pts'
  const hasBtn = (await card.locator('button', { hasText: 'All-Time' }).count()) > 0
  record('4', 'Today tab shows All-Time rank & points when daily not played', todaySelected.trim() === 'Today' && cardText.includes(expectRank) && cardText.includes(expectPts), 'selected=' + todaySelected.trim() + '; card="' + cardText + '"; expected ' + expectRank + ' · ' + expectPts + ' (rank on All-Time board=' + boardRank + ', profile.allTimeRank from /api/auth/me=' + prof?.allTimeRank + ')', Date.now() - tRanks)
  record('4', 'Today tab offers one-tap All-Time button', hasBtn)
  await shot(page, 's4-today-card')
  const tAll = Date.now()
  if (hasBtn) await card.locator('button', { hasText: 'All-Time' }).click()
  else await page.locator('.lb-tabs [role=tab]', { hasText: 'All-Time' }).click()
  let seen = null
  while (Date.now() - tAll < 5000) {
    const txt = await page.locator('.lb-panel').innerText()
    const sel = (await page.locator('.lb-tabs [role=tab][aria-selected=true]').innerText()).trim()
    if (sel === 'All-Time' && txt.includes('@' + userB.username) && !(await page.locator('.lb-empty-note', { hasText: 'Loading' }).count())) { seen = Date.now() - tAll; break }
    await sleep(50)
  }
  const allText = (await page.locator('.lb-panel').innerText()).replace(/\s+/g, ' ').slice(0, 300)
  const yourRank = (await page.locator('.lb-your-rank').count()) ? (await page.locator('.lb-your-rank').first().innerText()).replace(/\s+/g, ' ') : ''
  record('4', 'Tapping All-Time immediately shows the player row/rank with merged points', seen !== null && seen < 1500 && yourRank.includes(expectPts), 'visible after ' + seen + 'ms; your-rank="' + yourRank + '"; panel="' + allText + '"', seen)
  record('3', 'Player appears on All-Time leaderboard right after password sign-in merge', seen !== null && yourRank.includes(expectPts), 'your-rank="' + yourRank + '"')
  await shot(page, 's4-alltime')

  // Scenario 4b: solve Today's Daily, immediately tap Ranks
  await openDaily(page)
  const dl = await puzzleLabel(page)
  const tD = Date.now()
  await solvePuzzle(page, dailyPuzzleId)
  const savedMs = await waitForSave(page, async () => { const p = await apiMe(page); return p && p.dailyRank != null }, 8000)
  record('4', "Solved Today's Daily (" + dl + ', puzzle id ' + dailyPuzzleId + ')', dl.startsWith('Daily #'), 'server dailyRank set after ' + savedMs + 'ms', Date.now() - tD)
  const profD = await apiMe(page)
  const tR2 = Date.now()
  await goTab(page, 'Leaderboard')
  await page.locator('.lb-panel').waitFor()
  await sleep(700)
  const landedSel = (await page.locator('.lb-tabs [role=tab][aria-selected=true]').innerText()).trim()
  const landedText = (await page.locator('.lb-panel').innerText()).replace(/\s+/g, ' ').slice(0, 260)
  note('After daily solve, tapping Leaderboard lands on the "' + landedSel + '" tab (scope persists from the earlier All-Time tap): "' + landedText + '"')
  let tToday = Date.now()
  if (landedSel !== 'Today') await page.locator('.lb-tabs [role=tab]', { hasText: 'Today' }).click()
  let seenToday = null
  while (Date.now() - tToday < 6000) {
    const sel = (await page.locator('.lb-tabs [role=tab][aria-selected=true]').innerText()).trim()
    const txt = (await page.locator('.lb-panel').innerText())
    if (sel === 'Today' && txt.includes('@' + userB.username) && (await page.locator('.lb-your-rank:not(.muted)').count())) { seenToday = Date.now() - tToday; break }
    await sleep(50)
  }
  const todayRank = (await page.locator('.lb-your-rank').count()) ? (await page.locator('.lb-your-rank').first().innerText()).replace(/\s+/g, ' ') : ''
  const todayPanel = (await page.locator('.lb-panel').innerText()).replace(/\s+/g, ' ').slice(0, 260)
  record('4', 'Immediately after daily solve, player appears on Today leaderboard (no 20s cache delay)', seenToday !== null && seenToday < 2000, 'Today visible after ' + seenToday + 'ms (landed on ' + landedSel + '); your-rank="' + todayRank + '"; server dailyRank=' + profD?.dailyRank + '; panel="' + todayPanel + '"', seenToday)
  await shot(page, 's4-today-after-daily')

  // Today footer count: only players who scored today.
  const dailyBoard = await page.evaluate(async () => (await (await fetch('/api/leaderboard?game=goa-connect&scope=daily', { credentials: 'include' })).json()))
  const footer = (await page.locator('.lb-top-note').count()) ? (await page.locator('.lb-top-note').innerText()).trim() : '(no footer)'
  const scoredRows = (dailyBoard.rows || []).filter((r) => r.score > 0 || r.stars !== null).length
  record('4', 'Today footer counts only players who scored today', dailyBoard.scoredPlayers === scoredRows && (footer === '(no footer)' || !/of \d+ players/.test(footer) || footer.includes('of ' + dailyBoard.scoredPlayers + ' players')) && dailyBoard.scoredPlayers <= dailyBoard.totalPlayers, 'footer="' + footer + '"; scoredPlayers=' + dailyBoard.scoredPlayers + '; totalPlayers=' + dailyBoard.totalPlayers + '; scored rows=' + scoredRows)

  // Reload after winning Today's Daily: result modal must show the real points.
  const ptsBefore = (await page.locator('.result-modal').count())
  await page.locator('.tabbar button', { hasText: 'Play' }).first().click().catch(() => {})
  await sleep(500)
  const shownBefore = (await page.locator('.result-modal .result-card').count()) ? (await page.locator('.result-modal .result-card').innerText()).replace(/\s+/g, ' ') : ''
  await closeResults(page)
  await ensurePlayReachable(page)
  if (await page.locator('.post-view-btn').count()) await page.locator('.post-view-btn').click()
  await sleep(400)
  const cardBefore = (await page.locator('.result-modal .result-card').count()) ? (await page.locator('.result-modal .result-card').innerText()).replace(/\s+/g, ' ') : shownBefore
  const ptsMatch = cardBefore.match(/([\d,]+)\s*PTS/i)
  await page.reload({ waitUntil: 'load' })
  await page.locator('.app-shell').waitFor()
  await sleep(1500)
  await dismissRules(page)
  const modalOpen = (await page.locator('.result-modal').count()) > 0
  const cardAfter = (await page.locator('.result-modal .result-card').count()) ? (await page.locator('.result-modal .result-card').innerText()).replace(/\s+/g, ' ') : ''
  const ptsAfter = cardAfter.match(/([\d,]+)\s*PTS/i)
  const stored = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('goashirts-goa-associations-v2') || '{}'); return { dailyScore: s.dailyScore, dailyScoreDate: s.dailyScoreDate } })
  record('4', "Reload after winning Today's Daily reopens the result with the real score (not 0 PTS)", modalOpen && ptsAfter != null && ptsMatch != null && ptsAfter[1] === ptsMatch[1] && ptsAfter[1] !== '0', 'before reload=' + (ptsMatch ? ptsMatch[1] : '?') + ' PTS; after reload modal open=' + modalOpen + ', ' + (ptsAfter ? ptsAfter[1] : '?') + ' PTS; stored=' + JSON.stringify(stored) + '; label=' + (await puzzleLabel(page).catch(() => '?')))
  await shot(page, 's4-daily-reload')
  await closeResults(page)
  return { ctxB, page }
}

async function scenario5(ctxB, page) {
  // Part A: first 2 POST /api/completions -> 502, 3rd passes
  await openStarter(page, 2)
  const lblA = await puzzleLabel(page)
  const beforeA = await apiMe(page)
  const logA = []
  let failsA = 2
  const handlerA = async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    if (failsA > 0) { failsA--; logA.push({ t: Date.now(), s: 502 }); await route.fulfill({ status: 502, contentType: 'text/html', body: HTML_502 }); return }
    logA.push({ t: Date.now(), s: 'pass' }); await route.continue()
  }
  await ctxB.route('**/api/completions', handlerA)
  await ctxB.route('**/api/puzzles/complete', handlerA)
  const tA = Date.now()
  await solvePuzzle(page, 2)
  const savedA = await waitForSave(page, async () => logA.some((l) => l.s === 'pass') && (await page.locator('.save-retry-note').count()) === 0, 10000)
  await sleep(800)
  const afterA = await apiMe(page)
  const noticeA = await page.locator('.save-retry-note').count()
  const seqA = logA.map((l) => l.s).join(',')
  record('5', 'Part A: auto-retry after two 502s saves on 3rd POST /api/completions', seqA === '502,502,pass' && noticeA === 0, 'board=' + lblA + '; POST sequence=' + seqA + '; gaps=' + logA.slice(1).map((l, i) => l.t - logA[i].t).join('/') + 'ms; save-error notice shown=' + (noticeA > 0), Date.now() - tA)
  record('5', 'Part A: no lost points (score increased on server)', Boolean(afterA && beforeA && afterA.totalScore > beforeA.totalScore), 'score before=' + beforeA?.totalScore + ' after=' + afterA?.totalScore)
  await shot(page, 's5a')
  await ctxB.unroute('**/api/completions', handlerA)
  await ctxB.unroute('**/api/puzzles/complete', handlerA)

  // Part B: ALL completion POSTs -> 502
  await openStarter(page, 3)
  const lblB = await puzzleLabel(page)
  const beforeB = await apiMe(page)
  const logB = []
  let blockB = true
  const handlerB = async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    if (blockB) { logB.push(502); await route.fulfill({ status: 502, contentType: 'text/html', body: HTML_502 }); return }
    logB.push('pass'); await route.continue()
  }
  await ctxB.route('**/api/completions', handlerB)
  await ctxB.route('**/api/puzzles/complete', handlerB)
  const tB = Date.now()
  await solvePuzzle(page, 3)
  const noticeMs = await waitForSave(page, async () => (await page.locator('.result-modal .save-retry-note').count()) > 0, 12000)
  const modalNotice = (await page.locator('.result-modal .save-retry-note').count()) ? (await page.locator('.result-modal .save-retry-note').innerText()).replace(/\s+/g, ' ') : ''
  record('5', 'Part B: save-error notice + Retry button appears when all saves fail', noticeMs !== null && /Retry/.test(modalNotice), 'board=' + lblB + '; notice="' + modalNotice + '"; failed POSTs=' + logB.length, noticeMs ?? Date.now() - tB)
  await shot(page, 's5b-notice')
  await closeResults(page)
  const boardNotice = (await page.locator('.meta .save-retry-note').count()) > 0
  record('5', 'Part B: notice also visible on the board after closing the result modal', boardNotice)
  // Edge: navigate away / reload while unsaved?
  blockB = false
  const tR = Date.now()
  const retryBtn = page.locator('.meta .save-retry-note .save-retry-btn')
  if (await retryBtn.count()) await retryBtn.click()
  else if (await page.locator('.save-retry-btn').count()) await page.locator('.save-retry-btn').first().click()
  const cleared = await waitForSave(page, async () => (await page.locator('.save-retry-note').count()) === 0, 10000)
  await sleep(500)
  const afterB = await apiMe(page)
  record('5', 'Part B: after removing 502 block, tapping Retry saves and records points', cleared !== null && logB.includes('pass') && afterB.totalScore > beforeB.totalScore, 'notice cleared after ' + cleared + 'ms; POST log=' + logB.join(',') + '; score before=' + beforeB?.totalScore + ' after=' + afterB?.totalScore, Date.now() - tR)
  await shot(page, 's5b-retried')
  await ctxB.unroute('**/api/completions', handlerB)
  await ctxB.unroute('**/api/puzzles/complete', handlerB)

  // Unsaved solve + reload (phone refresh): auto-sync on next load should save it.
  await openStarter(page, 4)
  let blockC = true
  const logC = []
  const handlerC = async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    if (blockC) { logC.push(502); await route.fulfill({ status: 502, contentType: 'text/html', body: HTML_502 }); return }
    logC.push('pass'); await route.continue()
  }
  await ctxB.route('**/api/completions', handlerC)
  await solvePuzzle(page, 4)
  const noticeShownC = await waitForSave(page, async () => (await page.locator('.save-retry-note').count()) > 0, 12000)
  const noticesC = await page.locator('.save-retry-note').count()
  record('5', 'Save-error notice appears only once while the result modal is open', noticesC === 1, 'visible notices=' + noticesC + ' (modal open=' + ((await page.locator('.result-modal').count()) > 0) + ')')
  await shot(page, 's5c-notice-once')
  const beforeC = await apiMe(page)
  blockC = false
  const tReload = Date.now()
  await page.reload({ waitUntil: 'load' })
  await page.locator('.app-shell').waitFor()
  const syncedC = await waitForSave(page, async () => { const p = await apiMe(page); return p && beforeC && p.totalScore > beforeC.totalScore }, 15000)
  await sleep(800)
  const afterC = await apiMe(page)
  const queueC = await page.evaluate(() => JSON.parse(localStorage.getItem('goashirts-goa-associations-v2') || '{}').unsavedSolves || [])
  record('5', 'Failed save + reload: unsaved solve auto-syncs after /api/auth/me succeeds', noticeShownC !== null && syncedC !== null && logC.includes('pass') && queueC.length === 0, 'score before reload=' + beforeC?.totalScore + ', after reload=' + afterC?.totalScore + '; completion POSTs=' + logC.join(',') + '; queued unsaved after sync=' + queueC.length, syncedC ?? Date.now() - tReload)
  await shot(page, 's5-edge-reload')
  await ctxB.unroute('**/api/completions', handlerC)
}

async function scenario6(ctxB, page) {
  await closeResults(page)
  await openStarter(page, 5)
  const lbl = await puzzleLabel(page)
  const hintBtn = page.locator('.action-btn.action-hint')
  const txt0 = (await hintBtn.innerText()).replace(/\s+/g, ' ').trim()
  record('6', 'Fresh puzzle shows "Hint · 1 free"', lbl.startsWith('Starter #5') && txt0 === 'Hint · 1 free', 'board=' + lbl + '; button="' + txt0 + '"')
  await hintBtn.click()
  await sleep(400)
  const txt1 = (await hintBtn.innerText()).replace(/\s+/g, ' ').trim()
  const strip1 = (await page.locator('.hint-strip').count()) ? (await page.locator('.hint-strip').innerText()).trim() : ''
  const note1 = (await page.locator('.hint-used-note').count()) ? (await page.locator('.hint-used-note').innerText()).trim() : ''
  record('6', 'Free hint reveals and button switches straight to "Hint · 15" (never "Hint · 4")', /^Hint · 15/.test(txt1) && !/Hint · 4\b/.test(txt1) && strip1.startsWith('Hint:'), 'button="' + txt1 + '"; strip="' + strip1 + '"')
  record('6', 'Note reads "Free hint used · Next hint costs 15 coins"', note1 === 'Free hint used · Next hint costs 15 coins', 'note="' + note1 + '"')
  await shot(page, 's6-free-hint')
  const coins0 = await coinsOf(page)
  await hintBtn.click()
  await sleep(900)
  const coins1 = await coinsOf(page)
  const hinted = await page.locator('.grid .tile.hinted').count()
  const note2 = (await page.locator('.hint-used-note').count()) ? (await page.locator('.hint-used-note').innerText()).trim() : ''
  const txt2 = (await hintBtn.innerText()).replace(/\s+/g, ' ').trim()
  record('6', 'Tapping "Hint · 15" spends 15 coins and reveals a second hint', coins0 != null && coins1 === coins0 - 15 && (hinted > 0 || strip1 !== ((await page.locator('.hint-strip').count()) ? (await page.locator('.hint-strip').innerText()).trim() : '')), 'coins ' + coins0 + ' -> ' + coins1 + '; hinted tiles=' + hinted + '; note="' + note2 + '"; button="' + txt2 + '"')
  await shot(page, 's6-paid-hint')

  // Low-coin guard: each puzzle allows only 2 hints (free + one 15-coin), so spend on later puzzles until coins < 15.
  let guardLevel = 6
  for (let lvl = 6; lvl <= 9; lvl++) {
    const c = await coinsOf(page)
    if (c != null && c < 15) break
    await openStarter(page, lvl)
    guardLevel = lvl
    await hintBtn.click(); await sleep(400) // free
    const c2 = await coinsOf(page)
    if (c2 != null && c2 < 15) break
    if (!(await hintBtn.isDisabled())) { await hintBtn.click(); await sleep(900) } // 15 coins
  }
  const cLow = await coinsOf(page)
  if (!(await hintBtn.isDisabled()) && cLow != null && cLow >= 15) { /* still enough: use free then check */ }
  if (cLow != null && cLow < 15) {
    // Each puzzle allows only 2 hints, so open a fresh puzzle, use its free hint, then try the paid hint.
    guardLevel += 1
    await openStarter(page, guardLevel)
    let btnTxt = (await hintBtn.innerText()).replace(/\s+/g, ' ').trim()
    if (/1 free/.test(btnTxt)) { await hintBtn.click(); await sleep(400) }
    btnTxt = (await hintBtn.innerText()).replace(/\s+/g, ' ').trim()
    note('Low-coin guard setup: Starter #' + guardLevel + ', coins=' + (await coinsOf(page)) + ', button="' + btnTxt + '"')
    const before = await coinsOf(page)
    const dis = await hintBtn.isDisabled()
    if (!dis) { await hintBtn.click(); await sleep(700) }
    const n = (await page.locator('.hint-used-note').count()) ? (await page.locator('.hint-used-note').innerText()).trim() : ''
    const cAfter = await coinsOf(page)
    const shop = await page.locator('.modal', { hasText: 'Need another hint?' }).count()
    record('6', 'Low-coin guard: under 15 coins, hint is refused with a clear note and no coins spent', /need 15 coins/.test(n) && cAfter === before, 'Starter #' + guardLevel + '; coins=' + before + '; button disabled=' + dis + '; note="' + n + '"; coins after=' + cAfter + '; shop modal=' + shop)
  } else {
    record('6', 'Low-coin guard: under 15 coins, hint is refused with a clear note and no coins spent', false, 'could not reach <15 coins; coins=' + cLow)
  }
  await shot(page, 's6-low-coin')

  // Back-to-Puzzle nav: make some progress first (solve one group) so preservation is meaningful
  const p5 = puzzleById(guardLevel)
  // pick a group that is not the hinted one if possible; any group works
  await solveGroup(page, p5.categories[3].words).catch(() => {})
  const snap0 = await boardSnapshot(page)
  await page.locator('.levels-link').click()
  await page.locator('.levels-panel').waitFor()
  const backBtnL = (await page.locator('.levels-panel .back-to-puzzle-btn').count()) > 0
  const cueL = await page.locator('.tabbar button.play-return').count()
  const cueTextL = cueL ? (await page.locator('.tabbar button.play-return').innerText()).replace(/\s+/g, ' ').trim() : ''
  const cueDotL = await page.locator('.tabbar button.play-return .play-return-dot').count()
  const cueAriaL = cueL ? await page.locator('.tabbar button.play-return').getAttribute('aria-label') : null
  record('6', 'All Puzzles shows "← Back to Puzzle" and bottom-nav Play return cue', backBtnL && cueL > 0, 'back btn=' + backBtnL + '; play-return=' + cueL + '; cue text="' + cueTextL + '"; dot=' + cueDotL + '; aria=' + cueAriaL)
  await shot(page, 's6-levels')
  await page.locator('.levels-panel .back-to-puzzle-btn').click()
  await page.locator('.meta-puzzle-no').waitFor()
  await sleep(300)
  const snap1 = await boardSnapshot(page)
  const same1 = JSON.stringify(snap0) === JSON.stringify(snap1)
  record('6', 'Back to Puzzle from All Puzzles returns to the exact in-progress puzzle', same1, 'before=' + JSON.stringify(snap0) + ' after=' + JSON.stringify(snap1))

  await openProfile(page)
  const backBtnP = (await page.locator('.profile-head .back-to-puzzle-btn').count()) > 0
  const cueP = await page.locator('.tabbar button.play-return').count()
  record('6', 'Profile shows "← Back to Puzzle" and bottom-nav Play return cue', backBtnP && cueP > 0, 'back btn=' + backBtnP + '; play-return=' + cueP)
  await shot(page, 's6-profile')
  await page.locator('.tabbar button.play-return').click()
  await page.locator('.meta-puzzle-no').waitFor()
  await sleep(300)
  const snap2 = await boardSnapshot(page)
  record('6', 'Bottom-nav Play cue from Profile returns to the exact in-progress puzzle', JSON.stringify(snap0) === JSON.stringify(snap2), 'after=' + JSON.stringify(snap2))

  // Also: bottom-nav cue from All Puzzles, and Back to Puzzle from Profile
  await page.locator('.levels-link').click(); await page.locator('.levels-panel').waitFor()
  await page.locator('.tabbar button.play-return').click(); await page.locator('.meta-puzzle-no').waitFor(); await sleep(300)
  const snap3 = await boardSnapshot(page)
  record('6', 'Bottom-nav Play cue from All Puzzles returns to the exact in-progress puzzle', JSON.stringify(snap0) === JSON.stringify(snap3), 'after=' + JSON.stringify(snap3))
  await openProfile(page)
  await page.locator('.profile-head .back-to-puzzle-btn').click(); await page.locator('.meta-puzzle-no').waitFor(); await sleep(300)
  const snap4 = await boardSnapshot(page)
  record('6', 'Back to Puzzle from Profile returns to the exact in-progress puzzle', JSON.stringify(snap0) === JSON.stringify(snap4), 'after=' + JSON.stringify(snap4))
  // Hint state preserved?
  const hintAfter = (await hintBtn.innerText()).replace(/\s+/g, ' ').trim()
  note('Hint button after nav round-trips: "' + hintAfter + '"; hinted tiles=' + (await page.locator('.grid .tile.hinted').count()))

  // Edge: reload mid-puzzle on a Starter board
  await page.reload({ waitUntil: 'load' }); await page.locator('.app-shell').waitFor(); await sleep(1200)
  const snap5 = await boardSnapshot(page)
  note('Edge (reload mid Starter puzzle): before=' + JSON.stringify(snap0) + ' after reload=' + JSON.stringify(snap5))
}

async function staleRankCheck() {
  // Fresh server state is not needed; uses its own users. Checks whether the rank stored in the client profile
  // right after a guest-solve password login matches the All-Time board.
  const ctx = await newContext()
  const stamp2 = Date.now().toString(36).slice(-5)
  const other = { email: 'ranko' + stamp2 + '@example.test', username: 'ranko' + stamp2, password: 'messy-pass-3' }
  const me = { email: 'rankm' + stamp2 + '@example.test', username: 'rankm' + stamp2, password: 'messy-pass-4' }
  const p0 = await openApp(ctx, 'rank-other')
  await signUp(p0, other)
  await signOut(p0)
  const ctx2 = await newContext()
  const p1 = await openApp(ctx2, 'rank-me')
  await signUp(p1, me)
  await signOut(p1)
  // make sure an All-Time snapshot exists before the merge
  await goTab(p1, 'Leaderboard'); await sleep(600)
  await p1.locator('.tabbar button', { hasText: 'Play' }).first().click(); await sleep(300)
  await openStarter(p1, 1)
  await solvePuzzle(p1, 1)
  let loginProfile = null
  p1.on('response', async (r) => { if (r.url().endsWith('/api/auth/login')) { try { loginProfile = (await r.json()).profile } catch {} } })
  await signInPassword(p1, me, me.username)
  await sleep(500)
  const serverMe = await apiMe(p1)
  const board = await p1.evaluate(async () => (await (await fetch('/api/leaderboard?game=goa-connect&scope=all', { credentials: 'include' })).json()))
  await goTab(p1, 'Leaderboard')
  await page_waitRanks(p1)
  const sel = (await p1.locator('.lb-tabs [role=tab][aria-selected=true]').innerText()).trim()
  const card = p1.locator('.lb-today-alltime')
  const cardText = (await card.count()) ? (await card.innerText()).replace(/\s+/g, ' ') : '(none)'
  await shot(p1, 'rank-stale-today')
  const boardRank = board.currentUser?.rank
  const shown = (cardText.match(/All-Time #(\d+)/) || [])[1]
  record('4', 'All-Time rank on Today card matches the All-Time board right after guest-solve password login (2+ players)', shown != null && Number(shown) === boardRank, 'Today card="' + cardText + '" (selected ' + sel + '); login response profile.allTimeRank=' + loginProfile?.allTimeRank + '; /api/auth/me allTimeRank=' + serverMe?.allTimeRank + '; All-Time board rank=' + boardRank + '; players=' + board.totalPlayers)
  await ctx.close(); await ctx2.close()
}
async function page_waitRanks(page) { await page.locator('.lb-panel').waitFor(); await sleep(800) }

async function swServerDown(page) {
  stopServer()
  await sleep(800)
  const down = await page.evaluate(async () => {
    try { const r = await fetch('/api/auth/me'); return { status: r.status, type: r.headers.get('content-type'), body: (await r.text()).slice(0, 80) } }
    catch (e) { return { error: String(e) } }
  })
  record('2', 'Failing /api/ fetch (server down) returns 503 JSON, never index.html', down.status === 503 && /application\/json/.test(down.type || '') && !/<html/i.test(down.body || ''), JSON.stringify(down))
  await startServer()
}

async function scenario7(ctxB, page) {
  for (const vp of [MOBILE, SMALL]) {
    await page.setViewportSize(vp)
    const tag = vp.width + 'x' + vp.height
    const checks = []
    await ensurePlayReachable(page)
    if (await page.locator('.levels-panel').count()) { await page.locator('.levels-panel .back-to-puzzle-btn').click(); await sleep(300) }
    await sleep(300)
    checks.push(['Play', await overflow(page)])
    await page.locator('.levels-link').click(); await page.locator('.levels-panel').waitFor(); await sleep(300)
    checks.push(['All Puzzles', await overflow(page)])
    await goTab(page, 'Leaderboard'); await page.locator('.lb-panel').waitFor(); await sleep(500)
    checks.push(['Ranks (Today)', await overflow(page)])
    await page.locator('.lb-tabs [role=tab]', { hasText: 'All-Time' }).click(); await sleep(600)
    checks.push(['Ranks (All-Time)', await overflow(page)])
    await openProfile(page)
    checks.push(['Profile', await overflow(page)])
    await shot(page, 's7-' + tag + '-profile')
    for (const [name, o] of checks) {
      record('7', 'No horizontal overflow on ' + name + ' @ ' + tag, o.sw <= o.iw && o.bw <= o.iw, 'scrollWidth=' + o.sw + ' body=' + o.bw + ' innerWidth=' + o.iw)
    }
  }
  await page.setViewportSize(MOBILE)
}

async function main() {
  const T0 = Date.now()
  await startServer()
  browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: process.env.HEADED !== '1', args: ['--no-sandbox'] })
  const timings = {}
  const run = async (name, fn) => {
    const t = Date.now()
    try { return await fn() } catch (e) { record(name, 'Scenario crashed (script or app)', false, String(e?.stack || e).split('\n').slice(0, 4).join(' | ')) }
    finally { timings[name] = Date.now() - t }
  }
  await run('1+2', scenario1and2)
  let s34 = null
  await run('3+4', async () => { s34 = await scenario3and4() })
  if (s34) {
    await run('5', () => scenario5(s34.ctxB, s34.page))
    await run('6', () => scenario6(s34.ctxB, s34.page))
    await run('7', () => scenario7(s34.ctxB, s34.page))
  }
  record('7', '0 uncaught pageerrors across all flows', pageErrors.length === 0, pageErrors.length ? JSON.stringify(pageErrors.slice(0, 10)) : 'none')
  await run('rank', staleRankCheck)
  await run('2-down', async () => { const ctx = await newContext(); const pg = await openApp(ctx, 's2-down'); await pg.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 10000 }).catch(() => {}); await swServerDown(pg); await ctx.close() })
  if (consoleErrors.length) note('Console errors (' + consoleErrors.length + '): ' + JSON.stringify([...new Set(consoleErrors)].slice(0, 15)))
  const total = Date.now() - T0
  console.log('\n=== SUMMARY ===')
  for (const r of results) console.log((r.pass ? 'PASS' : 'FAIL') + '\t' + r.scenario + '\t' + r.name + (r.ms != null ? '\t' + r.ms + 'ms' : ''))
  console.log('Timings by block: ' + JSON.stringify(timings) + ' total=' + total + 'ms')
  console.log('Passed ' + results.filter((r) => r.pass).length + '/' + results.length)
}

try { await main() } catch (e) { console.error('FATAL', e) } finally {
  try { if (browser) await browser.close() } catch {}
  stopServer()
  await sleep(500)
  process.exit(0)
}
