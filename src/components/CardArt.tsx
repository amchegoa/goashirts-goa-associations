import type { CardSeries } from '../game/cards'

export function CardArt({ series, artUrl }: { series: CardSeries; artUrl: string | null }) {
  if (artUrl) {
    return <div className="tcg-art" style={{ backgroundImage: `url(${artUrl})` }} />
  }

  return (
    <div className={`tcg-art art-${series.toLowerCase()}`} aria-hidden="true">
      {series === 'Kitchen' && <KitchenArt />}
      {series === 'Coast' && <CoastArt />}
      {series === 'Heritage' && <HeritageArt />}
      {series === 'Festival' && <FestivalArt />}
      {series === 'Monsoon' && <MonsoonArt />}
      {series === 'Slang' && <StreetArt />}
      {series === 'Night' && <NightArt />}
      {series === 'Gold' && <GoldArt />}
    </div>
  )
}

function KitchenArt() {
  return (
    <svg viewBox="0 0 240 160" className="card-illustration" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="kit-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f6c56a" />
          <stop offset="55%" stopColor="#e8a04a" />
          <stop offset="100%" stopColor="#c45c26" />
        </linearGradient>
        <linearGradient id="kit-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4f9a58" />
          <stop offset="100%" stopColor="#2f6b3c" />
        </linearGradient>
        <radialGradient id="kit-brass" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#f6e2a8" />
          <stop offset="55%" stopColor="#d4a24a" />
          <stop offset="100%" stopColor="#8a5a1e" />
        </radialGradient>
      </defs>
      <rect width="240" height="160" fill="url(#kit-sky)" />
      <path d="M0 92c28-22 52-18 78-8 18 8 34 6 52-4 22-12 48-10 70 4 14 8 26 8 40 2v74H0z" fill="url(#kit-leaf)" />
      <path d="M18 118c22-10 40-8 58 2" stroke="#d7f0c8" strokeWidth="1.4" fill="none" opacity="0.55" />
      <path d="M150 124c20-8 38-6 56 4" stroke="#d7f0c8" strokeWidth="1.4" fill="none" opacity="0.45" />
      <ellipse cx="118" cy="108" rx="78" ry="22" fill="#8a3d16" />
      <ellipse cx="118" cy="102" rx="72" ry="18" fill="url(#kit-brass)" />
      <ellipse cx="118" cy="100" rx="62" ry="13" fill="#f4ddb0" />
      <ellipse cx="78" cy="98" rx="16" ry="8" fill="#c2410c" />
      <ellipse cx="78" cy="96" rx="12" ry="5.5" fill="#ea580c" />
      <ellipse cx="118" cy="94" rx="17" ry="8.5" fill="#b45309" />
      <ellipse cx="118" cy="92" rx="12.5" ry="5.5" fill="#f59e0b" />
      <ellipse cx="158" cy="98" rx="16" ry="8" fill="#9a3412" />
      <ellipse cx="158" cy="96" rx="12" ry="5.5" fill="#fb923c" />
      <ellipse cx="98" cy="106" rx="11" ry="5" fill="#166534" />
      <ellipse cx="140" cy="106" rx="11" ry="5" fill="#f8fafc" />
      <path d="M28 78c0-16 10-28 22-28s22 12 22 28v18H28z" fill="#9a3412" />
      <path d="M32 78c2-12 8-20 18-20s16 8 18 20" fill="#c2410c" />
      <rect x="40" y="46" width="20" height="8" rx="3" fill="#f6d365" />
      <ellipse cx="50" cy="50" rx="8" ry="3" fill="#fde68a" />
      <rect x="176" y="52" width="26" height="30" rx="4" fill="#b45309" />
      <rect x="180" y="46" width="18" height="8" rx="2" fill="#f6d365" />
      <path d="M188 58h10M188 66h10M188 74h10" stroke="#f6e2b8" strokeWidth="1.4" />
      <ellipse cx="206" cy="108" rx="14" ry="16" fill="#f8fafc" />
      <ellipse cx="206" cy="104" rx="10" ry="11" fill="#e7d3b0" />
      <circle cx="202" cy="102" r="1.6" fill="#7c2d12" />
      <circle cx="208" cy="100" r="1.6" fill="#7c2d12" />
      <circle cx="205" cy="108" r="1.6" fill="#7c2d12" />
      <path d="M34 36c8-10 18-8 22 2-8 2-16 4-22-2z" fill="#166534" />
      <circle cx="46" cy="28" r="3.2" fill="#9a3412" />
      <circle cx="56" cy="24" r="2.4" fill="#7c2d12" />
      <circle cx="66" cy="30" r="2.8" fill="#b45309" />
      <circle cx="188" cy="28" r="2.6" fill="#9a3412" />
      <circle cx="198" cy="24" r="2.2" fill="#7c2d12" />
      <circle cx="208" cy="30" r="2.8" fill="#c2410c" />
    </svg>
  )
}

