import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Compass,
  Sparkles,
  UsersRound,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  levels,
  programs,
  api,
  errorText,
  slots,
  subjects,
  type Profile,
  type User,
} from './service'
import { Choices, Field, Heading, Select } from './ui'
import { SurveyPrompt } from './Community'

export type Refresh = (user: User) => void

const initialProfile: Profile = {
  program: '',
  year: '',
  subjects: [],
  level: 'Pemula',
  slots: [],
  interests: '',
}
const stepLabels = ['Tentang kamu', 'Materi', 'Jadwal']
export function ProfilePage({
  user,
  refresh,
}: {
  user: User
  refresh: Refresh
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const [saving, setSaving] = useState(false)
  const editing = !!user.profile
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState(user.profile ?? initialProfile)
  const [error, setError] = useState('')
  function update(parts: Partial<Profile>) {
    setDraft({ ...draft, ...parts })
    setError('')
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (step === 1 && !draft.subjects.length) {
      setError('Pilih minimal satu mata kuliah.')
      return
    }
    if (step === 2 && !draft.slots.length) {
      setError('Pilih minimal satu waktu belajar.')
      return
    }
    setError('')
    if (step < 2) {
      setStep(step + 1)
      return
    }
    setSaving(true)
    try {
      refresh(await api<User>('/mentee/profile', 'PATCH', { profile: draft }))
      navigate('/app')
    } catch (error) {
      setError(errorText(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Heading
        tag="Profil belajar"
        title={editing ? 'Perbarui profil belajarmu' : 'Kenalan dulu, yuk'}
      >
        Isi preferensimu supaya rekomendasi lebih relevan.
      </Heading>
      {location.state?.registered && <SurveyPrompt task="register" />}
      <form onSubmit={submit} className="card form-panel profile-panel">
        <ol className="profile-steps">
          {stepLabels.map((label, index) => (
            <li
              key={label}
              aria-current={index === step ? 'step' : undefined}
              className={index <= step ? 'reached' : ''}
            >
              <span>{index + 1}</span>
              {label}
            </li>
          ))}
        </ol>
        <div className="stack" key={step}>
          <h2>{stepLabels[step]}</h2>
          {step === 0 && (
            <div className="grid-two">
              <Field label="Program studi">
                <Select
                  value={draft.program}
                  onChange={(program) => update({ program })}
                  options={programs}
                  placeholder="Pilih prodi"
                  required
                />
              </Field>
              <Field label="Tahun angkatan">
                <Select
                  value={draft.year}
                  onChange={(year) => update({ year })}
                  options={[
                    '2026',
                    '2025',
                    '2024',
                    '2023',
                    '2022',
                    '2021',
                    '2020',
                    'Lainnya',
                  ]}
                  placeholder="Pilih tahun"
                  required
                />
              </Field>
            </div>
          )}
          {step === 1 && (
            <>
              <fieldset className="stack compact-stack">
                <legend>Mata kuliah yang ingin dipelajari</legend>
                <Choices
                  options={subjects}
                  values={draft.subjects}
                  onChange={(items) => update({ subjects: items })}
                />
              </fieldset>
              <Field label="Tingkat kemampuan">
                <Select
                  value={draft.level}
                  onChange={(level) => update({ level })}
                  options={levels}
                />
              </Field>
              <Field label="Minat (opsional)">
                <input
                  value={draft.interests}
                  onChange={(event) =>
                    update({ interests: event.target.value })
                  }
                  maxLength={150}
                  placeholder="Misalnya visualisasi data"
                />
              </Field>
            </>
          )}
          {step === 2 && (
            <fieldset className="stack compact-stack">
              <legend>Kapan biasanya kamu bisa belajar?</legend>
              <Choices
                options={slots}
                values={draft.slots}
                onChange={(items) => update({ slots: items })}
              />
            </fieldset>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="spread">
            {step > 0 ? (
              <button
                className="btn outline"
                type="button"
                onClick={() => {
                  setStep(step - 1)
                  setError('')
                }}
              >
                <ArrowLeft size={17} /> Kembali
              </button>
            ) : (
              <span />
            )}
            <button className="btn primary" type="submit" disabled={saving}>
              {step < 2 ? 'Lanjut' : 'Simpan profil'} <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </form>
    </>
  )
}

const tour = [
  {
    icon: Sparkles,
    title: 'Ceritakan kebutuhanmu',
    detail:
      'Match AI membaca kebutuhanmu dan menampilkan kriteria yang bisa kamu ubah.',
  },
  {
    icon: UsersRound,
    title: 'Temukan teman belajar',
    detail:
      'Gunakan Cari teman belajar jika ingin menyaring mentor dan rekan sebaya sendiri.',
  },
  {
    icon: CalendarDays,
    title: 'Ajukan dan kelola sesi',
    detail:
      'Lihat profil, pilih waktu, lalu ikuti status pengajuan di Sesi saya.',
  },
]
export function Tour({ onFinish }: { onFinish: () => void }) {
  const [step, setStep] = useState(0)
  const { icon: Icon, title, detail } = tour[step]
  return (
    <section className="tour card" aria-label="Tur pengguna baru">
      <div className="spread">
        <span className="pill">
          <Compass size={15} /> Tur singkat · {step + 1}/{tour.length}
        </span>
        <button className="text-link" type="button" onClick={onFinish}>
          Lewati tur
        </button>
      </div>
      <div className="tour-content" aria-live="polite">
        <span className="tile lilac">
          <Icon size={24} />
        </span>
        <div>
          <h2>{title}</h2>
          <p>{detail}</p>
        </div>
      </div>
      <div className="cluster">
        {step > 0 && (
          <button
            className="btn outline compact"
            type="button"
            onClick={() => setStep(step - 1)}
          >
            Sebelumnya
          </button>
        )}
        <button
          className="btn primary compact"
          type="button"
          onClick={() =>
            step < tour.length - 1 ? setStep(step + 1) : onFinish()
          }
        >
          {step < tour.length - 1 ? 'Berikutnya' : 'Selesai'}{' '}
          <ArrowRight size={16} />
        </button>
      </div>
    </section>
  )
}
