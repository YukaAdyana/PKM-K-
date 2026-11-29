import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { people, type Need, type Person } from '../src/domain'
import { rankMentors } from '../src/matching'
import {
  days,
  levels,
  modes,
  programs,
  slots,
  times,
  wibDate,
  weekday,
  type Session,
  type SessionAction,
} from '../src/models'
import { mentorProfile, subjects, uploadedEvidence, type Auth } from './auth'
import { requireValue, text, values } from './http'
import { safeUser, type Account, type Store } from './store'

export function catalogue(store: Store, development: boolean): Person[] {
  const live = store.data.accounts
    .filter(
      (item) =>
        item.role === 'mentor' &&
        item.active &&
        item.verification === 'disetujui' &&
        item.mentor &&
        (development || !item.demo),
    )
    .map((item): Person => {
      const profile = item.mentor!
      const reviews = store.data.sessions
        .filter((session) => session.personId === item.id && session.review)
        .map((session) => session.review!.rating)
      const sample =
        development && item.demo
          ? people.find((person) => person.id === item.id)
          : undefined
      return {
        id: item.id,
        name: item.name,
        program: profile.program,
        year: Number(profile.year) || 0,
        subjects: profile.subjects,
        topics: sample?.topics ?? [],
        slots: [...new Set(profile.availability.map((item) => item.slot))],
        modes: profile.modes,
        level: 'Mahir',
        rating: reviews.length
          ? reviews.reduce((sum, value) => sum + value, 0) / reviews.length
          : (sample?.rating ?? 0),
        verified: true,
        role: 'mentor',
        bio: profile.bio,
      }
    })
  return development
    ? [
        ...live,
        ...people.filter(
          (person) =>
            person.id !== 'm1' && (person.role === 'peer' || person.verified),
        ),
      ]
    : live
}

function available(person: Person, store: Store, date: string) {
  const profile = store.data.accounts.find(
    (account) => account.id === person.id,
  )?.mentor
  const slots = profile
    ? profile.availability
        .filter((item) => item.day === weekday(date))
        .map((item) => item.slot)
    : person.slots
  return slots.flatMap((slot) => times[slot]).sort()
}
function checkDate(date: string, time: string, now: () => number) {
  const instant = new Date(date + 'T' + time + ':00+07:00')
  requireValue(
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      /^\d{2}:\d{2}$/.test(time) &&
      instant.getTime() > now() &&
      wibDate(instant) === date,
    'Pilih tanggal dan jam WIB yang akan datang.',
  )
}
function checkConflict(
  sessions: Session[],
  personId: string,
  menteeId: string,
  date: string,
  time: string,
  id?: string,
) {
  requireValue(
    !sessions.some(
      (item) =>
        item.id !== id &&
        ['menunggu', 'diterima'].includes(item.status) &&
        (item.personId === personId || item.menteeId === menteeId) &&
        [item, item.proposal].some(
          (slot) => slot?.date === date && slot?.time === time,
        ),
    ),
    'Slot sudah dipakai untuk sesi lain.',
    409,
  )
}
const sessionActions: SessionAction[] = [
  'accept',
  'reject',
  'complete',
  'cancel',
  'reschedule',
  'accept-date',
]