function CoastArt() {
  return (
    <svg viewBox="0 0 240 160" className="card-illustration" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="coast-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7dd3fc" />
          <stop offset="55%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0e7490" />
        </linearGradient>
        <linearGradient id="coast-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#0f766e" />
        </linearGradient>
      </defs>
      <rect width="240" height="160" fill="url(#coast-sky)" />
      <circle cx="188" cy="36" r="20" fill="#fde68a" />
      <circle cx="188" cy="36" r="12" fill="#fef3c7" />
      <path d="M0 78c28-18 54-18 82 0s54 18 82 0 48-12 76 0v82H0z" fill="url(#coast-sea)" />
      <path d="M0 96c30-12 58-12 88 0s58 12 88 0 40-8 64 0" stroke="#fde68a" strokeWidth="2.2" fill="none" opacity="0.7" />
      <path d="M0 112c34-10 64-10 96 0s64 10 96 0 32-6 48 0v48H0z" fill="#f6d7a8" />
      <path d="M46 118c2-34 10-56 10-56s10 22 12 56" fill="#14532d" />
      <path d="M56 64c-22-12-38-4-46 10 18-4 32 2 46 14 12-14 28-22 48-18-12-14-28-16-48-6z" fill="#15803d" />
      <path d="M56 64c8-18 22-24 34-18-10 8-20 14-34 18z" fill="#166534" />
      <path d="M168 128c18-8 36-6 52 4" stroke="#e7c48a" strokeWidth="3" fill="none" />
    </svg>
  )
}

function HeritageArt() {
  return (
    <svg viewBox="0 0 240 160" className="card-illustration" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="her-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f6e2c4" />
          <stop offset="100%" stopColor="#e7c9a0" />
        </linearGradient>
      </defs>
      <rect width="240" height="160" fill="url(#her-wall)" />
      <g fill="#1d4ed8">
        <rect x="10" y="12" width="18" height="18" />
        <rect x="30" y="12" width="18" height="18" fill="#f8fafc" />
        <rect x="10" y="32" width="18" height="18" fill="#f8fafc" />
        <rect x="30" y="32" width="18" height="18" />
        <rect x="192" y="12" width="18" height="18" fill="#f8fafc" />
        <rect x="212" y="12" width="18" height="18" />
        <rect x="192" y="32" width="18" height="18" />
        <rect x="212" y="32" width="18" height="18" fill="#f8fafc" />
      </g>
      <path d="M46 148V70c0-32 28-52 74-52s74 20 74 52v78" fill="#c2410c" />
      <path d="M66 148V76c0-24 22-40 54-40s54 16 54 40v72" fill="#fff7ed" />
      <path d="M86 148V86c0-16 14-28 34-28s34 12 34 28v62" fill="#7c2d12" />
      <rect x="108" y="108" width="24" height="40" fill="#431407" />
      <rect x="112" y="28" width="16" height="24" rx="3" fill="#f6d365" />
      <path d="M120 28v-8" stroke="#92400e" strokeWidth="2" />
      <circle cx="120" cy="40" r="4" fill="#fde68a" />
      <path d="M18 148h204" stroke="#9a3412" strokeWidth="4" />
    </svg>
  )
}

function FestivalArt() {
  return (
    <svg viewBox="0 0 240 160" className="card-illustration" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="fest-glow" cx="50%" cy="42%" r="55%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#7c2d12" />
        </radialGradient>
      </defs>
      <rect width="240" height="160" fill="url(#fest-glow)" />
      <path d="M28 34c22 14 40 14 62 0M150 34c22 14 40 14 62 0" stroke="#f6d365" strokeWidth="5" fill="none" />
      <circle cx="40" cy="48" r="8" fill="#fb7185" />
      <circle cx="60" cy="56" r="8" fill="#f97316" />
      <circle cx="80" cy="50" r="8" fill="#facc15" />
      <circle cx="160" cy="50" r="8" fill="#facc15" />
      <circle cx="180" cy="56" r="8" fill="#f97316" />
      <circle cx="200" cy="48" r="8" fill="#fb7185" />
      <rect x="108" y="48" width="24" height="36" rx="6" fill="#f6d365" />
      <path d="M112 48c0-12 16-12 16 0" fill="#fde68a" />
      <circle cx="120" cy="66" r="7" fill="#fff7ed" />
      <ellipse cx="78" cy="124" rx="26" ry="16" fill="#f6efe2" />
      <ellipse cx="78" cy="118" rx="22" ry="12" fill="#fff7ed" />
      <rect x="70" y="96" width="16" height="24" rx="3" fill="#b45309" />
      <path d="M150 108c18 8 18 28 0 36-18-8-18-28 0-36z" fill="#9a3412" />
      <path d="M150 116c10 6 10 16 0 22" stroke="#f6d365" strokeWidth="2" fill="none" />
    </svg>
  )
}

