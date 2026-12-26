import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  completePuzzleWithRetry,
  fetchLeaderboard,
  fetchMe,
  fetchProfileDetails,
  updateProfileDetails,
  type ProfileDetails,
  googleSignIn,
  loginAccount,
  logoutAccount,
  recordGuestDailyAttempt,
  fetchReferralSummary,
  registerAccount,
  spendCoins,
  updateAvatar,
  updateUsername,
  type Profile,
} from './api'
import { GoaAvatar } from './components/GoaAvatar'
import { FollowListSheet } from './components/FollowListSheet'
import { LeaderboardPanel, type BoardScope } from './components/LeaderboardPanel'
import { PlayerProfileSheet } from './components/PlayerProfileSheet'
import { ResultShareCard } from './components/ResultShareCard'
import { AVATARS, type AvatarId } from './game/avatars'
import {
  DAILY_WIN_COINS,
  EXTRA_HINT_COST,
  EXTRA_LIFE_COST,
  inviteUrl,
  PERFECT_DAILY_COINS,
  REFERRAL_COINS,
  MAX_EXTRA_LIVES,
  PENDING_REF_KEY,
  STREAK_FREEZE_COST,
} from './game/coins'
import {
  playHint,
  playSelect,
  playSolve,
  playWin,
  playOneAway,
  playWrong,
  syncBackgroundMusic,
  unlockAudio,
} from './game/audio'
import {
  hasPickedAvatar,
  loadMusicEnabled,
  loadSfxEnabled,
  markAvatarPicked,
  saveMusicEnabled,
  saveSfxEnabled,
} from './game/audioPrefs'
import { goldMilestonesForProgress, puzzleCardCode } from './game/cards'
import { burstConfetti } from './game/confetti'
import {
  formatCountdown,
  getDailyPuzzle,
  getDailyPuzzleForDate,
  getDailyPuzzleNumber,
  getDailyPuzzleNumberForDate,
  getISTDateString,
  listPastDailyDates,
  msUntilNextIstMidnight,
  STARTER_LEVEL_COUNT,
  streakNudge,
} from './game/daily'
import {
  applyHint,
  canRevealHint,
  createGame,
  deselectAll,
  shuffleRemaining,
  starsForResult,
  submitGuess,
  toggleSelect,
} from './game/engine'
import { countLabel } from './game/format'
import { CAUGHT_UP_MESSAGE, nextPlayTarget, solvedPuzzleIds, WIN_RESULT_DELAY_MS, guestCanAdvance, guestNextPlay, isGuestFreeLevel } from './game/progress'
import { GLIDE_MS, GLIDE_STAGGER_MS, glideWindowMs, remainingAfterSolve } from './game/solveFx'
import { getPuzzleById, PUZZLES } from './game/puzzles'
import { rarityForWin, scorePuzzle } from './game/scoring'
import { buildShareCardCaption, buildShareText, resultStars, resultSubtext, resultTitle } from './game/share'
import { renderShareCard } from './game/shareCard'
import {
  hasSeenRules,
  loadPersist,
  markRulesSeen,
  mintGuestCard,
  normalizeGame,
  recordDailyResult,
  recordLevelResult,
  savePersist,
  clearLegacyProfileBio,
  readLegacyProfileBio,
} from './game/storage'
import {
  BIO_MAX,
  cleanBio,
  validateBio,
} from './game/profileDetails'
import {
  MAX_MISTAKES,
  type AppTab,
  type DifficultyGrade,
  type GameState,
  type GuestCard,
  type GuestCompletion,
  type PlayMode,
  type Puzzle,
} from './game/types'
import './index.css'

// True when exactly 3 of the 4 guessed words share a category (the "One away!" near miss).
function isOneAwayGuess(puzzle: Puzzle, words: readonly string[]): boolean {
  const counts = new Map<string, number>()
  for (const word of words) {
    const category = puzzle.categories.find((item) => (item.words as readonly string[]).includes(word))
    if (!category) continue
    counts.set(category.title, (counts.get(category.title) ?? 0) + 1)
  }
  return Math.max(0, ...counts.values()) === 3
}

// Username fields show a fixed light @ prefix, so drop any @ the player types or pastes.
function stripUsernamePrefix(value: string): string {
  return value.replace(/^\s*@+/, '')
}

function tileClass(word: string): string {
  const tokens = word.split(' ').length
  if (word.length >= 13 || tokens >= 3) return 'tile-xs'
  if (tokens === 2 || word.length >= 9) return 'tile-sm'
  if (word.length >= 8) return 'tile-md'
  return 'tile-lg'
}

function formatPastDailyDate(istDate: string): string {
  const [y, m, d] = istDate.split('-').map(Number)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${d} ${months[(m || 1) - 1]} ${y}`
}

function starsLabel(stars: number): string {
  if (stars <= 0) return '☆☆☆'
  return `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function CoinIcon({ size = 14 }: { size?: number }) {
  return (
    <svg className="ui-coin-svg" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="7" fill="#F59E0B" />
      <circle cx="8" cy="8" r="4.6" fill="none" stroke="#FEF3C7" strokeWidth="1.4" />
    </svg>
  )
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return muted ? (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5z" />
      <path d="m22 9-6 6" />
      <path d="m16 9 6 6" />
    </svg>
  ) : (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.8 5.5a9.2 9.2 0 0 1 0 13" />
    </svg>
  )
}

function ShuffleIcon() {
  return (
    <svg className="action-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 3h5v5" />
      <path d="M4 20 21 3" />
      <path d="M21 16v5h-5" />
      <path d="m15 15 6 6" />
      <path d="m4 4 5 5" />
    </svg>
  )
}

function DeselectIcon() {
  return (
    <svg className="action-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m15 9-6 6" />
      <path d="m9 9 6 6" />
    </svg>
  )
}

function BackArrowIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M13 8H3.5" />
      <path d="M7.5 3.8 3.3 8l4.2 4.2" />
    </svg>
  )
}

function HintIcon() {
  return (
    <svg className="action-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18h6" />
      <path d="M10 22h4" />
      <path d="M12 2a7 7 0 0 0-4 12.7V16a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-1.3A7 7 0 0 0 12 2z" />
    </svg>
  )
}

function FitTileText({ word }: { word: string }) {
  const spanRef = useRef<HTMLSpanElement | null>(null)

  useLayoutEffect(() => {
    const el = spanRef.current
    if (!el) return
    const parent = el.parentElement
    if (!parent) return

    const fit = () => {
      const tokens = word.trim().split(/\s+/).length
      let size =
        word.length >= 13 || tokens >= 3
          ? 11.5
          : tokens === 2 || word.length >= 9
            ? 12.5
            : word.length >= 8
              ? 13.5
              : 14.5
      el.style.wordBreak = 'keep-all'
      el.style.overflowWrap = 'normal'
      el.style.fontSize = `${size}px`

      const maxH = Math.max(24, parent.clientHeight - 8)
      while ((el.scrollWidth > el.clientWidth - 2 || el.scrollHeight > maxH) && size > 9.5) {
        size = Math.round((size - 0.5) * 10) / 10
        el.style.fontSize = `${size}px`
      }

      if (el.scrollWidth > el.clientWidth - 1) {
        el.style.wordBreak = 'break-word'
        el.style.overflowWrap = 'anywhere'
        while ((el.scrollWidth > el.clientWidth + 0.5 || el.scrollHeight > maxH) && size > 8.5) {
          size = Math.round((size - 0.5) * 10) / 10
          el.style.fontSize = `${size}px`
        }
      }
    }

    fit()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null
    ro?.observe(parent)
    let cancelled = false
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) fit()
      })
    }
    return () => {
      cancelled = true
      ro?.disconnect()
    }
  }, [word])

  return <span ref={spanRef} className="tile-text">{word}</span>
}

function GradePill({ grade }: { grade: DifficultyGrade }) {
  return <span className={`grade-pill grade-${grade.toLowerCase()}`}>{grade}</span>
}

function goldCardsFromKeys(keys: string[]): string[] {
  const codes: Record<string, string> = {
    'chapter-1': 'GS-GOLD-CH1',
    'chapter-2': 'GS-GOLD-CH2',
    'chapter-3': 'GS-GOLD-CH3',
    'streak-7': 'GS-GOLD-STREAK',
    'all-36': 'GS-GOLD-001',
  }
  return keys.map((key) => codes[key]).filter(Boolean)
}

