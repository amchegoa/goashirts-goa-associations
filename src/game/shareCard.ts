import { avatarSrc } from './avatars'
import { inviteHostPath } from './coins'
import { groupsFound } from './share'
import { TIER_COLORS, type DifficultyGrade, type GuessRow } from './types'

export interface ShareCardOptions {
  mode: 'daily' | 'level'
  puzzleNumber: number
  theme: string
  difficulty: DifficultyGrade
  guesses: GuessRow[]
  score: number
  streak: number
  mistakes: number
  won: boolean
  username?: string | null
  avatarId?: string | null
  rank?: number | null
}

const WIDTH = 1080
const HEIGHT = 1350

export async function renderShareCard(options: ShareCardOptions): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')

  await loadShareFonts()
  const avatar = options.username ? await loadImage(avatarSrc(options.avatarId)) : null

  paintBackdrop(ctx)
  paintHeader(ctx, options)
  paintPlayer(ctx, options, avatar)
  paintHero(ctx, options)
  paintGrid(ctx, options)
  paintStats(ctx, options)
  paintFooter(ctx, options)

  return await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Could not render share card'))
    }, 'image/png')
  })
}

async function loadShareFonts() {
  if (!document.fonts) return
  await Promise.all([
    document.fonts.load('800 78px "Plus Jakarta Sans"'),
    document.fonts.load('800 42px "Plus Jakarta Sans"'),
    document.fonts.load('800 26px "Plus Jakarta Sans"'),
    document.fonts.ready,
  ])
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
  try {
    const image = new Image()
    image.src = src
    await image.decode()
    return image
  } catch {
    return null
  }
}

function paintBackdrop(ctx: CanvasRenderingContext2D) {
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT)
  gradient.addColorStop(0, '#0F172A')
  gradient.addColorStop(1, '#1E293B')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  const glow = ctx.createRadialGradient(540, 40, 20, 540, 160, 560)
  glow.addColorStop(0, 'rgba(79, 70, 229, 0.28)')
  glow.addColorStop(1, 'rgba(79, 70, 229, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
}

function paintHeader(ctx: CanvasRenderingContext2D, options: ShareCardOptions) {
  roundRect(ctx, 64, 52, 208, 60, 30)
  ctx.fillStyle = 'rgba(248, 250, 252, 0.12)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.24)'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.fillStyle = '#F8FAFC'
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('goashirts', 168, 82)

  const label =
    options.mode === 'daily' ? `GOA CONNECT · DAILY #${options.puzzleNumber}` : `GOA CONNECT · LEVEL #${options.puzzleNumber}`
  ctx.textAlign = 'right'
  ctx.fillStyle = '#F8FAFC'
  ctx.font = '800 26px "Plus Jakarta Sans", sans-serif'
  ctx.fillText(label, 1016, 68)

  const grade = options.difficulty.toUpperCase()
  ctx.font = '800 18px "Plus Jakarta Sans", sans-serif'
  const gradeWidth = Math.max(118, ctx.measureText(grade).width + 32)
  const gradeX = 1016 - gradeWidth
  roundRect(ctx, gradeX, 88, gradeWidth, 36, 18)
  ctx.fillStyle = gradeFill(options.difficulty)
  ctx.fill()
  ctx.fillStyle = gradeInk(options.difficulty)
  ctx.textAlign = 'center'
  ctx.fillText(grade, gradeX + gradeWidth / 2, 106)
}

function paintPlayer(ctx: CanvasRenderingContext2D, options: ShareCardOptions, avatar: HTMLImageElement | null) {
  if (!options.username) return
  const rankLabel = options.rank && options.rank > 0 ? `RANK #${options.rank}` : null
  const name = `@${options.username}`
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif'
  const nameWidth = ctx.measureText(name).width
  ctx.font = '800 20px "Plus Jakarta Sans", sans-serif'
  const rankWidth = rankLabel ? ctx.measureText(rankLabel).width + 28 : 0
  const pillW = 28 + 52 + 16 + nameWidth + (rankLabel ? 16 + rankWidth : 0) + 28
  const pillX = (WIDTH - pillW) / 2
  const pillY = 128
  roundRect(ctx, pillX, pillY, pillW, 64, 32)
  ctx.fillStyle = 'rgba(248, 250, 252, 0.12)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.24)'
  ctx.lineWidth = 2
  ctx.stroke()

  const avatarX = pillX + 28
  const avatarY = pillY + 10
  ctx.save()
  ctx.beginPath()
  ctx.arc(avatarX + 22, avatarY + 22, 22, 0, Math.PI * 2)
  ctx.closePath()
  ctx.clip()
  if (avatar) ctx.drawImage(avatar, avatarX, avatarY, 44, 44)
  else {
    ctx.fillStyle = '#f59e0b'
    ctx.fill()
  }
  ctx.restore()
  ctx.beginPath()
  ctx.arc(avatarX + 22, avatarY + 22, 22, 0, Math.PI * 2)
  ctx.strokeStyle = '#F8FAFC'
  ctx.lineWidth = 3
  ctx.stroke()

  ctx.fillStyle = '#F8FAFC'
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(name, avatarX + 60, pillY + 32)

  if (rankLabel) {
    const rankX = avatarX + 60 + nameWidth + 16
    roundRect(ctx, rankX, pillY + 16, rankWidth, 32, 16)
    ctx.fillStyle = '#F59E0B'
    ctx.fill()
    ctx.fillStyle = '#0F172A'
    ctx.font = '800 18px "Plus Jakarta Sans", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(rankLabel, rankX + rankWidth / 2, pillY + 32)
  }
}