function MonsoonArt() {
  return (
    <svg viewBox="0 0 240 160" className="card-illustration" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="mon-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#134e4a" />
          <stop offset="100%" stopColor="#115e59" />
        </linearGradient>
      </defs>
      <rect width="240" height="160" fill="url(#mon-sky)" />
      <path d="M0 86c40-12 80-12 120 0s80 12 120 0v74H0z" fill="#0f766e" />
      <path d="M36 58h78l-12 26H48z" fill="#f6efe2" />
      <path d="M48 58l10-16h36l8 16" fill="#e7d3b0" />
      <rect x="62" y="34" width="20" height="16" rx="2" fill="#f6d365" />
      <path d="M28 112c20-8 40-8 60 0M100 124c20-8 40-8 60 0M168 112c16-6 32-6 48 0" stroke="#99f6e4" strokeWidth="2.4" fill="none" />
      <path d="M52 18v22M76 12v24M150 16v22M176 10v24M198 20v18" stroke="#ccfbf1" strokeWidth="2.4" />
      <circle cx="58" cy="46" r="2" fill="#ccfbf1" />
      <circle cx="84" cy="42" r="2" fill="#ccfbf1" />
      <circle cx="158" cy="44" r="2" fill="#ccfbf1" />
      <circle cx="184" cy="40" r="2" fill="#ccfbf1" />
    </svg>
  )
}

function StreetArt() {
  return (
    <svg viewBox="0 0 240 160" className="card-illustration" preserveAspectRatio="xMidYMid slice">
      <rect width="240" height="160" fill="#f97316" />
      <rect x="14" y="14" width="212" height="132" fill="none" stroke="#fff7ed" strokeWidth="4" />
      <circle cx="120" cy="68" r="42" fill="#fff7ed" />
      <path d="M120 38l9 20h22l-16 13 7 20-22-13-22 13 7-20-16-13h22z" fill="#9a3412" />
      <text x="120" y="132" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fff7ed" fontFamily="Nunito Sans, sans-serif">
        goashirts
      </text>
    </svg>
  )
}

function NightArt() {
  return (
    <svg viewBox="0 0 240 160" className="card-illustration" preserveAspectRatio="xMidYMid slice">
      <rect width="240" height="160" fill="#1e1b4b" />
      <rect x="14" y="14" width="212" height="132" fill="none" stroke="#f6d365" strokeWidth="4" />
      <circle cx="120" cy="68" r="42" fill="#312e81" />
      <path d="M120 38l9 20h22l-16 13 7 20-22-13-22 13 7-20-16-13h22z" fill="#f6d365" />
      <text x="120" y="132" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fde68a" fontFamily="Nunito Sans, sans-serif">
        goashirts
      </text>
    </svg>
  )
}

function GoldArt() {
  return (
    <svg viewBox="0 0 240 160" className="card-illustration" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="gold-core" cx="50%" cy="48%" r="60%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="40%" stopColor="#f6d365" />
          <stop offset="100%" stopColor="#b45309" />
        </radialGradient>
      </defs>
      <rect width="240" height="160" fill="url(#gold-core)" />
      <g stroke="#fff7d6" strokeWidth="2.4" opacity="0.85">
        <path d="M120 80L120 8M120 80L176 22M120 80L208 80M120 80L176 138M120 80L120 152M120 80L64 138M120 80L32 80M120 80L64 22" />
        <path d="M120 80L150 12M120 80L196 48M120 80L196 112M120 80L150 148M120 80L90 148M120 80L44 112M120 80L44 48M120 80L90 12" />
      </g>
      <circle cx="120" cy="80" r="30" fill="#f6d365" stroke="#92400e" strokeWidth="2" />
      <path d="M94 90l10-26 16 14 16-14 10 26H94z" fill="#92400e" />
      <rect x="98" y="90" width="44" height="8" rx="2" fill="#78350f" />
    </svg>
  )
}
