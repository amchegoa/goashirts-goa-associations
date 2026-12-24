import { useEffect, useState } from 'react'
import {
  fetchPlayerFollowers,
  fetchPlayerFollowing,
  followPlayer,
  unfollowPlayer,
  type FollowListPlayer,
} from '../api'
import { GoaAvatar } from './GoaAvatar'

export function FollowListSheet({
  username,
  initialTab,
  isSignedIn,
  onClose,
  onOpenProfile,
  onSignInRequest,
  onFollowChanged,
}: {
  username: string
  initialTab: 'followers' | 'following'
  isSignedIn: boolean
  onClose: () => void
  onOpenProfile: (username: string) => void
  onSignInRequest: () => void
  onFollowChanged: () => void
}) {
  const [activeTab, setActiveTab] = useState<'followers' | 'following'>(initialTab)
  const [players, setPlayers] = useState<FollowListPlayer[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<Record<string, boolean>>({})

  useEffect(() => {
    setActiveTab(initialTab)
  }, [initialTab, username])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const loader = activeTab === 'followers' ? fetchPlayerFollowers : fetchPlayerFollowing
    void loader(username)
      .then((res) => {
        if (!cancelled) setPlayers(res.players)
      })
      .catch(() => {
        if (!cancelled) setPlayers([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [username, activeTab])

  async function toggleFollow(player: FollowListPlayer) {
    if (!isSignedIn) {
      onSignInRequest()
      return
    }
    if (busy[player.username]) return
    setBusy((prev) => ({ ...prev, [player.username]: true }))
    try {
      const res = player.isFollowing
        ? await unfollowPlayer(player.username)
        : await followPlayer(player.username)
      setPlayers((prev) =>
        prev.map((item) =>
          item.username === player.username
            ? { ...item, isFollowing: res.isFollowing, followsYou: res.followsYou }
            : item,
        ),
      )
      onFollowChanged()
    } catch {
      // Keep UI responsive
    } finally {
      setBusy((prev) => ({ ...prev, [player.username]: false }))
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="modal social-sheet follow-list-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="follow-list-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="profile-edit-head">
          <h2 id="follow-list-title">@{username}</h2>
          <button className="profile-edit-close" type="button" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="lb-tabs follow-list-tabs" role="tablist" aria-label="Followers and following">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'followers'}
            className={activeTab === 'followers' ? 'active' : ''}
            onClick={() => setActiveTab('followers')}
          >
            Followers
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'following'}
            className={activeTab === 'following' ? 'active' : ''}
            onClick={() => setActiveTab('following')}
          >
            Following
          </button>
        </div>

        <div className="follow-list-body">
          {loading ? (
            <p className="lb-empty-note">Loading…</p>
          ) : players.length === 0 ? (
            <p className="lb-empty-note">
              {activeTab === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}
            </p>
          ) : (
            <div className="lb-list">
              {players.map((player) => (
                <div className="lb-search-row" key={player.username}>
                  <button
                    type="button"
                    className="lb-search-main"
                    onClick={() => onOpenProfile(player.username)}
                  >
                    <GoaAvatar avatarId={player.avatarId} size={36} />
                    <span className="lb-row-info">
                      <span className="lb-row-name-line">
                        <strong>@{player.username}</strong>
                        {player.isCurrentUser && <span className="lb-tag you">You</span>}
                      </span>
                      <span className="lb-row-meta">
                        {player.totalScore.toLocaleString('en-IN')} pts · 🔥 {player.streak}{!player.isCurrentUser && player.followsYou ? ' · Follows you' : ''}
                      </span>
                    </span>
                  </button>
                  {!player.isCurrentUser && (
                    <button
                      type="button"
                      className={player.isFollowing ? 'lb-follow-pill following' : 'lb-follow-pill'}
                      disabled={Boolean(busy[player.username])}
                      onClick={() => void toggleFollow(player)}
                    >
                      {player.isFollowing ? 'Following' : 'Follow'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
