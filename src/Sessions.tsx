import { CalendarDays, Star } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  formatDate,
  isUpcoming,
  wibDate,
  type Session,
  type SessionAction,
  type Status,
} from './models'
import { api, useAction, useData } from './service'
import { Choices, Field, Heading } from './ui'
import { SurveyPrompt } from './Community'
import { ActionMessage, Empty, Example, LoadState } from './Workspace'

const tags = [
  'Penjelasan jelas',
  'Tepat waktu',
  'Mudah diikuti',
  'Perlu contoh lagi',
]

function ReviewForm({
  busy,
  submit,
}: {
  busy: boolean
  submit: (body: unknown) => Promise<boolean>
}) {
  const [rating, setRating] = useState(0)
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    await submit({ rating, text: data.get('text'), tags: selectedTags })
  }
  return (
    <form className="review stack" onSubmit={save}>
      <h3>Beri penilaian sesi</h3>
      <fieldset>
        <legend>Penilaian 1–5 bintang</legend>
        <div className="stars">
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} className={value <= rating ? 'selected' : ''}>
              <input
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                onChange={() => setRating(value)}
                required
              />
              <Star size={26} aria-hidden="true" />
              <span className="sr-only">{value} bintang</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Ulasan (opsional)">
        <textarea name="text" rows={3} maxLength={400} />
      </Field>
      <fieldset>
        <legend>Tag (opsional)</legend>
        <Choices
          options={tags}
          values={selectedTags}
          onChange={setSelectedTags}
        />
      </fieldset>
      <div>
        <button className="btn primary compact" disabled={busy}>
          Simpan penilaian
        </button>
      </div>
    </form>
  )
}

