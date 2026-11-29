import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { weights, type MatchWeights } from '../src/matching'
import { wibDate, type Metrics, type PremiumStatus } from '../src/models'
import type { Auth } from './auth'
import { requireValue, text } from './http'
import { safeUser, type Account, type Database, type Store } from './store'

function metrics(data: Database): Metrics {
  const participants = data.accounts.filter(
    (account) => !account.demo && account.role !== 'admin',
  )
  const ids = new Set(participants.map((account) => account.id))
  const sessions = data.sessions.filter(
    (session) =>
      session.status === 'selesai' &&
      ids.has(session.menteeId) &&
      ids.has(session.personId),
  )
  const ratings = sessions.flatMap((session) =>
    session.review ? [session.review.rating] : [],
  )
  const feedback = data.matches.filter(
    (item) =>
      item.relevant !== undefined &&
      ids.has(item.userId) &&
      ids.has(item.personId),
  )
  return {
    registrations: participants.length,
    completed: sessions.length,
    returning: participants.filter((item) => item.signInDays.length >= 2)
      .length,
    paid: new Set(
      data.transactions
        .filter((item) => item.status === 'dibayar' && ids.has(item.userId))
        .map((item) => item.userId),
    ).size,
    relevance: feedback.length
      ? Math.round(
          (100 * feedback.filter((item) => item.relevant).length) /
            feedback.length,
        )
      : 0,
    average: ratings.length
      ? Math.round(
          (10 * ratings.reduce((sum, rating) => sum + rating, 0)) /
            ratings.length,
        ) / 10
      : 0,
    answered: feedback.length,
    reviews: ratings.length,
  }
}
export function adminRoutes(store: Store, auth: Auth, now: () => number) {
  const router = Router()
  router.use(auth.requireRole('admin'))
  const record = (
    data: Database,
    actor: Account,
    action: string,
    target: string,
  ) =>
    data.audit.unshift({
      id: randomUUID(),
      admin: actor.email,
      action,
      target,
      date: new Date(now()).toISOString(),
    })
  router.get('/metrics', (_req, res) => res.json(metrics(store.data)))
  router.get('/users', (_req, res) =>
    res.json(
      store.data.accounts
        .filter((account) => account.role !== 'admin')
        .map((account) => ({
          ...safeUser(account),
          active: account.active,
          evidenceName: account.evidence?.name,
        })),
    ),
  )
  router.patch('/users/:id', (req, res) => {
    requireValue(typeof req.body?.active === 'boolean', 'Pilih status akun.')
    store.change((data) => {
      const account = data.accounts.find(
        (item) => item.id === req.params.id && item.role !== 'admin',
      )
      requireValue(account, 'Pengguna tidak ditemukan.', 404)
      account.active = req.body.active
      record(
        data,
        auth.current(res),
        account.active ? 'Aktifkan akun' : 'Nonaktifkan akun',
        account.email,
      )
    })
    if (!req.body.active) auth.revokeUser(String(req.params.id))
    res.json({ ok: true })
  })
  router.get('/verification', (_req, res) =>
    res.json(
      store.data.accounts
        .filter((account) => account.role === 'mentor')
        .map((account) => ({
          ...safeUser(account),
          active: account.active,
          evidenceName: account.evidence?.name,
          mentor: account.mentor,
        })),
    ),
  )
  router.get('/verification/:id/evidence', (req, res) => {
    const account = store.data.accounts.find(
      (item) => item.id === req.params.id && item.role === 'mentor',
    )
    requireValue(account?.evidence, 'Bukti tidak ditemukan.', 404)
    const evidence = account.evidence
    res
      .attachment(evidence.name)
      .type(evidence.type)
      .send(Buffer.from(evidence.data, 'base64'))
  })
  router.patch('/verification/:id', (req, res) => {
    const verification = req.body?.verification
    const note = text(req.body?.note, 400)
    requireValue(
      (verification === 'disetujui' || verification === 'ditolak') && note,
      'Pilih keputusan dan isi catatan.',
    )
    store.change((data) => {
      const account = data.accounts.find(
        (item) => item.id === req.params.id && item.role === 'mentor',
      )
      requireValue(
        account && account.verification === 'menunggu',
        'Mentor tidak menunggu verifikasi.',
        404,
      )
      account.verification = verification
      account.verificationNote = note
      record(
        data,
        auth.current(res),
        'Verifikasi ' + verification,
        account.email,
      )
    })
    res.json({ ok: true })
  })
  router.get('/reports', (_req, res) =>
    res.json(
      store.data.reports.map(({ reporterId: _reporter, ...item }) => item),
    ),
  )
  router.patch('/reports/:id', (req, res) => {
    const action = req.body?.action
    requireValue(
      action === 'disembunyikan' || action === 'dihapus',
      'Tindakan moderasi tidak dikenali.',
    )
    store.change((data) => {
      const report = data.reports.find(
        (item) => item.id === req.params.id && item.status !== 'dihapus',
      )
      requireValue(report, 'Laporan tidak ditemukan.', 404)
      const question = data.questions.find(
        (item) =>
          item.id === report.targetId ||
          item.answers.some((answer) => answer.id === report.targetId),
      )
      requireValue(question, 'Konten tidak ditemukan.', 404)
      const target = report.targetId
      if (question.id === target) {
        if (action === 'dihapus') {
          const removed = new Set([
            target,
            ...question.answers.map((answer) => answer.id),
          ])
          data.questions = data.questions.filter((item) => item.id !== target)
          data.reports.forEach((item) => {
            if (removed.has(item.targetId)) item.status = 'dihapus'
          })
        } else question.hidden = true
      } else {
        if (action === 'dihapus')
          question.answers = question.answers.filter(
            (item) => item.id !== target,
          )
        else question.answers.find((item) => item.id === target)!.hidden = true
        if (question.bestId === target) question.bestId = undefined
      }
      data.reports.forEach((item) => {
        if (item.targetId === target) item.status = action
      })
      record(data, auth.current(res), 'Forum ' + action, target)
    })
    res.json({ ok: true })
  })
  router.get('/transactions', (_req, res) => res.json(store.data.transactions))
  router.post('/transactions', (req, res) => {
    const { userId, amount, date, status } = req.body ?? {}
    const user = store.data.accounts.find(
      (item) => item.id === userId && item.role === 'mentee',
    )
    const instant =
      typeof date === 'string'
        ? new Date(date + 'T12:00:00+07:00')
        : new Date(NaN)
    requireValue(
      user &&
        Number.isSafeInteger(amount) &&
        amount > 0 &&
        amount <= 100_000_000 &&
        validStatus(status) &&
        !Number.isNaN(instant.getTime()) &&
        wibDate(instant) === date,
      'Periksa pengguna, nominal, tanggal, dan status.',
    )
    store.change((data) => {
      data.transactions.unshift({
        id: randomUUID(),
        userId,
        amount,
        date,
        status,
        userName: user.name,
      })
      record(data, auth.current(res), 'Catat transaksi Premium', user.email)
    })
    res.status(201).json({ ok: true })
  })
  router.patch('/transactions/:id', (req, res) => {
    const status = req.body?.status
    requireValue(validStatus(status), 'Status transaksi tidak dikenali.')
    store.change((data) => {
      const item = data.transactions.find((item) => item.id === req.params.id)
      requireValue(item, 'Transaksi tidak ditemukan.', 404)
      item.status = status
      record(data, auth.current(res), 'Ubah status transaksi Premium', item.id)
    })
    res.json({ ok: true })
  })
  router.get('/weights', (_req, res) => res.json(store.data.weights))
  router.put('/weights', (req, res) => {
    const keys = Object.keys(weights) as (keyof MatchWeights)[]
    const next = Object.fromEntries(
      keys.map((key) => [key, req.body?.[key]]),
    ) as MatchWeights
    requireValue(
      keys.every(
        (key) =>
          Number.isInteger(next[key]) && next[key] >= 0 && next[key] <= 100,
      ) && keys.reduce((sum, key) => sum + next[key], 0) === 100,
      'Jumlah bobot harus 100 dan setiap nilai harus bilangan bulat 0–100.',
    )
    store.change((data) => {
      const old = data.weights
      data.weights = next
      record(
        data,
        auth.current(res),
        'Ubah bobot pencocokan',
        keys.map((key) => key + ' ' + old[key] + ' → ' + next[key]).join(', '),
      )
    })
    res.json(next)
  })
  router.get('/feedback', (_req, res) =>
    res.json({
      surveys: store.data.surveys.map(({ userId: _userId, ...item }) => item),
      recommendations: store.data.matches
        .filter((item) => item.relevant !== undefined)
        .map(({ userId: _userId, ...item }) => item),
    }),
  )
  router.get('/activity', (_req, res) => res.json(store.data.audit))
  return router
}
function validStatus(status: unknown): status is PremiumStatus {
  return status === 'diminta' || status === 'dibayar' || status === 'batal'
}
