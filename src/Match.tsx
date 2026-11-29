import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CalendarDays,
  Check,
  Search,
  Sparkles,
  Star,
  UsersRound,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Need, Person } from './domain'
import { isUpcoming, wibDate, type MatchResult, type Session } from './models'
import { SurveyPrompt } from './Community'
import { ActionMessage, Empty, LoadState } from './Workspace'
import { useLoopPlayback } from './motion'
import {
  levels,
  modes,
  programs,
  service,
  slots,
  subjects,
  api,
  errorText,
  useData,
  type User,
} from './service'
import { Avatar, Field, Heading, MotionDots, PersonCard, Select } from './ui'
import { Tour } from './Account'

const example =
  'Besok kuis Basis Data, bingung JOIN dan subquery. Bisa malam ini, online.'

export function Dashboard({
  user,
  refresh,
}: {
  user: User
  refresh: (user: User) => void
}) {
  const [input, setInput] = useState('')
  const [need, setNeed] = useState<Need>()
  const [results, setResults] = useState<MatchResult[]>()
  const [pending, setPending] = useState(false)
  const [fallback, setFallback] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [finding, setFinding] = useState(false)
  const readPlayback = useLoopPlayback<HTMLButtonElement>(pending)
  const sessions = useData<Session[]>('/mentee/sessions')
  const top = useData<Omit<MatchResult, 'log'>[]>('/mentee/top')
  const sessionList = sessions.data ?? []
  const upcoming = sessionList
    .filter(isUpcoming)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
  const notifications = sessionList
    .filter((item) => item.status !== 'menunggu' || item.proposal)
    .slice(0, 3)
  const profile = user.profile
  const program = profile?.program
  function update(parts: Partial<Need>) {
    if (need) setNeed({ ...need, ...parts })
    setResults(undefined)
    setNotice('')
  }

  async function interpret(event: FormEvent) {
    event.preventDefault()
    if (!input.trim()) {
      setNotice('Tulis kebutuhan belajar dulu.')
      return
    }
    setPending(true)
    setResults(undefined)
    setNotice('')
    try {
      const result = await service.understand(input.trim())
      setNeed({
        ...result.need,
        program: program ?? '',
        level: result.need.level || profile?.level || 'Pemula',
      })
      setFallback(result.fallback)
      setNotice('Kriteria siap diperiksa.')
    } finally {
      setPending(false)
    }
  }
  async function find(event: FormEvent) {
    event.preventDefault()
    if (!need || finding) return
    setError('')
    setFinding(true)
    try {
      const ranked = await api<MatchResult[]>('/mentee/match', 'POST', need)
      setResults(ranked)
      setNotice(
        ranked.length
          ? ranked.length + ' rekomendasi ditemukan.'
          : 'Belum ada mentor sesuai kriteria.',
      )
    } catch (error) {
      setError(errorText(error))
    } finally {
      setFinding(false)
    }
  }
  async function answer(id: string, relevant: boolean) {
    setError('')
    try {
      await api('/mentee/match/' + id, 'PATCH', { relevant })
      setResults((previous) =>
        previous?.map((result) =>
          result.log.id === id
            ? { ...result, log: { ...result.log, relevant } }
            : result,
        ),
      )
      setNotice('Masukan disimpan.')
    } catch (error) {
      setError(errorText(error))
    }
  }

  return (
    <div className="stack app-stack">
      <Heading title={`Hai, ${user.name.split(' ')[0]}!`} tag="Ruang belajar">
        Apa yang mau kamu pelajari hari ini?
      </Heading>
      {!user.toured && (
        <Tour
          onFinish={async () => {
            try {
              refresh(
                await api<User>('/mentee/profile', 'PATCH', { toured: true }),
              )
            } catch (error) {
              setError(errorText(error))
            }
          }}
        />
      )}
      <ActionMessage error={error} />
      <section className="card match-panel">
        <div className="cluster">
          <span className="tile lilac">
            <Sparkles size={25} />
          </span>
          <div>
            <h2>Match AI</h2>
            <p className="muted">
              Ceritakan kebutuhanmu dengan bahasamu sendiri.
            </p>
          </div>
        </div>
        <form className="stack" onSubmit={interpret}>
          <Field
            label="Kebutuhan belajar"
            hint="Sebutkan mata kuliah, topik, waktu, dan format jika sudah tahu."
          >
            <textarea
              rows={4}
              maxLength={500}
              required
              value={input}
              onChange={(event) => {
                setInput(event.target.value)
                setNeed(undefined)
                setResults(undefined)
                setNotice('')
              }}
              placeholder={example}
            />
          </Field>
          <div className="cluster">
            <button
              className="btn primary"
              disabled={pending}
              ref={readPlayback.ref}
              data-loop-playing={readPlayback.playing}
            >
              <span className="match-read-content">
                <span className="match-read-label" data-reading={pending} aria-hidden={pending || undefined}>
                  Pahami kebutuhan <Sparkles size={18} />
                </span>
                {pending && (
                  <span className="match-read-label match-reading">
                    Membaca… <MotionDots />
                  </span>
                )}
              </span>
            </button>
            <button
              type="button"
              className="btn outline"
              disabled={pending}
              onClick={() => {
                setInput(example)
                setNeed(undefined)
                setResults(undefined)
                setNotice('')
              }}
            >
              Pakai contoh
            </button>
          </div>
        </form>
        <Link className="text-link" to="/app/teman">
          Pakai filter tanpa Match AI <ArrowRight size={17} />
        </Link>
        <p className="sr-only" role="status">
          {notice}
        </p>
        {fallback && need && (
          <p className="note">
            Pencocokan memakai aturan lokal. Periksa kriteria sebelum lanjut.
          </p>
        )}
      </section>

      {need && (
        <form className="card form-panel stack" onSubmit={find}>
          <div>
            <h2>Yang kami pahami</h2>
            <p className="muted">
              Periksa kriteria ini sebelum mencari mentor.
            </p>
          </div>
          <div className="grid-two">
            <Field label="Mata kuliah">
              <Select
                value={need.subject}
                onChange={(subject) => update({ subject })}
                options={subjects}
                placeholder="Pilih mata kuliah"
                required
              />
            </Field>
            <Field label="Topik">
              <input
                value={need.topic}
                onChange={(event) => update({ topic: event.target.value })}
                maxLength={100}
                placeholder="Opsional"
              />
            </Field>
            <Field label="Tingkat kemampuan">
              <Select
                value={need.level}
                onChange={(level) => update({ level })}
                options={levels}
              />
            </Field>
            <Field label="Waktu belajar">
              <Select
                value={need.slot}
                onChange={(slot) => update({ slot })}
                options={slots}
                placeholder="Kapan saja"
              />
            </Field>
            <Field label="Format">
              <Select
                value={need.mode}
                onChange={(mode) => update({ mode })}
                options={modes}
                placeholder="Format apa saja"
              />
            </Field>
            <Field label="Urgensi">
              <Select
                value={need.urgent ? 'Butuh segera' : 'Fleksibel'}
                onChange={(value) =>
                  update({ urgent: value === 'Butuh segera' })
                }
                options={['Fleksibel', 'Butuh segera']}
              />
            </Field>
          </div>
          <div>
            <button className="btn orange" type="submit" disabled={finding}>
              <Search size={19} /> {finding ? 'Mencari…' : 'Cari rekomendasi'}
            </button>
          </div>
        </form>
      )}

      {results && (
        <section className="stack">
          <div>
            <h2>Rekomendasi mentor</h2>
            <p className="muted">
              Disarankan oleh Match AI. Keputusan akhir tetap di tanganmu.
            </p>
          </div>
          {results.length === 0 && (
            <div className="card empty">
              <h3>Belum ada mentor yang tersedia</h3>
              <p>
                Coba ubah mata kuliah atau format, atau lanjut dengan filter
                biasa.
              </p>
              <Link to="/app/teman" className="btn outline">
                Buka pencarian
              </Link>
            </div>
          )}
          <div className="results-grid match-results">
            {results.map(({ person, score, reasons, log }, index) => (
              <PersonCard
                key={log.id}
                person={person}
                ownProgram={program}
                score={score}
                reasons={reasons}
                entranceDelay={index * 100}
              >
                <div className="feedback">
                  <p>Apakah rekomendasi ini sesuai?</p>
                  <div className="cluster">
                    <button
                      type="button"
                      className="choice"
                      aria-pressed={log.relevant === true}
                      onClick={() => answer(log.id, true)}
                    >
                      Ya
                    </button>
                    <button
                      type="button"
                      className="choice"
                      aria-pressed={log.relevant === false}
                      onClick={() => answer(log.id, false)}
                    >
                      Tidak
                    </button>
                  </div>
                  {log.relevant !== undefined && (
                    <small>
                      <Check size={14} /> Masukan disimpan
                    </small>
                  )}
                </div>
              </PersonCard>
            ))}
          </div>
        </section>
      )}
      {!!results?.length && <SurveyPrompt task="match" />}
      {!results && (
        <section className="stack">
          <h2>Rekomendasi teratas</h2>
          <LoadState {...top} retry={top.reload}>
            {top.data?.length ? (
              <div className="results-grid match-results">
                {top.data.map((item, index) => (
                  <PersonCard
                    key={item.person.id}
                    {...item}
                    ownProgram={program}
                    entranceDelay={index * 100}
                  />
                ))}
              </div>
            ) : (
              <Empty>Belum ada mentor yang cocok dengan profilmu.</Empty>
            )}
          </LoadState>
        </section>
      )}
      <div className="grid-two">
        <section className="card form-panel stack">
          <h2>Sesi mendatang</h2>
          <LoadState {...sessions} retry={sessions.reload}>
            {upcoming.length ? (
              upcoming.slice(0, 3).map((item) => (
                <p key={item.id}>
                  <strong>{item.subject}</strong> · {item.date} · {item.time}{' '}
                  WIB
                </p>
              ))
            ) : (
              <p className="muted">Belum ada sesi mendatang.</p>
            )}
            <Link to="/app/sesi" className="text-link">
              Lihat sesi saya <ArrowRight size={16} />
            </Link>
          </LoadState>
        </section>
        <section className="card form-panel stack">
          <h2>Notifikasi</h2>
          <LoadState {...sessions} retry={sessions.reload}>
            {notifications.length ? (
              notifications.map((item) => (
                <p key={item.id}>
                  <strong>{item.subject}</strong> ·{' '}
                  {item.proposal
                    ? 'Ada usulan jadwal baru'
                    : 'Sesi ' + item.status}
                </p>
              ))
            ) : (
              <p className="muted">Belum ada pembaruan sesi.</p>
            )}
          </LoadState>
        </section>
      </div>
    </div>
  )
}

