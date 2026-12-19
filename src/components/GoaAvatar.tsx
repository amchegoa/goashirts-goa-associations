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
    <span
      className="goa-avatar"
      title={title ?? avatar.label}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: avatar.svg }}
    />
  )
}
