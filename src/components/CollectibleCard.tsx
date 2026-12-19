import { useRef, useState, type PointerEvent } from 'react'
import { cardArtUrl, getCardByCode, rarityStars } from '../game/cards'
import type { CardSeries } from '../game/cards'
import type { CardRarity } from '../game/types'

export interface CardFace {
  cardCode: string
  rarity: CardRarity
  serialLabel?: string
  mintedAt?: string
  owner?: string
  mystery?: boolean
}

function SeriesEmblem({ series }: { series: CardSeries }) {
  if (series === 'Kitchen') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 11h14v2a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6v-2z" />
        <path d="M8 11V7M12 11V5M16 11V7" />
      </svg>
    )
  }
  if (series === 'Heritage') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 19h16M6 19V10l6-5 6 5v9" />
        <path d="M10 19v-5h4v5" />
      </svg>
    )
  }
  if (series === 'Monsoon') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 15a4 4 0 0 1 .4-8 5 5 0 0 1 9.4 1.4A3.5 3.5 0 0 1 17 15H7z" />
        <path d="M8 18v2M12 17v3M16 18v2" />
      </svg>
    )
  }
  if (series === 'Night') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14 4.5A7.5 7.5 0 1 0 19.5 14 6 6 0 0 1 14 4.5z" />
      </svg>
    )
  }
  if (series === 'Slang') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 6h14v9H9l-4 3V6z" />
      </svg>
    )
  }
  if (series === 'Festival') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3v4M12 17v4M4.9 6.5l2.8 2.8M16.3 14.7l2.8 2.8M3 12h4M17 12h4M4.9 17.5l2.8-2.8M16.3 9.3l2.8-2.8" />
        <circle cx="12" cy="12" r="2.4" />
      </svg>
    )
  }
  if (series === 'Gold') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 16 7 8l5 4 5-4 3 8H4z" />
        <path d="M6 16h12v3H6z" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 15c2.2-1.4 4.2-1.4 6.4 0s4.2 1.4 6.4 0 4.2-1.4 5.2-.4" />
      <path d="M3 19c2.2-1.4 4.2-1.4 6.4 0s4.2 1.4 6.4 0 4.2-1.4 5.2-.4" />
      <path d="M12 4v7" />
    </svg>
  )
}

export function CollectibleCard({
  card,
  interactive = true,
  compact = false,
}: {
  card: CardFace
  interactive?: boolean
  compact?: boolean
}) {
  const def = getCardByCode(card.cardCode)
  const ref = useRef<HTMLDivElement>(null)
  const [tilt, setTilt] = useState({ x: 0, y: 0, px: 50, py: 50 })

  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (!interactive || card.mystery) return
    const node = ref.current
    if (!node) return
    const rect = node.getBoundingClientRect()
    const px = ((event.clientX - rect.left) / rect.width) * 100
    const py = ((event.clientY - rect.top) / rect.height) * 100
    const x = ((event.clientY - rect.top) / rect.height - 0.5) * -16
    const y = ((event.clientX - rect.left) / rect.width - 0.5) * 20
    setTilt({ x, y, px, py })
  }

  const reset = () => setTilt({ x: 0, y: 0, px: 50, py: 50 })

  if (card.mystery) {
    return (
      <div className={`tcg-card mystery${compact ? ' compact' : ''}`}>
        <div className="mystery-mark">?</div>
        <div className="mystery-name">Unminted</div>
      </div>
    )
  }

  const art = cardArtUrl(def)
  const total = def.isGoldMilestone ? 'GOLD' : '036'
  const numberLabel = def.isGoldMilestone
    ? `NO. ${String(def.cardNumber).padStart(3, '0')}`
    : `NO. ${String(def.cardNumber).padStart(3, '0')}/${total}`

  return (
    <div
      ref={ref}
      className={`tcg-card rarity-${card.rarity} series-${def.seriesKey.toLowerCase()}${compact ? ' compact' : ''}`}
      style={{
        transform: `perspective(900px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
        ['--sheen-x' as string]: `${tilt.px}%`,
        ['--sheen-y' as string]: `${tilt.py}%`,
      }}
      onPointerMove={onPointer}
      onPointerLeave={reset}
      onPointerUp={reset}
    >
      <div className="tcg-frame">
        <div className="card-sheen" />
        <header className="tcg-head">
          <h3>{def.name}</h3>
          <div className="tcg-vibe">
            <span>VIBE {def.vibe}</span>
            <i className="tcg-emblem">
              <SeriesEmblem series={def.seriesKey} />
            </i>
          </div>
        </header>
        <div
          className="tcg-art"
          style={{
            backgroundImage: `url(${art})`,
            backgroundPosition: def.artCrop,
          }}
        >
          <span className={`tcg-wash wash-${def.seriesKey.toLowerCase()}`} />
        </div>
        <div className="tcg-ribbon">
          {numberLabel} · SERIES 1 · {def.region.toUpperCase()}
        </div>
        <div className="tcg-traits">
          <div>
            <b>{def.statALabel}</b>
            <span>{def.statAValue}</span>
          </div>
          <div>
            <b>{def.statBLabel}</b>
            <span>{def.statBValue}</span>
          </div>
        </div>
        <p className="tcg-flavor">{def.flavorText}</p>
        <footer className="tcg-foot">
          <span>goashirts</span>
          <span>{rarityStars(card.rarity)}</span>
          <span>{card.serialLabel ?? `GS-${String(def.cardNumber).padStart(6, '0')}`}</span>
        </footer>
        <div className="tcg-meta">
          <span>{card.mintedAt ? card.mintedAt.slice(0, 10) : 'Binder proof'}</span>
          <span>{card.owner ? `@${card.owner}` : '@guest'}</span>
        </div>
        {def.goashirtsUrl && !compact && (
          <a className="card-link" href={def.goashirtsUrl} target="_blank" rel="noreferrer">
            Wear this vibe → goashirts.com
          </a>
        )}
      </div>
    </div>
  )
}
