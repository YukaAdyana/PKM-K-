import {
  Activity,
  BadgeCheck,
  CalendarDays,
  CreditCard,
  Gauge,
  ShieldCheck,
  Star,
  UsersRound,
} from 'lucide-react'
import { useState, type CSSProperties, type FormEvent } from 'react'
import type { MatchWeights } from './matching'
import {
  taskLabels,
  wibDate,
  type AdminUser,
  type AuditEntry,
  type MatchLog,
  type MentorProfile,
  type Metrics,
  type ReportItem,
  type Survey,
  type Transaction,
} from './models'
import { api, useAction, useData } from './service'
import { useCountUp } from './motion'
import { CountedValue, Field, Heading } from './ui'
import { ActionMessage, Empty, Example, LoadState } from './Workspace'

const endpoint = '/admin'
const currency = (value: number) => 'Rp' + value.toLocaleString('id-ID')
const dateTime = (date: string) =>
  new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(date)) + ' WIB'

function MetricCard({ label, value, note, unit, target, icon: Icon }: {
  label: string
  value: number
  note: string
  unit?: string
  target?: number
  icon: typeof Activity
}) {
  const { ref, progress } = useCountUp<HTMLElement>(value)
  const precision = Number.isInteger(value) ? 1 : 10
  const current = Math.round(value * (progress ?? 1) * precision) / precision

  return (
    <article className="card stat" ref={ref}>
      <span className="tile">
        <Icon size={22} />
      </span>
      <p>{label}</p>
      <strong><CountedValue value={value} current={current} unit={unit} /></strong>
      {target && (
        <div className="stack progress-box">
          <div className="metric-progress" data-filling={progress !== null}>
            <progress
              aria-label={'Progres ' + label}
              value={Math.min(value, target)}
              max={target}
            />
            {progress !== null && (
              <span
                className="metric-progress-fill"
                aria-hidden="true"
                style={{
                  '--fill': Math.min(value / target, 1),
                  scale: `${progress} 1`,
                } as CSSProperties}
              />
            )}
          </div>
          <small>Target {target}{unit}</small>
        </div>
      )}
      <small className="muted">{note}</small>
    </article>
  )
}

export function AdminDashboard() {
  const request = useData<Metrics>(endpoint + '/metrics')
  const metric = request.data
  const items = metric
    ? [
        {
          label: 'Pendaftar',
          value: metric.registrations,
          target: 100,
          note: 'Target 3 bulan pertama',
          icon: UsersRound,
        },
        {
          label: 'Sesi terlaksana',
          value: metric.completed,
          target: 30,
          note: 'Target uji awal',
          icon: CalendarDays,
        },
        {
          label: 'Pengguna kembali',
          value: metric.returning,
          note: 'Masuk lagi pada hari yang berbeda',
          icon: Activity,
        },
        {
          label: 'Pelanggan Premium membayar',
          value: metric.paid,
          note: 'Pengguna unik dengan transaksi dibayar',
          icon: CreditCard,
        },
        {
          label: 'Rekomendasi dinilai sesuai',
          value: metric.relevance,
          unit: '%',
          target: 70,
          note: metric.answered + ' rekomendasi dinilai',
          icon: BadgeCheck,
        },
        {
          label: 'Rating rata-rata sesi',
          value: metric.average,
          unit: ' / 5',
          target: 4,
          note: metric.reviews + ' sesi dinilai',
          icon: Star,
        },
      ]
    : []
  return (
    <div className="stack app-stack">
      <Heading tag="Panel admin" title="Pengukuran uji">
        Pantau capaian dari aktivitas uji yang tercatat. Akun dan pasangan sesi
        demo dikecualikan dari metrik.
      </Heading>
      <LoadState {...request} retry={request.reload}>
        <div className="stats-grid metric-grid">
          {items.map((item) => (
            <MetricCard key={item.label} {...item} />
          ))}
        </div>
      </LoadState>
      <p className="note cluster">
        <Gauge size={18} /> Angka target dipakai untuk menilai progres uji coba.
      </p>
    </div>
  )
}

