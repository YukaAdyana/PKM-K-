import {
  ArrowRight,
  CalendarDays,
  Clock3,
  FileCheck,
  Inbox,
  Star,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  formatDate,
  days,
  modes,
  programs,
  slots,
  type Availability,
  type MentorProfile,
  type Session,
  type User,
} from './models'
import { api, evidenceFromFile, subjects, useAction, useData } from './service'
import { Heading, Field, Choices } from './ui'
import { ActionMessage, Empty, Example, LoadState } from './Workspace'

export function MentorDashboard({ user }: { user: User }) {
  const request = useData<Session[]>('/mentor/sessions')
  const sessions = request.data ?? []
  const incoming = sessions.filter((item) => item.status === 'menunggu')
  const upcoming = sessions
    .filter((item) => item.status === 'diterima')
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
  const ratings = sessions.flatMap((item) =>
    item.review ? [item.review.rating] : [],
  )
  const average = ratings.length
    ? (
        ratings.reduce((total, rating) => total + rating, 0) / ratings.length
      ).toLocaleString('id-ID', { maximumFractionDigits: 1 })
    : '0'
  const tiles = [
    ['Permintaan baru', incoming.length, Inbox],
    ['Sesi mendatang', upcoming.length, CalendarDays],
    ['Rating rata-rata', average + ' / 5', Star],
    ['Total sesi', sessions.length, Clock3],
  ] as const
  return (
    <div className="stack app-stack">
      <Heading
        tag="Ruang mentor"
        title={'Hai, ' + user.name.split(' ')[0] + '!'}
      >
        Kelola permintaan dan lihat jadwal mengajarmu.
      </Heading>
      <LoadState {...request} retry={request.reload}>
        <div className="stats-grid">
          {tiles.map(([label, value, Icon]) => (
            <article className="card stat" key={label}>
              <span className="tile peach">
                <Icon size={22} />
              </span>
              <p>{label}</p>
              <strong>{value}</strong>
            </article>
          ))}
        </div>
        <section className="card form-panel stack">
          <h2>Sesi mendatang</h2>
          {upcoming.length ? (
            upcoming.slice(0, 4).map((item) => (
              <p key={item.id}>
                <strong>{item.subject}</strong> · {item.menteeName} ·{' '}
                {formatDate(item.date)} · {item.time} WIB
              </p>
            ))
          ) : (
            <p className="muted">Belum ada jadwal yang diterima.</p>
          )}
          <Link to="/mentor/sesi" className="text-link">
            Lihat permintaan sesi <ArrowRight size={17} />
          </Link>
        </section>
      </LoadState>
    </div>
  )
}

export function VerificationPage({
  user,
  refresh,
}: {
  user: User
  refresh: (user: User) => void
}) {
  const action = useAction()
  const status = user.verification
  return (
    <div className="stack app-stack">
      <Heading title="Status verifikasi">
        Admin meninjau status mahasiswa dan bukti penguasaan mata kuliah.
      </Heading>
      <article className="card form-panel stack">
        <div className="spread align-start">
          <span className="tile peach">
            <FileCheck size={24} />
          </span>
          <Example />
        </div>
        <h2>
          {status === 'disetujui'
            ? 'Pengajuan disetujui'
            : status === 'ditolak'
              ? 'Pengajuan ditolak'
              : 'Menunggu verifikasi'}
        </h2>
        <p>
          {status === 'disetujui'
            ? 'Profilmu tersedia bagi mahasiswa yang mencari mentor.'
            : status === 'ditolak'
              ? 'Lihat catatan admin untuk mengetahui alasan keputusan.'
              : 'Periksa halaman ini lagi setelah admin selesai meninjau dokumen.'}
        </p>
        {user.verificationNote && (
          <p className="note">
            <strong>Catatan admin</strong> · {user.verificationNote}
          </p>
        )}
        <ActionMessage {...action} />
        <div className="cluster">
          {status === 'disetujui' && (
            <Link className="btn primary" to="/mentor">
              Buka dasbor mentor
            </Link>
          )}
          <button
            className="btn outline"
            disabled={action.busy}
            onClick={() =>
              void action.run(async () => {
                const update = await api<
                  Pick<User, 'verification' | 'verificationNote'>
                >('/mentor/verification')
                refresh({ ...user, ...update })
              }, 'Status sudah diperbarui.')
            }
          >
            {action.busy ? 'Memeriksa…' : 'Periksa status'}
          </button>
        </div>
      </article>
    </div>
  )
}

