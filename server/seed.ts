import { addSeedAdmin } from './auth'
import { openStore } from './store'

const file =
  process.env.STUDYMATE_DB_PATH ||
  (process.argv.includes('--dev')
    ? '.data/development.json'
    : '.data/production.json')
try {
  const created = await addSeedAdmin(
    openStore(file),
    process.env.STUDYMATE_ADMIN_EMAIL ?? '',
    process.env.STUDYMATE_ADMIN_PASSWORD ?? '',
  )
  console.log(created ? 'Akun admin dibuat.' : 'Akun admin sudah tersedia.')
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Seed gagal.')
  process.exitCode = 1
}