type Applicant = AdminUser & { mentor?: MentorProfile }
function VerificationCard({
  user,
  refresh,
}: {
  user: Applicant
  refresh: () => void
}) {
  const action = useAction(refresh)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const submitter = (event.nativeEvent as SubmitEvent)
      .submitter as HTMLButtonElement | null
    if (submitter)
      void action.run(() =>
        api(endpoint + '/verification/' + user.id, 'PATCH', {
          verification: submitter.value,
          note: data.get('note'),
        }),
      )
  }
  return (
    <article className="card form-panel stack">
      <div className="spread align-start">
        <div>
          <h2>{user.name}</h2>
          <p className="muted break-anywhere">{user.email}</p>
        </div>
        <Example />
      </div>
      <div className="cluster">
        <span className="pill">{user.verification ?? 'menunggu'}</span>
        {!user.active && <span className="pill status-ditolak">Nonaktif</span>}
      </div>
      {user.mentor && (
        <p>
          {user.mentor.program} · {user.mentor.subjects.join(', ')}
        </p>
      )}
      {user.evidenceName ? (
        <a
          className="text-link break-anywhere"
          href={'/api/admin/verification/' + user.id + '/evidence'}
        >
          Unduh dan lihat bukti · {user.evidenceName}
        </a>
      ) : (
        <p className="muted">Belum ada berkas bukti.</p>
      )}
      {user.verificationNote && <p className="note">{user.verificationNote}</p>}
      {user.verification === 'menunggu' && (
        <form className="stack compact-stack" onSubmit={submit}>
          <Field label="Catatan keputusan">
            <textarea name="note" required rows={2} maxLength={400} />
          </Field>
          <div className="cluster">
            <button
              className="btn primary compact"
              type="submit"
              value="disetujui"
              disabled={action.busy}
            >
              Setujui mentor
            </button>
            <button
              className="btn outline compact"
              type="submit"
              value="ditolak"
              disabled={action.busy}
            >
              Tolak pengajuan
            </button>
          </div>
        </form>
      )}
      <ActionMessage {...action} />
    </article>
  )
}
export function AdminVerification() {
  const request = useData<Applicant[]>(endpoint + '/verification')
  const [all, setAll] = useState(false)
  const shown =
    request.data?.filter((user) => all || user.verification === 'menunggu') ??
    []
  return (
    <div className="stack app-stack">
      <Heading title="Verifikasi mentor">
        Periksa bukti status mahasiswa dan penguasaan mata kuliah.
      </Heading>
      <label className="check">
        <input
          type="checkbox"
          checked={all}
          onChange={(event) => setAll(event.target.checked)}
        />{' '}
        Tampilkan semua pengajuan
      </label>
      <LoadState {...request} retry={request.reload}>
        {shown.length ? (
          shown.map((user) => (
            <VerificationCard
              key={user.id}
              user={user}
              refresh={request.reload}
            />
          ))
        ) : (
          <Empty>
            {all
              ? 'Belum ada pengajuan.'
              : 'Tidak ada pengajuan yang menunggu.'}
          </Empty>
        )}
      </LoadState>
    </div>
  )
}

export function AdminUsers() {
  const request = useData<AdminUser[]>(endpoint + '/users')
  const action = useAction(request.reload)
  const [search, setSearch] = useState('')
  const shown =
    request.data?.filter((user) =>
      (user.name + ' ' + user.email)
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    ) ?? []
  return (
    <div className="stack app-stack">
      <Heading title="Pengguna">Kelola akses mentee dan mentor.</Heading>
      <Field label="Cari nama atau email">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </Field>
      <ActionMessage {...action} />
      <LoadState {...request} retry={request.reload}>
        {!shown.length && <Empty>Tidak ada pengguna yang cocok.</Empty>}
        {shown.map((user) => (
          <article className="card simple-row admin-row" key={user.id}>
            <div className="stack compact-stack">
              <strong>{user.name}</strong>
              <p className="muted break-anywhere">{user.email}</p>
              <div className="cluster">
                <span className="pill">{user.role}</span>
                <span
                  className={
                    'pill ' + (user.active ? 'success' : 'status-ditolak')
                  }
                >
                  {user.active ? 'Aktif' : 'Nonaktif'}
                </span>
                <Example />
              </div>
            </div>
            <button
              className="btn outline compact"
              disabled={action.busy}
              onClick={() =>
                void action.run(() =>
                  api(endpoint + '/users/' + user.id, 'PATCH', {
                    active: !user.active,
                  }),
                )
              }
            >
              {user.active ? 'Nonaktifkan akun' : 'Aktifkan akun'}
            </button>
          </article>
        ))}
      </LoadState>
    </div>
  )
}

