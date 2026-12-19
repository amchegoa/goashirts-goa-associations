import { useEffect, useMemo, useRef, useState } from 'react'
import {
  playHint,
  playSelect,
  playSolve,
  playWin,
  playWrong,
  unlockAudio,
} from './game/audio'
import {
  getDailyPuzzle,
  getDailyPuzzleNumber,
  getISTDateString,
} from './game/daily'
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
import { buildShareText, resultTitle } from './game/share'
import {
  loadPersist,
  recordDailyResult,
  recordLevelResult,
  savePersist,
  winPercent,
} from './game/storage'
import {
  MAX_MISTAKES,
  type GameState,
  type PlayMode,
  type Puzzle,
} from './game/types'
import './index.css'

function tileClass(word: string): string {
  const tokens = word.split(' ').length
  if (word.length >= 14 || tokens >= 3) return 'tile-xs'
  if (tokens === 2 || word.length >= 10) return 'tile-sm'
  if (word.length >= 8) return 'tile-md'
  return 'tile-lg'
}

function starsLabel(stars: number): string {
  if (stars <= 0) return '☆☆☆'
  return `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`
}

export default function App() {
  const today = getISTDateString()
  const dailyNumber = getDailyPuzzleNumber()
  const dailyPuzzle = useMemo(() => getDailyPuzzle(), [])

  const boot = useMemo(() => loadPersist(), [])
  const persistRef = useRef(boot)
  const [muted, setMuted] = useState(boot.muted)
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
  const [showHow, setShowHow] = useState(!boot.seenHowTo)
  const [showLevels, setShowLevels] = useState(false)
  const [showResults, setShowResults] = useState(
    boot.dailyGame?.status === 'won' || boot.dailyGame?.status === 'lost',
  )
  const [copied, setCopied] = useState(false)
  const recordedRef = useRef<string | null>(null)

  const puzzle: Puzzle = mode === 'daily' ? dailyPuzzle : getPuzzleById(levelId)
  const puzzleNumber = mode === 'daily' ? dailyNumber : levelId

  useEffect(() => {
    const next = {
      muted,
      dailyStats: stats,
      dailyDate: today,
      dailyGame: mode === 'daily' ? game : persistRef.current.dailyGame,
      levels,
      seenHowTo: persistRef.current.seenHowTo || !showHow,
    }
    persistRef.current = next
    savePersist(next)
  }, [muted, stats, game, levels, mode, today, showHow])

  useEffect(() => {
    if (!game.toast && !game.shake) return
    const timer = window.setTimeout(() => {
      setGame((current) => clearFeedback(current))
    }, 1400)
    return () => window.clearTimeout(timer)
  }, [game.toast, game.shake])

  const finishIfNeeded = (next: GameState) => {
    if (next.status === 'playing') return
    const key = `${mode}-${puzzle.id}-${today}-${next.status}`
    if (recordedRef.current === key) return
    recordedRef.current = key

    const won = next.status === 'won'
    if (mode === 'daily') {
      setStats((current) => recordDailyResult(current, today, won))
    }
    setLevels((current) =>
      recordLevelResult(
        current,
        puzzle.id,
        won,
        next.mistakes,
        next.hintsUsed,
        starsForResult(won, next.mistakes),
      ),
    )
    setShowResults(true)
    if (won) playWin(muted)
  }

  const startDaily = () => {
    setMode('daily')
    const saved = persistRef.current
    if (saved.dailyDate === today && saved.dailyGame) {
      setGame(saved.dailyGame)
      setShowResults(saved.dailyGame.status !== 'playing')
    } else {
      setGame(createGame(dailyPuzzle, `daily-${today}`))
      setShowResults(false)
    }
    setShowLevels(false)
  }

  const startLevel = (id: number) => {
    const nextPuzzle = getPuzzleById(id)
    setMode('level')
    setLevelId(id)
    const nextGame = createGame(nextPuzzle, `level-${id}-${Date.now()}`)
    setGame(nextGame)
    setShowResults(false)
    setShowLevels(false)
    recordedRef.current = null
  }

  const onFirstPointer = () => {
    void unlockAudio()
  }

  const onTile = (word: string) => {
    onFirstPointer()
    setGame((current) => {
      const next = toggleSelect(current, word)
      if (next !== current) {
        playSelect(muted, next.selected.includes(word))
      }
      return next
    })
  }

  const onSubmit = () => {
    onFirstPointer()
    const next = submitGuess(puzzle, game)
    if (next.guesses.length > game.guesses.length) {
      const last = next.guesses[next.guesses.length - 1]
      if (last.correct) playSolve(muted)
      else playWrong(muted)
    } else if (next.toast === 'Already guessed') {
      playWrong(muted)
    }
    setGame(next)
    finishIfNeeded(next)
  }

  const onHint = () => {
    onFirstPointer()
    setGame((current) => {
      const next = applyHint(puzzle, current)
      if (next.hintsUsed > current.hintsUsed) playHint(muted)
      return next
    })
  }

  const displayStats =
    mode === 'daily' && game.status !== 'playing'
      ? recordDailyResult(stats, today, game.status === 'won')
      : stats

  const shareText = buildShareText({
    mode,
    puzzleNumber,
    guesses: game.guesses,
    streak: displayStats.streak,
    won: game.status === 'won',
  })

  const shareResult = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ text: shareText })
        return
      }
    } catch {
      // Fall through to clipboard when share is cancelled or unavailable.
    }
    try {
      await navigator.clipboard.writeText(shareText)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      setCopied(false)
    }
  }

  const nextLevelId = puzzle.id >= 30 ? 1 : puzzle.id + 1
  const remainingMistakes = MAX_MISTAKES - game.mistakes

  return (
    <div className="app-shell" onPointerDown={onFirstPointer}>
      <aside className="desktop-note">
        <h1>Goa, in sixteen words.</h1>
        <p>Daily associations, local red herrings, and a share card for the group chat.</p>
      </aside>

      <main className="app">
        <header className="topbar">
          <div className="header">
            <div className="brand">
              <a className="wordmark" href="https://goashirts.com" target="_blank" rel="noreferrer">
                <img src="/goashirts-logo.png" alt="goashirts" />
              </a>
              <div className="brand-sub">Goa Associations</div>
            </div>
            <div className="header-actions">
              <button
                className="icon-btn"
                type="button"
                aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
                onClick={() => setMuted((value) => !value)}
              >
                {muted ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 10v4h3l4 3V7L7 10H4z" />
                    <path d="M16 9.5 20 14.5M20 9.5 16 14.5" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 10v4h3l4 3V7L7 10H4z" />
                    <path d="M16 9.2a4 4 0 0 1 0 5.6M18.2 7a7 7 0 0 1 0 10" />
                  </svg>
                )}
              </button>
              <button className="icon-btn" type="button" aria-label="How to play" onClick={() => setShowHow(true)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9.2 9.2a2.8 2.8 0 1 1 3.7 2.7c-.8.3-1.4 1-1.4 1.9V14" />
                  <path d="M12 17.2h.01" />
                </svg>
              </button>
              <button className="icon-btn" type="button" aria-label="Open levels" onClick={() => setShowLevels(true)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="4.5" y="4.5" width="6" height="6" rx="1.2" />
                  <rect x="13.5" y="4.5" width="6" height="6" rx="1.2" />
                  <rect x="4.5" y="13.5" width="6" height="6" rx="1.2" />
                  <rect x="13.5" y="13.5" width="6" height="6" rx="1.2" />
                </svg>
              </button>
            </div>
          </div>

          <section className="meta">
            <div className="meta-copy">
              <div className="meta-kicker">
                {mode === 'daily' ? `Daily · Puzzle #${dailyNumber}` : `Level ${levelId} of 30`}
              </div>
              <div className="meta-title">{puzzle.name}</div>
            </div>
            <div className="mistakes" aria-label={`${remainingMistakes} mistakes remaining`}>
              {Array.from({ length: MAX_MISTAKES }, (_, index) => (
                <span key={index} className={`shell${index >= remainingMistakes ? ' spent' : ''}`} />
              ))}
            </div>
          </section>
        </header>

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

          {game.hintTitle && game.status === 'playing' && (
            <div className="hint-strip">Hint: {game.hintTitle}</div>
          )}

          {game.remaining.length > 0 && (
            <div
              className={`grid${game.shake ? ' shake' : ''}`}
              data-rows={Math.ceil(game.remaining.length / 4)}
            >
              {game.remaining.map((word) => {
                const selected = game.selected.includes(word)
                const hinted = game.hintWords.includes(word)
                return (
                  <button
                    key={word}
                    type="button"
                    data-word={word}
                    className={`tile ${tileClass(word)}${selected ? ' selected' : ''}${hinted ? ' hinted' : ''}${
                      game.shake && selected ? ' shake' : ''
                    }`}
                    onClick={() => onTile(word)}
                  >
                    <span>{word}</span>
                  </button>
                )
              })}
            </div>
          )}
        </section>

        <div className="actions">
          <button className="action-btn" type="button" onClick={() => setGame((current) => shuffleRemaining(current))}>
            Shuffle
          </button>
          <button className="action-btn" type="button" onClick={() => setGame((current) => deselectAll(current))}>
            Deselect
          </button>
          <button className="action-btn" type="button" onClick={onHint} disabled={game.status !== 'playing'}>
            Hint
          </button>
          <button
            className="action-btn submit"
            type="button"
            onClick={onSubmit}
            disabled={game.selected.length !== 4 || game.status !== 'playing'}
          >
            Submit
          </button>
        </div>

        <a className="footer-link" href="https://goashirts.com" target="_blank" rel="noreferrer">
          Custom tees for Goa cafes, teams & events · goashirts.com
        </a>

        {game.toast && <div className="toast">{game.toast}</div>}
        {copied && <div className="toast">Copied!</div>}
      </main>

      {showHow && (
        <div className="overlay" onClick={() => setShowHow(false)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <h2>How to play</h2>
            <p>Find four groups of four Goan words. The traps are the fun part.</p>
            <ul className="how-list">
              <li>Tap up to four tiles, then Submit.</li>
              <li>One away means three of the four belong together.</li>
              <li>You get four mistakes. Repeating a guess does not cost one.</li>
              <li>Hint reveals a category title, then two tiles from that group.</li>
              <li>Daily puzzles follow the India calendar. Levels are always open.</li>
            </ul>
            <button className="primary-btn" type="button" onClick={() => setShowHow(false)}>
              Let&apos;s play
            </button>
          </div>
        </div>
      )}

      {showLevels && (
        <div className="overlay" onClick={() => setShowLevels(false)}>
          <div className="drawer" onClick={(event) => event.stopPropagation()}>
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
              <div className="stat"><b>{stats.bestStreak}</b><span>Best</span></div>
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
                      <span>
                        {record?.completed
                          ? `${countLabel(record.mistakes, 'mistake')} · ${countLabel(record.hints, 'hint')}`
                          : 'Ready to play'}
                      </span>
                    </div>
                    <div className="badge">{record ? starsLabel(record.stars) : '☆☆☆'}</div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {showResults && game.status !== 'playing' && (
        <div className="overlay">
          <div className="modal">
            <h2>{resultTitle(game.mistakes, game.status === 'won')}</h2>
            <p>
              {mode === 'daily' ? `Daily Puzzle #${dailyNumber}` : `Level ${levelId}`} · {puzzle.name}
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
            {mode === 'daily' && (
              <div className="stats-row">
                <div className="stat"><b>{displayStats.streak}</b><span>Streak</span></div>
                <div className="stat"><b>{displayStats.gamesPlayed}</b><span>Played</span></div>
                <div className="stat"><b>{winPercent(displayStats)}%</b><span>Win</span></div>
                <div className="stat"><b>{displayStats.bestStreak}</b><span>Best</span></div>
              </div>
            )}
            <div className="modal-actions">
              <button className="primary-btn" type="button" onClick={() => void shareResult()}>
                Share on WhatsApp / Copy Result
              </button>
              <button className="ghost-btn" type="button" onClick={() => startLevel(nextLevelId)}>
                Play Next Level
              </button>
              <button className="ghost-btn" type="button" onClick={() => setShowResults(false)}>
                See the board
              </button>
            </div>
            <a className="cta-strip" href="https://goashirts.com" target="_blank" rel="noreferrer">
              Custom tees for Goa cafes, teams & events · goashirts.com
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
