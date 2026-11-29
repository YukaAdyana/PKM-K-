import { ChevronUp, Flag, MessageCircle, Send, Star } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import {
  taskLabels,
  type ForumQuestion,
  type SurveyTask,
  type Transaction,
} from './models'
import { api, subjects, useAction, useData } from './service'
import { ActionMessage, Empty, Example, LoadState } from './Workspace'
import { Field, Heading } from './ui'

export function SurveyPrompt({ task }: { task: SurveyTask }) {
  const [closed, setClosed] = useState(false)
  const action = useAction()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    await action.run(
      () =>
        api('/mentee/survey', 'POST', {
          task,
          satisfaction: Number(fields.get('satisfaction')),
          interest: Number(fields.get('interest')),
        }),
      'Terima kasih, jawaban tersimpan.',
    )
  }
  if (closed) return null
  if (action.message)
    return (
      <p className="note" role="status">
        {action.message}
      </p>
    )
  return (
    <details className="faq survey-prompt">
      <summary>Kuesioner singkat · {taskLabels[task]}</summary>
      <form onSubmit={submit} className="stack survey-form">
        <p className="muted">
          Opsional. Nilai 1 berarti rendah dan 5 berarti tinggi.
        </p>
        <div className="grid-two">
          <Field label="Seberapa puas kamu?">
            <select name="satisfaction" required defaultValue="">
              <option value="">Pilih nilai</option>
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </Field>
          <Field label="Seberapa tertarik memakai lagi?">
            <select name="interest" required defaultValue="">
              <option value="">Pilih nilai</option>
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </Field>
        </div>
        <ActionMessage {...action} />
        <div className="cluster">
          <button className="btn primary compact" disabled={action.busy}>
            Kirim jawaban
          </button>
          <button
            type="button"
            className="text-link"
            onClick={() => setClosed(true)}
          >
            Lewati
          </button>
        </div>
      </form>
    </details>
  )
}

