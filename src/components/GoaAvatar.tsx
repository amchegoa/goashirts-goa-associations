import { getAvatar } from '../game/avatars'

export function GoaAvatar({
  avatarId,
  size = 36,
  title,
}: {
  avatarId?: string | null
  size?: number
  title?: string
}) {
  const avatar = getAvatar(avatarId)
  return (
    <img
      className="goa-avatar"
      src={avatar.src}
      alt={title ?? avatar.label}
      title={title ?? avatar.label}
      width={size}
      height={size}
      style={{ width: size, height: size }}
    />
  )
}
