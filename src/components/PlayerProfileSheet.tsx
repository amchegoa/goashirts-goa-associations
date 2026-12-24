import { useEffect, useState } from 'react'
import {
  fetchPlayerProfile,
  followPlayer,
  reportPlayer,
  unfollowPlayer,
  type PublicPlayerProfile,
} from '../api'
import { GoaAvatar } from './GoaAvatar'

export function PlayerProfileSheet({
  username,
  isSignedIn,
  onClose,
  onOpenFollowList,
  onSignInRequest,
  onFollowChanged,
}: {
  username: string
  isSignedIn: boolean
  onClose: () => void
  onOpenFollowList: (username: string, tab: 'followers' | 'following') => void
  onSignInRequest: () => void
  onFollowChanged: () => void
}) {
  const [player, setPlayer] = useState<PublicPlayerProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [followBusy, setFollowBusy] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState<'bio' | 'username' | 'other'>('bio')
  const [reportBusy, setReportBusy] = useState(false)
  const [reportDone, setReportDone] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    setReportOpen(false)
    setReportDone(false)
    void fetchPlayerProfile(username)
      .then((res) => {
        if (!cancelled) setPlayer(res.player)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load profile.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [username])

  async function handleFollowToggle() {
    if (!player || followBusy) return
    if (!isSignedIn) {
      onSignInRequest()
      return
    }
    setFollowBusy(true)
    try {
      const res = player.isFollowing
        ? await unfollowPlayer(player.username)
        : await followPlayer(player.username)
      setPlayer((prev) =>
        prev
          ? {
              ...prev,
              isFollowing: res.isFollowing,
              followsYou: res.followsYou,
              isMutual: res.isMutual,
              followersCount: res.followersCount,
              followingCount: res.followingCount,
            }
          : prev,
      )
      onFollowChanged()
    } catch {
      // Keep current state
    } finally {
      setFollowBusy(false)
    }
  }

  async function handleSubmitReport() {
    if (!player || reportBusy) return
    if (!isSignedIn) {
      onSignInRequest()
      return
    }
    setReportBusy(true)
    try {
      await reportPlayer(player.username, reportReason)
      setReportDone(true)
      setReportOpen(false)
    } catch {
      // Ignore error
    } finally {
      setReportBusy(false)
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="modal social-sheet player-profile-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="public-profile-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="profile-edit-head">
          <span className="social-sheet-kicker">Player profile</span>
          <button className="profile-edit-close" type="button" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>

        {loading ? (
          <p className="lb-empty-note">Loading profile…</p>
        ) : error || !player ? (
          <p className="auth-error">{error || 'Player not found.'}</p>
        ) : (
          <>
            <div className="social-identity">
              <GoaAvatar avatarId={player.avatarId} size={60} />
              <div className="social-identity-text">
                <div className="social-name-row">
                  <h2 id="public-profile-title">@{player.username}</h2>
                  {player.isMutual ? (
                    <span className="social-pill mutual">Mutual</span>
                  ) : player.followsYou ? (
                    <span className="social-pill">Follows you</span>
                  ) : player.isCurrentUser ? (
                    <span className="social-pill">You</span>
                  ) : null}
                </div>
                <div className="social-counts">
                  <button
                    type="button"
                    className="social-count-btn"
                    onClick={() => onOpenFollowList(player.username, 'followers')}
                  >
                    <strong>{player.followersCount}</strong> Followers
                  </button>
                  <span className="social-count-sep" aria-hidden="true">·</span>
                  <button
                    type="button"
                    className="social-count-btn"
                    onClick={() => onOpenFollowList(player.username, 'following')}
                  >
                    <strong>{player.followingCount}</strong> Following
                  </button>
                </div>
              </div>
            </div>

            {!player.isCurrentUser && (
              <button
                type="button"
                className={player.isFollowing ? 'secondary-btn social-follow-cta following' : 'primary-btn social-follow-cta'}
                disabled={followBusy}
                onClick={() => void handleFollowToggle()}
              >
                {player.isFollowing ? 'Following' : player.followsYou ? 'Follow back' : 'Follow'}
              </button>
            )}

            {player.bio.trim().length > 0 && (
              <p className="social-bio">{player.bio}</p>
            )}

            <div className="social-games">
              {player.games.map((game) => (
                <div className="social-game-card" key={game.gameId}>
                  <div className="social-game-head">
                    <span className="social-game-name">{game.gameName}</span>
                    <div className="social-game-ranks">
                      {game.dailyRank != null && (
                        <span className="social-rank-pill">Today #{game.dailyRank}</span>
                      )}
                      {game.allTimeRank != null && (
                        <span className="social-rank-pill">All-Time #{game.allTimeRank}</span>
                      )}
                    </div>
                  </div>
                  <div className="stats-row social-stats-row">
                    <div className="stat">
                      <b>{game.totalScore.toLocaleString('en-IN')}</b>
                      <span>Total Score</span>
                    </div>
                    <div className="stat">
                      <b>{game.dailyStreak}</b>
                      <span>Daily Streak</span>
                    </div>
                    <div className="stat">
                      <b>{game.solvedCount}</b>
                      <span>Solved</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {!player.isCurrentUser && (
              <div className="social-report-wrap">
                {reportDone ? (
                  <span className="social-report-done">Reported — thanks</span>
                ) : reportOpen ? (
                  <div className="social-report-box">
                    <span className="social-report-title">Report @{player.username}</span>
                    <div className="social-report-reasons">
                      {(
                        [
                          ['bio', 'Bio'],
                          ['username', 'Username'],
                          ['other', 'Other'],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          className={reportReason === key ? 'active' : ''}
                          onClick={() => setReportReason(key)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="social-report-actions">
                      <button
                        type="button"
                        className="ghost-btn"
                        disabled={reportBusy}
                        onClick={() => setReportOpen(false)}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="secondary-btn"
                        disabled={reportBusy}
                        onClick={() => void handleSubmitReport()}
                      >
                        {reportBusy ? 'Sending…' : 'Send report'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="social-report-trigger"
                    onClick={() => {
                      if (!isSignedIn) {
                        onSignInRequest()
                        return
                      }
                      setReportOpen(true)
                    }}
                  >
                    Report player
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
