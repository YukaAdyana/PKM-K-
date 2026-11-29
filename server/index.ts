import { createApp } from './app'
import { openStore } from './store'

const development = process.env.NODE_ENV === 'development'
const defaultFile = development
  ? '.data/development.json'
  : '.data/production.json'
const port = Number(process.env.API_PORT || 8787)
const minutes = Number(process.env.STUDYMATE_SESSION_MINUTES || 240)
if (!Number.isFinite(minutes) || minutes <= 0)
  throw new Error('STUDYMATE_SESSION_MINUTES harus positif.')
const app = createApp({
  store: openStore(process.env.STUDYMATE_DB_PATH || defaultFile),
  development,
  ttlMs: minutes * 60 * 1000,
  staticDir: development ? undefined : 'dist',
})
app.listen(port, '127.0.0.1', () =>
  console.log('STUDYMATE API http://127.0.0.1:' + port),
)
