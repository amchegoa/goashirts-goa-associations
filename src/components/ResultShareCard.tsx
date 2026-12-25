import { GoaAvatar } from './GoaAvatar'
import type { GuessRow } from '../game/types'

export function ResultShareCard({
  puzzleNumber,
  mode,
  username,
  avatarId,
  guesses,
  score,
  streak,
  mistakes,
}: {
  puzzleNumber: number
  mode: 'daily' | 'level'
  username?: string | null
  avatarId?: string | null
  guesses: GuessRow[]
  score: number
  streak: number
  mistakes: number
}) {
  const label = mode === 'daily' ? `Goa Connect #${puzzleNumber}` : `Goa Connect Level #${puzzleNumber}`
  return (
    <article className="result-card" aria-label="Result share card preview">
      <header className="result-card-head">
        <span>goashirts games · {label}</span>
      </header>
      <div className="result-card-player">
        <GoaAvatar avatarId={avatarId ?? 'crab'} size={28} />
        <strong>{username ? `@${username}` : '@guest'}</strong>
      </div>
      <div className="result-card-mosaic" aria-hidden="true">
        {guesses.map((guess, index) => (
          <div className="result-card-row" key={`${guess.words.join('-')}-${index}`}>
            {guess.difficulties.map((tier, tileIndex) => (
              <span key={`${tier}-${tileIndex}`} className={`result-card-tile tier-${tier}`} />
            ))}
          </div>
        ))}
      </div>
      <div className="result-card-stats">
        <span><b>{score}</b> PTS</span>
        <span><b>{streak}</b> STREAK</span>
        <span><b>{mistakes}</b> MISTAKES</span>
      </div>
      <footer className="result-card-foot">play.goashirts.com</footer>
    </article>
  )
}
