import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')

describe('option B: top-right profile avatar', () => {
  it('removes the second-row avatar pill under the header', () => {
    expect(app).not.toContain('account-pill')
  })

  it('puts a chat placeholder and the avatar at the far right of the header', () => {
    const chat = app.indexOf('className="icon-btn chat-btn"')
    const avatar = app.indexOf('className="avatar-btn"')
    const headerEnd = app.indexOf('</header>')
    expect(chat).toBeGreaterThan(-1)
    expect(avatar).toBeGreaterThan(chat)
    expect(headerEnd).toBeGreaterThan(avatar)
    expect(app).toContain('Game chat (coming soon)')
  })

  it('opens a menu from the avatar instead of signing out', () => {
    const start = app.indexOf('className="avatar-btn"')
    const btn = app.slice(start, app.indexOf('</button>', start))
    expect(btn).not.toContain('logoutAccount')
    expect(btn).toContain('setProfileMenuOpen')
    const menu = app.indexOf('className="profile-dropdown"')
    const menuBlock = app.slice(menu, app.indexOf('</div>', app.indexOf('Sign out', menu)))
    expect(menuBlock).toContain('Profile')
    expect(menuBlock).toContain("setTab('profile')")
    expect(menuBlock).toContain('Sign out')
    expect(menuBlock).toContain('logoutAccount')
  })

  it('keeps four bottom tabs: Play, Leaderboard, Invite, Games', () => {
    const navStart = app.indexOf('<nav className="tabbar">')
    const nav = app.slice(navStart, app.indexOf('</nav>', navStart))
    const labels = [...nav.matchAll(/\['(\w+)', '([^']+)'\]/g)].map((m) => m[2])
    expect(labels).toEqual(['Play', 'Leaderboard', 'Invite', 'Games'])
  })

  it('shows the profile card on the Profile page with Sign out', () => {
    const start = app.indexOf("{tab === 'profile' && (")
    const block = app.slice(start, app.indexOf('<nav className="tabbar">', start))
    expect(block).toContain('className="hub-player"')
    expect(block).toContain('Sign out')
  })
})
