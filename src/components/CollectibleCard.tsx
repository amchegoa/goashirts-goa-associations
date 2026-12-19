import { useRef, useState, type PointerEvent } from 'react'
import { getCardByCode, rarityLabel } from '../game/cards'
import type { CardRarity } from '../game/types'

export interface CardFace {
  cardCode: string
  rarity: CardRarity
  serialLabel?: string
  mintedAt?: string
  owner?: string
  mystery?: boolean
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
    const x = ((event.clientY - rect.top) / rect.height - 0.5) * -18
    const y = ((event.clientX - rect.left) / rect.width - 0.5) * 22
    setTilt({ x, y, px, py })
  }

  const reset = () => setTilt({ x: 0, y: 0, px: 50, py: 50 })

  if (card.mystery) {
    return (
      <div className={`collectible mystery${compact ? ' compact' : ''}`}>
        <div className="mystery-mark">?</div>
        <div className="mystery-name">Unminted</div>
      </div>
    )
  }

  const art = def.artTheme === 'dusk' || card.rarity !== 'common' ? '/assets/goa-dusk.jpg' : '/assets/goa-day.jpg'

  return (
    <div
      ref={ref}
      className={`collectible rarity-${card.rarity}${compact ? ' compact' : ''}`}
      style={{
        transform: `perspective(900px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
        ['--sheen-x' as string]: `${tilt.px}%`,
        ['--sheen-y' as string]: `${tilt.py}%`,
      }}
      onPointerMove={onPointer}
      onPointerLeave={reset}
      onPointerUp={reset}
    >
      <div className="card-sheen" />
      <header className="card-head">
        <span>goashirts · {def.series}</span>
        <b>{rarityLabel(card.rarity)}</b>
      </header>
      <div className="card-art" style={{ backgroundImage: `url(${art})` }}>
        <span className="card-region">{def.region}</span>
        {card.rarity === 'gold' && <span className="card-crown">♛</span>}
      </div>
      <h3>{def.name}</h3>
      <div className="card-stats">
        <span>
          {def.statALabel} {def.statAValue}
        </span>
        <span>
          {def.statBLabel} {def.statBValue}
        </span>
      </div>
      <p className="card-flavor">{def.flavorText}</p>
      <footer className="card-foot">
        <span>{card.serialLabel ?? `No. ${String(def.cardNumber).padStart(3, '0')}`}</span>
        <span>{card.owner ? `@${card.owner}` : 'Guest binder'}</span>
      </footer>
      {card.mintedAt && <div className="card-minted">Minted {card.mintedAt.slice(0, 10)}</div>}
      {def.goashirtsUrl && (
        <a className="card-link" href={def.goashirtsUrl} target="_blank" rel="noreferrer">
          Wear this vibe → goashirts.com
        </a>
      )}
    </div>
  )
}
