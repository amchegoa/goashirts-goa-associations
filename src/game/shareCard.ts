import type { GuessRow } from './types'
import { TIER_COLORS } from './types'

export async function renderShareCard(options: {
  title: string
  subtitle: string
  guesses: GuessRow[]
  score: number
  streak: number
  rarity: string
  dusk?: boolean
}): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')

  const image = await loadImage(options.dusk ? '/assets/goa-dusk.jpg' : '/assets/goa-day.jpg')
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  ctx.fillStyle = 'rgba(28, 18, 12, 0.38)'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  roundRect(ctx, 70, 90, 940, 1170, 48)
  ctx.fillStyle = 'rgba(255, 248, 236, 0.88)'
  ctx.fill()

  ctx.fillStyle = '#1f1a17'
  ctx.font = '700 42px Fraunces, Georgia, serif'
  ctx.fillText('goashirts', 120, 180)
  ctx.font = '800 28px Nunito Sans, sans-serif'
  ctx.fillStyle = '#6b5344'
  ctx.fillText(options.title, 120, 230)
  ctx.font = '700 24px Nunito Sans, sans-serif'
  ctx.fillText(options.subtitle, 120, 270)

  options.guesses.forEach((guess, row) => {
    guess.difficulties.forEach((tier, col) => {
      ctx.fillStyle = TIER_COLORS[tier]
      roundRect(ctx, 120 + col * 92, 320 + row * 92, 78, 78, 16)
      ctx.fill()
    })
  })

  ctx.fillStyle = '#1f1a17'
  ctx.font = '800 36px Nunito Sans, sans-serif'
  ctx.fillText(`Score ${options.score}`, 120, 980)
  ctx.fillText(`Streak ${options.streak}`, 120, 1035)
  ctx.fillText(options.rarity, 120, 1090)
  ctx.font = '700 24px Nunito Sans, sans-serif'
  ctx.fillStyle = '#6b5344'
  ctx.fillText('goashirts.com', 120, 1160)

  return await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Could not render share card'))
    }, 'image/png')
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Could not load ${src}`))
    image.src = src
  })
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