export function AdminModeration() {
  const request = useData<ReportItem[]>(endpoint + '/reports')
  const action = useAction(request.reload)
  function moderate(id: string, status: ReportItem['status']) {
    void action.run(() =>
      api(endpoint + '/reports/' + id, 'PATCH', { action: status }),
    )
  }
  return (
    <div className="stack app-stack">
      <Heading title="Moderasi forum">
        Tinjau laporan yang dikirim mahasiswa dan mentor.
      </Heading>
      <ActionMessage {...action} />
      <LoadState {...request} retry={request.reload}>
        {!request.data?.length && <Empty>Belum ada laporan forum.</Empty>}
        {request.data?.map((item) => (
          <article className="card form-panel stack" key={item.id}>
            <div className="spread">
              <strong>
                {item.kind === 'question' ? 'Pertanyaan' : 'Jawaban'}
              </strong>
              <span className="pill">{item.status}</span>
            </div>
            <p className="muted">{dateTime(item.date)} · Contoh</p>
            <blockquote>{item.body}</blockquote>
            <p>
              <strong>Alasan laporan</strong> · {item.reason}
            </p>
            {item.status !== 'dihapus' && (
              <div className="cluster">
                {item.status === 'baru' && (
                  <button
                    className="btn outline compact"
                    disabled={action.busy}
                    onClick={() => moderate(item.id, 'disembunyikan')}
                  >
                    Sembunyikan
                  </button>
                )}
                <button
                  className="text-link danger"
                  disabled={action.busy}
                  onClick={() => moderate(item.id, 'dihapus')}
                >
                  Hapus konten
                </button>
              </div>
            )}
          </article>
        ))}
      </LoadState>
    </div>
  )
}