export function Directory({ user }: { user: User }) {
  const [role, setRole] = useState<'mentor' | 'peer'>('mentor')
  const [subject, setSubject] = useState('')
  const [program, setProgram] = useState('')
  const [slot, setSlot] = useState('')
  const [query, setQuery] = useState('')
  const [cross, setCross] = useState(false)
  const directory = useData<Person[]>('/mentee/people')
  const people = (directory.data ?? []).filter(
    (person) =>
      person.role === role &&
      (!subject || person.subjects.includes(subject)) &&
      (!program || person.program === program) &&
      (!slot || person.slots.includes(slot)) &&
      (!cross || person.program !== user.profile?.program) &&
      [person.name, person.program, ...person.subjects, ...person.topics].some(
        (value) => value.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  )
  function reset() {
    setSubject('')
    setProgram('')
    setSlot('')
    setQuery('')
    setCross(false)
  }
  return (
    <div className="stack app-stack">
      <Heading title="Cari teman belajar">
        Pilih mentor atau rekan sebaya sesuai materi dan jadwalmu.
      </Heading>
      <div className="cluster">
        <button
          type="button"
          className="choice"
          aria-pressed={role === 'mentor'}
          onClick={() => setRole('mentor')}
        >
          <BadgeCheck size={18} /> Mentor
        </button>
        <button
          type="button"
          className="choice"
          aria-pressed={role === 'peer'}
          onClick={() => setRole('peer')}
        >
          <UsersRound size={18} /> Rekan belajar
        </button>
      </div>
      <section
        className="card directory-filter stack"
        aria-label="Filter pencarian"
      >
        <Field label="Cari nama, topik, atau prodi">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Misalnya Basis Data"
          />
        </Field>
        <div className="filter-grid">
          <Field label="Mata kuliah">
            <Select
              value={subject}
              onChange={setSubject}
              options={subjects}
              placeholder="Semua mata kuliah"
            />
          </Field>
          <Field label="Program studi">
            <Select
              value={program}
              onChange={setProgram}
              options={programs}
              placeholder="Semua prodi"
            />
          </Field>
          <Field label="Waktu belajar">
            <Select
              value={slot}
              onChange={setSlot}
              options={slots}
              placeholder="Kapan saja"
            />
          </Field>
        </div>
        <div className="spread">
          <label className="check">
            <input
              type="checkbox"
              checked={cross}
              onChange={(event) => setCross(event.target.checked)}
            />{' '}
            Hanya lintas prodi
          </label>
          <button type="button" className="text-link" onClick={reset}>
            Reset filter
          </button>
        </div>
      </section>
      <LoadState {...directory} retry={directory.reload}>
        <p role="status" className="muted">
          {people.length} {role === 'mentor' ? 'mentor' : 'rekan belajar'} ·
          Data contoh
        </p>
        {people.length > 0 ? (
          <div className="results-grid">
            {people.map((person) => (
              <PersonCard
                key={person.id}
                person={person}
                ownProgram={user.profile?.program}
              />
            ))}
          </div>
        ) : (
          <div className="card empty">
            <Search size={28} />
            <h3>Belum ada hasil yang cocok</h3>
            <button type="button" onClick={reset} className="btn outline">
              Reset filter
            </button>
          </div>
        )}
      </LoadState>
    </div>
  )
}

export function PersonProfile({ user }: { user: User }) {
  const { id } = useParams()
  const request = useData<Person[]>('/mentee/people')
  const person = request.data?.find((item) => item.id === id)
  if (request.loading || request.error)
    return <LoadState {...request} retry={request.reload} />
  return person ? (
    <PersonDetails key={person.id} person={person} user={user} />
  ) : (
    <div className="stack">
      <Heading title="Profil tidak tersedia" />
      <Link className="text-link" to="/app/teman">
        <ArrowLeft size={17} /> Kembali ke pencarian
      </Link>
    </div>
  )
}

function PersonDetails({ person, user }: { person: Person; user: User }) {
  const navigate = useNavigate()
  const [subject, setSubject] = useState(person.subjects[0])
  const [mode, setMode] = useState(person.modes[0])
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [error, setError] = useState('')
  const [booking, setBooking] = useState(false)
  const schedule = useData<string[]>(
    date ? '/mentee/people/' + person.id + '/slots?date=' + date : null,
  )
  async function book(event: FormEvent) {
    event.preventDefault()
    if (new Date(`${date}T${time}:00+07:00`).getTime() <= Date.now()) {
      setError('Pilih waktu yang belum lewat.')
      return
    }
    setBooking(true)
    try {
      await api('/mentee/sessions', 'POST', {
        personId: person.id,
        subject,
        mode,
        date,
        time,
      })
      navigate('/app/sesi', { state: { booked: true } })
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Sesi belum bisa diajukan.',
      )
    } finally {
      setBooking(false)
    }
  }
  return (
    <div className="stack app-stack">
      <Link className="text-link" to="/app/teman">
        <ArrowLeft size={18} /> Cari teman belajar
      </Link>
      <div className="card detail-panel stack">
        <div className="spread align-start">
          <Avatar person={person} />
          <span className="pill demo">Contoh</span>
        </div>
        <Heading title={person.name}>
          {person.program} · Angkatan {person.year}
        </Heading>
        <div className="cluster">
          {person.role === 'mentor' ? (
            <span className="pill success">
              <BadgeCheck size={16} /> Mentor terverifikasi (demo)
            </span>
          ) : (
            <span className="pill">Rekan belajar</span>
          )}
          {person.program !== user.profile?.program && (
            <span className="pill">Lintas prodi</span>
          )}
          {person.rating > 0 && (
            <span className="pill">
              <Star size={15} /> {person.rating.toLocaleString('id-ID')} / 5 ·
              Rating contoh
            </span>
          )}
        </div>
        <p>{person.bio}</p>
        <p className="subject-list">
          <BookOpen size={19} /> {person.subjects.join(', ')}
        </p>
        <p>
          <strong>Topik</strong> · {person.topics.join(', ')}
        </p>
        <p>
          <strong>Waktu tersedia</strong> · {person.slots.join(', ')}
        </p>
      </div>
      <form className="card form-panel stack" onSubmit={book}>
        <h2>Ajukan sesi belajar</h2>
        <p className="muted">Pilih tanggal dan jam dalam WIB.</p>
        <div className="grid-two">
          <Field label="Mata kuliah">
            <Select
              value={subject}
              onChange={setSubject}
              options={person.subjects}
            />
          </Field>
          <Field label="Format">
            <Select value={mode} onChange={setMode} options={person.modes} />
          </Field>
          <Field label="Tanggal">
            <input
              type="date"
              min={wibDate()}
              value={date}
              onChange={(event) => {
                setDate(event.target.value)
                setTime('')
                setError('')
              }}
              required
            />
          </Field>
          <Field label="Jam (WIB)">
            <Select
              value={time}
              onChange={(value) => {
                setTime(value)
                setError('')
              }}
              options={schedule.data ?? []}
              placeholder={schedule.loading ? 'Memuat jam…' : 'Pilih jam'}
              required
            />
          </Field>
        </div>
        {schedule.error && (
          <LoadState error={schedule.error} retry={schedule.reload} />
        )}
        {date && schedule.data?.length === 0 && (
          <p className="muted">Belum ada jam tersedia pada tanggal ini.</p>
        )}
        <ActionMessage error={error} />
        <div>
          <button className="btn primary" disabled={booking || !time}>
            <CalendarDays size={18} /> Ajukan sesi
          </button>
        </div>
      </form>
    </div>
  )
}
