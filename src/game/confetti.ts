export function burstConfetti(canvas: HTMLCanvasElement, duration = 1600): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const width = (canvas.width = canvas.clientWidth * 2)
  const height = (canvas.height = canvas.clientHeight * 2)
  const colors = ['#34D399', '#38BDF8', '#FB7185', '#7C3AED', '#4F46E5', '#F8FAFC']
  const bits = Array.from({ length: 90 }, () => ({
    x: width / 2,
    y: height * 0.28,
    vx: (Math.random() - 0.5) * 18,
    vy: Math.random() * -16 - 4,
    size: 6 + Math.random() * 8,
    color: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * Math.PI,
  }))
  const start = performance.now()

  const tick = (now: number) => {
    const t = now - start
    ctx.clearRect(0, 0, width, height)
    for (const bit of bits) {
      bit.x += bit.vx
      bit.y += bit.vy
      bit.vy += 0.28
      bit.rot += 0.12
      ctx.save()
      ctx.translate(bit.x, bit.y)
      ctx.rotate(bit.rot)
      ctx.fillStyle = bit.color
      ctx.fillRect(-bit.size / 2, -bit.size / 2, bit.size, bit.size * 0.6)
      ctx.restore()
    }
    if (t < duration) requestAnimationFrame(tick)
    else ctx.clearRect(0, 0, width, height)
  }
  requestAnimationFrame(tick)
  window.setTimeout(() => ctx.clearRect(0, 0, width, height), duration + 50)
}