export default function App() {
  const today = getISTDateString()
  const dailyPuzzle = useMemo(() => getDailyPuzzle(), [])
  const dailyNumber = useMemo(() => getDailyPuzzleNumber(), [])
  const pastDailyDates = useMemo(() => listPastDailyDates(today), [today])

  const boot = useMemo(() => loadPersist(), [])
  const persistRef = useRef(boot)
  const tileRefs = useRef(new Map<string, HTMLButtonElement>())
  const prevRects = useRef(new Map<string, DOMRect>())
  const confettiRef = useRef<HTMLCanvasElement>(null)
  const recordedRef = useRef<string | null>(null)

  const [muted, setMuted] = useState(() => !loadSfxEnabled(boot.muted))
  const [musicOn, setMusicOn] = useState(() => loadMusicEnabled())
  const [audioMenuOpen, setAudioMenuOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [coinsOpen, setCoinsOpen] = useState(false)
  const [chatSoon, setChatSoon] = useState(false)
  const profileMenuRef = useRef<HTMLDivElement | null>(null)
  const [avatarPromptOpen, setAvatarPromptOpen] = useState(false)
  const [referralSummary, setReferralSummary] = useState({ friendsInvited: 0, coinsEarned: 0 })
  const musicStartedRef = useRef(false)
  const [tab, setTab] = useState<AppTab>('play')
  const [mode, setMode] = useState<PlayMode>('daily')
  const [levelId, setLevelId] = useState(1)
  const [archiveDate, setArchiveDate] = useState(today)
  const [game, setGame] = useState<GameState>(() => {
    if (boot.dailyDate === today && boot.dailyGame && boot.dailyGame.puzzleId === dailyPuzzle.id) {
      return normalizeGame(boot.dailyGame)
    }
    return createGame(dailyPuzzle, `daily-${today}`)
  })
  const [stats, setStats] = useState(boot.dailyStats)
  const [levels, setLevels] = useState(boot.levels)
  const [puzzleListTab, setPuzzleListTab] = useState<'starter' | 'past'>('starter')
  const levelsPanelRef = useRef<HTMLElement | null>(null)
  const [hintsBalance, setHintsBalance] = useState(boot.hintsBalance)
  const [totalScore, setTotalScore] = useState(boot.totalScore)
  const [guestCards, setGuestCards] = useState<GuestCard[]>(boot.guestCards)
  const [guestSerial, setGuestSerial] = useState(boot.guestSerial)
  const [guestLog, setGuestLog] = useState(boot.guestLog)
  const [showResults, setShowResults] = useState(boot.dailyGame?.status === 'won' || boot.dailyGame?.status === 'lost')
  const [rulesOpen, setRulesOpen] = useState(() => !hasSeenRules())
  const [scoringOpen, setScoringOpen] = useState(false)
  const [lastScore, setLastScore] = useState(() =>
    boot.dailyDate === today &&
    boot.dailyGame &&
    boot.dailyGame.puzzleId === dailyPuzzle.id &&
    boot.dailyGame.status !== 'playing' &&
    boot.dailyScoreDate === today &&
    typeof boot.dailyScore === 'number'
      ? boot.dailyScore
      : 0,
  )
  const [dailyScoreDate, setDailyScoreDate] = useState<string | null>(boot.dailyScoreDate ?? null)
  const dailyScoreRef = useRef<number | null>(typeof boot.dailyScore === 'number' ? boot.dailyScore : null)
  const [unsavedQueue, setUnsavedQueue] = useState<GuestCompletion[]>(boot.unsavedSolves ?? [])
  const unsavedQueueRef = useRef<GuestCompletion[]>(boot.unsavedSolves ?? [])
  const profileRef = useRef<Profile | null>(null)
  const [copied, setCopied] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [googleClientId, setGoogleClientId] = useState<string | null>(null)
  const [googleCredential, setGoogleCredential] = useState('')
  const [googleNeedsUsername, setGoogleNeedsUsername] = useState(false)
  const [practiceNote, setPracticeNote] = useState('')
  const [unsavedSolve, setUnsavedSolve] = useState<{
    puzzleId: number
    mode: 'daily' | 'archive'
    istDate: string
    mistakes: number
    hintsUsed: number
    bankedHintsUsed?: number
    won: boolean
  } | null>(null)
  const [saveRetrying, setSaveRetrying] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register')
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const authBusyRef = useRef(false)
  const [authForm, setAuthForm] = useState({ email: '', username: '', password: '', displayName: '' })
  const [authAvatar, setAuthAvatar] = useState<AvatarId>('crab')
  const [lifeOfferOpen, setLifeOfferOpen] = useState(false)
  const [heldLoss, setHeldLoss] = useState<GameState | null>(null)
  const [hintShopOpen, setHintShopOpen] = useState(false)
  const [hintNote, setHintNote] = useState<{ text: string; tone: 'info' | 'warn' } | null>(null)
  const [hintBusy, setHintBusy] = useState(false)
  const hintBusyRef = useRef(false)
  const [shopError, setShopError] = useState('')
  const [profileEditOpen, setProfileEditOpen] = useState(false)
  const [editAvatar, setEditAvatar] = useState<AvatarId>('crab')
  const [editUsername, setEditUsername] = useState('')
  const [editBio, setEditBio] = useState('')
  const [editError, setEditError] = useState('')
  const [editSaving, setEditSaving] = useState(false)
  const [profileDetailsState, setProfileDetailsState] = useState<{ id: string; details: ProfileDetails } | null>(null)
  const [profileDetailsStatus, setProfileDetailsStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [inviteCopied, setInviteCopied] = useState(false)
  const [shareRank, setShareRank] = useState<number | null>(null)
  const [bonusToast, setBonusToast] = useState('')
  const [countdown, setCountdown] = useState(() => formatCountdown(msUntilNextIstMidnight()))
  const [rankScope, setRankScope] = useState<BoardScope>('daily')
  const [ranks, setRanks] = useState<Awaited<ReturnType<typeof fetchLeaderboard>> | null>(null)
  const [ranksLoading, setRanksLoading] = useState(false)
  const [socialCounts, setSocialCounts] = useState<{ id: string; followersCount: number; followingCount: number } | null>(null)
  const [viewingPlayer, setViewingPlayer] = useState<string | null>(null)
  const [followListState, setFollowListState] = useState<{ username: string; tab: 'followers' | 'following' } | null>(null)
  const [socialRefreshKey, setSocialRefreshKey] = useState(0)
  const [solveHop, setSolveHop] = useState<string[]>([])
  const [gliding, setGliding] = useState<string[]>([])
  const [swoopTitle, setSwoopTitle] = useState<string | null>(null)
  const glideWordsRef = useRef<string[]>([])
  const [celebrating, setCelebrating] = useState(false)
  const [authGate, setAuthGate] = useState(false)
  const pendingLevelRef = useRef<number | null>(null)
  const submitLockRef = useRef(false)
  const solveTimersRef = useRef<number[]>([])

  const puzzle: Puzzle = mode === 'daily' ? dailyPuzzle : mode === 'archive' ? getDailyPuzzleForDate(archiveDate) : getPuzzleById(levelId)
  const puzzleNumber = mode === 'daily' ? dailyNumber : mode === 'archive' ? getDailyPuzzleNumberForDate(archiveDate) : levelId
  const rankedDaily = mode === 'daily'
  const shareMode = mode === 'level' ? 'level' : 'daily'
  const dusk = mode !== 'level' || showResults
  const remainingMistakes = MAX_MISTAKES - game.mistakes
  // Mistake feedback: the dot that was just spent flashes and drops into its empty slot,
  // and the "Mistakes left · N" label pulses so the drop is noticed.
  const prevRemainingMistakesRef = useRef(remainingMistakes)
  const [mistakeFx, setMistakeFx] = useState<{ lostIndex: number; tick: number } | null>(null)
  useEffect(() => {
    const prev = prevRemainingMistakesRef.current
    prevRemainingMistakesRef.current = remainingMistakes
    if (remainingMistakes < prev) {
      setMistakeFx((current) => ({ lostIndex: remainingMistakes, tick: (current?.tick ?? 0) + 1 }))
    } else if (remainingMistakes > prev) {
      setMistakeFx(null)
    }
  }, [remainingMistakes])
  const completedWins = Object.entries(levels)
    .filter(([, record]) => record.won)
    .map(([id]) => Number(id))
  const solvedCount = completedWins.length

  useEffect(() => {
    const next = {
      muted,
      dailyStats: stats,
      dailyDate: today,
      dailyGame: mode === 'daily' ? game : persistRef.current.dailyGame,
      levels,
      seenOnboarding: persistRef.current.seenOnboarding,
      hintsBalance,
      totalScore,
      guestCards,
      guestSerial,
      guestLog,
      dailyScore: dailyScoreRef.current,
      dailyScoreDate,
      unsavedSolves: unsavedQueue,
    }
    persistRef.current = next
    savePersist(next)
  }, [muted, stats, game, levels, mode, today, hintsBalance, totalScore, guestCards, guestSerial, guestLog, lastScore, dailyScoreDate, unsavedQueue])

  useEffect(() => {
    try {
      const ref = new URLSearchParams(window.location.search).get('ref')
      if (ref) localStorage.setItem(PENDING_REF_KEY, ref.trim().replace(/^@/, '').toLowerCase())
    } catch {
      // Ignore private-mode storage failures.
    }
    void fetchMe()
      .then((data) => {
        profileRef.current = data.profile
        setProfile(data.profile)
        if (data.profile && unsavedQueueRef.current.length) void syncUnsavedSolves()
        setGoogleClientId(data.googleClientId)
        if (data.profile) {
          setHintsBalance(data.profile.hintsBalance)
          setTotalScore(data.profile.totalScore)
          setShareRank(data.profile.dailyRank)
          if (!hasPickedAvatar(data.profile.id)) setAvatarPromptOpen(true)
        }
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    if (!showResults || mode !== 'daily') return
    const tick = () => setCountdown(formatCountdown(msUntilNextIstMidnight()))
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [showResults, mode])

  useEffect(() => {
    if (!coinsOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCoinsOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [coinsOpen])

  useEffect(() => {
    profileRef.current = profile
  }, [profile])

  useEffect(() => {
    if (!profileMenuOpen) return
    const onPointer = (event: PointerEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) setProfileMenuOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false)
        setCoinsOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [profileMenuOpen])

  useEffect(() => {
    if (tab !== 'ranks') return
    let cancelled = false
    setRanksLoading(true)
    void fetchLeaderboard(rankScope, 'goa-connect')
      .then((res) => {
        if (!cancelled) setRanks(res)
      })
      .catch(() => {
        if (!cancelled) {
          setRanks({
            gameId: 'goa-connect',
            gameName: 'Goa Connect',
            scope: rankScope,
            periodLabel: '',
            totalPlayers: 0,
            rows: [],
            currentUser: null,
            currentUserRank: null,
          })
        }
      })
      .finally(() => {
        if (!cancelled) setRanksLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [tab, rankScope, profile, socialRefreshKey])

  // Toast visibility and tile shake run on separate timers: the shake stays snappy while
  // "One away!" (3.2s) and "Not quite — try again" (2.4s) stay up long enough to read.
  const toastTimerRef = useRef<number | null>(null)
  const shakeTimerRef = useRef<number | null>(null)
  const feedbackSeenRef = useRef<{ toast: string | null; shake: boolean; seq: number }>({ toast: null, shake: false, seq: 0 })
  const [feedbackSeq, setFeedbackSeq] = useState(0)
  const bumpFeedback = () => setFeedbackSeq((value) => value + 1)

  useEffect(() => {
    const seen = feedbackSeenRef.current
    const resubmitted = feedbackSeq !== seen.seq
    const toastChanged = game.toast !== seen.toast
    const shakeChanged = game.shake !== seen.shake
    feedbackSeenRef.current = { toast: game.toast, shake: game.shake, seq: feedbackSeq }

    if (toastChanged || resubmitted) {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
      toastTimerRef.current = null
      if (game.toast) {
        const shown = game.toast
        const duration = shown === 'One away!' ? 3200 : shown === 'Not quite — try again' ? 2400 : 1400
        toastTimerRef.current = window.setTimeout(() => {
          toastTimerRef.current = null
          setGame((current) => (current.toast === shown ? { ...current, toast: null } : current))
        }, duration)
      }
    }

    if (shakeChanged || resubmitted) {
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current)
      shakeTimerRef.current = null
      if (game.shake) {
        shakeTimerRef.current = window.setTimeout(() => {
          shakeTimerRef.current = null
          setGame((current) => (current.shake ? { ...current, shake: false } : current))
        }, 480)
      }
    }
  }, [game.toast, game.shake, feedbackSeq])

  useEffect(
    () => () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current)
    },
    [],
  )

  useLayoutEffect(() => {
    const nextRects = new Map<string, DOMRect>()
    for (const word of game.remaining) {
      const node = tileRefs.current.get(word)
      if (node) nextRects.set(word, node.getBoundingClientRect())
    }
    const moving: { node: HTMLButtonElement; dx: number; dy: number; delay: number }[] = []
    for (const [word, rect] of nextRects) {
      const prev = prevRects.current.get(word)
      const node = tileRefs.current.get(word)
      if (!prev || !node) continue
      const dx = prev.left - rect.left
      const dy = prev.top - rect.top
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue
      const glideIndex = glideWordsRef.current.indexOf(word)
      // Tight column stagger (0/15/30/45ms) keeps the glide snappy instead of a long cascade.
      moving.push({ node, dx, dy, delay: glideIndex >= 0 ? (glideIndex % 4) * GLIDE_STAGGER_MS : 0 })
    }
    // Web Animations API: iOS Safari can collapse the CSS-transition FLIP into a single paint frame,
    // while el.animate() runs the glide on the compositor reliably.
    const animations: Animation[] = []
    for (const item of moving) {
      const el = item.node
      if (typeof el.animate === 'function') {
        el.style.transition = ''
        el.style.transform = ''
        const animation = el.animate(
          [
            { transform: `translate3d(${item.dx}px, ${item.dy}px, 0)` },
            { transform: 'translate3d(0, 0, 0)' },
          ],
          {
            duration: GLIDE_MS,
            delay: item.delay,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          },
        )
        animations.push(animation)
      } else {
        el.style.transition = 'none'
        el.style.transform = `translate3d(${item.dx}px, ${item.dy}px, 0)`
      }
    }
    const fallback = moving.filter((item) => typeof item.node.animate !== 'function')
    if (fallback[0]) void fallback[0].node.offsetWidth
    for (const item of fallback) {
      item.node.style.transition = `transform ${GLIDE_MS}ms cubic-bezier(0.22, 1, 0.36, 1) ${item.delay}ms`
      item.node.style.transform = 'translate3d(0, 0, 0)'
    }
    prevRects.current = nextRects
    if (moving.length === 0) return
    const settleMs = Math.max(...moving.map((item) => item.delay)) + GLIDE_MS
    const timer = window.setTimeout(() => {
      for (const item of moving) {
        item.node.style.transition = ''
        item.node.style.transform = ''
      }
    }, settleMs)
    return () => {
      window.clearTimeout(timer)
      for (const animation of animations) {
        try {
          animation.cancel()
        } catch {
          // Ignore already-finished animations.
        }
      }
    }
  }, [game.remaining])

  const mintLocal = (
    current: { guestCards: GuestCard[]; guestSerial: number },
    cardCode: string,
    rarity: GuestCard['rarity'],
    sourcePuzzleId: number | null,
  ) => {
    return mintGuestCard({ ...persistRef.current, ...current }, cardCode, rarity, sourcePuzzleId)
  }

  const clearSolveTimers = () => {
    for (const timer of solveTimersRef.current) window.clearTimeout(timer)
    solveTimersRef.current = []
    submitLockRef.current = false
    setSolveHop([])
    setGliding([])
    glideWordsRef.current = []
    setSwoopTitle(null)
    setCelebrating(false)
  }

  const queueSolveTimer = (fn: () => void, delay: number) => {
    const timer = window.setTimeout(fn, delay)
    solveTimersRef.current.push(timer)
  }

  const finishIfNeeded = async (next: GameState, options?: { deferResults?: boolean }) => {
    if (next.status === 'playing') return
    const key = `${mode}-${puzzle.id}-${today}-${next.status}`
    if (recordedRef.current === key) return
    recordedRef.current = key

    const won = next.status === 'won'
    const nextStats = rankedDaily ? recordDailyResult(stats, today, won) : stats
    if (rankedDaily) setStats(nextStats)
    const score = scorePuzzle({
      mistakes: next.mistakes,
      hintsUsed: next.hintsUsed,
      streak: nextStats.streak,
      won,
    })
    setLastScore(score)
    if (rankedDaily) {
      dailyScoreRef.current = score
      setDailyScoreDate(today)
    }
    setTotalScore((value) => value + score)
    setLevels((current) =>
      recordLevelResult(current, puzzle.id, won, next.mistakes, next.hintsUsed, starsForResult(won, next.mistakes), score),
    )
    const logItem = {
      puzzleId: puzzle.id,
      mode: rankedDaily ? 'daily' : 'archive',
      istDate: rankedDaily ? today : mode === 'archive' ? archiveDate : today,
      mistakes: next.mistakes,
      hintsUsed: next.hintsUsed,
      bankedHintsUsed: next.bankedHintsUsed ?? 0,
      won,
    } as const
    setGuestLog((current) => [...current, logItem])

    if (profile) {
      try {
        const result = await completePuzzleWithRetry(logItem)
        setUnsavedSolve(null)
        forgetUnsavedSolve(logItem)
        setProfile(result.profile)
        setHintsBalance(result.profile.hintsBalance)
        setTotalScore(result.profile.totalScore)
        setShareRank(rankedDaily ? result.dailyRank : result.allTimeRank)
        if (result.ranked === false) {
          setPracticeNote("Practice run — today's daily was already played on this device")
        } else {
          setPracticeNote('')
        }
        if (result.referralBonusAwarded) {
          setBonusToast(`+${result.referralBonusAwarded} Coins — invite bonus!`)
          window.setTimeout(() => setBonusToast(''), 2200)
        }
      } catch {
        // Keep local progress, but tell the player the save failed and offer a retry.
        setUnsavedSolve(logItem)
        rememberUnsavedSolve(logItem)
      }
    } else {
      if (rankedDaily) {
        void recordGuestDailyAttempt(today).catch(() => undefined)
      }
      if (won && next.mistakes === 0) setHintsBalance((value) => value + 1)
      if (won && puzzle.id <= 36) {
        let bag = { guestCards, guestSerial }
        const first = mintLocal(bag, puzzleCardCode(puzzle.id), rarityForWin(next.mistakes), puzzle.id)
        bag = { guestCards: first.state.guestCards, guestSerial: first.state.guestSerial }
        const wins = [...new Set([...completedWins, puzzle.id])]
        for (const code of goldCardsFromKeys(goldMilestonesForProgress({ completedPuzzleIds: wins, streak: nextStats.bestStreak }))) {
          const gold = mintLocal(bag, code, 'gold', null)
          bag = { guestCards: gold.state.guestCards, guestSerial: gold.state.guestSerial }
        }
        setGuestCards(bag.guestCards)
        setGuestSerial(bag.guestSerial)
      }
    }

    if (options?.deferResults) return
    setShowResults(true)
  }


  const sameSolve = (a: GuestCompletion, b: GuestCompletion) =>
    a.puzzleId === b.puzzleId && a.mode === b.mode && (a.mode === 'archive' || a.istDate === b.istDate)

  const rememberUnsavedSolve = (item: GuestCompletion) => {
    const next = [...unsavedQueueRef.current.filter((entry) => !sameSolve(entry, item)), item]
    unsavedQueueRef.current = next
    setUnsavedQueue(next)
  }

  const forgetUnsavedSolve = (item: GuestCompletion) => {
    const next = unsavedQueueRef.current.filter((entry) => !sameSolve(entry, item))
    if (next.length === unsavedQueueRef.current.length) return
    unsavedQueueRef.current = next
    setUnsavedQueue(next)
  }

  // After a reload, saves that failed earlier are still queued locally. Once the session
  // check succeeds, push them to the server so the player does not have to tap Retry.
  const syncUnsavedSolves = async () => {
    const pending = [...unsavedQueueRef.current]
    for (const item of pending) {
      if (!profileRef.current) return
      try {
        const result = await completePuzzleWithRetry(item)
        forgetUnsavedSolve(item)
        setUnsavedSolve((current) => (current && sameSolve(current, item) ? null : current))
        setProfile(result.profile)
        setHintsBalance(result.profile.hintsBalance)
        setTotalScore(result.profile.totalScore)
      } catch (error) {
        // Rejected outright (e.g. a daily from a previous day): drop it rather than retry forever.
        const status = error && typeof error === 'object' && 'status' in error ? Number((error as { status: number }).status) : 0
        if (status >= 400 && status < 500 && status !== 401 && status !== 429) forgetUnsavedSolve(item)
      }
    }
  }

  const retryUnsavedSolve = async () => {
    if (!unsavedSolve || saveRetrying) return
    setSaveRetrying(true)
    try {
      const result = await completePuzzleWithRetry(unsavedSolve)
      setUnsavedSolve(null)
      forgetUnsavedSolve(unsavedSolve)
      setProfile(result.profile)
      setHintsBalance(result.profile.hintsBalance)
      setTotalScore(result.profile.totalScore)
      setShareRank(unsavedSolve.mode === 'daily' ? result.dailyRank : result.allTimeRank)
    } catch {
      // Keep the notice so the player can try again.
    } finally {
      setSaveRetrying(false)
    }
  }

  const startDaily = () => {
    clearSolveTimers()
    setLifeOfferOpen(false)
    setHeldLoss(null)
    setHintShopOpen(false)
    setMode('daily')
    setTab('play')
    const saved = persistRef.current
    if (saved.dailyDate === today && saved.dailyGame && saved.dailyGame.puzzleId === dailyPuzzle.id) {
      const restored = normalizeGame(saved.dailyGame)
      setGame(restored)
      setShowResults(restored.status !== 'playing')
    } else {
      setGame(createGame(dailyPuzzle, `daily-${today}`))
      setShowResults(false)
    }
  }

  // Return to the puzzle already on the board (daily, starter level or past daily)
  // without restarting or switching it.
  const backToPuzzle = () => {
    setProfileMenuOpen(false)
    setTab('play')
  }

  const startLevel = (id: number) => {
    if (id < 1 || id > STARTER_LEVEL_COUNT) return
    const nextPuzzle = getPuzzleById(id)
    clearSolveTimers()
    setLifeOfferOpen(false)
    setHeldLoss(null)
    setHintShopOpen(false)
    setMode('level')
    setLevelId(id)
    setTab('play')
    setGame(createGame(nextPuzzle, `level-${id}-${Date.now()}`))
    setShowResults(false)
    recordedRef.current = null
  }

  const startPastDaily = (istDate: string) => {
    if (!pastDailyDates.includes(istDate)) return
    const nextPuzzle = getDailyPuzzleForDate(istDate)
    clearSolveTimers()
    setLifeOfferOpen(false)
    setHeldLoss(null)
    setHintShopOpen(false)
    setMode('archive')
    setArchiveDate(istDate)
    setLevelId(nextPuzzle.id)
    setTab('play')
    setGame(createGame(nextPuzzle, `archive-${istDate}`))
    setShowResults(false)
    recordedRef.current = null
  }

  const openLevelForPlayer = (id: number) => {
    if (!profile && !isGuestFreeLevel(id)) {
      openGuestGate(id)
      return
    }
    startLevel(id)
  }

  const openGuestGate = (puzzleId: number) => {
    pendingLevelRef.current = puzzleId
    setShowResults(false)
    setAuthGate(true)
    setAuthMode('register')
    setAuthError('')
    setAuthOpen(true)
  }

  const launchPendingLevel = () => {
    const id = pendingLevelRef.current
    if (id == null) return
    pendingLevelRef.current = null
    setAuthGate(false)
    if (id <= STARTER_LEVEL_COUNT) {
      startLevel(id)
      return
    }
    const pastDate = pastDailyDates.find((date) => getDailyPuzzleForDate(date).id === id)
    if (pastDate) startPastDaily(pastDate)
  }

  const onFirstPointer = () => {
    unlockAudio()
    if (!musicStartedRef.current) {
      musicStartedRef.current = true
      void syncBackgroundMusic(musicOn)
    }
  }

  useEffect(() => {
    saveMusicEnabled(musicOn)
    if (musicStartedRef.current) void syncBackgroundMusic(musicOn)
  }, [musicOn])

  useEffect(() => {
    saveSfxEnabled(!muted)
  }, [muted])

  useEffect(() => {
    if (tab !== 'invite' || !profile) return
    void fetchReferralSummary()
      .then((summary) => setReferralSummary({ friendsInvited: summary.friendsInvited, coinsEarned: summary.coinsEarned }))
      .catch(() => setReferralSummary({ friendsInvited: 0, coinsEarned: 0 }))
  }, [tab, profile])

  const onTile = (word: string) => {
    onFirstPointer()
    setGame((current) => {
      const next = toggleSelect(current, word)
      if (next !== current) playSelect(muted, next.selected.includes(word))
      return next
    })
  }

  const onSubmit = () => {
    onFirstPointer()
    if (submitLockRef.current || celebrating) return
    const next = submitGuess(puzzle, game)
    if (next.guesses.length > game.guesses.length) {
      const last = next.guesses[next.guesses.length - 1]
      if (last.correct) {
        const solvedTitle = next.solved[next.solved.length - 1]?.title ?? null
        const reduced = prefersReducedMotion()
        submitLockRef.current = true
        unlockAudio()
        playSolve(muted, game.solved.length + 1)
        const commitSolved = () => {
          for (const word of game.remaining) {
            const node = tileRefs.current.get(word)
            if (!node) continue
            node.getAnimations?.().forEach((animation) => animation.cancel())
            node.style.transition = ''
            node.style.transform = ''
          }
          // Start straight from the tiles' on-screen positions: no pop / gather pre-phase,
          // so the banner and the remaining tiles move in the same frame as Submit.
          prevRects.current = reduced
            ? new Map()
            : new Map(
                game.remaining.flatMap((word) => {
                  const node = tileRefs.current.get(word)
                  return node ? [[word, node.getBoundingClientRect()] as const] : []
                }),
              )
          const survivors = remainingAfterSolve(game.remaining, game.selected)
          glideWordsRef.current = survivors
          setSolveHop([])
          setGliding(reduced ? [] : survivors)
          setSwoopTitle(solvedTitle)
          setGame((current) => ({
            ...next,
            remaining: remainingAfterSolve(current.remaining, game.selected),
          }))
          queueSolveTimer(() => {
            setSwoopTitle(null)
            setGliding([])
            glideWordsRef.current = []
          }, reduced ? 0 : glideWindowMs(false) + 40)
          if (next.status === 'won') {
            playWin(muted)
            if (confettiRef.current) burstConfetti(confettiRef.current)
            void finishIfNeeded(next, { deferResults: true })
            setCelebrating(true)
            queueSolveTimer(() => {
              setCelebrating(false)
              setShowResults(true)
              submitLockRef.current = false
            }, WIN_RESULT_DELAY_MS)
          } else {
            queueSolveTimer(() => {
              submitLockRef.current = false
            }, reduced ? 0 : glideWindowMs(false))
          }
        }

        commitSolved()
        return
      }
      if (isOneAwayGuess(puzzle, last.words)) playOneAway(muted)
      else playWrong(muted)
    } else if (next.toast === 'Already guessed') {
      playWrong(muted)
    }
    if (next.status === 'lost' && (game.extraLivesUsed ?? 0) < MAX_EXTRA_LIVES) {
      setHeldLoss(next)
      setGame({
        ...game,
        mistakes: next.mistakes,
        guessed: next.guessed,
        guesses: next.guesses,
        selected: next.selected,
        shake: true,
        toast: next.toast,
        status: 'playing',
      })
      bumpFeedback()
      setLifeOfferOpen(true)
      setShopError('')
      return
    }
    setGame(next)
    bumpFeedback()
    void finishIfNeeded(next)
  }

  const endHeldPuzzle = () => {
    if (!heldLoss) return
    setLifeOfferOpen(false)
    setGame(heldLoss)
    void finishIfNeeded(heldLoss)
    setHeldLoss(null)
  }

  const buyExtraLife = async () => {
    setShopError('')
    if (!profile) {
      setAuthMode('register')
      setAuthOpen(true)
      return
    }
    try {
      const result = await spendCoins({
        item: 'extra_life',
        puzzleId: puzzle.id,
        mode: rankedDaily ? 'daily' : 'archive',
        istDate: rankedDaily ? today : mode === 'archive' ? archiveDate : today,
      })
      setProfile(result.profile)
      setHintsBalance(result.hintsBalance)
      setLifeOfferOpen(false)
      setHeldLoss(null)
      setGame((current) => ({
        ...current,
        mistakes: Math.max(0, current.mistakes - 1),
        extraLivesUsed: (current.extraLivesUsed ?? 0) + 1,
        status: 'playing',
        shake: false,
        toast: 'Extra life!',
      }))
    } catch (error) {
      setShopError(error instanceof Error ? error.message : 'Could not use coins')
    }
  }

  const revealPaidHint = (current: GameState, banked: boolean): GameState => {
    const next = applyHint(puzzle, current)
    if (next.hintsUsed <= current.hintsUsed) return next
    playHint(muted)
    if (banked) setHintsBalance((value) => Math.max(0, value - 1))
    return { ...next, bankedHintsUsed: (current.bankedHintsUsed ?? 0) + 1 }
  }

  const onHint = () => {
    onFirstPointer()
    if (game.status !== 'playing' || lifeOfferOpen || submitLockRef.current || hintBusyRef.current) return
    if (!canRevealHint(puzzle, game)) return
    const freeLeft = game.freeHintsLeft ?? 1
    if (freeLeft > 0) {
      setGame((current) => {
        if ((current.freeHintsLeft ?? 1) <= 0) return current
        const next = applyHint(puzzle, current)
        if (next.hintsUsed <= current.hintsUsed) return next
        playHint(muted)
        return { ...next, freeHintsLeft: 0 }
      })
      setHintNote(null)
      return
    }
    // Free hint already used on this puzzle: every extra hint costs 15 coins.
    if (!profile) {
      setHintNote({ text: 'Free hint used — sign in to get 30 free coins for extra hints.', tone: 'warn' })
      setAuthMode('register')
      setAuthOpen(true)
      return
    }
    if (profile.coins < EXTRA_HINT_COST) {
      setHintNote({
        text: `Free hint used — you need ${EXTRA_HINT_COST} coins for another hint (you have ${profile.coins}). Win Today's Daily to earn coins.`,
        tone: 'warn',
      })
      return
    }
    // Signed in with enough coins: spend 15 and reveal the extra hint straight away.
    hintBusyRef.current = true
    setHintBusy(true)
    void spendCoins({ item: 'extra_hint' })
      .then((result) => {
        setProfile(result.profile)
        // Server returns the balance after deducting 15 coins; show it immediately.
        // banked=true marks this extra hint as used so completion accounting stays balanced.
        setHintsBalance(result.hintsBalance)
        setGame((current) => revealPaidHint(current, true))
        setHintNote({ text: `Extra hint unlocked · ${EXTRA_HINT_COST} coins spent`, tone: 'info' })
      })
      .catch((error: unknown) => {
        setHintNote({ text: error instanceof Error ? error.message : 'Could not buy a hint', tone: 'warn' })
      })
      .finally(() => {
        hintBusyRef.current = false
        setHintBusy(false)
      })
  }

  const buyExtraHint = async () => {
    setShopError('')
    if (!profile) {
      setAuthMode('register')
      setAuthOpen(true)
      return
    }
    try {
      const result = await spendCoins({ item: 'extra_hint' })
      setProfile(result.profile)
      setHintsBalance(result.hintsBalance)
      setHintShopOpen(false)
    } catch (error) {
      setShopError(error instanceof Error ? error.message : 'Could not buy a hint')
    }
  }

  const requireInviteProfile = () => {
    if (profile) return profile
    setAuthMode('register')
    setAuthOpen(true)
    return null
  }

  const copyInviteLink = async () => {
    const current = requireInviteProfile()
    if (!current) return
    try {
      await navigator.clipboard.writeText(
        `Play Goa Connect with me — Group 16 Goan words into 4 hidden connections · New puzzle daily. We both get +50 coins 👉 ${inviteUrl(current.username)}`,
      )
      setInviteCopied(true)
      window.setTimeout(() => setInviteCopied(false), 1400)
    } catch {
      setInviteCopied(false)
    }
  }

  const shareInviteWhatsApp = () => {
    const current = requireInviteProfile()
    if (!current) return
    const url = inviteUrl(current.username)
    const text = `Play Goa Connect with me — Group 16 Goan words into 4 hidden connections · New puzzle daily. We both get +50 coins 👉 ${url}`
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
  }

  const shareInvite = async () => {
    shareInviteWhatsApp()
  }

  const buyStreakFreeze = async () => {
    setShopError('')
    if (!profile) {
      setAuthMode('register')
      setAuthOpen(true)
      return
    }
    try {
      const result = await spendCoins({ item: 'streak_freeze' })
      setProfile(result.profile)
    } catch (error) {
      setShopError(error instanceof Error ? error.message : 'Could not save your streak')
    }
  }

  const openProfileEdit = () => {
    if (!profile) return
    setEditAvatar((profile.avatarId as AvatarId) ?? 'crab')
    setEditUsername(profile.username)
    setEditBio(profileBio)
    setEditError('')
    setProfileEditOpen(true)
  }

  // Load the account's bio (and future showcase data) when the profile is open.
  const profileId = profile?.id ?? null
  useEffect(() => {
    if (!profileId || tab !== 'profile') return
    let cancelled = false
    setProfileDetailsStatus('loading')
    void fetchProfileDetails()
      .then(async (detailsData) => {
        if (cancelled) return
        let details = detailsData.details
        const legacy = cleanBio(readLegacyProfileBio(profileId)).slice(0, BIO_MAX)
        if (!details.bio && legacy && validateBio(legacy).ok) {
          try {
            details = (await updateProfileDetails({ bio: legacy })).details
          } catch {
            /* keep the account bio; the old local copy stays for a later try */
          }
        }
        if (details.bio || !legacy) clearLegacyProfileBio(profileId)
        if (cancelled) return
        setProfileDetailsState({ id: profileId, details })
        setSocialCounts({
          id: profileId,
          followersCount: detailsData.followersCount ?? 0,
          followingCount: detailsData.followingCount ?? 0,
        })
        setProfileDetailsStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setProfileDetailsStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [profileId, tab, socialRefreshKey])

  const saveProfileEdit = async () => {
    if (!profile) return
    const username = editUsername.trim().replace(/^@/, '').toLowerCase()
    if (!/^[a-z0-9_]{3,14}$/.test(username)) {
      setEditError('Pick a username of 3–14 lowercase characters (a-z, 0-9, _).')
      return
    }
    const checked = validateBio(editBio)
    if (!checked.ok) {
      setEditError(checked.error)
      return
    }
    setEditSaving(true)
    setEditError('')
    try {
      let next = profile
      if (editAvatar !== profile.avatarId) {
        next = (await updateAvatar(editAvatar)).profile
        markAvatarPicked(next.id)
        setAuthAvatar(editAvatar)
      }
      if (username !== profile.username.toLowerCase()) {
        next = (await updateUsername(username)).profile
      }
      setProfile(next)
      if (checked.bio !== profileBio || profileDetailsState?.id !== next.id) {
        const { details } = await updateProfileDetails({ bio: checked.bio })
        setProfileDetailsState({ id: next.id, details })
        clearLegacyProfileBio(next.id)
      }
      setProfileEditOpen(false)
    } catch (error) {
      setEditError(error instanceof Error ? error.message : 'Could not save your profile')
    } finally {
      setEditSaving(false)
    }
  }

  const pickAvatar = async (avatarId: AvatarId) => {
    setAuthAvatar(avatarId)
    if (!profile) return
    try {
      const result = await updateAvatar(avatarId)
      setProfile(result.profile)
      markAvatarPicked(result.profile.id)
    } catch (error) {
      setShopError(error instanceof Error ? error.message : 'Could not update avatar')
    }
  }

  const maybePromptAvatar = (next: Profile) => {
    if (!hasPickedAvatar(next.id)) setAvatarPromptOpen(true)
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

  const displayStats = rankedDaily && game.status !== 'playing' ? recordDailyResult(stats, today, game.status === 'won') : stats

  const shareRankValue = profile ? (rankedDaily ? (shareRank ?? profile.dailyRank) : (shareRank ?? profile.allTimeRank)) : null

  const shareText = buildShareText({
    puzzleNumber,
    theme: puzzle.name,
    guesses: game.guesses,
    streak: displayStats.streak,
    won: game.status === 'won',
    mistakes: game.mistakes,
    score: lastScore,
    username: profile?.username,
    rank: shareRankValue,
  })

  const shareCardCaption = buildShareCardCaption({
    mode: shareMode,
    puzzleNumber,
    mistakes: game.mistakes,
    won: game.status === 'won',
    username: profile?.username,
  })

  const shareResult = async () => {
    try {
      const blob = await renderShareCard({
        mode: shareMode,
        puzzleNumber,
        theme: puzzle.name,
        difficulty: puzzle.difficulty_grade,
        guesses: game.guesses,
        score: lastScore,
        streak: displayStats.streak,
        mistakes: game.mistakes,
        won: game.status === 'won',
        username: profile?.username,
        avatarId: profile?.avatarId,
        rank: shareRankValue,
      })
      const file = new File([blob], 'goashirts-goa-connect.png', { type: 'image/png' })
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: shareCardCaption })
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

  const pendingRef = () => {
    try {
      return localStorage.getItem(PENDING_REF_KEY)
    } catch {
      return null
    }
  }

  const applySignedInProfile = (next: Profile, referralBonusAwarded = 0) => {
    setProfile(next)
    setHintsBalance(next.hintsBalance)
    setTotalScore(next.totalScore)
    setShareRank(mode === 'daily' ? next.dailyRank : next.allTimeRank)
    try {
      localStorage.removeItem(PENDING_REF_KEY)
    } catch {
      // Ignore storage failures.
    }
    if (referralBonusAwarded) {
      setBonusToast(`+${referralBonusAwarded} Coins — invite bonus!`)
      window.setTimeout(() => setBonusToast(''), 2200)
    }
    setGoogleNeedsUsername(false)
    setGoogleCredential('')
    setAuthOpen(false)
    setAuthGate(false)
    launchPendingLevel()
  }

  const finishGoogle = async (credential: string, username?: string) => {
    setAuthError('')
    try {
      const result = await googleSignIn({
        credential,
        username,
        avatarId: authAvatar,
        ref: pendingRef(),
        guestProgress: guestLog,
      })
      if (result.needsUsername) {
        setGoogleCredential(credential)
        setGoogleNeedsUsername(true)
        setAuthForm((current) => ({
          ...current,
          email: result.email ?? current.email,
          username: result.suggestedUsername ?? current.username,
          displayName: result.displayName ?? current.displayName,
        }))
        return
      }
      if (!result.profile) throw new Error('Could not finish Google sign-in')
      if (username) markAvatarPicked(result.profile.id)
      applySignedInProfile(result.profile, result.referralBonusAwarded ?? 0)
      maybePromptAvatar(result.profile)
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not continue with Google')
    }
  }

  const finishGoogleRef = useRef(finishGoogle)
  useEffect(() => {
    finishGoogleRef.current = finishGoogle
  })

  useEffect(() => {
    if (!googleClientId) return
    const initialize = () => {
      window.google?.accounts.id.initialize({
        client_id: googleClientId,
        callback: (response) => {
          if (response.credential) void finishGoogleRef.current(response.credential)
        },
      })
    }
    if (window.google?.accounts.id) {
      initialize()
      return
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-gsi="1"]')
    if (existing) {
      existing.addEventListener('load', initialize)
      return () => existing.removeEventListener('load', initialize)
    }
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.dataset.gsi = '1'
    script.onload = initialize
    document.head.appendChild(script)
  }, [googleClientId])

  const submitAuth = async () => {
    if (authBusyRef.current) return
    authBusyRef.current = true
    setAuthBusy(true)
    setAuthError('')
    try {
      if (authMode === 'register') {
        let pendingRef: string | null = null
        try {
          pendingRef = localStorage.getItem(PENDING_REF_KEY)
        } catch {
          pendingRef = null
        }
        const result = await registerAccount({
          email: authForm.email,
          username: authForm.username,
          password: authForm.password,
          displayName: authForm.displayName || authForm.username,
          guestProgress: guestLog,
          avatarId: authAvatar,
          ref: pendingRef,
        })
        setProfile(result.profile)
        setHintsBalance(result.profile.hintsBalance)
        setTotalScore(result.profile.totalScore)
        setShareRank(mode === 'daily' ? result.profile.dailyRank : result.profile.allTimeRank)
        markAvatarPicked(result.profile.id)
        try {
          localStorage.removeItem(PENDING_REF_KEY)
        } catch {
          // Ignore storage failures.
        }
        if (result.referralBonusAwarded) {
          setBonusToast(`+${result.referralBonusAwarded} Coins — invite bonus!`)
          window.setTimeout(() => setBonusToast(''), 2200)
        }
      } else {
        const result = await loginAccount({ email: authForm.email, password: authForm.password, guestProgress: guestLog })
        setProfile(result.profile)
        setHintsBalance(result.profile.hintsBalance)
        setTotalScore(result.profile.totalScore)
        setShareRank(mode === 'daily' ? result.profile.dailyRank : result.profile.allTimeRank)
        maybePromptAvatar(result.profile)
      }
      setAuthOpen(false)
      setAuthGate(false)
      launchPendingLevel()
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not sign in')
    } finally {
      authBusyRef.current = false
      setAuthBusy(false)
    }
  }

  const nextPlay = nextPlayTarget({
    currentPuzzleId: puzzle.id,
    currentMode: mode,
    solvedIds: solvedPuzzleIds(levels),
    today,
  })
  const starterPuzzles = PUZZLES.filter((item) => item.id <= STARTER_LEVEL_COUNT)
  const starterSolved = starterPuzzles.filter((item) => levels[String(item.id)]?.completed).length
  const dailyRecord = levels[String(dailyPuzzle.id)]
  const dailyDone = Boolean(dailyRecord?.completed)
  const dismissRules = () => {
    markRulesSeen()
    setRulesOpen(false)
  }

  const openRules = () => {
    setScoringOpen(false)
    setRulesOpen(true)
  }

  const goNextPuzzle = () => {
    if (!profile) {
      const guestNext = guestNextPlay(mode, puzzle.id)
      if (guestNext.kind === 'starter') {
        startLevel(guestNext.puzzleId)
        return
      }
      const pendingId = nextPlay.kind === 'caught-up' ? 3 : nextPlay.puzzleId
      openGuestGate(pendingId)
      return
    }
    if (nextPlay.kind === 'caught-up') {
      setBonusToast(CAUGHT_UP_MESSAGE)
      window.setTimeout(() => setBonusToast(''), 2200)
      return
    }
    if (nextPlay.kind === 'past') {
      startPastDaily(nextPlay.istDate)
      return
    }
    startLevel(nextPlay.puzzleId)
  }

  const playerName = profile ? `@${profile.username}` : '@guest'
  const profileDetails = profile && profileDetailsState?.id === profile.id ? profileDetailsState.details : null
  const profileBio = profileDetails?.bio ?? ''

  return (
    <div
      className={`app-shell${dusk ? ' dusk' : ' day'}`}
      onPointerDown={onFirstPointer}
    >
      <canvas ref={confettiRef} className="confetti" />
      <main className="app">
        <header className="topbar">
          <div className="header">
            <div className="header-brand">
              <a className="platform-brand" href="https://goashirts.com" target="_blank" rel="noreferrer" aria-label="goashirts games">
                <img src="/logos/goashirts-games.png?v=1" alt="" />
                <span>goashirts games</span>
              </a>
            </div>
            <div className="header-actions">
              {profile && (
                <button
                  className="coins-pill"
                  type="button"
                  aria-label={`${profile.coins} coins. See what coins are for`}
                  aria-haspopup="dialog"
                  aria-expanded={coinsOpen}
                  onClick={() => {
                    setAudioMenuOpen(false)
                    setProfileMenuOpen(false)
                    setCoinsOpen(true)
                  }}
                >
                  <CoinIcon size={14} />
                  <span>{profile.coins}</span>
                </button>
              )}
              <div className="header-utility-group">
                {tab === 'play' && (
                  <button className="rules-btn" type="button" onClick={openRules}>
                    Rules
                  </button>
                )}
                <div className="audio-menu">
                  <button
                    className="icon-btn sound-toggle-btn"
                    type="button"
                    aria-label="Music and sound settings"
                    aria-expanded={audioMenuOpen}
                    onClick={() => setAudioMenuOpen((value) => !value)}
                  >
                    <SpeakerIcon muted={muted && !musicOn} />
                  </button>
                {audioMenuOpen && (
                  <div className="audio-popover" role="dialog" aria-label="Audio settings">
                    <button type="button" onClick={() => setMusicOn((value) => !value)}>
                      <span>Music</span>
                      <b>{musicOn ? 'On' : 'Off'}</b>
                    </button>
                    <button type="button" onClick={() => setMuted((value) => !value)}>
                      <span>Sound Effects</span>
                      <b>{muted ? 'Off' : 'On'}</b>
                    </button>
                  </div>
                )}
                </div>
              </div>
              {!profile && (
                <button className="account-btn header-signin" type="button" onClick={() => setAuthOpen(true)}>
                  Sign in
                </button>
              )}
              {profile && (
                <div className="profile-menu" ref={profileMenuRef}>
                  <button
                    className="avatar-btn"
                    type="button"
                    aria-label={`Account menu for @${profile.username}`}
                    aria-haspopup="menu"
                    aria-expanded={profileMenuOpen}
                    onClick={() => {
                      setAudioMenuOpen(false)
                      setProfileMenuOpen((value) => { setChatSoon(false); return !value })
                    }}
                  >
                    <GoaAvatar avatarId={profile.avatarId} size={32} />
                  </button>
                  {profileMenuOpen && (
                    <div className="profile-dropdown" role="menu" aria-label="Account">
                      <p className="profile-dropdown-name">@{profile.username}</p>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false)
                          setTab('profile')
                        }}
                      >
                        Profile
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="profile-dropdown-chat"
                        aria-expanded={chatSoon}
                        onClick={() => setChatSoon((value) => !value)}
                      >
                        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 12a8 8 0 0 1-8 8H8l-4 3v-4.5A8 8 0 1 1 21 12z" />
                        </svg>
                        <span>Chat</span>
                      </button>
                      {chatSoon && (
                        <p className="profile-dropdown-soon" role="status">
                          Game chat is coming soon
                        </p>
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        className="profile-dropdown-signout"
                        onClick={() => {
                          setProfileMenuOpen(false)
                          void logoutAccount().then(() => {
                            setProfile(null)
                            setShareRank(null)
                            setTab((current) => (current === 'profile' ? 'play' : current))
                          })
                        }}
                      >
                        Sign out
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {tab === 'play' && (
          <>
            <section className="meta">
              <div className="meta-row meta-row-top">
                <div className="meta-brand">
                  <img className="meta-logo" src="/logos/goa-grid.png?v=1" alt="" />
                  <div className="meta-title-line">
                    <span className="meta-game-name">Goa Connect</span>
                    <GradePill grade={puzzle.difficulty_grade} />
                  </div>
                </div>
                <button className="levels-link" type="button" onClick={() => setTab('levels')} aria-label="All Puzzles">
                  All Puzzles
                  <svg className="levels-chevron" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M4.5 2.5 8 6l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
              </div>

            {unsavedSolve && !(showResults && game.status !== 'playing' && !lifeOfferOpen) && (
              <div className="save-retry-note" role="status">
                <span>Couldn’t save this score. Your progress is still on this phone.</span>
                <button type="button" className="save-retry-btn" disabled={saveRetrying} onClick={() => void retryUnsavedSolve()}>
                  {saveRetrying ? 'Saving…' : 'Retry'}
                </button>
              </div>
            )}
              <div className="meta-subline meta-subline-full">
                <span className="meta-puzzle-no">{mode === 'level' ? `Starter #${levelId}` : `Daily #${puzzleNumber}`}</span>
                <span className="meta-sub-sep" aria-hidden="true">·</span>
                <span className="meta-theme-text"><span className="meta-theme-label">Theme:</span> <span className="meta-theme-name">{puzzle.name}</span></span>
              </div>
            </section>

            <div className="board-shell">
            <div className="toast-layer" data-near-miss={game.toast === 'One away!' ? 'true' : undefined} aria-live="polite">
              {game.toast && <div className="toast" key={game.toast}>{game.toast}</div>}
              {copied && <div className="toast">Copied!</div>}
              {inviteCopied && <div className="toast">Invite link copied!</div>}
              {bonusToast && <div className="toast">{bonusToast}</div>}
            </div>
            <section className="board">
              {(game.status === 'playing' || celebrating) && (
                <p className="board-prompt">Group 4 connected Goa words</p>
              )}
              {game.solved.length > 0 && (
                <div className="banners">
                  {game.solved.map((category) => (
                    <article
                      key={category.title}
                      className={`banner tier-${category.difficulty}${swoopTitle === category.title ? ' swoop' : ''}`}
                    >
                      <h2>{category.title}</h2>
                      <p>{category.words.join(' · ')}</p>
                    </article>
                  ))}
                </div>
              )}

              {celebrating && (
                <div className="win-cheer" role="status">
                  {resultTitle(game.mistakes, true)} 🎉
                </div>
              )}

              {game.hintTitle && game.status === 'playing' && <div className="hint-strip">Hint: {game.hintTitle}</div>}
              {game.status === 'playing' && (game.freeHintsLeft ?? 1) <= 0 && (hintNote || (game.hintsUsed > 0 && canRevealHint(puzzle, game))) && (
                <div className={`hint-used-note${hintNote?.tone === 'warn' ? ' is-warn' : ''}`} role="status">
                  {hintNote
                    ? hintNote.text
                    : `Free hint used · Next hint costs ${EXTRA_HINT_COST} coins`}
                </div>
              )}

              {game.remaining.length > 0 && (
                <div className={`grid${game.shake ? ' shake' : ''}`} data-rows={Math.ceil(game.remaining.length / 4)}>
                  {game.remaining.map((word) => {
                    const selected = game.selected.includes(word)
                    const hinted = game.hintWords.includes(word)
                    const glidingTile = gliding.includes(word)
                    return (
                      <button
                        key={word}
                        ref={(node) => {
                          if (node) tileRefs.current.set(word, node)
                          else tileRefs.current.delete(word)
                        }}
                        type="button"
                        data-word={word}
                        className={`tile ${tileClass(word)}${selected ? ' selected' : ''}${hinted ? ' hinted' : ''}${glidingTile ? ' gliding' : ''}`}
                        onClick={() => onTile(word)}
                        disabled={solveHop.length > 0 || gliding.length > 0 || celebrating}
                      >
                        <FitTileText word={word} />
                      </button>
                    )
                  })}
                </div>
              )}
            </section>

            <div className="mistakes-strip">
              <div className="mistakes">
                <span
                  key={mistakeFx ? `mistakes-label-${mistakeFx.tick}` : 'mistakes-label'}
                  className={`mistakes-label${mistakeFx ? ' hit' : ''}`}
                >
                  Mistakes left <span className="mistakes-sep" aria-hidden="true">·</span>{' '}
                  <b className="mistakes-count">{remainingMistakes}</b>
                </span>
                <div className="shells" role="img" aria-label={`${remainingMistakes} mistakes remaining`}>
                  {Array.from({ length: MAX_MISTAKES }, (_, index) => {
                    const spent = index >= remainingMistakes
                    const justLost = spent && mistakeFx !== null && index === mistakeFx.lostIndex
                    return (
                      <span
                        key={justLost ? `lost-${index}-${mistakeFx.tick}` : `dot-${index}`}
                        className={`shell${spent ? ' spent' : ''}${justLost ? ' just-lost' : ''}`}
                        aria-hidden="true"
                      />
                    )
                  })}
                </div>
              </div>
            </div>

            {game.status === 'playing' ? (
              <div className="actions">
                <button
                  className="action-btn action-shuffle"
                  type="button"
                  onClick={onShuffle}
                  disabled={solveHop.length > 0 || gliding.length > 0 || celebrating}
                >
                  <ShuffleIcon />
                  <span>Shuffle</span>
                </button>
                <button
                  className="action-btn action-deselect"
                  type="button"
                  onClick={() => setGame((current) => deselectAll(current))}
                  disabled={game.selected.length === 0 || solveHop.length > 0 || gliding.length > 0 || celebrating}
                >
                  <DeselectIcon />
                  <span>Deselect</span>
                </button>
                {(() => {
                  const freeLeft = game.freeHintsLeft ?? 1
                  const moreHints = canRevealHint(puzzle, game)
                  const hintMode = !moreHints ? 'none' : freeLeft > 0 ? 'free' : 'coin'
                  const label =
                    hintMode === 'none'
                      ? 'No hints left'
                      : hintMode === 'free'
                        ? 'Free hint available on this puzzle'
                        : `Extra hint costs ${EXTRA_HINT_COST} coins`
                  return (
                    <button
                      className={`action-btn action-hint${hintMode === 'free' ? ' is-free' : ''}${hintMode === 'coin' ? ' is-coin' : ''}`}
                      type="button"
                      onClick={onHint}
                      aria-label={label}
                      title={label}
                      disabled={
                        hintMode === 'none' ||
                        hintBusy ||
                        lifeOfferOpen ||
                        celebrating ||
                        solveHop.length > 0 ||
                        gliding.length > 0
                      }
                    >
                      <HintIcon />
                      {hintMode === 'free' && <span>Hint · 1 free</span>}
                      {hintMode === 'coin' && (
                        <span className="hint-coin-label">
                          Hint · {EXTRA_HINT_COST}
                          <CoinIcon size={12} />
                        </span>
                      )}
                      {hintMode === 'none' && <span>No hints left</span>}
                    </button>
                  )
                })()}
                <button
                  className="action-btn submit"
                  type="button"
                  onClick={onSubmit}
                  disabled={game.selected.length !== 4 || lifeOfferOpen || celebrating || solveHop.length > 0 || gliding.length > 0}
                >
                  <span>Submit</span>
                </button>
              </div>
            ) : (
              <div className="actions post-game">
                <button className="post-view-btn" type="button" onClick={() => setShowResults(true)}>
                  View Result
                </button>
                <button className="post-next-btn" type="button" onClick={goNextPuzzle}>
                  {nextPlay.kind === 'caught-up' && profile ? 'Next Daily at midnight IST' : profile || guestCanAdvance(mode, puzzle.id) ? 'Next Puzzle →' : 'Sign in free for Next Puzzle →'}
                </button>
              </div>
            )}
            </div>
          </>
        )}

        {tab === 'levels' && (
          <section className="panel levels-panel" ref={levelsPanelRef}>
            <div className="panel-head">
              <h2>All Puzzles</h2>
              <button className="back-to-puzzle-btn" type="button" onClick={backToPuzzle}>
                <BackArrowIcon />
                <span>Back to Puzzle</span>
              </button>
            </div>
            <div className="levels-subhead">
              <span className="solved-count">{starterSolved} / {STARTER_LEVEL_COUNT} Starter</span>
            </div>

            <button className={`daily-hero${dailyDone ? ' is-done' : ''}`} type="button" onClick={startDaily}>
                  <div className="daily-hero-body">
                    <div className="daily-hero-top">
                      <span className="daily-hero-pill">★ TODAY&apos;S DAILY</span>
                      <GradePill grade={dailyPuzzle.difficulty_grade} />
                    </div>
                    <strong className="daily-hero-title">Daily #{dailyNumber} · {dailyPuzzle.name}</strong>
                    <span className="daily-hero-sub">
                      {dailyDone && dailyRecord
                        ? `${dailyRecord.won ? 'Solved' : 'Finished'} · ${starsLabel(dailyRecord.stars)} · ${countLabel(dailyRecord.mistakes, 'mistake')} · ${dailyRecord.score} pts`
                        : 'Daily Leaderboard · Streak · Coins'}
                    </span>
                  </div>
                  <span className="daily-hero-go">
                    {dailyDone ? 'View' : 'Play'}
                    <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M4.5 2.5 8 6l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </span>
            </button>

            <div className="puzzle-tabs" role="tablist" aria-label="Puzzle lists">
              <button
                type="button"
                role="tab"
                id="puzzle-tab-starter"
                aria-selected={puzzleListTab === 'starter'}
                aria-controls="puzzle-list-panel"
                className={puzzleListTab === 'starter' ? 'active' : ''}
                onClick={() => setPuzzleListTab('starter')}
              >
                Starter Pack <span className="puzzle-tab-count">{STARTER_LEVEL_COUNT}</span>
              </button>
              <button
                type="button"
                role="tab"
                id="puzzle-tab-past"
                aria-selected={puzzleListTab === 'past'}
                aria-controls="puzzle-list-panel"
                className={puzzleListTab === 'past' ? 'active' : ''}
                onClick={() => setPuzzleListTab('past')}
              >
                Past Dailies <span className="puzzle-tab-count">{pastDailyDates.length}</span>
              </button>
            </div>

            <div
              className="puzzle-list-panel"
              id="puzzle-list-panel"
              role="tabpanel"
              aria-labelledby={puzzleListTab === 'starter' ? 'puzzle-tab-starter' : 'puzzle-tab-past'}
            >
              {puzzleListTab === 'past' ? (
                pastDailyDates.length > 0 ? (
                  <div className="level-list puzzle-rows">
                    {[...pastDailyDates].reverse().map((date) => {
                      const item = getDailyPuzzleForDate(date)
                      const number = getDailyPuzzleNumberForDate(date)
                      const record = levels[String(item.id)]
                      const done = Boolean(record?.completed)
                      const locked = !profile && !done
                      return (
                        <button
                          key={date}
                          className={`level-card puzzle-row${done ? ' is-done' : ''}${locked ? ' is-locked' : ''}`}
                          type="button"
                          onClick={() => {
                            if (!profile) {
                              openGuestGate(item.id)
                              return
                            }
                            startPastDaily(date)
                          }}
                        >
                          <span className="puzzle-num" aria-hidden="true">{done ? '✓' : `#${number}`}</span>
                          <div className="puzzle-row-main">
                            <strong>Daily #{number} · {item.name}</strong>
                            <span>
                              {done && record
                                ? `${starsLabel(record.stars)} · ${countLabel(record.mistakes, 'mistake')} · ${record.score} pts`
                                : locked
                                  ? '🔒 Sign in to unlock'
                                  : formatPastDailyDate(date)}
                            </span>
                          </div>
                          <div className="level-side">
                            <GradePill grade={item.difficulty_grade} />
                          </div>
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <p className="puzzle-empty">Past Dailies appear here from tomorrow.</p>
                )
              ) : (
                <div className="level-list puzzle-rows">
                  {starterPuzzles.map((item) => {
                    const record = levels[String(item.id)]
                    const done = Boolean(record?.completed)
                    const locked = !profile && !isGuestFreeLevel(item.id)
                    return (
                      <button
                        key={item.id}
                        className={`level-card puzzle-row${done ? ' is-done' : ''}${locked ? ' is-locked' : ''}`}
                        type="button"
                        onClick={() => openLevelForPlayer(item.id)}
                        aria-label={locked ? `Starter #${item.id}. ${item.name}. Locked, sign in to play` : undefined}
                      >
                        <span className="puzzle-num" aria-hidden="true">{done ? '✓' : item.id}</span>
                        <div className="puzzle-row-main">
                          <strong>Starter #{item.id} · {item.name}</strong>
                          <span>
                            {done && record
                              ? `${countLabel(record.mistakes, 'mistake')} · ${record.score} pts`
                              : locked
                                ? '🔒 Sign in to unlock'
                                : !profile
                                  ? 'Free'
                                  : 'Ready to play'}
                          </span>
                        </div>
                        <div className="level-side puzzle-row-side">
                          <GradePill grade={item.difficulty_grade} />
                          <span className={`badge puzzle-stars${done ? ' earned' : ''}`}>{record ? starsLabel(record.stars) : '☆☆☆'}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {tab === 'ranks' && (
          <LeaderboardPanel
            scope={rankScope}
            onScopeChange={setRankScope}
            data={ranks}
            loading={ranksLoading}
            isSignedIn={Boolean(profile)}
            allTimeRank={profile?.allTimeRank ?? null}
            allTimeScore={profile?.totalScore ?? null}
            onOpenProfile={(username) => setViewingPlayer(username)}
            onSignInRequest={() => {
              setAuthMode('register')
              setAuthOpen(true)
            }}
            onFollowChanged={() => setSocialRefreshKey((n) => n + 1)}
          />
        )}

        {tab === 'invite' && (
          <section className="panel invite-panel">
            <div className="invite-hero">
              <p className="invite-kicker">Invite reward</p>
              <h2>Invite friends, get {REFERRAL_COINS} coins</h2>
              <p>When a friend joins with your link and finishes their first puzzle, you both get {REFERRAL_COINS} coins.</p>
            </div>
            {profile ? (
              <>
                <div className="invite-summary">
                  <div><b>{referralSummary.friendsInvited}</b><span>Friends invited</span></div>
                  <div><b>{referralSummary.coinsEarned}</b><span>Coins earned</span></div>
                </div>
                <div className="invite-actions">
                  <p className="invite-link">{inviteUrl(profile.username)}</p>
                  <button className="primary-btn" type="button" onClick={() => shareInviteWhatsApp()}>
                    Share on WhatsApp
                  </button>
                  <button className="secondary-btn" type="button" onClick={() => void copyInviteLink()}>
                    {inviteCopied ? 'Link copied!' : 'Copy link'}
                  </button>
                </div>
              </>
            ) : (
              <button
                className="primary-btn"
                type="button"
                onClick={() => {
                  setAuthMode('register')
                  setAuthOpen(true)
                }}
              >
                Sign In / Claim Username
              </button>
            )}
            <div className="coin-uses-card">
              <h3>What coins are for</h3>
              <CoinUsesList />
            </div>
          </section>
        )}

        {tab === 'games' && (
          <section className="panel games-hub">
            <article className="game-card live">
              <div className="game-card-head">
                <img className="game-logo" src="/logos/goa-grid.png?v=1" alt="" />
                <div>
                  <div className="game-card-kicker">Play Now</div>
                  <h3>Goa Connect</h3>
                </div>
              </div>
              <p className="game-card-sub">Group 16 Goan words into 4 hidden connections</p>
              <p>{dailyPuzzle.name}</p>
              <div className="game-card-meta">
                <GradePill grade={dailyPuzzle.difficulty_grade} />
                <span>{starterSolved} / {STARTER_LEVEL_COUNT}</span>
              </div>
              <button className="primary-btn" type="button" onClick={startDaily}>
                Play Now
              </button>
            </article>

            <article className="game-card soon mystery-card" aria-disabled="true">
              <div className="game-card-head">
                <span className="mystery-logo" aria-hidden="true">?</span>
                <div>
                  <div className="soon-badge">Coming Soon</div>
                  <h3>More Games</h3>
                </div>
              </div>
              <p>New games are in the works.</p>
            </article>

            <article className="install-card">
              <h3>Install on Home Screen</h3>
              <p>iPhone: tap Share, then Add to Home Screen. Android: open the browser menu and tap Install app. One tap later opens today’s puzzle.</p>
            </article>
          </section>
        )}

        {tab === 'profile' && (
          <section className="panel profile-panel">
            <div className="profile-head">
              <div className="profile-head-row">
                <h2>Profile</h2>
                <button className="back-to-puzzle-btn" type="button" onClick={backToPuzzle}>
                  <BackArrowIcon />
                  <span>Back to Puzzle</span>
                </button>
              </div>
              {profile && (
                <button className="profile-edit-btn" type="button" onClick={openProfileEdit}>
                  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                  </svg>
                  Edit profile
                </button>
              )}
              {!profile && <p>You're playing as a guest. Sign in to save your score, streak and coins.</p>}
            </div>
            {/* 1. Identity: avatar, name, bio. Frames and titles can sit here later. */}
            <div className="profile-section profile-identity-card">
              <div className="profile-identity">
                <GoaAvatar avatarId={profile?.avatarId ?? authAvatar} size={64} />
                <div className="profile-identity-text">
                  <strong>{playerName}</strong>
                  {profile ? (
                    <div className="profile-identity-meta">
                      <span className="coins-pill">
                        <CoinIcon size={14} />
                        {profile.coins} Coins
                      </span>
                      <div className="profile-social-counts">
                        <button
                          type="button"
                          className="social-count-btn"
                          onClick={() => setFollowListState({ username: profile.username, tab: 'followers' })}
                        >
                          <strong>{socialCounts?.id === profile.id ? socialCounts.followersCount : 0}</strong> Followers
                        </button>
                        <span className="social-count-sep" aria-hidden="true">·</span>
                        <button
                          type="button"
                          className="social-count-btn"
                          onClick={() => setFollowListState({ username: profile.username, tab: 'following' })}
                        >
                          <strong>{socialCounts?.id === profile.id ? socialCounts.followingCount : 0}</strong> Following
                        </button>
                      </div>
                    </div>
                  ) : (
                    <span className="profile-guest-tag">Guest</span>
                  )}
                </div>
              </div>
              {profile ? (
                profileBio ? (
                  <button type="button" className="profile-bio" onClick={openProfileEdit}>
                    {profileBio}
                  </button>
                ) : profileDetailsStatus === 'ready' || profileDetailsStatus === 'error' ? (
                  <button type="button" className="profile-bio empty" onClick={openProfileEdit}>
                    Add a short bio — your village, favourite beach or how you play.
                  </button>
                ) : null
              ) : (
                <p className="profile-bio guest">Create a free account to pick your avatar, choose a username and add a bio.</p>
              )}
            </div>

            {/* 2. Stats */}
            <section className="profile-section profile-stats" aria-label="Your stats">
              <div className="stats-row">
                <div className="stat"><b>{totalScore}</b><span>Total Score</span></div>
                <div className="stat"><b>{stats.streak}</b><span>Daily Streak</span></div>
                <div className="stat"><b>{solvedCount}</b><span>Solved</span></div>
              </div>
            </section>

            {/* 3. Actions */}
            <section className="profile-section profile-actions" aria-label="Profile actions">
              <div className="hub-actions">
                {!profile && (
                  <button
                    className="primary-btn profile-signin-btn"
                    type="button"
                    onClick={() => {
                      setAuthMode('register')
                      setAuthOpen(true)
                    }}
                  >
                    Sign In / Create Account
                  </button>
                )}
                <button className={profile ? 'primary-btn' : 'secondary-btn'} type="button" onClick={() => setTab('invite')}>
                  Invite (+50 Coins)
                </button>
                <button className="ghost-btn" type="button" onClick={() => void buyStreakFreeze()}>
                  Save your streak · {STREAK_FREEZE_COST} Coins
                </button>
                {profile && <p className="freeze-count">Streak saves: {profile.streakFreezes}</p>}
                {profile && (
                  <button
                    className="ghost-btn signout-btn"
                    type="button"
                    onClick={() =>
                      void logoutAccount().then(() => {
                        setProfile(null)
                        setShareRank(null)
                        setTab('play')
                      })
                    }
                  >
                    Sign out
                  </button>
                )}
                {shopError && <p className="auth-error">{shopError}</p>}
              </div>
            </section>
          </section>
        )}

        <nav className="tabbar">
          {([
            ['play', 'Play'],
            ['ranks', 'Leaderboard'],
            ['invite', 'Invite'],
            ['games', 'Games'],
          ] as const).map(([id, label]) => {
            const playAway = id === 'play' && tab !== 'play'
            return (
              <button
                key={id}
                className={`${tab === id ? 'active' : ''}${playAway ? ' play-return' : ''}${playAway && game.status === 'playing' ? ' has-progress' : ''}`.trim()}
                type="button"
                aria-label={playAway ? 'Play — back to your puzzle' : undefined}
                onClick={() => (id === 'play' ? (tab === 'play' ? startDaily() : backToPuzzle()) : setTab(id))}
              >
                {playAway && (
                  <svg className="play-return-ico" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
                    <path d="M7.5 2.5 4 6l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
                <span>{label}</span>
                {playAway && game.status === 'playing' && <span className="play-return-dot" aria-hidden="true" />}
              </button>
            )
          })}
        </nav>

        {tab !== 'play' && (
          <div className="toast-layer toast-layer-app" aria-live="polite">
            {copied && <div className="toast">Copied!</div>}
            {inviteCopied && <div className="toast">Invite link copied!</div>}
            {bonusToast && <div className="toast">{bonusToast}</div>}
          </div>
        )}
      </main>

      {coinsOpen && profile && (
        <div className="overlay coins-overlay" onClick={() => setCoinsOpen(false)}>
          <div
            className="modal coins-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="coins-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="profile-edit-head">
              <span className="social-sheet-kicker">Your coins</span>
              <button
                className="profile-edit-close"
                type="button"
                aria-label="Close coins"
                autoFocus
                onClick={() => setCoinsOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="coins-balance">
              <CoinIcon size={18} />
              <b id="coins-modal-title">{profile.coins}</b>
              <span>coins</span>
            </div>
            <div className="coin-uses-card coins-modal-uses">
              <h3>What coins are for</h3>
              <CoinUsesList />
            </div>
            <div className="coins-earn">
              <b>How to earn</b>
              <ul>
                <li><span>Daily win</span><em>+{DAILY_WIN_COINS}</em></li>
                <li><span>Perfect daily</span><em>+{PERFECT_DAILY_COINS}</em></li>
                <li><span>Invite a friend</span><em>+{REFERRAL_COINS}</em></li>
              </ul>
            </div>
            {tab !== 'invite' && (
              <button
                className="primary-btn coins-invite-btn"
                type="button"
                onClick={() => {
                  setCoinsOpen(false)
                  setTab('invite')
                }}
              >
                Invite friends
              </button>
            )}
          </div>
        </div>
      )}

      {rulesOpen && (
        <div className="overlay rules-overlay" onClick={dismissRules}>
          <div
            className="modal rules-modal rules-modal-compact"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rules-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="rules-head">
              <h2 id="rules-title">How to Play</h2>
              <button className="rules-close" type="button" aria-label="Close rules" onClick={dismissRules}>
                ×
              </button>
            </div>
            <div className="rules-body">
              <div className="rules-demo" aria-label="Example: 4 Goa words form a group called Goan Food">
                <div className="rules-demo-tiles">
                  <span>SOLKADI</span>
                  <span>FISH THALI</span>
                  <span>POEE</span>
                  <span>KHATKHATE</span>
                </div>
                <div className="rules-demo-arrow" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                    <path d="M8 2.5v10M4.5 9.5 8 13l3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div className="rules-demo-bar">
                  <strong>GOAN FOOD</strong>
                  <span>SOLKADI · FISH THALI · POEE · KHATKHATE</span>
                </div>
              </div>
              <ul className="rules-compact-list">
                <li><strong>Pick 4 connected Goa words</strong> and tap <strong>Submit</strong>.</li>
                <li><strong>4 mistakes max</strong> — <strong>“One away!”</strong> means 3 of 4 match.</li>
                <li><strong>Solve Today’s Daily</strong> to build your streak and earn Coins.</li>
              </ul>
              <div className="rules-scoring-compact">
                <button
                  className="rules-scoring-link"
                  type="button"
                  aria-expanded={scoringOpen}
                  aria-controls="rules-scoring-body"
                  onClick={() => setScoringOpen((open) => !open)}
                >
                  <span>{scoringOpen ? 'Hide scoring' : 'How scoring works'}</span>
                  <span aria-hidden="true">{scoringOpen ? '▴' : '▾'}</span>
                </button>
                {scoringOpen && (
                  <div className="rules-scoring-grid" id="rules-scoring-body">
                    <span>Start <b>400</b></span>
                    <span>No mistakes <b>+220</b></span>
                    <span>Mistake <b>−45</b></span>
                    <span>Hint <b>−20</b></span>
                    <span>Streak <b>up to 1.7×</b></span>
                  </div>
                )}
              </div>
            </div>
            <div className="rules-actions">
              <button className="rules-next" type="button" onClick={dismissRules}>
                Let’s Play
              </button>
            </div>
          </div>
        </div>
      )}

      {viewingPlayer && (
        <PlayerProfileSheet
          username={viewingPlayer}
          isSignedIn={Boolean(profile)}
          onClose={() => setViewingPlayer(null)}
          onOpenFollowList={(targetUsername, initialTab) => {
            setViewingPlayer(null)
            setFollowListState({ username: targetUsername, tab: initialTab })
          }}
          onSignInRequest={() => {
            setViewingPlayer(null)
            setAuthMode('register')
            setAuthOpen(true)
          }}
          onFollowChanged={() => setSocialRefreshKey((n) => n + 1)}
        />
      )}

      {followListState && (
        <FollowListSheet
          username={followListState.username}
          initialTab={followListState.tab}
          isSignedIn={Boolean(profile)}
          onClose={() => setFollowListState(null)}
          onOpenProfile={(targetUsername) => {
            setFollowListState(null)
            setViewingPlayer(targetUsername)
          }}
          onSignInRequest={() => {
            setFollowListState(null)
            setAuthMode('register')
            setAuthOpen(true)
          }}
          onFollowChanged={() => setSocialRefreshKey((n) => n + 1)}
        />
      )}

      {profileEditOpen && profile && (
        <div className="overlay" onClick={() => { if (!editSaving) setProfileEditOpen(false) }}>
          <div
            className="modal profile-edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-edit-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="profile-edit-head">
              <h2 id="profile-edit-title">Edit profile</h2>
              <button className="profile-edit-close" type="button" aria-label="Close" onClick={() => setProfileEditOpen(false)}>
                ×
              </button>
            </div>
            <p className="profile-edit-label" id="profile-edit-avatar-label">Profile picture</p>
            <div className="avatar-picker named" role="listbox" aria-labelledby="profile-edit-avatar-label">
              {AVATARS.map((avatar) => (
                <button
                  key={avatar.id}
                  type="button"
                  role="option"
                  aria-selected={editAvatar === avatar.id}
                  className={`avatar-choice${editAvatar === avatar.id ? ' active' : ''}`}
                  aria-label={avatar.label}
                  onClick={() => setEditAvatar(avatar.id)}
                >
                  <GoaAvatar avatarId={avatar.id} size={44} title={avatar.label} />
                  <span>{avatar.label}</span>
                </button>
              ))}
            </div>
            <label className="profile-field">
              <span>Username</span>
              <span className="profile-username-input">
                <span aria-hidden="true">@</span>
                <input
                  value={editUsername}
                  name="username"
                  autoComplete="username"
                  maxLength={15}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  onChange={(event) => {
                    setEditUsername(event.target.value.replace(/^\s*@+/, '').toLowerCase())
                    setEditError('')
                  }}
                />
              </span>
              <small>3–14 characters: a–z, 0–9, _</small>
            </label>
            <label className="profile-field">
              <span className="profile-field-row">
                <span>Bio</span>
                <small>{editBio.length}/{BIO_MAX}</small>
              </span>
              <textarea
                value={editBio}
                maxLength={BIO_MAX}
                rows={2}
                placeholder="Your village, favourite beach or how you play"
                onChange={(event) => setEditBio(event.target.value)}
              />
            </label>
            {editError && <p className="auth-error profile-edit-error" role="alert">{editError}</p>}
            <div className="profile-edit-actions">
              <button className="secondary-btn" type="button" disabled={editSaving} onClick={() => setProfileEditOpen(false)}>
                Cancel
              </button>
              <button className="primary-btn" type="button" disabled={editSaving} onClick={() => void saveProfileEdit()}>
                {editSaving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {avatarPromptOpen && profile && (
        <div className="overlay" onClick={() => { markAvatarPicked(profile.id); setAvatarPromptOpen(false) }}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <h2>Pick your avatar</h2>
            <p>Choose a Goan character for your profile. You can change it later.</p>
            <div className="avatar-picker named" role="listbox" aria-label="Pick your avatar">
              {AVATARS.map((avatar) => (
                <button
                  key={avatar.id}
                  type="button"
                  className={`avatar-choice${profile.avatarId === avatar.id ? ' active' : ''}`}
                  aria-label={avatar.label}
                  onClick={() => {
                    void pickAvatar(avatar.id)
                    setAvatarPromptOpen(false)
                  }}
                >
                  <GoaAvatar avatarId={avatar.id} size={44} title={avatar.label} />
                  <span>{avatar.label}</span>
                </button>
              ))}
            </div>
            <div className="modal-actions">
              <button
                className="ghost-btn"
                type="button"
                onClick={() => {
                  markAvatarPicked(profile.id)
                  setAvatarPromptOpen(false)
                }}
              >
                Skip for now
              </button>
            </div>
          </div>
        </div>
      )}

      {authOpen && (
        <div
          className="overlay"
          onClick={() => {
            setAuthOpen(false)
            setAuthGate(false)
            pendingLevelRef.current = null
            setGoogleNeedsUsername(false)
            setGoogleCredential('')
          }}
        >
          <div className="modal auth-modal" onClick={(event) => event.stopPropagation()}>
            <button
              className="auth-close"
              type="button"
              aria-label="Close sign in"
              onClick={() => {
                setAuthOpen(false)
                setAuthGate(false)
                pendingLevelRef.current = null
                setGoogleNeedsUsername(false)
                setGoogleCredential('')
              }}
            >
              ×
            </button>
            {googleNeedsUsername ? (
              <>
                <h2>Pick your @username & avatar</h2>
                <p>Finish creating your verified Google account for Goa Connect. Use 3–14 lowercase characters (a-z, 0-9, _).</p>
                <form
                  className="auth-form"
                  method="post"
                  onSubmit={(event) => {
                    event.preventDefault()
                    void finishGoogle(googleCredential, authForm.username)
                  }}
                >
                  <label className="auth-username-input">
                    <span aria-hidden="true">@</span>
                    <input
                      id="google-username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder="username"
                      aria-label="Username"
                      maxLength={15}
                      value={authForm.username}
                      onChange={(event) => setAuthForm({ ...authForm, username: stripUsernamePrefix(event.target.value) })}
                    />
                  </label>
                  <p className="avatar-pick-title">Pick your avatar</p>
                  <div className="avatar-picker named" role="listbox" aria-label="Pick your avatar">
                    {AVATARS.map((avatar) => (
                      <button
                        key={avatar.id}
                        type="button"
                        className={`avatar-choice${authAvatar === avatar.id ? ' active' : ''}`}
                        aria-label={avatar.label}
                        disabled={authBusy}
                        onClick={() => setAuthAvatar(avatar.id)}
                      >
                        <GoaAvatar avatarId={avatar.id} size={44} title={avatar.label} />
                        <span>{avatar.label}</span>
                      </button>
                    ))}
                  </div>
                  {authError && <p className="auth-error">{authError}</p>}
                  <div className="modal-actions">
                    <button className="primary-btn" type="submit">
                      Save and play
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <>
                {authGate && (
                  <p className="auth-gate-banner">
                    Loved those 3 puzzles? Sign in free to unlock All Puzzles, save your streak &amp; join the leaderboard.
                  </p>
                )}
                <h2>{authMode === 'register' ? 'Sign In / Create Account' : 'Welcome back'}</h2>
                <p>{authGate ? 'One tap with Google, or a quick username, and the next puzzle starts right away.' : 'Save your streak, score, and solved boards. Guests can play today’s puzzle plus Starter #1 and #2 for free.'}</p>
                {googleClientId && (
                  <>
                    <button
                      className="google-btn"
                      type="button"
                      onClick={() => {
                        if (!window.google?.accounts.id) {
                          setAuthError('Google sign-in is still loading. Try again in a moment.')
                          return
                        }
                        window.google.accounts.id.prompt()
                      }}
                    >
                      Continue with Google
                    </button>
                    <div className="auth-divider">or with email</div>
                  </>
                )}
                <form
                  className="auth-form"
                  method="post"
                  onSubmit={(event) => {
                    event.preventDefault()
                    void submitAuth()
                  }}
                >
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="Email"
                    aria-label="Email"
                    disabled={authBusy}
                    value={authForm.email}
                    onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })}
                  />
                  {authMode === 'register' && (
                    <>
                      <label className="auth-username-input">
                        <span aria-hidden="true">@</span>
                        <input
                          id="auth-username"
                          name="username"
                          type="text"
                          autoComplete="username"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          placeholder="username"
                          aria-label="Username"
                          disabled={authBusy}
                          maxLength={15}
                          value={authForm.username}
                          onChange={(event) => setAuthForm({ ...authForm, username: stripUsernamePrefix(event.target.value) })}
                        />
                      </label>
                      <p className="auth-hint">3–14 lowercase characters: a-z, 0-9, _</p>
                    </>
                  )}
                  <input
                    id="auth-password"
                    name="password"
                    type="password"
                    autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                    placeholder="Password"
                    aria-label="Password"
                    disabled={authBusy}
                    value={authForm.password}
                    onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })}
                  />
                  {authMode === 'register' && (
                    <>
                      <p className="avatar-pick-title">Pick your avatar</p>
                      <div className="avatar-picker named" role="listbox" aria-label="Pick your avatar">
                        {AVATARS.map((avatar) => (
                          <button
                            key={avatar.id}
                            type="button"
                            className={`avatar-choice${authAvatar === avatar.id ? ' active' : ''}`}
                            aria-label={avatar.label}
                            onClick={() => setAuthAvatar(avatar.id)}
                          >
                            <GoaAvatar avatarId={avatar.id} size={44} title={avatar.label} />
                            <span>{avatar.label}</span>
                          </button>
                        ))}
                      </div>
                      <p className="auth-hint">You can skip for now and change it later in Profile.</p>
                    </>
                  )}
                  {authError && <p className="auth-error">{authError}</p>}
                  <div className="modal-actions">
                    <button
                      className={`primary-btn auth-submit${authBusy ? ' is-busy' : ''}`}
                      type="submit"
                      disabled={authBusy}
                      aria-busy={authBusy}
                    >
                      {authBusy ? (
                        <>
                          <span className="auth-spinner" aria-hidden="true" />
                          {authMode === 'register' ? 'Creating account…' : 'Signing in…'}
                        </>
                      ) : authMode === 'register' ? (
                        'Sign up'
                      ) : (
                        'Sign in'
                      )}
                    </button>
                    <button
                      className="ghost-btn"
                      type="button"
                      disabled={authBusy}
                      onClick={() => setAuthMode(authMode === 'register' ? 'login' : 'register')}
                    >
                      {authMode === 'register' ? 'Have an account? Sign in' : 'Need an account? Sign up'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {lifeOfferOpen && (
        <div className="overlay">
          <div className="modal">
            <h2>Out of Mistakes — Save Your Board?</h2>
            <p>You can keep this board alive with an Extra Life, or end the puzzle now.</p>
            {shopError && <p className="auth-error">{shopError}</p>}
            <div className="modal-actions">
              {profile && profile.coins >= EXTRA_LIFE_COST && (game.extraLivesUsed ?? 0) < MAX_EXTRA_LIVES && (
                <button className="primary-btn" type="button" onClick={() => void buyExtraLife()}>
                  Use {EXTRA_LIFE_COST} Coins (+1 Life)
                </button>
              )}
              {profile && profile.coins < EXTRA_LIFE_COST && (
                <button className="primary-btn" type="button" onClick={() => void shareInvite()}>
                  Share Invite Link (+50 Coins)
                </button>
              )}
              {!profile && (
                <button className="primary-btn" type="button" onClick={() => { setAuthMode('register'); setAuthOpen(true) }}>
                  Sign in (+30 Free Coins)
                </button>
              )}
              <button className="ghost-btn" type="button" onClick={endHeldPuzzle}>
                End Puzzle
              </button>
            </div>
          </div>
        </div>
      )}

      {hintShopOpen && (
        <div className="overlay" onClick={() => setHintShopOpen(false)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <h2>Need another hint?</h2>
            {profile && profile.coins >= EXTRA_HINT_COST ? (
              <p>This puzzle’s free hint is used. Buy +1 Hint to keep going.</p>
            ) : (
              <p>Need more hints? Invite a friend for +50 coins (3 extra hints)!</p>
            )}
            {shopError && <p className="auth-error">{shopError}</p>}
            <div className="modal-actions">
              {profile && profile.coins >= EXTRA_HINT_COST ? (
                <button className="primary-btn" type="button" onClick={() => void buyExtraHint()}>
                  Buy +1 Hint ({EXTRA_HINT_COST} Coins)
                </button>
              ) : profile ? (
                <button
                  className="primary-btn"
                  type="button"
                  onClick={() => {
                    setHintShopOpen(false)
                    setTab('invite')
                  }}
                >
                  Invite a friend
                </button>
              ) : (
                <button
                  className="primary-btn"
                  type="button"
                  onClick={() => {
                    setHintShopOpen(false)
                    setAuthMode('register')
                    setAuthOpen(true)
                  }}
                >
                  Sign in free
                </button>
              )}
              <button className="ghost-btn" type="button" onClick={() => setHintShopOpen(false)}>
                Not now
              </button>
            </div>
          </div>
        </div>
      )}

      {showResults && game.status !== 'playing' && !lifeOfferOpen && (
        <div className="overlay result-enter">
          <div className="modal result-modal">
            <div className="result-head">
              <h2>{resultTitle(game.mistakes, game.status === 'won')}</h2>
              <button className="result-close" type="button" aria-label="Close result" onClick={() => setShowResults(false)}>
                ✕
              </button>
            </div>
            <div className={`result-badge ${game.status === 'won' ? 'result-badge-win' : 'result-badge-loss'}`}>
              {game.status === 'won' && (
                <span className="result-stars" aria-label={`${resultStars(game.mistakes, true)} of 3 stars`}>
                  {[0, 1, 2].map((i) => (
                    <span key={i} aria-hidden="true" className={i < resultStars(game.mistakes, true) ? 'star-on' : 'star-off'}>
                      {i < resultStars(game.mistakes, true) ? '★' : '☆'}
                    </span>
                  ))}
                </span>
              )}
              <span className="result-badge-text">{resultSubtext(game.mistakes, game.status === 'won')}</span>
            </div>
            {practiceNote && <p className="practice-note">{practiceNote}</p>}
            {unsavedSolve && (
              <div className="save-retry-note" role="status">
                <span>Couldn’t save this score. Your progress is still on this phone.</span>
                <button type="button" className="save-retry-btn" disabled={saveRetrying} onClick={() => void retryUnsavedSolve()}>
                  {saveRetrying ? 'Saving…' : 'Retry'}
                </button>
              </div>
            )}

            <ResultShareCard
              puzzleNumber={puzzleNumber}
              mode={shareMode}
              username={profile?.username}
              avatarId={profile?.avatarId}
              guesses={game.guesses}
              score={lastScore}
              streak={displayStats.streak}
              mistakes={game.mistakes}
            />
            {rankedDaily && (
              <div className="countdown-pill" aria-live="polite">
                Next Daily in {countdown} (IST)
              </div>
            )}
            <p className="streak-nudge">{streakNudge(displayStats.streak)}</p>
            <div className="modal-actions">
              <button className="primary-btn" type="button" onClick={() => void shareResult()}>
                Share Card on WhatsApp
              </button>
              <button
                className="secondary-btn"
                type="button"
                onClick={() => {
                  setShowResults(false)
                  setTab('invite')
                }}
              >
                Invite a friend (+50 coins each)
              </button>
              <div className="result-cta-row">
                <button className="result-next-btn" type="button" onClick={goNextPuzzle}>
                  {nextPlay.kind === 'caught-up' && profile ? 'Next Daily at midnight IST' : profile || guestCanAdvance(mode, puzzle.id) ? 'Next Puzzle →' : 'Sign in free for Next Puzzle →'}
                </button>
                <button className="result-board-btn" type="button" onClick={() => setShowResults(false)}>
                  See the board
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function CoinUsesList() {
  return (
    <ul className="coin-uses">
      <li>
        <span className="coin-use-text"><strong>Extra hint</strong><small>Get a clue when you're stuck</small></span>
        <b>{EXTRA_HINT_COST} coins</b>
      </li>
      <li>
        <span className="coin-use-text"><strong>Extra try</strong><small>Keep playing if you run out of mistakes</small></span>
        <b>{EXTRA_LIFE_COST} coins</b>
      </li>
      <li>
        <span className="coin-use-text"><strong>Save your streak</strong><small>Miss a day without losing your streak</small></span>
        <b>{STREAK_FREEZE_COST} coins</b>
      </li>
    </ul>
  )
}
