import express from 'express'
import { resolve } from 'node:path'
import { createAuth, seedDemo } from './auth'
import { learningRoutes } from './learning'
import { communityRoutes } from './community'
import { adminRoutes } from './admin'
import { endpointError, HttpError } from './http'
import type { Store } from './store'

export function createApp({
  store,
  development = false,
  ttlMs = 4 * 60 * 60 * 1000,
  now = Date.now,
  staticDir,
}: {
  store: Store
  development?: boolean
  ttlMs?: number
  now?: () => number
  staticDir?: string
}) {
  if (development) seedDemo(store)
  const app = express()
  app.disable('x-powered-by')
  app.use(
    '/api',
    (req, res, next) => {
      res.set({
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        const origin = req.get('origin')
        const sameOrigin =
          !origin ||
          origin === 'http://' + req.get('host') ||
          origin === 'https://' + req.get('host')
        if (!sameOrigin)
          return next(new HttpError(403, 'Asal permintaan tidak diizinkan.'))
        if (!req.is('application/json'))
          return next(new HttpError(415, 'Gunakan format JSON.'))
      }
      next()
    },
    express.json({ limit: '3mb' }),
  )
  const auth = createAuth(store, { development, ttlMs, now })
  const learning = learningRoutes(store, auth, development, now)
  const community = communityRoutes(store, auth, now)
  app.use('/api/auth', auth.router)
  app.use('/api/forum', community.forum)
  app.use('/api/mentee', learning.mentee, community.participant)
  app.use('/api/mentor', learning.mentor)
  app.use('/api/admin', adminRoutes(store, auth, now))
  app.use('/api', (_req, _res, next) =>
    next(new HttpError(404, 'Endpoint tidak ditemukan.')),
  )
  if (staticDir) {
    app.use(express.static(resolve(staticDir)))
    app.use((req, res, next) => {
      if (req.method !== 'GET' || !req.accepts('html')) {
        next()
        return
      }
      res.sendFile(resolve(staticDir, 'index.html'))
    })
  }
  app.use(endpointError)
  return app
}
