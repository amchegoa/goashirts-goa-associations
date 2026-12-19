import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  completePuzzle,
  fetchLeaderboard,
  fetchMe,
  fetchMyCards,
  loginAccount,
  logoutAccount,
  registerAccount,
  type MintedCard,
  type Profile,
} from './api'
import { CollectibleCard } from './components/CollectibleCard'
import {
  playCardReveal,
  playHint,
  playSelect,
  playSolve,
  playWin,
  playWrong,
  unlockAudio,
} from './game/audio'
import { CARD_CATALOG, formatSerial, goldMilestonesForProgress, puzzleCardCode, rarityLabel } from './game/cards'
import { burstConfetti } from './game/confetti'
import { getDailyPuzzle, getDailyPuzzleNumber, getISTDateString } from './game/daily'
import {
  applyHint,
  clearFeedback,
  createGame,
  deselectAll,
  shuffleRemaining,
  starsForResult,
  submitGuess,
  toggleSelect,
} from './game/engine'
import { countLabel } from './game/format'
import { getPuzzleById, PUZZLES } from './game/puzzles'
import { rarityForWin, scorePuzzle } from './game/scoring'
import { buildShareText, resultTitle } from './game/share'
import { renderShareCard } from './game/shareCard'
import {
  loadPersist,
  mintGuestCard,
  recordDailyResult,
  recordLevelResult,
  savePersist,
  winPercent,
} from './game/storage'
import {
  MAX_MISTAKES,
  PUZZLE_COUNT,
  type AppTab,
  type CardRarity,
  type GameState,
  type GuestCard,
  type PlayMode,
  type Puzzle,
} from './game/types'
import './index.css'

function tileClass(word: string): string {
  const tokens = word.split(' ').length
  if (word.length >= 13 || tokens >= 3) return 'tile-xs'
  if (tokens === 2 || word.length >= 9) return 'tile-sm'
  if (word.length >= 8) return 'tile-md'
  return 'tile-lg'
}

function starsLabel(stars: number): string {
  if (stars <= 0) return '☆☆☆'
  return `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`
}

function goldCardsFromKeys(keys: string[]): string[] {
  return CARD_CATALOG.filter((card) => card.milestoneKey && keys.includes(card.milestoneKey)).map((card) => card.cardCode)
}

function serialOf(card: GuestCard | MintedCard): string {
  return 'serialLabel' in card && typeof card.serialLabel === 'string' ? card.serialLabel : formatSerial(card.serialNumber)
}