type MentorDetails = { profile: MentorProfile; evidenceName?: string }
export function MentorProfilePage({
  refresh,
}: {
  refresh: (user: User) => void
}) {
  const request = useData<MentorDetails>('/mentor/profile')
  return (
    <div className="stack app-stack">
      <Heading title="Profil mentor">
        Perbarui materi yang kamu kuasai dan cara kamu mengajar.
      </Heading>
      <LoadState {...request} retry={request.reload}>
        {request.data && (
          <MentorProfileForm
            details={request.data}
            refresh={refresh}
            reload={request.reload}
          />
        )}
      </LoadState>
    </div>
  )
}
function MentorProfileForm({
  details,
  refresh,
  reload,
}: {
  details: MentorDetails
  refresh: (user: User) => void
  reload: () => void
}) {
  const [offered, setOffered] = useState(details.profile.subjects)
  const [formats, setFormats] = useState(details.profile.modes)
  const action = useAction(reload)
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    await action.run(async () => {
      const file = data.get('evidence')
      const evidence =
        file instanceof File && file.size
          ? await evidenceFromFile(file)
          : undefined
      const profile = {
        ...details.profile,
        program: data.get('program'),
        year: data.get('year'),
        bio: data.get('bio'),
        subjects: offered,
        modes: formats,
      }
      refresh(await api<User>('/mentor/profile', 'PUT', { profile, evidence }))
    })
  }
  return (
    <form className="card form-panel stack" onSubmit={save}>
      <div className="grid-two">
        <Field label="Program studi">
          <select
            name="program"
            required
            defaultValue={details.profile.program}
          >
            {programs.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </Field>
        <Field label="Angkatan">
          <input
            name="year"
            defaultValue={details.profile.year}
            pattern="20[0-9]{2}"
            inputMode="numeric"
            required
          />
        </Field>
      </div>
      <fieldset>
        <legend>Mata kuliah yang dikuasai</legend>
        <Choices options={subjects} values={offered} onChange={setOffered} />
      </fieldset>
      <fieldset>
        <legend>Format sesi</legend>
        <Choices options={modes} values={formats} onChange={setFormats} />
      </fieldset>
      <Field label="Bio">
        <textarea
          name="bio"
          defaultValue={details.profile.bio}
          rows={4}
          maxLength={450}
        />
      </Field>
      <Field
        label="Unggah bukti penguasaan"
        hint="PDF, PNG, atau JPG hingga 2 MB. Bukti baru akan ditinjau ulang oleh admin."
      >
        <input type="file" name="evidence" accept=".pdf,.png,.jpg,.jpeg" />
      </Field>
      <p className="muted">
        {details.evidenceName
          ? 'Bukti saat ini · ' + details.evidenceName
          : 'Belum ada berkas bukti.'}
      </p>
      <ActionMessage {...action} />
      <div>
        <button className="btn primary" disabled={action.busy}>
          Simpan profil
        </button>
      </div>
    </form>
  )
}
export function AvailabilityPage() {
  const request = useData<MentorDetails>('/mentor/profile')
  return (
    <div className="stack app-stack">
      <Heading title="Jadwal dan ketersediaan">
        Pilih slot berulang untuk setiap hari dalam WIB.
      </Heading>
      <LoadState {...request} retry={request.reload}>
        {request.data && (
          <AvailabilityForm initial={request.data.profile.availability} />
        )}
      </LoadState>
    </div>
  )
}
function AvailabilityForm({ initial }: { initial: Availability[] }) {
  const [availability, setAvailability] = useState(initial)
  const action = useAction()
  return (
    <form
      className="card form-panel stack"
      onSubmit={(event) => {
        event.preventDefault()
        void action.run(() =>
          api('/mentor/availability', 'PUT', { availability }),
        )
      }}
    >
      {days.map((day) => (
        <fieldset key={day} className="availability-row">
          <legend>{day}</legend>
          <Choices
            options={slots}
            values={availability
              .filter((item) => item.day === day)
              .map((item) => item.slot)}
            onChange={(items) =>
              setAvailability([
                ...availability.filter((item) => item.day !== day),
                ...items.map((slot) => ({ day, slot })),
              ])
            }
          />
        </fieldset>
      ))}
      <ActionMessage {...action} />
      <div>
        <button className="btn primary" disabled={action.busy}>
          Simpan jadwal
        </button>
      </div>
    </form>
  )
}
export function MentorReviews() {
  const request = useData<Session[]>('/mentor/sessions')
  const reviews = request.data?.filter((item) => item.review) ?? []
  return (
    <div className="stack app-stack">
      <Heading title="Ulasan saya">
        Lihat penilaian dari sesi yang sudah selesai.
      </Heading>
      <LoadState {...request} retry={request.reload}>
        {!reviews.length && <Empty>Belum ada ulasan dari mentee.</Empty>}
        {reviews.map((item) => (
          <article className="card form-panel stack" key={item.id}>
            <div className="spread">
              <h2>{item.subject}</h2>
              <Example />
            </div>
            <p className="muted">
              {item.menteeName} · {formatDate(item.date)}
            </p>
            <p className="cluster">
              <Star size={20} />{' '}
              <strong>{item.review!.rating}/5 bintang</strong>
            </p>
            {item.review!.text && <p>{item.review!.text}</p>}
            <div className="cluster">
              {item.review!.tags.map((tag) => (
                <span className="pill" key={tag}>
                  {tag}
                </span>
              ))}
            </div>
          </article>
        ))}
      </LoadState>
    </div>
  )
}