const statuses = ['diminta', 'dibayar', 'batal']
export function AdminTransactions() {
  const request = useData<Transaction[]>(endpoint + '/transactions')
  const users = useData<AdminUser[]>(endpoint + '/users')
  const action = useAction(request.reload)
  const mentees = users.data?.filter((user) => user.role === 'mentee') ?? []
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    if (
      await action.run(
        () =>
          api(endpoint + '/transactions', 'POST', {
            ...Object.fromEntries(data),
            amount: Number(data.get('amount')),
          }),
        'Transaksi dicatat.',
      )
    )
      form.reset()
  }
  return (
    <div className="stack app-stack">
      <Heading title="Transaksi Premium">
        Catat permintaan atau pembayaran secara manual.
      </Heading>
      <LoadState {...users} retry={users.reload}>
        <form className="card form-panel stack" onSubmit={submit}>
          <h2>Catat transaksi</h2>
          <div className="grid-two">
            <Field label="Pengguna">
              <select name="userId" required defaultValue="">
                <option value="">Pilih mentee</option>
                {mentees.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} ({user.email})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tanggal">
              <input
                name="date"
                type="date"
                defaultValue={wibDate()}
                required
              />
            </Field>
            <Field label="Nominal (Rp)">
              <input
                name="amount"
                type="number"
                min="1"
                max="100000000"
                step="1"
                required
                defaultValue="20000"
              />
            </Field>
            <Field label="Status">
              <select name="status">
                {statuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </Field>
          </div>
          <div>
            <button
              className="btn primary compact"
              disabled={action.busy || !mentees.length}
            >
              Simpan transaksi
            </button>
          </div>
        </form>
      </LoadState>
      <ActionMessage {...action} />
      <LoadState {...request} retry={request.reload}>
        {request.data?.length ? (
          <div
            className="card table-container"
            tabIndex={0}
            role="region"
            aria-label="Tabel transaksi Premium"
          >
            <table className="record-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Pengguna</th>
                  <th>Nominal</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {request.data.map((item) => (
                  <tr key={item.id}>
                    <td>{item.date}</td>
                    <td>
                      {item.userName} <small>· Contoh</small>
                    </td>
                    <td>{currency(item.amount)}</td>
                    <td>
                      <select
                        aria-label={
                          'Status transaksi ' + item.userName + ' ' + item.date
                        }
                        disabled={action.busy}
                        value={item.status}
                        onChange={(event) =>
                          void action.run(() =>
                            api(
                              endpoint + '/transactions/' + item.id,
                              'PATCH',
                              { status: event.target.value },
                            ),
                          )
                        }
                      >
                        {statuses.map((status) => (
                          <option key={status}>{status}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Belum ada transaksi.</Empty>
        )}
      </LoadState>
    </div>
  )
}

const weightLabels: Record<keyof MatchWeights, string> = {
  subject: 'Mata kuliah',
  slot: 'Jadwal',
  level: 'Tingkat kemampuan',
  program: 'Program studi',
  rating: 'Rating',
}
function WeightsForm({ initial }: { initial: MatchWeights }) {
  const [draft, setDraft] = useState(initial)
  const action = useAction()
  const total = Object.values(draft).reduce((sum, amount) => sum + amount, 0)
  return (
    <form
      className="card form-panel stack"
      onSubmit={(event) => {
        event.preventDefault()
        void action.run(() => api(endpoint + '/weights', 'PUT', draft))
      }}
    >
      <div className="grid-two">
        {(Object.keys(weightLabels) as (keyof MatchWeights)[]).map((key) => (
          <Field key={key} label={weightLabels[key]}>
            <input
              type="number"
              min="0"
              max="100"
              step="1"
              value={draft[key]}
              onChange={(event) =>
                setDraft({ ...draft, [key]: Number(event.target.value) })
              }
              required
            />
          </Field>
        ))}
      </div>
      <p className="note" aria-live="polite">
        Total bobot · {total} / 100
      </p>
      <ActionMessage {...action} />
      <div>
        <button className="btn primary" disabled={total !== 100 || action.busy}>
          Simpan bobot
        </button>
      </div>
    </form>
  )
}
export function AdminWeights() {
  const request = useData<MatchWeights>(endpoint + '/weights')
  return (
    <div className="stack app-stack">
      <Heading title="Bobot pencocokan">
        Bagikan 100 poin di antara lima kriteria. Bobot baru berlaku pada
        pencarian berikutnya.
      </Heading>
      <LoadState {...request} retry={request.reload}>
        {request.data && <WeightsForm initial={request.data} />}
      </LoadState>
    </div>
  )
}

export function AdminFeedback() {
  const request = useData<{ surveys: Survey[]; recommendations: MatchLog[] }>(
    endpoint + '/feedback',
  )
  return (
    <div className="stack app-stack">
      <Heading title="Kuesioner dan feedback">
        Lihat jawaban kegiatan uji dan masukan rekomendasi.
      </Heading>
      <LoadState {...request} retry={request.reload}>
        <section className="stack">
          <h2>Kuesioner kegunaan</h2>
          {request.data?.surveys.length ? (
            request.data.surveys.map((item) => (
              <article className="card simple-row admin-row" key={item.id}>
                <div>
                  <strong>{taskLabels[item.task]}</strong>
                  <p className="muted">
                    {dateTime(item.date)} · {item.demo ? 'Akun demo' : 'Contoh'}
                  </p>
                </div>
                <p>
                  Puas {item.satisfaction}/5 · Minat {item.interest}/5
                </p>
              </article>
            ))
          ) : (
            <Empty>Belum ada jawaban kuesioner.</Empty>
          )}
        </section>
        <section className="stack">
          <h2>Masukan Match AI</h2>
          {request.data?.recommendations.length ? (
            request.data.recommendations.map((item) => (
              <article className="card simple-row" key={item.id}>
                <strong>Skor {item.score}% · Contoh</strong>
                <span className="pill">
                  {item.relevant ? 'Sesuai' : 'Tidak sesuai'}
                </span>
              </article>
            ))
          ) : (
            <Empty>Belum ada masukan rekomendasi.</Empty>
          )}
        </section>
      </LoadState>
    </div>
  )
}
export function AdminActivity() {
  const request = useData<AuditEntry[]>(endpoint + '/activity')
  return (
    <div className="stack app-stack">
      <Heading title="Log aktivitas admin">
        Lihat siapa yang mengubah data, tindakan yang dilakukan, dan waktunya.
      </Heading>
      <LoadState {...request} retry={request.reload}>
        {!request.data?.length && <Empty>Belum ada aktivitas admin.</Empty>}
        {request.data?.map((item) => (
          <article
            className="card form-panel stack compact-stack"
            key={item.id}
          >
            <div className="spread align-start">
              <span className="cluster">
                <ShieldCheck size={18} /> <strong>{item.action}</strong>
              </span>
              <Example />
            </div>
            <p className="break-anywhere">{item.target}</p>
            <p className="muted break-anywhere">
              {item.admin} · {dateTime(item.date)}
            </p>
          </article>
        ))}
      </LoadState>
    </div>
  )
}