function paintHero(ctx: CanvasRenderingContext2D, options: ShareCardOptions) {
  const found = groupsFound(options.guesses)
  const headline = !options.won ? 'SO CLOSE!' : options.mistakes === 0 ? 'PERFECT SOLVE!' : 'BOARD SOLVED!'
  const signedIn = Boolean(options.username)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#FFFFFF'
  ctx.font = '800 72px "Plus Jakarta Sans", sans-serif'
  ctx.fillText(headline, 540, signedIn ? 268 : 236)

  ctx.fillStyle = '#E2E8F0'
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif'
  ctx.fillText(options.theme, 540, signedIn ? 314 : 286)

  if (!options.won) {
    ctx.fillStyle = '#F8FAFC'
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif'
    ctx.fillText(`${found}/4 Groups Found`, 540, signedIn ? 350 : 324)
  }
}

function gridMetrics(rowCount: number, lost: boolean, signedIn: boolean) {
  const rows = Math.max(rowCount, 1)
  const cardY = signedIn ? (lost ? 372 : 346) : lost ? 348 : 318
  const cardBottom = 1068
  const innerPad = 28
  const gap = rows > 5 ? 12 : 18
  const maxTile = signedIn ? 140 : 152
  const availableH = cardBottom - cardY - innerPad * 2
  const tile = Math.min(maxTile, Math.floor((availableH - gap * (rows - 1)) / rows))
  const gridW = tile * 4 + gap * 3
  const gridH = tile * rows + gap * (rows - 1)
  const cardH = gridH + innerPad * 2
  return { gap, tile, gridW, gridH, cardY, cardH, statsY: Math.min(1104, cardY + cardH + 20) }
}

function paintGrid(ctx: CanvasRenderingContext2D, options: ShareCardOptions) {
  const lost = options.guesses.filter((guess) => guess.correct).length < 4
  const { gap, tile, gridW, gridH, cardY, cardH } = gridMetrics(options.guesses.length, lost, Boolean(options.username))
  const cardPadX = 36
  const cardW = gridW + cardPadX * 2
  const cardX = (WIDTH - cardW) / 2

  roundRect(ctx, cardX, cardY, cardW, cardH, 40)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.18)'
  ctx.lineWidth = 2
  ctx.stroke()

  const startX = (WIDTH - gridW) / 2
  const startY = cardY + (cardH - gridH) / 2
  const radius = Math.max(16, Math.round(tile * 0.18))

  options.guesses.forEach((guess, row) => {
    guess.difficulties.forEach((tier, col) => {
      const x = startX + col * (tile + gap)
      const y = startY + row * (tile + gap)
      roundRect(ctx, x, y + 8, tile, tile, radius)
      ctx.fillStyle = 'rgba(12, 18, 22, 0.35)'
      ctx.fill()
      roundRect(ctx, x, y, tile, tile, radius)
      ctx.fillStyle = TIER_COLORS[tier]
      ctx.fill()
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
      roundRect(ctx, x + 12, y + 10, tile - 24, Math.max(12, tile * 0.14), 8)
      ctx.fill()
    })
  })
}

function paintStats(ctx: CanvasRenderingContext2D, options: ShareCardOptions) {
  const found = groupsFound(options.guesses)
  const ranked = Boolean(options.username && options.rank && options.rank > 0)
  const pills = ranked
    ? [
        ['SCORE', String(options.score)],
        ['RANK', `#${options.rank}`],
        ['STREAK', String(options.streak)],
        ['GROUPS', `${found}/4`],
      ]
    : [
        ['SCORE', String(options.score)],
        ['STREAK', String(options.streak)],
        ['GROUPS', `${found}/4`],
      ]
  const pillW = ranked ? 214 : 268
  const gap = ranked ? 16 : 22
  const total = pillW * pills.length + gap * (pills.length - 1)
  const startX = (WIDTH - total) / 2
  const y = gridMetrics(options.guesses.length, !options.won, Boolean(options.username)).statsY

  pills.forEach(([label, value], index) => {
    const x = startX + index * (pillW + gap)
    roundRect(ctx, x, y, pillW, 112, 28)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.fillStyle = '#64748B'
    ctx.font = '800 20px "Plus Jakarta Sans", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(label, x + pillW / 2, y + 38)
    ctx.fillStyle = '#0F172A'
    ctx.font = ranked ? '800 36px "Plus Jakarta Sans", sans-serif' : '800 42px "Plus Jakarta Sans", sans-serif'
    ctx.fillText(value, x + pillW / 2, y + 86)
  })
}

function paintFooter(ctx: CanvasRenderingContext2D, options: ShareCardOptions) {
  const host = inviteHostPath(options.username)
  roundRect(ctx, 70, 1236, 940, 78, 28)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.fillStyle = '#0F172A'
  ctx.font = host.length > 28 ? '800 26px "Plus Jakarta Sans", sans-serif' : '800 30px "Plus Jakarta Sans", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(`Can you beat my board?  ·  ${host}`, 540, 1275)
}

function gradeFill(grade: DifficultyGrade): string {
  if (grade === 'Easy') return '#34D399'
  if (grade === 'Moderate') return '#38BDF8'
  return '#FB7185'
}

function gradeInk(grade: DifficultyGrade): string {
  if (grade === 'Easy') return '#064E3B'
  if (grade === 'Moderate') return '#082F49'
  return '#4C0519'
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