export default function App() {
  const today = getISTDateString()
  const dailyNumber = getDailyPuzzleNumber()
  const dailyPuzzle = useMemo(() => getDailyPuzzle(), [])

  const boot = useMemo(() => loadPersist(), [])
  const persistRef = useRef(boot)
  const tileRefs = useRef(new Map<string, HTMLButtonElement>())
  const prevRects = useRef(new Map<string, DOMRect>())
  const confettiRef = useRef<HTMLCanvasElement>(null)
  const recordedRef = useRef<string | null>(null)

  const [muted, setMuted] = useState(boot.muted)
  const [tab, setTab] = useState<AppTab>('play')
  const [mode, setMode] = useState<PlayMode>('daily')
  const [levelId, setLevelId] = useState(1)
  const [game, setGame] = useState<GameState>(() => {
    if (boot.dailyDate === today && boot.dailyGame && boot.dailyGame.puzzleId === dailyPuzzle.id) {
      return boot.dailyGame
    }
    return createGame(dailyPuzzle, `daily-${today}`)
  })
  const [stats, setStats] = useState(boot.dailyStats)
  const [levels, setLevels] = useState(boot.levels)
  const [hintsBalance, setHintsBalance] = useState(boot.hintsBalance)
  const [totalScore, setTotalScore] = useState(boot.totalScore)
  const [guestCards, setGuestCards] = useState<GuestCard[]>(boot.guestCards)
  const [guestSerial, setGuestSerial] = useState(boot.guestSerial)
  const [guestLog, setGuestLog] = useState(boot.guestLog)
  const [seenOnboarding, setSeenOnboarding] = useState(boot.seenOnboarding)
  const [coachStep, setCoachStep] = useState(boot.seenOnboarding ? 3 : 0)
  const [showResults, setShowResults] = useState(boot.dailyGame?.status === 'won' || boot.dailyGame?.status === 'lost')
  const [packOpen, setPackOpen] = useState(false)
  const [revealCard, setRevealCard] = useState<GuestCard | MintedCard | null>(null)
  const [lastScore, setLastScore] = useState(0)
  const [lastRarity, setLastRarity] = useState<CardRarity | null>(null)
  const [copied, setCopied] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [googleEnabled, setGoogleEnabled] = useState(false)
  const [serverCards, setServerCards] = useState<MintedCard[]>([])
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register')
  const [authError, setAuthError] = useState('')
  const [authForm, setAuthForm] = useState({ email: '', username: '', password: '', displayName: '' })
  const [binderFilter, setBinderFilter] = useState<'all' | CardRarity>('all')
  const [inspect, setInspect] = useState<GuestCard | MintedCard | null>(null)
  const [rankScope, setRankScope] = useState<'daily' | 'alltime'>('daily')
  const [ranks, setRanks] = useState<Awaited<ReturnType<typeof fetchLeaderboard>> | null>(null)
  const [flying, setFlying] = useState<string[]>([])

  const puzzle: Puzzle = mode === 'daily' ? dailyPuzzle : getPuzzleById(levelId)
  const puzzleNumber = mode === 'daily' ? dailyNumber : levelId
  const dusk = mode === 'daily' || showResults || Boolean(revealCard)
  const remainingMistakes = MAX_MISTAKES - game.mistakes
  const owned = profile ? serverCards : guestCards
  const ownerName = profile?.username ?? 'guest'
  const completedWins = Object.entries(levels)
    .filter(([, record]) => record.won)
    .map(([id]) => Number(id))
  const goldProgress = Math.min(completedWins.length, 12)
  const packRarity: CardRarity = game.mistakes === 0 ? 'holo' : 'common'

  useEffect(() => {
    const next = {
      muted,
      dailyStats: stats,
      dailyDate: today,
      dailyGame: mode === 'daily' ? game : persistRef.current.dailyGame,
      levels,
      seenOnboarding,
      hintsBalance,
      totalScore,
      guestCards,
      guestSerial,
      guestLog,
    }
    persistRef.current = next
    savePersist(next)
  }, [muted, stats, game, levels, mode, today, seenOnboarding, hintsBalance, totalScore, guestCards, guestSerial, guestLog])

  useEffect(() => {
    void fetchMe()
      .then((data) => {
        setProfile(data.profile)
        setGoogleEnabled(data.googleEnabled)
        if (data.profile) {
          setHintsBalance(data.profile.hintsBalance)
          setTotalScore(data.profile.totalScore)
          return fetchMyCards().then((cards) => setServerCards(cards.cards))
        }
        return undefined
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    if (tab !== 'ranks') return
    void fetchLeaderboard(rankScope)
      .then(setRanks)
      .catch(() => setRanks({ scope: rankScope, rows: [], me: null }))
  }, [tab, rankScope, profile])

  useEffect(() => {
    if (!game.toast && !game.shake) return
    const timer = window.setTimeout(() => setGame((current) => clearFeedback(current)), 1400)
    return () => window.clearTimeout(timer)
  }, [game.toast, game.shake])

  useLayoutEffect(() => {
    const nextRects = new Map<string, DOMRect>()
    for (const word of game.remaining) {
      const node = tileRefs.current.get(word)
      if (node) nextRects.set(word, node.getBoundingClientRect())
    }
    for (const [word, rect] of nextRects) {
      const prev = prevRects.current.get(word)
      const node = tileRefs.current.get(word)
      if (!prev || !node) continue
      const dx = prev.left - rect.left
      const dy = prev.top - rect.top
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue
      node.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
        { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' },
      )
    }
    prevRects.current = nextRects
  }, [game.remaining])

  const mintLocal = (
    current: { guestCards: GuestCard[]; guestSerial: number },
    cardCode: string,
    rarity: CardRarity,
    sourcePuzzleId: number | null,
  ) => {
    return mintGuestCard({ ...persistRef.current, ...current }, cardCode, rarity, sourcePuzzleId)
  }

  const finishIfNeeded = async (next: GameState) => {
    if (next.status === 'playing') return
    const key = `${mode}-${puzzle.id}-${today}-${next.status}`
    if (recordedRef.current === key) return
    recordedRef.current = key

    const won = next.status === 'won'
    const nextStats = mode === 'daily' ? recordDailyResult(stats, today, won) : stats
    if (mode === 'daily') setStats(nextStats)
    const score = scorePuzzle({
      mistakes: next.mistakes,
      hintsUsed: next.hintsUsed,
      streak: nextStats.streak,
      won,
    })
    setLastScore(score)
    setTotalScore((value) => value + score)
    setLevels((current) =>
      recordLevelResult(current, puzzle.id, won, next.mistakes, next.hintsUsed, starsForResult(won, next.mistakes), score),
    )
    const logItem = {
      puzzleId: puzzle.id,
      mode: mode === 'daily' ? 'daily' : 'archive',
      istDate: today,
      mistakes: next.mistakes,
      hintsUsed: next.hintsUsed,
      won,
    } as const
    setGuestLog((current) => [...current, logItem])

    let minted: GuestCard | MintedCard | null = null
    if (profile) {
      try {
        const result = await completePuzzle(logItem)
        setProfile(result.profile)
        setHintsBalance(result.profile.hintsBalance)
        setTotalScore(result.profile.totalScore)
        const cards = await fetchMyCards()
        setServerCards(cards.cards)
        minted = result.minted[0] ?? null
        if (result.minted[1]) setRevealCard(result.minted[1])
      } catch {
        minted = null
      }
    } else {
      if (won && next.mistakes === 0) setHintsBalance((value) => value + 1)
      if (won) {
        let bag = { guestCards, guestSerial }
        const first = mintLocal(bag, puzzleCardCode(puzzle.id), rarityForWin(next.mistakes), puzzle.id)
        bag = { guestCards: first.state.guestCards, guestSerial: first.state.guestSerial }
        minted = first.card
        const wins = [...new Set([...completedWins, puzzle.id])]
        for (const code of goldCardsFromKeys(goldMilestonesForProgress({ completedPuzzleIds: wins, streak: nextStats.bestStreak }))) {
          const gold = mintLocal(bag, code, 'gold', null)
          bag = { guestCards: gold.state.guestCards, guestSerial: gold.state.guestSerial }
        }
        setGuestCards(bag.guestCards)
        setGuestSerial(bag.guestSerial)
      }
    }

    setShowResults(true)
    if (won) {
      playWin(muted)
      if (confettiRef.current) burstConfetti(confettiRef.current)
      if (minted) {
        setLastRarity(minted.rarity)
        setRevealCard(minted)
        setPackOpen(false)
        playCardReveal(muted, minted.rarity)
      }
    } else {
      setLastRarity(null)
    }
  }

  const startDaily = () => {
    setMode('daily')
    setTab('play')
    const saved = persistRef.current
    if (saved.dailyDate === today && saved.dailyGame) {
      setGame(saved.dailyGame)
      setShowResults(saved.dailyGame.status !== 'playing')
    } else {
      setGame(createGame(dailyPuzzle, `daily-${today}`))
      setShowResults(false)
    }
  }

  const startLevel = (id: number) => {
    const nextPuzzle = getPuzzleById(id)
    setMode('level')
    setLevelId(id)
    setTab('play')
    setGame(createGame(nextPuzzle, `level-${id}-${Date.now()}`))
    setShowResults(false)
    setRevealCard(null)
    recordedRef.current = null
  }

  const onFirstPointer = () => {
    void unlockAudio()
  }

  const onTile = (word: string) => {
    onFirstPointer()
    if (coachStep === 0) setCoachStep(1)
    setGame((current) => {
      const next = toggleSelect(current, word)
      if (next !== current) playSelect(muted, next.selected.includes(word))
      return next
    })
  }

  const onSubmit = () => {
    onFirstPointer()
    if (coachStep < 2) setCoachStep(2)
    const flyingWords = [...game.selected]
    const next = submitGuess(puzzle, game)
    if (next.guesses.length > game.guesses.length) {
      const last = next.guesses[next.guesses.length - 1]
      if (last.correct) {
        playSolve(muted)
        setFlying(flyingWords)
        window.setTimeout(() => setFlying([]), 520)
      } else playWrong(muted)
    } else if (next.toast === 'Already guessed') {
      playWrong(muted)
    }
    setGame(next)
    void finishIfNeeded(next)
  }

  const onHint = () => {
    onFirstPointer()
    if (hintsBalance <= 0 || game.status !== 'playing') return
    setGame((current) => {
      const next = applyHint(puzzle, current)
      if (next.hintsUsed > current.hintsUsed) {
        playHint(muted)
        setHintsBalance((value) => Math.max(0, value - 1))
      }
      return next
    })
  }

  const onShuffle = () => {
    prevRects.current = new Map(
      game.remaining.flatMap((word) => {
        const node = tileRefs.current.get(word)
        return node ? [[word, node.getBoundingClientRect()] as const] : []
      }),
    )
    setGame((current) => shuffleRemaining(current))
  }

  const displayStats = mode === 'daily' && game.status !== 'playing' ? recordDailyResult(stats, today, game.status === 'won') : stats

  const shareText = buildShareText({
    mode,
    puzzleNumber,
    guesses: game.guesses,
    streak: displayStats.streak,
    won: game.status === 'won',
    score: lastScore,
    rarity: lastRarity ? rarityLabel(lastRarity) : undefined,
  })

  const shareResult = async () => {
    try {
      const blob = await renderShareCard({
        title: mode === 'daily' ? `Daily Puzzle #${dailyNumber}` : `Level ${levelId}`,
        subtitle: puzzle.name,
        guesses: game.guesses,
        score: lastScore,
        streak: displayStats.streak,
        rarity: lastRarity ? rarityLabel(lastRarity) : 'No card this round',
        dusk: mode === 'daily',
      })
      const file = new File([blob], 'goashirts-goa-associations.png', { type: 'image/png' })
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: shareText })
        return
      }
    } catch {
      // Fall through to WhatsApp text.
    }
    try {
      if (navigator.share) {
        await navigator.share({ text: shareText })
        return
      }
    } catch {
      // Fall through to clipboard.
    }
    try {
      await navigator.clipboard.writeText(shareText)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      setCopied(false)
    }
  }

  const submitAuth = async () => {
    setAuthError('')
    try {
      if (authMode === 'register') {
        const result = await registerAccount({
          email: authForm.email,
          username: authForm.username,
          password: authForm.password,
          displayName: authForm.displayName || authForm.username,
          guestProgress: guestLog,
        })
        setProfile(result.profile)
        setHintsBalance(result.profile.hintsBalance)
        setTotalScore(result.profile.totalScore)
        const cards = await fetchMyCards()
        setServerCards(cards.cards)
      } else {
        const result = await loginAccount({ email: authForm.email, password: authForm.password })
        setProfile(result.profile)
        setHintsBalance(result.profile.hintsBalance)
        setTotalScore(result.profile.totalScore)
        const cards = await fetchMyCards()
        setServerCards(cards.cards)
      }
      setAuthOpen(false)
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not sign in')
    }
  }

  const nextLevelId = puzzle.id >= PUZZLE_COUNT ? 1 : puzzle.id + 1
  const showCoach = tab === 'play' && !seenOnboarding && coachStep < 3 && game.status === 'playing'
  const coachCopy = [
    'Tap four tiles that belong together.',
    'Hit Submit. A wrong group costs a shell.',
    'Stay perfect for a Holo Rare. Mistakes drop you to Common.',
  ][coachStep]

  const ownedByCode = new Map(owned.map((card) => [card.cardCode, card]))
  const binderCards = CARD_CATALOG.filter((card) => {
    if (binderFilter === 'all') return true
    const ownedCard = ownedByCode.get(card.cardCode)
    if (binderFilter === 'gold') return card.isGoldMilestone && Boolean(ownedCard)
    return ownedCard?.rarity === binderFilter
  })

  return (
    <div
      className={`app-shell${dusk ? ' dusk' : ' day'}`}
      style={{ backgroundImage: `url(${dusk ? '/assets/goa-dusk.jpg' : '/assets/goa-day.jpg'})` }}
      onPointerDown={onFirstPointer}
    >
      <canvas ref={confettiRef} className="confetti" />
      <main className="app">
        <header className="topbar">
          <div className="header">
            <a className="wordmark" href="https://goashirts.com" target="_blank" rel="noreferrer">
              <img src="/goashirts-logo.png" alt="goashirts" />
            </a>
            <div className="header-actions">
              <button className="icon-btn" type="button" aria-label={muted ? 'Unmute sounds' : 'Mute sounds'} onClick={() => setMuted((value) => !value)}>
                {muted ? '🔇' : '🔊'}
              </button>
              <button className="account-btn" type="button" onClick={() => (profile ? void logoutAccount().then(() => setProfile(null)) : setAuthOpen(true))}>
                {profile ? `@${profile.username}` : 'Sign in'}
              </button>
            </div>
          </div>
        </header>

        {tab === 'play' && (
          <>
            <section className="meta">
              <div className="meta-copy">
                <div className="meta-kicker">{mode === 'daily' ? `Daily · Puzzle #${dailyNumber}` : `Level ${levelId} of ${PUZZLE_COUNT}`}</div>
                <div className="meta-title">{puzzle.name}</div>
              </div>
              <div className="mistakes">
                <span className="mistakes-label">Mistakes left</span>
                <div className="shells" aria-label={`${remainingMistakes} mistakes remaining`}>
                  {Array.from({ length: MAX_MISTAKES }, (_, index) => (
                    <span key={index} className={`shell${index >= remainingMistakes ? ' spent' : ''}`} />
                  ))}
                </div>
              </div>
            </section>

            <section className="board">
              {game.solved.length > 0 && (
                <div className="banners">
                  {game.solved.map((category) => (
                    <article key={category.title} className={`banner tier-${category.difficulty}`}>
                      <h2>{category.title}</h2>
                      <p>{category.words.join(' · ')}</p>
                    </article>
                  ))}
                </div>
              )}

              {game.hintTitle && game.status === 'playing' && <div className="hint-strip">Hint: {game.hintTitle}</div>}

              {game.toast === 'One away!' && <div className="one-away">One away!</div>}

              {game.remaining.length > 0 && (
                <div className={`grid${game.shake ? ' shake' : ''}`} data-rows={Math.ceil(game.remaining.length / 4)}>
                  {game.remaining.map((word) => {
                    const selected = game.selected.includes(word)
                    const hinted = game.hintWords.includes(word)
                    return (
                      <button
                        key={word}
                        ref={(node) => {
                          if (node) tileRefs.current.set(word, node)
                          else tileRefs.current.delete(word)
                        }}
                        type="button"
                        data-word={word}
                        className={`tile ${tileClass(word)}${selected ? ' selected' : ''}${hinted ? ' hinted' : ''}${flying.includes(word) ? ' flying' : ''}`}
                        onClick={() => onTile(word)}
                      >
                        <span>{word}</span>
                      </button>
                    )
                  })}
                </div>
              )}

              {game.status === 'playing' && (
                <div className={`pack-strip rarity-${packRarity}`}>
                  <div>
                    <b>{packRarity === 'holo' ? 'Holo Rare pack' : 'Common pack'}</b>
                    <span>{game.mistakes === 0 ? 'Keep a perfect board for foil.' : 'A mistake locked this pack to Common.'}</span>
                  </div>
                  <div className="gold-meter">
                    <span>Gold {goldProgress}/12</span>
                    <i style={{ width: `${(goldProgress / 12) * 100}%` }} />
                  </div>
                </div>
              )}
            </section>

            {showCoach && (
              <div className="coach">
                <p>{coachCopy}</p>
                <button
                  type="button"
                  onClick={() => {
                    if (coachStep >= 2) {
                      setCoachStep(3)
                      setSeenOnboarding(true)
                    } else setCoachStep((step) => step + 1)
                  }}
                >
                  {coachStep >= 2 ? 'Got it' : 'Next'}
                </button>
              </div>
            )}

            <div className="actions">
              <button className="action-btn" type="button" onClick={onShuffle}>
                Shuffle
              </button>
              <button className="action-btn" type="button" onClick={() => setGame((current) => deselectAll(current))}>
                Deselect
              </button>
              <button className="action-btn" type="button" onClick={onHint} disabled={game.status !== 'playing' || hintsBalance <= 0}>
                Hint · {hintsBalance}
              </button>
              <button className="action-btn submit" type="button" onClick={onSubmit} disabled={game.selected.length !== 4 || game.status !== 'playing'}>
                Submit
              </button>
            </div>
          </>
        )}

        {tab === 'levels' && (
          <section className="panel">
            <h2>Play Goa</h2>
            <div className="mode-switch">
              <button className={mode === 'daily' ? 'active' : ''} type="button" onClick={startDaily}>
                Daily
              </button>
              <button className={mode === 'level' ? 'active' : ''} type="button" onClick={() => startLevel(levelId)}>
                Levels
              </button>
            </div>
            <div className="stats-row">
              <div className="stat"><b>{stats.streak}</b><span>Streak</span></div>
              <div className="stat"><b>{stats.gamesPlayed}</b><span>Played</span></div>
              <div className="stat"><b>{winPercent(stats)}%</b><span>Win</span></div>
              <div className="stat"><b>{totalScore}</b><span>Score</span></div>
            </div>
            <div className="level-list">
              {PUZZLES.map((item) => {
                const record = levels[String(item.id)]
                return (
                  <button key={item.id} className="level-card" type="button" onClick={() => startLevel(item.id)}>
                    <div>
                      <strong>
                        {record?.completed ? '✓ ' : ''}
                        {item.id}. {item.name}
                      </strong>
                      <span>{record?.completed ? `${countLabel(record.mistakes, 'mistake')} · ${record.score} pts` : 'Ready to play'}</span>
                    </div>
                    <div className="badge">{record ? starsLabel(record.stars) : '☆☆☆'}</div>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {tab === 'binder' && (
          <section className="panel">
            <h2>Card Binder</h2>
            <div className="filter-row">
              {(['all', 'common', 'holo', 'gold'] as const).map((filter) => (
                <button key={filter} className={binderFilter === filter ? 'active' : ''} type="button" onClick={() => setBinderFilter(filter)}>
                  {filter === 'all' ? 'All' : filter === 'holo' ? 'Holo' : filter[0].toUpperCase() + filter.slice(1)}
                </button>
              ))}
            </div>
            <div className="binder-grid">
              {binderCards.map((card) => {
                const ownedCard = ownedByCode.get(card.cardCode)
                return (
                  <button
                    key={card.cardCode}
                    className="binder-slot"
                    type="button"
                    onClick={() => ownedCard && setInspect(ownedCard)}
                  >
                    <CollectibleCard
                      compact
                      interactive={false}
                      card={
                        ownedCard
                          ? {
                              cardCode: ownedCard.cardCode,
                              rarity: ownedCard.rarity,
                              serialLabel: serialOf(ownedCard),
                              owner: ownerName,
                            }
                          : { cardCode: card.cardCode, rarity: 'common', mystery: binderFilter === 'all' }
                      }
                    />
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {tab === 'ranks' && (
          <section className="panel">
            <h2>Leaderboard</h2>
            <div className="mode-switch">
              <button className={rankScope === 'daily' ? 'active' : ''} type="button" onClick={() => setRankScope('daily')}>
                Daily
              </button>
              <button className={rankScope === 'alltime' ? 'active' : ''} type="button" onClick={() => setRankScope('alltime')}>
                All-Time
              </button>
            </div>
            {ranks?.me && (
              <p className="rank-me">
                Your rank #{ranks.me.rank} · {ranks.me.score} pts
              </p>
            )}
            <div className="rank-list">
              {(ranks?.rows ?? []).length === 0 && <p>Sign in and clear a board to claim a rank.</p>}
              {(ranks?.rows ?? []).map((row) => (
                <div className="rank-row" key={row.username}>
                  <b>#{row.rank}</b>
                  <div>
                    <strong>@{row.username}</strong>
                    <span>
                      {row.score} pts · streak {row.streak} · Holo {row.holoCount} · Gold {row.goldCount}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <nav className="tabbar">
          {([
            ['play', 'Play'],
            ['levels', 'Levels'],
            ['binder', 'Binder'],
            ['ranks', 'Ranks'],
          ] as const).map(([id, label]) => (
            <button key={id} className={tab === id ? 'active' : ''} type="button" onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </nav>

        {game.toast && game.toast !== 'One away!' && <div className="toast">{game.toast}</div>}
        {copied && <div className="toast">Copied!</div>}
      </main>

      {authOpen && (
        <div className="overlay" onClick={() => setAuthOpen(false)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <h2>{authMode === 'register' ? 'Create account' : 'Welcome back'}</h2>
            <p>Keep your serialized cards on the ledger. Guests can still play Puzzle #1.</p>
            <div className="auth-form">
              <input placeholder="Email" value={authForm.email} onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} />
              {authMode === 'register' && (
                <input placeholder="@username" value={authForm.username} onChange={(event) => setAuthForm({ ...authForm, username: event.target.value })} />
              )}
              <input placeholder="Password" type="password" value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} />
            </div>
            {authError && <p className="auth-error">{authError}</p>}
            <div className="modal-actions">
              <button className="primary-btn" type="button" onClick={() => void submitAuth()}>
                {authMode === 'register' ? 'Sign up' : 'Sign in'}
              </button>
              <button className="ghost-btn" type="button" onClick={() => setAuthMode(authMode === 'register' ? 'login' : 'register')}>
                {authMode === 'register' ? 'Have an account? Sign in' : 'Need an account? Sign up'}
              </button>
              {googleEnabled && (
                <button className="ghost-btn" type="button">
                  Continue with Google
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {revealCard && showResults && game.status === 'won' && (
        <div className="overlay pack-overlay">
          <div className="pack-stage">
            {!packOpen ? (
              <button className="pack" type="button" onClick={() => setPackOpen(true)}>
                <span>goashirts</span>
                <b>Goa Pack</b>
                <em>Tap to open</em>
              </button>
            ) : (
              <div className="flip-in">
                <CollectibleCard
                  card={{
                    cardCode: revealCard.cardCode,
                    rarity: revealCard.rarity,
                    serialLabel: serialOf(revealCard),
                    mintedAt: revealCard.mintedAt,
                    owner: ownerName,
                  }}
                />
                <button className="primary-btn" type="button" onClick={() => setRevealCard(null)}>
                  Add to binder
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showResults && game.status !== 'playing' && !revealCard && (
        <div className="overlay">
          <div className="modal">
            <h2>{resultTitle(game.mistakes, game.status === 'won')}</h2>
            <p>
              {mode === 'daily' ? `Daily Puzzle #${dailyNumber}` : `Level ${levelId}`} · {puzzle.name} · {lastScore} pts
            </p>
            <div className="share-grid" aria-label="Guess grid">
              {game.guesses.map((guess, index) => (
                <div className="share-row" key={`${guess.words.join('-')}-${index}`}>
                  {guess.difficulties.map((tier, tileIndex) => (
                    <span key={`${tier}-${tileIndex}`} className={`share-cell tier-${tier}`} />
                  ))}
                </div>
              ))}
            </div>
            <div className="modal-actions">
              <button className="primary-btn" type="button" onClick={() => void shareResult()}>
                Share card / WhatsApp
              </button>
              <button className="ghost-btn" type="button" onClick={() => startLevel(nextLevelId)}>
                Play Next Level
              </button>
              <button className="ghost-btn" type="button" onClick={() => setShowResults(false)}>
                See the board
              </button>
            </div>
          </div>
        </div>
      )}

      {inspect && (
        <div className="overlay inspect" onClick={() => setInspect(null)}>
          <div className="inspect-stage" onClick={(event) => event.stopPropagation()}>
            <CollectibleCard
              card={{
                cardCode: inspect.cardCode,
                rarity: inspect.rarity,
                serialLabel: serialOf(inspect),
                mintedAt: inspect.mintedAt,
                owner: ownerName,
              }}
            />
            <div className="ledger-badge">Trade Ready · Recorded on Ledger</div>
            <p>
              {serialOf(inspect)} · Minted {inspect.mintedAt.slice(0, 10)} · @{ownerName}
            </p>
            <button className="ghost-btn" type="button" onClick={() => setInspect(null)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
