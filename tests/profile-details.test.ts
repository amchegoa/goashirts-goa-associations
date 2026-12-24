import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../server/app'
import { MemoryStore } from '../server/memory'
import { cleanBio, validateBio, validateFeaturedCards } from '../src/game/profileDetails'

async function signedIn() {
  const store = new MemoryStore()
  const app = createApp(store, { dbMode: 'memory', serveStatic: false })
  const agent = request.agent(app)
  const reg = await agent.post('/api/auth/register').send({ email: 'p@example.com', username: 'profile_p', password: 'secret123' })
  const userId = reg.body.profile.id as string
  return { store, app, agent, userId }
}

describe('profile details: bio and featured cards', () => {
  it('cleans and validates bios', () => {
    expect(cleanBio('  Susegad \n from   Assagao ')).toBe('Susegad from Assagao')
    expect(validateBio('a'.repeat(80)).ok).toBe(true)
    expect(validateBio('a'.repeat(81)).ok).toBe(false)
    expect(validateBio('visit www.example.com').ok).toBe(false)
    expect(validateBio('mail me@example.in').ok).toBe(false)
    expect(validateBio(42).ok).toBe(false)
    expect(validateFeaturedCards(['GS-P01', 'GS-P01']).ok && (validateFeaturedCards(['GS-P01', 'GS-P01']) as { featuredCards: string[] }).featuredCards).toEqual(['GS-P01'])
    expect(validateFeaturedCards(['GS-P01', 'GS-P02', 'GS-P03', 'GS-P04']).ok).toBe(false)
    expect(validateFeaturedCards(['<script>']).ok).toBe(false)
  })

  it('requires sign-in', async () => {
    const app = createApp(new MemoryStore(), { dbMode: 'memory', serveStatic: false })
    expect((await request(app).get('/api/profile/details')).status).toBe(401)
    expect((await request(app).patch('/api/profile/details').send({ bio: 'hi' })).status).toBe(401)
  })

  it('saves bio and featured cards on the account', async () => {
    const { store, agent, userId } = await signedIn()
    const empty = await agent.get('/api/profile/details')
    expect(empty.body.details).toEqual({ bio: '', showcase: { featuredCards: [] } })

    store.cards.push(
      { id: 'a', serialNumber: 1, cardCode: 'GS-P01', rarity: 'holo', ownerUserId: userId, originalMinterUserId: userId, sourcePuzzleId: 1, mintedAt: new Date().toISOString(), isTradeable: true },
      { id: 'b', serialNumber: 2, cardCode: 'GS-P02', rarity: 'common', ownerUserId: userId, originalMinterUserId: userId, sourcePuzzleId: 2, mintedAt: new Date().toISOString(), isTradeable: true },
    )

    const notOwned = await agent.patch('/api/profile/details').send({ featuredCards: ['GS-P03'] })
    expect(notOwned.status).toBe(400)

    const saved = await agent.patch('/api/profile/details').send({ bio: '  Susegad from Assagao ', featuredCards: ['GS-P02', 'GS-P01'] })
    expect(saved.status).toBe(200)
    expect(saved.body.details).toEqual({ bio: 'Susegad from Assagao', showcase: { featuredCards: ['GS-P02', 'GS-P01'] } })

    // Saving the bio alone keeps featured cards.
    const bioOnly = await agent.patch('/api/profile/details').send({ bio: 'Beach person' })
    expect(bioOnly.body.details.showcase.featuredCards).toEqual(['GS-P02', 'GS-P01'])

    const tooLong = await agent.patch('/api/profile/details').send({ bio: 'x'.repeat(81) })
    expect(tooLong.status).toBe(400)

    // A featured card that leaves the collection is no longer shown.
    store.cards = store.cards.filter((card) => card.cardCode !== 'GS-P02')
    const after = await agent.get('/api/profile/details')
    expect(after.body.details).toEqual({ bio: 'Beach person', showcase: { featuredCards: ['GS-P01'] } })
  })
})

