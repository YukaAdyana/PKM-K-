import { defineConfig } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  workers: 2,
  use: {
    baseURL: 'http://127.0.0.1:5180',
    channel: process.env.STUDYMATE_CHROME === '1' ? 'chrome' : undefined,
  },
  webServer: {
    command:
      'npm run dev -- --host 127.0.0.1 --port 5180 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:5180/api/auth/capabilities',
    env: {
      API_PORT: '8790',
      STUDYMATE_DB_PATH: join(tmpdir(), 'studymate-' + randomUUID() + '.json'),
    },
    timeout: 45_000,
  },
})
