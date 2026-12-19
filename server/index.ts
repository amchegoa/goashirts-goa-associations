import { createApp } from './app.ts'
import { MemoryStore } from './memory.ts'
import { createPool, hasDatabaseUrl, migrate, PgStore } from './pg.ts'

const port = Number(process.env.PORT || 3000)

async function main() {
  if (hasDatabaseUrl()) {
    const pool = createPool()
    await migrate(pool)
    const app = createApp(new PgStore(pool), { dbMode: 'connected', serveStatic: true })
    app.listen(port, () => {
      console.log(`goashirts Goa Associations listening on ${port} with Neon Postgres`)
    })
    return
  }

  const app = createApp(new MemoryStore(), { dbMode: 'memory', serveStatic: true })
  app.listen(port, () => {
    console.log(`goashirts Goa Associations listening on ${port} with in-memory store`)
  })
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
