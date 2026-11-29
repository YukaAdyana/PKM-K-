import { createHash, randomBytes, randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import {
  Router,
  type Request,
  type Response,
  type RequestHandler,
} from 'express'
import {
  days,
  modes,
  programs,
  slots,
  wibDate,
  type Evidence,
  type MentorProfile,
  type Role,
} from '../src/models'
import { people } from '../src/domain'
import { HttpError, requireValue, text, values } from './http'
import { safeUser, type Account, type Store } from './store'

export const subjects = [
  ...new Set(people.flatMap((person) => person.subjects)),
].sort()
const emailPattern = /^[^\s@]+@student\.ums\.ac\.id$/i
const cookieName = 'studymate_session'
const roles = ['mentee', 'mentor', 'admin'] as const
const hashRounds = 12
const dummyHash = bcrypt.hashSync(randomBytes(32).toString('hex'), hashRounds)
const demoIds: Record<Role, string> = {
  mentee: 'demo-mentee',
  mentor: 'm1',
  admin: 'demo-admin',
}
const digest = (token: string) =>
  createHash('sha256').update(token).digest('hex')

export function mentorProfile(body: Record<string, unknown>): MentorProfile {
  const program = text(body.program)
  const year = text(body.year, 12)
  const offered = values(body.subjects, subjects)
  const formats = values(body.modes, modes)
  const availability = days.flatMap((day) =>
    slots
      .filter(
        (slot) =>
          Array.isArray(body.availability) &&
          body.availability.some(
            (item) => item?.day === day && item?.slot === slot,
          ),
      )
      .map((slot) => ({ day, slot })),
  )
  requireValue(
    programs.includes(program) && /^(20[0-9]{2}|Lainnya)$/.test(year),
    'Lengkapi prodi dan angkatan.',
  )
  requireValue(
    offered.length && formats.length,
    'Pilih mata kuliah dan format belajar.',
  )
  return {
    program,
    year,
    subjects: offered,
    modes: formats,
    availability,
    bio: text(body.bio, 450),
  }
}

export function uploadedEvidence(input: unknown): Evidence {
  const file = input as Partial<Evidence> | undefined
  const data = typeof file?.data === 'string' ? file.data : ''
  const name = text(file?.name, 100).replace(/[^a-z0-9_. -]/gi, '_') || 'bukti'
  const type = file?.type
  requireValue(
    type === 'application/pdf' || type === 'image/png' || type === 'image/jpeg',
    'Unggah bukti dalam format PDF, PNG, atau JPG.',
  )
  requireValue(
    data.length <= 2_800_000 && /^[a-z0-9+/]+={0,2}$/i.test(data),
    'Ukuran bukti maksimal 2 MB.',
  )
  const bytes = Buffer.from(data, 'base64')
  const signature =
    type === 'application/pdf'
      ? '255044462d'
      : type === 'image/png'
        ? '89504e470d0a1a0a'
        : 'ffd8ff'
  requireValue(
    bytes.length <= 2 * 1024 * 1024 &&
      bytes.toString('hex', 0, 8).startsWith(signature),
    'Isi berkas tidak sesuai format bukti.',
  )
  return { name, type, data }
}

export function createAuth(
  store: Store,
  options: { development: boolean; ttlMs: number; now: () => number },
) {
  const router = Router()
  const sessions = new Map<string, { accountId: string; expires: number }>()
  const limits = new Map<string, { count: number; until: number }>()
  const cookieOptions = {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: !options.development,
    path: '/',
  }
  const lockTime = 15 * 60 * 1000

  function token(req: Request) {
    return req.headers.cookie
      ?.split(';')
      .map((item) => item.trim())
      .find((item) => item.startsWith(cookieName + '='))
      ?.split('=')[1]
  }
  function revoke(req: Request) {
    const key = token(req)
    if (key) sessions.delete(digest(key))
  }
  function findAccount(req: Request) {
    const key = token(req)
    if (!key) return undefined
    const id = digest(key)
    const session = sessions.get(id)
    if (!session) return undefined
    const account = store.data.accounts.find(
      (item) => item.id === session.accountId && item.active,
    )
    if (
      session.expires <= options.now() ||
      !account ||
      (account.demo && !options.development)
    ) {
      sessions.delete(id)
      return undefined
    }
    return account
  }
  function issue(req: Request, res: Response, account: Account) {
    revoke(req)
    for (const [key, saved] of sessions)
      if (saved.expires <= options.now()) sessions.delete(key)
    const day = wibDate(new Date(options.now()))
    if (!account.demo && !account.signInDays.includes(day))
      store.change((data) => {
        const saved = data.accounts.find((item) => item.id === account.id)!
        saved.signInDays = [...saved.signInDays.slice(-1), day]
      })
    const key = randomBytes(32).toString('base64url')
    sessions.set(digest(key), {
      accountId: account.id,
      expires: options.now() + options.ttlMs,
    })
    res.cookie(cookieName, key, { ...cookieOptions, maxAge: options.ttlMs })
    res.json(safeUser(account))
  }
  function checkLimit(
    res: Response,
    key: string,
    limit: number,
    increment = false,
  ) {
    const now = options.now()
    for (const [id, value] of limits) if (value.until <= now) limits.delete(id)
    const record = limits.get(key)
    if (record && record.count >= limit) {
      res.set('Retry-After', String(Math.ceil((record.until - now) / 1000)))
      throw new HttpError(
        429,
        'Terlalu banyak percobaan. Tunggu beberapa menit sebelum mencoba lagi.',
      )
    }
    if (increment) {
      const count = (record?.count ?? 0) + 1
      const until =
        count >= limit ? now + lockTime : (record?.until ?? now + lockTime)
      limits.set(key, { count, until })
    }
  }
  function requireRole(...allowed: Role[]): RequestHandler {
    return (req, res, next) => {
      const account = findAccount(req)
      if (!account) {
        next(new HttpError(401, 'Silakan masuk untuk melanjutkan.'))
        return
      }
      if (!allowed.includes(account.role)) {
        next(new HttpError(403, 'Halaman ini untuk peran lain.'))
        return
      }
      res.locals.account = account
      next()
    }
  }
  const requireVerified: RequestHandler = (_req, res, next) => {
    const account = res.locals.account as Account
    if (account.role === 'mentor' && account.verification !== 'disetujui') {
      next(new HttpError(403, 'Akun mentor masih memerlukan persetujuan.'))
      return
    }
    next()
  }
  const current = (res: Response) => res.locals.account as Account
  router.get('/capabilities', (_req, res) =>
    res.json({ demo: options.development }),
  )
  router.get('/me', (req, res) => {
    const account = findAccount(req)
    res.json(account ? safeUser(account) : null)
  })
  router.post('/logout', (req, res) => {
    revoke(req)
    res.clearCookie(cookieName, cookieOptions)
    res.json({ ok: true })
  })

  for (const role of roles) {
    router.post('/' + role + '/login', async (req, res) => {
      const email = text(req.body?.email, 254).toLowerCase()
      const password =
        typeof req.body?.password === 'string' ? req.body.password : ''
      const ip = 'ip:' + req.ip
      const actor = 'actor:' + role + ':' + email
      checkLimit(res, ip, 30, true)
      checkLimit(res, actor, 5, true)
      const account = store.data.accounts.find(
        (item) =>
          item.email === email &&
          item.role === role &&
          item.active &&
          !item.demo,
      )
      const valid =
        Buffer.byteLength(password) <= 72 &&
        (await bcrypt.compare(password, account?.hash ?? dummyHash))
      requireValue(
        valid && account,
        'Email atau kata sandi tidak cocok untuk peran ini.',
        401,
      )
      limits.delete(actor)
      issue(req, res, account)
    })
    if (options.development)
      router.post('/' + role + '/demo', (req, res) => {
        checkLimit(res, 'demo:' + req.ip, 60, true)
        const account = store.data.accounts.find(
          (item) => item.id === demoIds[role] && item.demo && item.active,
        )
        requireValue(account, 'Akun demo belum tersedia.', 404)
        issue(req, res, account)
      })
  }

  for (const role of ['mentee', 'mentor'] as const)
    router.post('/' + role + '/register', async (req, res) => {
      checkLimit(res, 'signup:' + req.ip, 15, true)
      const body = req.body ?? {}
      const name = text(body.name, 80)
      const email = text(body.email, 254).toLowerCase()
      const password = typeof body.password === 'string' ? body.password : ''
      requireValue(
        emailPattern.test(email),
        'Gunakan email @student.ums.ac.id.',
      )
      requireValue(
        name &&
          password.length >= 8 &&
          Buffer.byteLength(password) <= 72 &&
          body.consent === true,
        'Isi nama, persetujuan, dan kata sandi 8–72 byte.',
      )
      const mentor =
        role === 'mentor' ? mentorProfile(body.mentor ?? {}) : undefined
      const evidence =
        role === 'mentor' ? uploadedEvidence(body.evidence) : undefined
      requireValue(
        !store.data.accounts.some((item) => item.email === email),
        'Email sudah terdaftar.',
        409,
      )
      const hash = await bcrypt.hash(password, hashRounds)
      const account: Account = {
        id: randomUUID(),
        role,
        name,
        email,
        hash,
        active: true,
        demo: false,
        signInDays: [],
        consentAt: new Date(options.now()).toISOString(),
        mentor,
        evidence,
        verification: mentor ? 'menunggu' : undefined,
      }
      store.change((data) => {
        requireValue(
          !data.accounts.some((item) => item.email === email),
          'Email sudah terdaftar.',
          409,
        )
        data.accounts.push(account)
      })
      issue(req, res, account)
    })
  function revokeUser(accountId: string) {
    for (const [key, session] of sessions)
      if (session.accountId === accountId) sessions.delete(key)
  }
  return { router, current, requireRole, requireVerified, revokeUser }
}

export async function addSeedAdmin(
  store: Store,
  email: string,
  password: string,
) {
  email = email.trim().toLowerCase()
  requireValue(
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
      password.length >= 12 &&
      Buffer.byteLength(password) <= 72,
    'Isi STUDYMATE_ADMIN_EMAIL dan STUDYMATE_ADMIN_PASSWORD (minimal 12 karakter, maksimal 72 byte).',
  )
  const existing = store.data.accounts.find(
    (account) => account.email === email,
  )
  requireValue(
    !existing || (existing.role === 'admin' && !existing.demo),
    'Email sudah dipakai peran lain.',
    409,
  )
  if (existing) return false
  const hash = await bcrypt.hash(password, hashRounds)
  store.change((data) => {
    requireValue(
      !data.accounts.some((account) => account.email === email),
      'Email sudah dipakai.',
      409,
    )
    data.accounts.push({
      id: randomUUID(),
      name: 'Admin STUDYMATE',
      email,
      role: 'admin',
      hash,
      active: true,
      demo: false,
      signInDays: [],
    })
  })
  return true
}

export function seedDemo(store: Store) {
  if (
    roles.every((role) =>
      store.data.accounts.some((account) => account.id === demoIds[role]),
    )
  )
    return
  const common = { hash: '', demo: true, active: true, signInDays: [] }
  const mentor = people.find((person) => person.id === demoIds.mentor)!
  const accounts: Account[] = [
    {
      ...common,
      id: demoIds.mentee,
      role: 'mentee',
      name: 'Mahasiswa Demo',
      email: 'mentee@demo.invalid',
      profile: {
        program: 'Informatika',
        year: '2024',
        subjects: ['Basis Data'],
        level: 'Pemula',
        slots: ['Malam'],
        interests: 'Pemrograman',
      },
    },
    {
      ...common,
      id: demoIds.mentor,
      role: 'mentor',
      name: mentor.name,
      email: 'mentor@demo.invalid',
      verification: 'disetujui',
      mentor: {
        program: mentor.program,
        year: String(mentor.year),
        subjects: mentor.subjects,
        modes: mentor.modes,
        bio: mentor.bio,
        availability: days.flatMap((day) =>
          mentor.slots.map((slot) => ({ day, slot })),
        ),
      },
    },
    {
      ...common,
      id: demoIds.admin,
      role: 'admin',
      name: 'Admin Demo',
      email: 'admin@demo.invalid',
    },
  ]
  store.change((data) => {
    data.accounts.push(
      ...accounts.filter(
        (account) => !data.accounts.some((item) => item.id === account.id),
      ),
    )
  })
}
export type Auth = ReturnType<typeof createAuth>