function SessionCard({
  session,
  mentor,
  reload,
  previousStatus,
  onStatusAnimated,
}: {
  session: Session
  mentor: boolean
  reload: () => void
  previousStatus?: Status
  onStatusAnimated: (id: string, status: Status) => void
}) {
  const [panel, setPanel] = useState<'reject' | 'reschedule' | 'review'>()
  const action = useAction(reload)
  const endpoint = (mentor ? '/mentor' : '/mentee') + '/sessions/' + session.id
  const active = isUpcoming(session)
  async function change(next: SessionAction, data?: Record<string, unknown>) {
    if (
      await action.run(
        () => api(endpoint, 'PATCH', { action: next, ...data }),
        'Status sesi diperbarui.',
      )
    )
      setPanel(undefined)
  }
  async function submit(
    event: FormEvent<HTMLFormElement>,
    next: 'reject' | 'reschedule',
  ) {
    event.preventDefault()
    await change(next, Object.fromEntries(new FormData(event.currentTarget)))
  }
  const canManage = mentor || session.simulated
  return (
    <article className="card session stack">
      <div className="spread align-start">
        <div>
          <h2>{session.subject}</h2>
          <p className="muted">
            Dengan {mentor ? session.menteeName : session.personName}
          </p>
        </div>
        <div className="cluster">
          <Example />
          <span className={'pill session-status status-' + session.status}>
            {previousStatus && (
              <span
                key={previousStatus + '-' + session.status}
                className={'session-status-previous status-' + previousStatus}
                aria-hidden="true"
                onAnimationEnd={() => onStatusAnimated(session.id, previousStatus)}
              />
            )}
            <span>{session.status}</span>
          </span>
        </div>
      </div>
      <p className="cluster">
        <CalendarDays size={19} /> {formatDate(session.date)} · {session.time}{' '}
        WIB · {session.mode}
      </p>
      {session.reason && (
        <p className="muted">Alasan penolakan · {session.reason}</p>
      )}
      {session.proposal && (
        <div className="note stack compact-stack">
          <p>
            Usulan jadwal baru · {formatDate(session.proposal.date)} ·{' '}
            {session.proposal.time} WIB
          </p>
          {!mentor && (
            <div>
              <button
                type="button"
                className="btn primary compact"
                disabled={action.busy}
                onClick={() => void change('accept-date')}
              >
                Setujui jadwal
              </button>
            </div>
          )}
        </div>
      )}
      {active && (
        <div className="stack compact-stack">
          {session.simulated && (
            <small className="muted">Respons contoh untuk sesi demo</small>
          )}
          <div className="cluster">
            {canManage && session.status === 'menunggu' && (
              <>
                {!session.proposal && (
                  <button
                    type="button"
                    className="btn primary compact"
                    disabled={action.busy}
                    onClick={() => void change('accept')}
                  >
                    {mentor ? 'Terima' : 'Simulasi terima'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn outline compact"
                  aria-expanded={panel === 'reject'}
                  onClick={() =>
                    setPanel(panel === 'reject' ? undefined : 'reject')
                  }
                >
                  {mentor ? 'Tolak' : 'Simulasi tolak'}
                </button>
              </>
            )}
            {canManage &&
              session.status === 'diterima' &&
              !session.proposal && (
                <button
                  type="button"
                  className="btn primary compact"
                  disabled={action.busy}
                  onClick={() => void change('complete')}
                >
                  Tandai selesai
                </button>
              )}
            {mentor && (
              <button
                type="button"
                className="btn outline compact"
                aria-expanded={panel === 'reschedule'}
                onClick={() =>
                  setPanel(panel === 'reschedule' ? undefined : 'reschedule')
                }
              >
                Jadwalkan ulang
              </button>
            )}
            <button
              type="button"
              className="text-link danger"
              disabled={action.busy}
              onClick={() => void change('cancel')}
            >
              Batalkan sesi
            </button>
          </div>
        </div>
      )}
      {active && panel === 'reject' && (
        <form
          className="stack compact-stack"
          onSubmit={(event) => void submit(event, 'reject')}
        >
          <Field label="Alasan penolakan">
            <input name="reason" required maxLength={160} />
          </Field>
          <div>
            <button className="btn outline compact" disabled={action.busy}>
              Kirim penolakan
            </button>
          </div>
        </form>
      )}
      {active && panel === 'reschedule' && (
        <form
          className="review stack"
          onSubmit={(event) => void submit(event, 'reschedule')}
        >
          <div className="grid-two">
            <Field label="Tanggal baru">
              <input type="date" name="date" min={wibDate()} required />
            </Field>
            <Field label="Jam baru (WIB)">
              <input type="time" name="time" required />
            </Field>
          </div>
          <div>
            <button className="btn primary compact" disabled={action.busy}>
              Kirim usulan jadwal
            </button>
          </div>
        </form>
      )}
      {!mentor &&
        session.status === 'selesai' &&
        !session.review &&
        (panel === 'review' ? (
          <ReviewForm
            busy={action.busy}
            submit={(body) =>
              action.run(
                () => api(endpoint + '/review', 'POST', body),
                'Penilaian disimpan.',
              )
            }
          />
        ) : (
          <div>
            <button
              type="button"
              className="btn primary compact"
              onClick={() => setPanel('review')}
            >
              <Star size={17} /> Beri penilaian
            </button>
          </div>
        ))}
      {session.review && (
        <div className="review stack compact-stack">
          <strong>{session.review.rating}/5 bintang</strong>
          {session.review.text && <p>{session.review.text}</p>}
          <div className="cluster">
            {session.review.tags.map((tag) => (
              <span className="pill" key={tag}>
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}
      <ActionMessage {...action} />
    </article>
  )
}

export function Sessions({ mentor = false }: { mentor?: boolean }) {
  const location = useLocation()
  const request = useData<Session[]>(
    (mentor ? '/mentor' : '/mentee') + '/sessions',
  )
  const [history, setHistory] = useState(false)
  const [snapshot, setSnapshot] = useState<{
    data?: Session[]
    previousStatuses: Map<string, Status>
  }>(() => ({ previousStatuses: new Map() }))
  if (snapshot.data !== request.data) {
    const lastStatuses = new Map(snapshot.data?.map(({ id, status }) => [id, status]))
    const previousStatuses = new Map<string, Status>()
    for (const { id, status } of request.data ?? []) {
      const lastStatus = lastStatuses.get(id)
      const previous = lastStatus === status ? snapshot.previousStatuses.get(id) : lastStatus
      if (previous) previousStatuses.set(id, previous)
    }
    setSnapshot({ data: request.data, previousStatuses })
  }
  function finishStatusAnimation(id: string, status: Status) {
    setSnapshot((latest) => {
      if (latest.previousStatuses.get(id) !== status) return latest
      const previousStatuses = new Map(latest.previousStatuses)
      previousStatuses.delete(id)
      return { ...latest, previousStatuses }
    })
  }
  const shown =
    request.data?.filter((session) => history !== isUpcoming(session)) ?? []
  return (
    <div className="app-stack stack">
      <Heading title={mentor ? 'Permintaan sesi' : 'Sesi saya'}>
        {mentor
          ? 'Tanggapi pengajuan dan atur waktu bersama mentee.'
          : 'Pantau pengajuan dan beri penilaian setelah belajar.'}
      </Heading>
      {!mentor && location.state?.booked && (
        <>
          <ActionMessage message="Pengajuan sesi berhasil dikirim." />
          <SurveyPrompt task="book" />
        </>
      )}
      <div className="cluster">
        <button
          className="choice"
          type="button"
          aria-pressed={!history}
          onClick={() => setHistory(false)}
        >
          Mendatang
        </button>
        <button
          className="choice"
          type="button"
          aria-pressed={history}
          onClick={() => setHistory(true)}
        >
          Riwayat
        </button>
      </div>
      <LoadState {...request} retry={request.reload}>
        {shown.length ? (
          shown.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              mentor={mentor}
              reload={request.reload}
              previousStatus={snapshot.previousStatuses.get(session.id)}
              onStatusAnimated={finishStatusAnimation}
            />
          ))
        ) : (
          <>
            <Empty>
              {history
                ? 'Belum ada riwayat sesi.'
                : 'Belum ada sesi mendatang.'}
            </Empty>
            {!mentor && !history && (
              <div>
                <Link className="btn primary" to="/app/teman">
                  Cari teman belajar
                </Link>
              </div>
            )}
          </>
        )}
      </LoadState>
    </div>
  )
}
