import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import {
  taskLabels,
  wibDate,
  type ForumAnswer,
  type SurveyTask,
} from '../src/models'
import { subjects, type Auth } from './auth'
import { requireValue, text } from './http'
import type { Question, Store } from './store'

export function communityRoutes(store: Store, auth: Auth, now: () => number) {
  const forum = Router()
  forum.use(auth.requireRole('mentee', 'mentor'), auth.requireVerified)
  forum.get('/', (_req, res) => {
    const actor = auth.current(res)
    const visible = (post: Question['answers'][number]): ForumAnswer => ({
      id: post.id,
      body: post.body,
      name: post.anonymous
        ? 'Anonim'
        : (store.data.accounts.find((item) => item.id === post.userId)?.name ??
          'Mahasiswa'),
      mine: post.userId === actor.id,
      votes: post.voters.length,
      voted: post.voters.includes(actor.id),
    })
    res.json(
      store.data.questions
        .filter((question) => !question.hidden)
        .map((question) => ({
          ...visible(question),
          title: question.title,
          subject: question.subject,
          bestId: question.bestId,
          answers: question.answers
            .filter((answer) => !answer.hidden)
            .map(visible),
        })),
    )
  })
  forum.post('/questions', (req, res) => {
    const actor = auth.current(res)
    const body = req.body ?? {}
    const title = text(body.title, 100)
    const content = text(body.body, 1200)
    requireValue(
      title && content && subjects.includes(body.subject),
      'Isi judul, mata kuliah, dan pertanyaan.',
    )
    store.change((data) =>
      data.questions.unshift({
        id: randomUUID(),
        title,
        subject: body.subject,
        body: content,
        userId: actor.id,
        anonymous: body.anonymous === true,
        voters: [],
        answers: [],
      }),
    )
    res.status(201).json({ ok: true })
  })
  forum.post('/questions/:id/answers', (req, res) => {
    const actor = auth.current(res)
    const content = text(req.body?.body, 1200)
    requireValue(content, 'Isi jawaban.')
    store.change((data) => {
      const question = data.questions.find(
        (item) => item.id === req.params.id && !item.hidden,
      )
      requireValue(question, 'Pertanyaan tidak ditemukan.', 404)
      question.answers.push({
        id: randomUUID(),
        userId: actor.id,
        body: content,
        anonymous: false,
        voters: [],
      })
    })
    res.status(201).json({ ok: true })
  })
  forum.patch('/questions/:id/best', (req, res) => {
    const actor = auth.current(res)
    store.change((data) => {
      const question = data.questions.find(
        (item) =>
          item.id === req.params.id && item.userId === actor.id && !item.hidden,
      )
      requireValue(question, 'Pertanyaan tidak ditemukan.', 404)
      requireValue(
        question.answers.some(
          (answer) =>
            answer.id === req.body?.answerId &&
            !answer.hidden &&
            answer.userId !== actor.id,
        ),
        'Jawaban tidak tersedia.',
      )
      question.bestId = req.body.answerId
    })
    res.json({ ok: true })
  })
  for (const action of ['vote', 'report'] as const)
    forum.post('/posts/:id/' + action, (req, res) => {
      const actor = auth.current(res)
      store.change((data) => {
        const question = data.questions.find(
          (item) =>
            !item.hidden &&
            (item.id === req.params.id ||
              item.answers.some(
                (answer) => answer.id === req.params.id && !answer.hidden,
              )),
        )
        requireValue(question, 'Konten tidak ditemukan.', 404)
        const post =
          question.id === req.params.id
            ? question
            : question.answers.find((answer) => answer.id === req.params.id)!
        if (action === 'vote') {
          post.voters = post.voters.includes(actor.id)
            ? post.voters.filter((id) => id !== actor.id)
            : [...post.voters, actor.id]
        } else {
          const reason = text(req.body?.reason, 200)
          requireValue(reason, 'Isi alasan laporan.')
          requireValue(
            !data.reports.some(
              (item) =>
                item.targetId === post.id && item.reporterId === actor.id,
            ),
            'Konten ini sudah kamu laporkan.',
            409,
          )
          data.reports.unshift({
            id: randomUUID(),
            targetId: post.id,
            kind: post === question ? 'question' : 'answer',
            body: post.body,
            reason,
            reporterId: actor.id,
            status: 'baru',
            date: new Date(now()).toISOString(),
          })
        }
      })
      res.json({ ok: true })
    })

  const participant = Router()
  participant.use(auth.requireRole('mentee'))
  participant.post('/survey', (req, res) => {
    const actor = auth.current(res)
    const { task, satisfaction, interest } = req.body ?? {}
    const score = (value: unknown) =>
      typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= 1 &&
      value <= 5
    requireValue(
      typeof task === 'string' &&
        Object.hasOwn(taskLabels, task) &&
        score(satisfaction) &&
        score(interest),
      'Pilih nilai 1–5 untuk setiap pertanyaan.',
    )
    const data = store.data
    const eligible =
      task === 'register' ||
      (task === 'match' &&
        data.matches.some((item) => item.userId === actor.id)) ||
      (task === 'book' &&
        data.sessions.some((item) => item.menteeId === actor.id))
    requireValue(eligible, 'Selesaikan kegiatan ini lebih dahulu.', 403)
    store.change((data) => {
      const existing = data.surveys.find(
        (item) => item.userId === actor.id && item.task === task,
      )
      if (existing) return
      data.surveys.push({
        id: randomUUID(),
        task: task as SurveyTask,
        satisfaction,
        interest,
        date: new Date(now()).toISOString(),
        demo: actor.demo,
        userId: actor.id,
      })
    })
    res.json({ ok: true })
  })
  participant.get('/premium', (_req, res) => {
    const actor = auth.current(res)
    res.json(store.data.transactions.filter((item) => item.userId === actor.id))
  })
  participant.post('/premium', (_req, res) => {
    const actor = auth.current(res)
    const item = store.change((data) => {
      const existing = data.transactions.find(
        (item) => item.userId === actor.id && item.status === 'diminta',
      )
      if (existing) return existing
      const transaction = {
        id: randomUUID(),
        userId: actor.id,
        userName: actor.name,
        date: wibDate(new Date(now())),
        amount: 20000,
        status: 'diminta' as const,
      }
      data.transactions.unshift(transaction)
      return transaction
    })
    res.json(item)
  })
  return { forum, participant }
}
