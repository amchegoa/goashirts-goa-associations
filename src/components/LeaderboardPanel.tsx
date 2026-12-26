import { useEffect, useState } from 'react'
import {
  followPlayer,
  searchPlayers,
  unfollowPlayer,
  type LeaderboardResponse,
  type LeaderboardRow,
  type PlayerSearchResult,
} from '../api'
import { GoaAvatar } from './GoaAvatar'

export type BoardScope = 'daily' | 'all' | 'following'

function formatStars(stars: number | null): string {
  const count = Math.max(0, Math.min(3, stars ?? 0))
  return count > 0 ? '★'.repeat(count) : ''
}

function formatMistakes(mistakes: number | null): string {
  if (mistakes == null) return ''
  return mistakes === 1 ? '1 mistake' : `${mistakes} mistakes`
}

function formatPoints(score: number): string {
  return `${score.toLocaleString('en-IN')} pts`
}

export function LeaderboardPanel({
  scope,
  onScopeChange,
  data,
  loading,
  isSignedIn,
  allTimeRank = null,
  allTimeScore = null,
  onOpenProfile,
  onSignInRequest,
  onFollowChanged,
}: {
  scope: BoardScope
  onScopeChange: (scope: BoardScope) => void
  data: LeaderboardResponse | null
  loading: boolean
  isSignedIn: boolean
  allTimeRank?: number | null
  allTimeScore?: number | null
  onOpenProfile: (username: string) => void
  onSignInRequest: () => void
  onFollowChanged: () => void
}) {
  const [query, setQuery] = useState('')
  const [searchResults, setSearchResults] = useState<PlayerSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [busyFollows, setBusyFollows] = useState<Record<string, boolean>>({})

  const trimmedQuery = query.trim().replace(/^@+/, '')
  const isSearching = trimmedQuery.length > 0

  useEffect(() => {
    if (!trimmedQuery) {
      setSearchResults([])
      setSearching(false)
      return
    }
    let cancelled = false
    setSearching(true)
    const timer = window.setTimeout(() => {
      void searchPlayers(trimmedQuery, 15)
        .then((res) => {
          if (!cancelled) setSearchResults(res.players)
        })
        .catch(() => {
          if (!cancelled) setSearchResults([])
        })
        .finally(() => {
          if (!cancelled) setSearching(false)
        })
    }, 160)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [trimmedQuery])

  async function toggleSearchFollow(player: PlayerSearchResult) {
    if (!isSignedIn) {
      onSignInRequest()
      return
    }
    if (busyFollows[player.username]) return
    setBusyFollows((prev) => ({ ...prev, [player.username]: true }))
    try {
      const res = player.isFollowing
        ? await unfollowPlayer(player.username)
        : await followPlayer(player.username)
      setSearchResults((prev) =>
        prev.map((item) =>
          item.username === player.username
            ? { ...item, isFollowing: res.isFollowing, followsYou: res.followsYou }
            : item,
        ),
      )
      onFollowChanged()
    } catch {
      // Keep UI responsive without throwing
    } finally {
      setBusyFollows((prev) => ({ ...prev, [player.username]: false }))
    }
  }

  const allRows = data?.rows ?? []
  const displayRows: LeaderboardRow[] =
    scope === 'daily'
      ? allRows.filter((row) => row.score > 0 || row.stars !== null)
      : allRows

  const podiumRows = displayRows.slice(0, 3)
  const listRows = displayRows.slice(3)
  const currentUser = data?.currentUser ?? null
  const rankedToday = scope !== 'daily' || (currentUser !== null && currentUser.score > 0)
  // Today counts only players who actually scored on today's daily, not every registered player.
  const footerTotal =
    scope === 'daily'
      ? (data?.scoredPlayers ?? displayRows.length)
      : (data?.totalPlayers ?? displayRows.length)

  return (
    <section className="panel ranks-panel lb-panel" aria-label="Goa Connect Leaderboard">
      <div className="lb-head">
        <div>
          <span className="lb-kicker">{data?.gameName ?? 'Goa Connect'}</span>
          <h2>Leaderboard</h2>
        </div>
        <div className="lb-period-chip">
          <span>{data?.periodLabel || (scope === 'daily' ? 'Today' : scope === 'all' ? 'All Time' : 'Following')}</span>
          {!isSearching && displayRows.length > 0 && (
            <span className="lb-count-dot">
              · {(scope === 'following' ? displayRows.length : (data?.totalPlayers ?? displayRows.length)).toLocaleString('en-US')}
            </span>
          )}
        </div>
      </div>

      <div className="lb-tabs" role="tablist" aria-label="Leaderboard scope">
        {(
          [
            ['daily', 'Today'],
            ['all', 'All-Time'],
            ['following', 'Following'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={scope === key}
            className={scope === key ? 'active' : ''}
            onClick={() => onScopeChange(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="lb-search-wrap">
        <svg
          className="lb-search-icon"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span className="lb-search-at" aria-hidden="true">@</span>
        <input
          type="search"
          className="lb-search-input"
          value={query}
          maxLength={15}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="username"
          aria-label="Search players by username"
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value.replace(/^\s*@+/, ''))}
        />
        {query && (
          <button
            type="button"
            className="lb-search-clear"
            aria-label="Clear search"
            onClick={() => setQuery('')}
          >
            ×
          </button>
        )}
      </div>

      {isSearching ? (
        <div className="lb-search-results" aria-live="polite">
          {searching ? (
            <p className="lb-empty-note">Searching players…</p>
          ) : searchResults.length === 0 ? (
            <p className="lb-empty-note">No players found for “@{trimmedQuery}”.</p>
          ) : (
            <div className="lb-list">
              {searchResults.map((player) => (
                <div className="lb-search-row" key={player.username}>
                  <button
                    type="button"
                    className="lb-search-main"
                    onClick={() => onOpenProfile(player.username)}
                  >
                    <GoaAvatar avatarId={player.avatarId} size={38} />
                    <span className="lb-row-info">
                      <span className="lb-row-name-line">
                        <strong>@{player.username}</strong>
                        {player.isCurrentUser && <span className="lb-tag you">You</span>}
                      </span>
                      <span className="lb-row-meta">
                        {formatPoints(player.totalScore)} · 🔥 {player.streak} · {player.solvedCount} solved{!player.isCurrentUser && player.followsYou ? ' · Follows you' : ''}
                      </span>
                    </span>
                  </button>
                  {!player.isCurrentUser && (
                    <button
                      type="button"
                      className={player.isFollowing ? 'lb-follow-pill following' : 'lb-follow-pill'}
                      disabled={Boolean(busyFollows[player.username])}
                      onClick={() => void toggleSearchFollow(player)}
                    >
                      {player.isFollowing ? 'Following' : 'Follow'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {isSignedIn ? (
            currentUser && rankedToday ? (
              <div className="lb-your-rank">
                <div className="lb-your-rank-left">
                  <span className="lb-your-rank-num">#{currentUser.rank.toLocaleString('en-US')}</span>
                  <div className="lb-your-rank-text">
                    <span className="lb-your-rank-label">Your rank</span>
                    <strong>{formatPoints(currentUser.score)}</strong>
                  </div>
                </div>
                <span className="lb-your-rank-gap">
                  {currentUser.rank === 1
                    ? 'Leading the board!'
                    : `${(currentUser.pointsToNextRank ?? 1).toLocaleString('en-US')} ${(currentUser.pointsToNextRank ?? 1) === 1 ? 'pt' : 'pts'} to #${(currentUser.rank - 1).toLocaleString('en-US')}`}
                </span>
              </div>
            ) : scope === 'daily' ? (
              <div className="lb-your-rank muted lb-today-alltime">
                <span>Play today’s Goa Connect to enter Today’s board.</span>
                {allTimeRank != null && allTimeScore != null && allTimeScore > 0 ? (
                  <span className="lb-today-alltime-rank">
                    All-Time #{allTimeRank.toLocaleString('en-US')} · {formatPoints(allTimeScore)}
                  </span>
                ) : null}
                <button type="button" className="lb-signin-pill" onClick={() => onScopeChange('all')}>
                  All-Time
                </button>
              </div>
            ) : null
          ) : scope !== 'following' ? (
            <div className="lb-your-rank guest">
              <span>Sign in to save your rank &amp; follow friends.</span>
              <button type="button" className="lb-signin-pill" onClick={onSignInRequest}>
                Sign in
              </button>
            </div>
          ) : null}

          {scope === 'following' && displayRows.length === 0 ? (
            <div className="lb-empty-card">
              {isSignedIn ? (
                <>
                  <strong>Build your Friends board</strong>
                  <p>Search a username above or tap any player on Today or All-Time to follow them.</p>
                  <button
                    type="button"
                    className="secondary-btn lb-empty-btn"
                    onClick={() => onScopeChange('all')}
                  >
                    Browse All-Time
                  </button>
                </>
              ) : (
                <>
                  <strong>Follow friends to compare scores</strong>
                  <p>Sign in to follow other Goa Connect players and see your own mini-leaderboard here.</p>
                  <button type="button" className="primary-btn lb-empty-btn" onClick={onSignInRequest}>
                    Sign in
                  </button>
                </>
              )}
            </div>
          ) : loading && displayRows.length === 0 ? (
            <p className="lb-empty-note">Loading leaderboard…</p>
          ) : displayRows.length === 0 ? (
            <div className="lb-empty-card">
              <strong>No scores yet</strong>
              <p>Solve today’s board to claim the #1 spot.</p>
            </div>
          ) : (
            <>
              <div className="lb-podium" aria-label="Top 3 players">
                {[2, 1, 3].map((place) => {
                  const row = podiumRows[place - 1]
                  if (!row) {
                    return <div className={`lb-podium-card place-${place} empty`} key={place} />
                  }
                  const subText =
                    scope === 'daily'
                      ? [formatStars(row.stars), row.mistakes != null ? `${row.mistakes} err` : '']
                          .filter(Boolean)
                          .join(' · ')
                      : `🔥 ${row.streak} · ${row.solvedCount} solved`
                  return (
                    <button
                      type="button"
                      key={row.username}
                      className={`lb-podium-card place-${place}${row.isCurrentUser ? ' you' : ''}`}
                      onClick={() => onOpenProfile(row.username)}
                    >
                      <span className={`lb-place-badge place-${place}`}>#{place}</span>
                      <GoaAvatar avatarId={row.avatarId} size={place === 1 ? 50 : 42} />
                      <strong className="lb-podium-name">@{row.username}</strong>
                      <span className="lb-podium-score">{formatPoints(row.score)}</span>
                      {subText && <span className="lb-podium-sub">{subText}</span>}
                    </button>
                  )
                })}
              </div>

              {listRows.length > 0 && (
                <div className="lb-list" role="list" aria-label="Ranked players">
                  {listRows.map((row) => {
                    const meta =
                      scope === 'daily'
                        ? [
                            formatStars(row.stars),
                            formatMistakes(row.mistakes),
                            `🔥 ${row.streak}`,
                          ]
                            .filter(Boolean)
                            .join(' · ')
                        : `🔥 ${row.streak} streak · ${row.solvedCount} solved`
                    return (
                      <button
                        type="button"
                        role="listitem"
                        key={row.username}
                        className={`lb-row${row.isCurrentUser ? ' you' : ''}`}
                        onClick={() => onOpenProfile(row.username)}
                      >
                        <span className="lb-row-rank">#{row.rank}</span>
                        <GoaAvatar avatarId={row.avatarId} size={36} />
                        <span className="lb-row-info">
                          <span className="lb-row-name-line">
                            <strong>@{row.username}</strong>
                            {row.isCurrentUser ? (
                              <span className="lb-tag you">You</span>
                            ) : row.isFollowing ? (
                              <span className="lb-tag">Following</span>
                            ) : null}
                          </span>
                          <span className="lb-row-meta">{meta}</span>
                        </span>
                        <span className="lb-row-right">
                          <span className="lb-row-score">{formatPoints(row.score)}</span>
                          <span className="lb-row-chevron" aria-hidden="true">›</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
              {scope !== 'following' && footerTotal > displayRows.length && (
                <p className="lb-top-note">
                  Showing top {displayRows.length.toLocaleString('en-US')} of {footerTotal.toLocaleString('en-US')} players
                </p>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}
