import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type {
  AuditEntry,
  ForumQuestion,
  MatchResult,
  Metrics,
  ReportItem,
  Session,
  Transaction,
  User,
} from '../src/models'
import { days } from '../src/models'
import { createApp } from './app'
import { addSeedAdmin } from './auth'
import { openStore } from './store'

const password = randomBytes(18).toString('hex')
const now = Date.parse('2026-11-29T00:00:00Z')
const profile = {
  program: 'Informatika',
  year: '2024',
  subjects: ['Basis Data'],
  modes: ['Online'],
  bio: 'Contoh',
  availability: days.map((day) => ({ day, slot: 'Malam' })),
}
const evidence = {
  name: 'contoh.pdf',
  type: 'application/pdf',
  data: Buffer.from('%PDF-1.4\n% contoh').toString('base64'),
}
const need = {
  subject: 'Basis Data',
  level: 'Pemula',
  slot: 'Malam',
  mode: 'Online',
}

function serve(options: Parameters<typeof createApp>[0]) {
  const instance = createApp(options).listen(0, '127.0.0.1')
  return new Promise<{ url: string; stop: () => void }>((resolve) =>
    instance.once('listening', () => {
      resolve({
        url: 'http://127.0.0.1:' + (instance.address() as AddressInfo).port,
        stop: () => {
          instance.closeAllConnections()
          instance.close()
        },
      })
    }),
  )
}
function client(base: string) {
  let cookie = ''
  return async <Result = unknown>(
    url: string,
    method = 'GET',
    data?: unknown,
  ) => {
    const response = await fetch(base + '/api' + url, {
      method,
      headers: { cookie, 'Content-Type': 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify(data ?? {}),
    })
    if (response.headers.has('set-cookie'))
      cookie = response.headers.get('set-cookie')!.split(';')[0]
    return {
      status: response.status,
      headers: response.headers,
      result: (await response.json()) as Result,
    }
  }
}
const register = (name: string) => ({
  name,
  email: name + '@student.ums.ac.id',
  password,
  consent: true,
})

describe('Pemisahan akses di API', () => {
  const store = openStore()
  let instance: Awaited<ReturnType<typeof serve>>
  let mentee: ReturnType<typeof client>
  let mentor: ReturnType<typeof client>
  let admin: ReturnType<typeof client>
  let second: ReturnType<typeof client>
  let pending: User

  beforeAll(async () => {
    instance = await serve({ store, development: true, now: () => now })
    mentee = client(instance.url)
    mentor = client(instance.url)
    admin = client(instance.url)
    second = client(instance.url)
    expect((await mentee('/auth/mentee/demo', 'POST')).status).toBe(200)
    expect((await admin('/auth/admin/demo', 'POST')).status).toBe(200)
    const registration = await mentor<User>('/auth/mentor/register', 'POST', {
      ...register('mentor-uji'),
      mentor: profile,
      evidence,
      role: 'admin',
    })
    expect(registration.status).toBe(200)
    pending = registration.result
    expect(pending.role).toBe('mentor')
    expect(pending.verification).toBe('menunggu')
    expect(
      (
        await second<User>('/auth/mentee/register', 'POST', {
          ...register('mentee-kedua'),
          role: 'admin',
        })
      ).result.role,
    ).toBe('mentee')
  }, 30_000)
  afterAll(() => instance?.stop())

  it('mengembalikan 401 untuk semua peran tanpa sesi', async () => {
    const guest = client(instance.url)
    for (const path of [
      '/mentee/people',
      '/mentee/sessions',
      '/mentor/sessions',
      '/mentor/verification',
      '/admin/metrics',
      '/forum',
    ]) {
      expect((await guest(path)).status).toBe(401)
    }
    expect(
      (await guest('/auth/admin/register', 'POST', register('admin-luar')))
        .status,
    ).toBe(404)
  })
  it('menolak akses lintas peran pada data atau tindakan', async () => {
    for (const path of [
      '/mentor/sessions',
      '/mentor/verification',
      '/admin/metrics',
      '/admin/verification/' + pending.id + '/evidence',
    ]) {
      expect((await mentee(path)).status).toBe(403)
    }
    for (const path of ['/admin/metrics', '/mentee/people', '/mentee/sessions'])
      expect((await mentor(path)).status).toBe(403)
    expect((await mentee('/admin/weights', 'PUT', {})).status).toBe(403)
    expect((await admin('/mentor/sessions')).status).toBe(403)
  })
  it('membatasi mentor yang menunggu dan hanya mencocokkan mentor disetujui', async () => {
    expect(
      (await mentor<User>('/mentor/verification')).result.verification,
    ).toBe('menunggu')
    expect((await mentor('/mentor/sessions')).status).toBe(403)
    expect((await mentor<ForumQuestion[]>('/forum')).status).toBe(403)
    const before = (await mentee('/mentee/match', 'POST', need))
      .result as MatchResult[]
    expect(before.map((item) => item.person.id)).not.toContain(pending.id)
    expect(before.map((item) => item.person.id)).not.toContain('m6')
    const proof = await fetch(
      instance.url + '/api/admin/verification/' + pending.id + '/evidence',
    )
    expect(proof.status).toBe(401)
    expect(
      (
        await admin('/admin/verification/' + pending.id, 'PATCH', {
          verification: 'disetujui',
          note: 'Bukti contoh diperiksa.',
        })
      ).status,
    ).toBe(200)
    expect(
      (await mentor<User>('/mentor/verification')).result.verification,
    ).toBe('disetujui')
    const after = (await mentee('/mentee/match', 'POST', need))
      .result as MatchResult[]
    expect(after.map((item) => item.person.id)).toContain(pending.id)
  })
  it('mengisolasi sesi dan masukan per peserta dan menerapkan alur jadwal', async () => {
    const day = '2026-12-01'
    const booking = await mentee('/mentee/sessions', 'POST', {
      personId: pending.id,
      subject: 'Basis Data',
      mode: 'Online',
      date: day,
      time: '19:00',
    })
    expect(booking.status).toBe(201)
    const session = booking.result as Session
    const path = '/sessions/' + session.id
    expect((await second('/mentee/sessions')).result).toEqual([])
    expect(
      (await second('/mentee' + path, 'PATCH', { action: 'cancel' })).status,
    ).toBe(404)
    const otherMentor = client(instance.url)
    await otherMentor('/auth/mentor/demo', 'POST')
    expect(
      (await otherMentor('/mentor' + path, 'PATCH', { action: 'accept' }))
        .status,
    ).toBe(404)
    expect(
      (await mentee('/mentee' + path, 'PATCH', { action: 'accept' })).status,
    ).toBe(403)
    expect(
      (
        await mentor('/mentor' + path, 'PATCH', {
          action: 'reschedule',
          date: day,
          time: '20:00',
        })
      ).status,
    ).toBe(200)
    expect(
      (await mentee('/mentee' + path, 'PATCH', { action: 'accept-date' }))
        .result,
    ).toMatchObject({ time: '20:00', status: 'diterima' })
    expect(
      (await mentor('/mentor' + path, 'PATCH', { action: 'complete' })).status,
    ).toBe(200)
    expect(
      (
        await mentee('/mentee' + path + '/review', 'POST', {
          rating: 5,
          text: 'Ulasan contoh',
        })
      ).status,
    ).toBe(200)
    expect((await mentor('/mentor/sessions')).result).toMatchObject([
      { id: session.id, review: { rating: 5 } },
    ])
    const matches = (await mentee('/mentee/match', 'POST', need))
      .result as MatchResult[]
    const feedback = '/mentee/match/' + matches[0].log.id
    expect((await second(feedback, 'PATCH', { relevant: true })).status).toBe(
      404,
    )
    expect((await mentee(feedback, 'PATCH', { relevant: true })).status).toBe(
      200,
    )
    expect((await admin<Metrics>('/admin/metrics')).result.completed).toBe(0)
  })
  it('menjaga anonimitas forum dan mencatat moderasi serta transaksi', async () => {
    await second('/forum/questions', 'POST', {
      title: 'Contoh pertanyaan',
      body: 'Cara memakai JOIN?',
      subject: 'Basis Data',
      anonymous: true,
    })
    const question = (await mentor<ForumQuestion[]>('/forum')).result[0]
    expect(question.name).toBe('Anonim')
    expect(question).not.toHaveProperty('userId')
    await mentor('/forum/questions/' + question.id + '/answers', 'POST', {
      body: 'Contoh jawaban',
    })
    const answer = (await second<ForumQuestion[]>('/forum')).result[0]
      .answers[0]
    expect(
      (
        await mentor('/forum/questions/' + question.id + '/best', 'PATCH', {
          answerId: answer.id,
        })
      ).status,
    ).toBe(404)
    expect(
      (
        await second('/forum/questions/' + question.id + '/best', 'PATCH', {
          answerId: answer.id,
        })
      ).status,
    ).toBe(200)
    await second('/forum/posts/' + answer.id + '/report', 'POST', {
      reason: 'Simulasi moderasi',
    })
    const report = (await admin<ReportItem[]>('/admin/reports')).result[0]
    expect(
      (
        await admin('/admin/reports/' + report.id, 'PATCH', {
          action: 'disembunyikan',
        })
      ).status,
    ).toBe(200)
    expect((await second<ForumQuestion[]>('/forum')).result[0].answers).toEqual(
      [],
    )
    const request = await second<Transaction>('/mentee/premium', 'POST')
    expect(
      (
        await admin('/admin/transactions/' + request.result.id, 'PATCH', {
          status: 'dibayar',
        })
      ).status,
    ).toBe(200)
    expect((await admin<Metrics>('/admin/metrics')).result.paid).toBe(1)
    expect(
      (await admin<AuditEntry[]>('/admin/activity')).result.some(
        (item: { action: string }) => item.action === 'Forum disembunyikan',
      ),
    ).toBe(true)
  })
  it('memakai bcrypt dan memutus akses akun yang dinonaktifkan', async () => {
    const account = store.data.accounts.find((item) => item.id === pending.id)!
    expect(account.hash).toMatch(/^\$2[ab]\$/)
    expect(account.hash).not.toContain(password)
    expect(
      (await admin('/admin/users/' + pending.id, 'PATCH', { active: false }))
        .status,
    ).toBe(200)
    expect((await mentor<User>('/mentor/verification')).status).toBe(401)
  })
})

describe('Sesi dan pembatasan login', () => {
  it('mengunci setelah lima kegagalan dan memulihkan setelah batas waktu', async () => {
    let clock = now
    const store = openStore()
    await addSeedAdmin(store, 'admin-test@example.invalid', password)
    const instance = await serve({ store, now: () => clock, ttlMs: 5_000 })
    const call = client(instance.url)
    try {
      for (let index = 0; index < 5; index++) {
        expect(
          (
            await call('/auth/admin/login', 'POST', {
              email: 'admin-test@example.invalid',
              password: 'salah',
            })
          ).status,
        ).toBe(401)
      }
      const blocked = await call('/auth/admin/login', 'POST', {
        email: 'admin-test@example.invalid',
        password,
      })
      expect(blocked.status).toBe(429)
      expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0)
      clock += 900_001
      const login = await call('/auth/admin/login', 'POST', {
        email: 'admin-test@example.invalid',
        password,
      })
      expect(login.status).toBe(200)
      expect(login.headers.get('set-cookie')).toMatch(
        /HttpOnly; Secure; SameSite=Strict/,
      )
      expect((await call('/admin/metrics')).status).toBe(200)
      clock += 5001
      expect((await call('/admin/metrics')).status).toBe(401)
      expect((await call('/auth/capabilities')).result).toEqual({ demo: false })
      expect((await call('/auth/admin/demo', 'POST')).status).toBe(404)
    } finally {
      instance.stop()
    }
  }, 30_000)
})