export function learningRoutes(
  store: Store,
  auth: Auth,
  development: boolean,
  now: () => number,
) {
  const mentee = Router()
  const mentor = Router()
  mentee.use(auth.requireRole('mentee'))
  mentor.use(auth.requireRole('mentor'))
  mentor.get('/verification', (_req, res) => {
    const { verification, verificationNote } = auth.current(res)
    res.json({ verification, verificationNote })
  })
  mentor.use(auth.requireVerified)
  const getCatalogue = () => catalogue(store, development)

  mentee.patch('/profile', (req, res) => {
    const actor = auth.current(res)
    const body = req.body ?? {}
    const profile = body.profile
    if (profile) {
      requireValue(
        programs.includes(profile.program) &&
          /^(20[0-9]{2}|Lainnya)$/.test(profile.year) &&
          levels.includes(profile.level),
        'Periksa prodi, angkatan, dan tingkat kemampuan.',
      )
    }
    const user = store.change((data) => {
      const account = data.accounts.find((item) => item.id === actor.id)!
      if (profile) {
        const selectedSubjects = values(profile.subjects, subjects)
        const selectedSlots = values(profile.slots, slots)
        requireValue(
          selectedSubjects.length && selectedSlots.length,
          'Pilih mata kuliah dan waktu belajar.',
        )
        account.profile = {
          program: profile.program,
          year: profile.year,
          level: profile.level,
          subjects: selectedSubjects,
          slots: selectedSlots,
          interests: text(profile.interests, 150),
        }
      }
      if (body.toured === true) account.toured = true
      return safeUser(account)
    })
    res.json(user)
  })
  mentee.get('/people', (_req, res) => res.json(getCatalogue()))
  mentee.get('/top', (_req, res) => {
    const profile = auth.current(res).profile
    if (!profile) {
      res.json([])
      return
    }
    const need: Need = {
      subject: profile.subjects[0] ?? '',
      slot: profile.slots[0] ?? '',
      program: profile.program,
      level: profile.level,
      mode: '',
      topic: '',
      urgent: false,
    }
    res.json(rankMentors(need, getCatalogue(), store.data.weights).slice(0, 3))
  })
  mentee.get('/people/:id/slots', (req, res) => {
    const person = getCatalogue().find((item) => item.id === req.params.id)
    const date = text(req.query.date, 10)
    requireValue(person, 'Profil tidak tersedia.', 404)
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(new Date(date + 'T12:00:00+07:00').getTime())
    ) {
      res.json([])
      return
    }
    res.json(
      available(person, store, date).filter(
        (time) => new Date(date + 'T' + time + ':00+07:00').getTime() > now(),
      ),
    )
  })
  mentee.post('/match', (req, res) => {
    const actor = auth.current(res)
    const body = req.body ?? {}
    requireValue(
      subjects.includes(body.subject) && levels.includes(body.level),
      'Pilih mata kuliah dan tingkat kemampuan.',
    )
    requireValue(
      (!body.slot || slots.includes(body.slot)) &&
        (!body.mode || modes.includes(body.mode)),
      'Periksa waktu dan format.',
    )
    const need: Need = {
      subject: body.subject,
      level: body.level,
      slot: text(body.slot),
      mode: text(body.mode),
      program: actor.profile?.program ?? '',
      urgent: body.urgent === true,
      topic: text(body.topic, 100),
    }
    const ranked = rankMentors(need, getCatalogue(), store.data.weights)
    const results = store.change((data) =>
      ranked.map((result) => {
        const log = {
          id: randomUUID(),
          personId: result.person.id,
          score: result.score,
        }
        data.matches.push({ ...log, userId: actor.id })
        return { ...result, log }
      }),
    )
    res.json(results)
  })
  mentee.patch('/match/:id', (req, res) => {
    const actor = auth.current(res)
    requireValue(
      typeof req.body?.relevant === 'boolean',
      'Pilih Ya atau Tidak.',
    )
    store.change((data) => {
      const match = data.matches.find(
        (item) => item.id === req.params.id && item.userId === actor.id,
      )
      requireValue(match, 'Rekomendasi tidak ditemukan.', 404)
      match.relevant = req.body.relevant
    })
    res.json({ ok: true })
  })
  mentee.post('/sessions', (req, res) => {
    const actor = auth.current(res)
    const body = req.body ?? {}
    const person = getCatalogue().find((item) => item.id === body.personId)
    const date = text(body.date, 10)
    const time = text(body.time, 5)
    requireValue(person, 'Profil tidak tersedia.', 404)
    requireValue(
      person.subjects.includes(body.subject) &&
        person.modes.includes(body.mode),
      'Periksa mata kuliah dan format.',
    )
    checkDate(date, time, now)
    requireValue(
      available(person, store, date).includes(time),
      'Waktu tersebut tidak tersedia.',
    )
    const simulated =
      development &&
      !store.data.accounts.some((account) => account.id === person.id)
    const session: Session = {
      id: randomUUID(),
      menteeId: actor.id,
      personId: person.id,
      personName: person.name,
      menteeName: actor.name,
      subject: body.subject,
      date,
      time,
      mode: body.mode,
      status: 'menunggu',
      simulated,
    }
    store.change((data) => {
      checkConflict(data.sessions, person.id, actor.id, date, time)
      data.sessions.unshift(session)
    })
    res.status(201).json(session)
  })
  for (const router of [mentee, mentor]) {
    function owned(actor: Account, session: Session) {
      return actor.role === 'mentee'
        ? session.menteeId === actor.id
        : session.personId === actor.id
    }
    router.get('/sessions', (_req, res) =>
      res.json(
        store.data.sessions.filter((session) =>
          owned(auth.current(res), session),
        ),
      ),
    )
    router.patch('/sessions/:id', (req, res) => {
      const actor = auth.current(res)
      const body = req.body ?? {}
      const action: SessionAction = body.action
      requireValue(
        sessionActions.includes(action),
        'Tindakan sesi tidak dikenali.',
      )
      const updated = store.change((data) => {
        const session = data.sessions.find(
          (item) => item.id === req.params.id && owned(actor, item),
        )
        requireValue(session, 'Sesi tidak ditemukan.', 404)
        const manages =
          actor.role === 'mentor' || (development && session.simulated)
        const waiting = session.status === 'menunggu'
        const accepted = session.status === 'diterima'
        const active = waiting || accepted
        requireValue(active, 'Status sesi ini sudah final.', 409)
        const date = text(body.date, 10)
        const time = text(body.time, 5)
        switch (action) {
          case 'accept':
            requireValue(
              manages && waiting && !session.proposal,
              'Sesi belum bisa diterima.',
              403,
            )
            session.status = 'diterima'
            break
          case 'reject':
            requireValue(manages && waiting, 'Sesi belum bisa ditolak.', 403)
            session.reason = text(body.reason, 160)
            requireValue(session.reason, 'Isi alasan singkat.')
            session.status = 'ditolak'
            session.proposal = undefined
            break
          case 'complete':
            requireValue(
              manages && accepted && !session.proposal,
              'Sesi belum bisa ditandai selesai.',
              403,
            )
            session.status = 'selesai'
            break
          case 'cancel':
            session.status = 'dibatalkan'
            session.proposal = undefined
            break
          case 'reschedule': {
            requireValue(
              actor.role === 'mentor',
              'Hanya mentor yang dapat mengusulkan jadwal baru.',
              403,
            )
            checkDate(date, time, now)
            const mentor = getCatalogue().find((item) => item.id === actor.id)!
            requireValue(
              available(mentor, store, date).includes(time),
              'Jadwal harus sesuai dengan ketersediaanmu.',
            )
            checkConflict(
              data.sessions,
              session.personId,
              session.menteeId,
              date,
              time,
              session.id,
            )
            session.proposal = { date, time }
            break
          }
          case 'accept-date': {
            requireValue(
              actor.role === 'mentee' && session.proposal,
              'Belum ada usulan jadwal untuk diterima.',
              403,
            )
            const proposal = session.proposal
            checkDate(proposal.date, proposal.time, now)
            checkConflict(
              data.sessions,
              session.personId,
              session.menteeId,
              proposal.date,
              proposal.time,
              session.id,
            )
            Object.assign(session, proposal, {
              status: 'diterima',
              proposal: undefined,
            })
            break
          }
        }
        return session
      })
      res.json(updated)
    })
  }
  mentee.post('/sessions/:id/review', (req, res) => {
    const actor = auth.current(res)
    const body = req.body ?? {}
    requireValue(
      Number.isInteger(body.rating) && body.rating >= 1 && body.rating <= 5,
      'Beri nilai 1 sampai 5.',
    )
    store.change((data) => {
      const session = data.sessions.find(
        (item) => item.id === req.params.id && item.menteeId === actor.id,
      )
      requireValue(session, 'Sesi tidak ditemukan.', 404)
      requireValue(
        session.status === 'selesai' && !session.review,
        'Sesi belum selesai atau sudah dinilai.',
        409,
      )
      session.review = {
        rating: body.rating,
        text: text(body.text, 400),
        tags: values(body.tags, [
          'Penjelasan jelas',
          'Tepat waktu',
          'Mudah diikuti',
          'Perlu contoh lagi',
        ]),
      }
    })
    res.json({ ok: true })
  })
  mentor.get('/profile', (_req, res) => {
    const actor = auth.current(res)
    res.json({ profile: actor.mentor, evidenceName: actor.evidence?.name })
  })
  mentor.put('/profile', (req, res) => {
    const actor = auth.current(res)
    const profile = mentorProfile(req.body?.profile ?? {})
    const evidence = req.body?.evidence
      ? uploadedEvidence(req.body.evidence)
      : undefined
    const addedSubject = profile.subjects.some(
      (subject) => !actor.mentor?.subjects.includes(subject),
    )
    requireValue(
      !addedSubject || evidence,
      'Unggah bukti untuk mata kuliah tambahan.',
    )
    const user = store.change((data) => {
      const account = data.accounts.find((item) => item.id === actor.id)!
      account.mentor = profile
      if (evidence) {
        account.evidence = evidence
        account.verification = 'menunggu'
        account.verificationNote = undefined
      }
      return safeUser(account)
    })
    res.json(user)
  })
  mentor.put('/availability', (req, res) => {
    const actor = auth.current(res)
    const availability = days.flatMap((day) =>
      slots
        .filter(
          (slot) =>
            Array.isArray(req.body?.availability) &&
            req.body.availability.some(
              (item: { day?: string; slot?: string } | null) =>
                item?.day === day && item?.slot === slot,
            ),
        )
        .map((slot) => ({ day, slot })),
    )
    store.change((data) => {
      data.accounts.find((item) => item.id === actor.id)!.mentor!.availability =
        availability
    })
    res.json(availability)
  })
  return { mentee, mentor }
}