export function Forum() {
  const request = useData<ForumQuestion[]>('/forum')
  const action = useAction(request.reload)
  const [subject, setSubject] = useState('')
  const [reporting, setReporting] = useState('')
  const questions =
    request.data?.filter((item) => !subject || item.subject === subject) ?? []
  async function submit(
    event: FormEvent<HTMLFormElement>,
    url: string,
    success: string,
    extra?: (data: FormData) => unknown,
  ) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    if (
      await action.run(
        () =>
          api(
            '/forum' + url,
            'POST',
            extra?.(data) ?? Object.fromEntries(data),
          ),
        success,
      )
    ) {
      form.reset()
      setReporting('')
    }
  }
  function tools(id: string, votes: number, voted: boolean) {
    return (
      <>
        <div className="cluster">
          <button
            className="choice"
            aria-pressed={voted}
            type="button"
            disabled={action.busy}
            onClick={() =>
              void action.run(
                () => api('/forum/posts/' + id + '/vote', 'POST'),
                'Pilihan suara diperbarui.',
              )
            }
          >
            <ChevronUp size={16} /> Dukung ({votes})
          </button>
          <button
            className="text-link"
            type="button"
            onClick={() => setReporting(reporting === id ? '' : id)}
            aria-expanded={reporting === id}
          >
            <Flag size={16} /> Laporkan
          </button>
        </div>
        {reporting === id && (
          <form
            className="stack compact-stack"
            onSubmit={(event) =>
              void submit(
                event,
                '/posts/' + id + '/report',
                'Laporan dikirim ke admin.',
              )
            }
          >
            <Field label="Alasan laporan">
              <input name="reason" maxLength={200} required />
            </Field>
            <div>
              <button className="btn outline compact" disabled={action.busy}>
                Kirim laporan
              </button>
            </div>
          </form>
        )}
      </>
    )
  }
  return (
    <div className="stack app-stack">
      <Heading title="Forum tanya jawab">
        Diskusikan mata kuliah dengan mahasiswa dan mentor.
      </Heading>
      <div className="note">
        <strong>Aturan komunitas</strong>
        <p>
          Gunakan bahasa sopan, hindari data pribadi dan jawaban untuk ujian
          yang sedang berlangsung. Laporkan konten yang melanggar.
        </p>
      </div>
      <form
        className="card form-panel stack"
        onSubmit={(event) =>
          void submit(
            event,
            '/questions',
            'Pertanyaan dipublikasikan.',
            (data) => ({
              ...Object.fromEntries(data),
              anonymous: data.has('anonymous'),
            }),
          )
        }
      >
        <h2>Tulis pertanyaan</h2>
        <div className="grid-two">
          <Field label="Judul">
            <input name="title" required maxLength={100} />
          </Field>
          <Field label="Mata kuliah">
            <select name="subject" defaultValue="" required>
              <option value="">Pilih mata kuliah</option>
              {subjects.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Pertanyaan">
          <textarea name="body" required maxLength={1200} rows={3} />
        </Field>
        <div className="spread forum-foot">
          <label className="check">
            <input name="anonymous" type="checkbox" /> Tampilkan sebagai Anonim
          </label>
          <button className="btn primary compact" disabled={action.busy}>
            <Send size={16} /> Kirim
          </button>
        </div>
      </form>
      <ActionMessage {...action} />
      <Field label="Filter mata kuliah">
        <select
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
        >
          <option value="">Semua mata kuliah</option>
          {subjects.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </Field>
      <LoadState {...request} retry={request.reload}>
        {!questions.length && (
          <Empty>Belum ada pertanyaan untuk ditampilkan.</Empty>
        )}
        {questions.map((question) => (
          <article
            className="card form-panel stack forum-post"
            key={question.id}
          >
            <div className="cluster">
              <span className="pill">{question.subject}</span>
              <Example />
            </div>
            <div>
              <h2>{question.title}</h2>
              <p className="muted">{question.name}</p>
            </div>
            <p>{question.body}</p>
            {tools(question.id, question.votes, question.voted)}
            <div className="stack">
              <h3>
                <span className="cluster">
                  <MessageCircle size={19} /> Jawaban ({question.answers.length}
                  )
                </span>
              </h3>
              {question.answers.map((answer) => (
                <div
                  className="forum-answer stack compact-stack"
                  key={answer.id}
                >
                  <div className="cluster">
                    <strong>{answer.name}</strong>
                    {question.bestId === answer.id && (
                      <span className="pill success">
                        <Star size={15} /> Jawaban terbaik
                      </span>
                    )}
                  </div>
                  <p>{answer.body}</p>
                  {tools(answer.id, answer.votes, answer.voted)}
                  {question.mine &&
                    !answer.mine &&
                    question.bestId !== answer.id && (
                      <div>
                        <button
                          className="btn outline compact"
                          disabled={action.busy}
                          onClick={() =>
                            void action.run(() =>
                              api(
                                '/forum/questions/' + question.id + '/best',
                                'PATCH',
                                { answerId: answer.id },
                              ),
                            )
                          }
                        >
                          Pilih jawaban terbaik
                        </button>
                      </div>
                    )}
                </div>
              ))}
            </div>
            <form
              className="stack compact-stack"
              onSubmit={(event) =>
                void submit(
                  event,
                  '/questions/' + question.id + '/answers',
                  'Jawaban dipublikasikan.',
                )
              }
            >
              <Field label="Tulis jawaban">
                <textarea name="body" rows={2} required maxLength={1200} />
              </Field>
              <div>
                <button className="btn outline compact" disabled={action.busy}>
                  Kirim jawaban
                </button>
              </div>
            </form>
          </article>
        ))}
      </LoadState>
    </div>
  )
}

export function Premium() {
  const request = useData<Transaction[]>('/mentee/premium')
  const action = useAction(request.reload)
  const pending = request.data?.some((item) => item.status === 'diminta')
  return (
    <div className="stack app-stack">
      <Heading title="Paket belajar">
        Coba fitur inti dengan paket Gratis.
      </Heading>
      <div className="grid-two">
        <article className="card feature">
          <h2>Gratis</h2>
          <p className="price">Rp0</p>
          <p>Cari teman, gunakan Match AI, dan ajukan sesi dalam prototipe.</p>
        </article>
        <article className="card feature premium">
          <span className="pill demo">Asumsi uji harga</span>
          <h2>Premium</h2>
          <p className="price">
            Rp20.000 <small>/ bulan</small>
          </p>
          <p>
            Pembagian fitur dan harga final ditetapkan setelah uji calon
            pengguna. Permintaan demo tidak menarik pembayaran.
          </p>
          <button
            className="btn orange compact"
            disabled={
              !!pending || action.busy || request.loading || !!request.error
            }
            onClick={() =>
              void action.run(
                () => api('/mentee/premium', 'POST'),
                'Permintaan tercatat. Tidak ada pembayaran.',
              )
            }
          >
            {pending ? 'Permintaan tercatat' : 'Ajukan Premium (simulasi)'}
          </button>
        </article>
      </div>
      <ActionMessage {...action} />
      <h2>Riwayat permintaan</h2>
      <LoadState {...request} retry={request.reload}>
        {request.data?.length ? (
          <ul className="stack">
            {request.data.map((item) => (
              <li className="card simple-row" key={item.id}>
                <span>
                  {item.date} · Rp{item.amount.toLocaleString('id-ID')}
                </span>
                <span className="pill">{item.status}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Belum ada permintaan Premium.</Empty>
        )}
      </LoadState>
    </div>
  )
}
