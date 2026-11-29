import {
  ArrowLeft,
  ArrowRight,
  GraduationCap,
  Handshake,
  ShieldCheck,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  modes,
  programs,
  roleHome,
  roleLogin,
  roleLabel,
  type Role,
  type User,
} from './models'
import { api, errorText, evidenceFromFile, subjects, useData } from './service'
import { Brand, Choices, Field, Heading } from './ui'

const portals = {
  mentee: {
    label: 'Mahasiswa',
    title: 'Belajar bareng, lebih nyambung.',
    description: 'Temukan teman belajar dan mentor yang sesuai kebutuhanmu.',
    icon: GraduationCap,
  },
  mentor: {
    label: 'Mentor',
    title: 'Bantu teman memahami materi.',
    description:
      'Bagikan pengalamanmu, atur jadwal sendiri, dan kelola sesi belajar.',
    icon: Handshake,
  },
  admin: {
    label: 'Admin',
    title: 'Kelola uji coba STUDYMATE.',
    description: 'Verifikasi mentor, pantau progres, dan moderasi forum.',
    icon: ShieldCheck,
  },
}

export function Portal({
  role,
  signup = false,
  setUser,
}: {
  role: Role
  signup?: boolean
  setUser: (user: User) => void
}) {
  const navigate = useNavigate()
  const capabilities = useData<{ demo: boolean }>('/auth/capabilities')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [offered, setOffered] = useState<string[]>([])
  const [formats, setFormats] = useState<string[]>(['Online'])
  const { title, description, icon: Icon } = portals[role]
  const label = roleLabel(role)
  const mentorSignup = signup && role === 'mentor'
  const signupUrl = role === 'mentor' ? '/mentor/daftar' : '/daftar'

  async function enter(action: 'login' | 'register' | 'demo', data?: FormData) {
    setSaving(true)
    setError('')
    try {
      const email = String(data?.get('email') ?? '')
      const password = String(data?.get('password') ?? '')
      const body: Record<string, unknown> = { email, password }
      if (action === 'register') {
        body.name = data?.get('name')
        body.consent = data?.has('consent')
      }
      if (mentorSignup && action === 'register') {
        const evidence = data?.get('evidence')
        if (!(evidence instanceof File) || !evidence.size)
          throw new Error('Unggah bukti penguasaan mata kuliah.')
        if (!offered.length || !formats.length)
          throw new Error('Pilih mata kuliah dan format sesi.')
        body.mentor = {
          program: data?.get('program'),
          year: data?.get('year'),
          bio: data?.get('bio'),
          subjects: offered,
          modes: formats,
        }
        body.evidence = await evidenceFromFile(evidence)
      }
      const user = await api<User>('/auth/' + role + '/' + action, 'POST', body)
      setUser(user)
      const target =
        user.role === 'mentor' && user.verification !== 'disetujui'
          ? '/mentor/verifikasi'
          : user.role === 'mentee' && !user.profile
            ? '/app/profil'
            : roleHome[user.role]
      navigate(target, {
        replace: true,
        state: { registered: signup && role === 'mentee' },
      })
    } catch (error) {
      setError(errorText(error))
    } finally {
      setSaving(false)
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!saving)
      void enter(
        signup ? 'register' : 'login',
        new FormData(event.currentTarget),
      )
  }
  return (
    <main id="main" className={'wrap auth role-' + role}>
      <div className="spread auth-nav">
        <Brand />
        <Link to="/" className="text-link">
          <ArrowLeft size={17} /> Beranda
        </Link>
      </div>
      <div className="auth-grid">
        <aside className="auth-art">
          <span className="auth-art-icon">
            <Icon size={53} strokeWidth={1.7} />
          </span>
          <h2>{title}</h2>
          <p>{description}</p>
        </aside>
        <section className="card form-panel portal-panel">
          <span className="pill portal-badge">
            <Icon size={17} /> {label}
          </span>
          <Heading
            title={
              signup ? 'Daftar sebagai ' + label : 'Masuk sebagai ' + label
            }
          >
            {mentorSignup
              ? 'Lengkapi profil dan bukti penguasaan untuk ditinjau admin.'
              : signup
                ? 'Gunakan email mahasiswa UMS.'
                : 'Lanjutkan dengan akun ' + label.toLowerCase() + ' kamu.'}
          </Heading>
          <form className="stack" onSubmit={submit}>
            {signup && (
              <Field label="Nama">
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={80}
                />
              </Field>
            )}
            <Field
              label={role === 'admin' ? 'Email admin' : 'Email kampus'}
              hint={
                signup
                  ? 'Gunakan alamat dengan akhiran @student.ums.ac.id.'
                  : undefined
              }
            >
              <input
                name="email"
                type="email"
                autoComplete="username"
                maxLength={254}
                required
              />
            </Field>
            <Field
              label="Kata sandi"
              hint={
                signup
                  ? 'Minimal 8 karakter. Gunakan kata sandi khusus uji coba.'
                  : undefined
              }
            >
              <input
                name="password"
                type="password"
                autoComplete={signup ? 'new-password' : 'current-password'}
                minLength={signup ? 8 : undefined}
                maxLength={72}
                required
              />
            </Field>
            {mentorSignup && (
              <>
                <div className="grid-two">
                  <Field label="Program studi">
                    <select name="program" defaultValue="" required>
                      <option value="">Pilih prodi</option>
                      {programs.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Tahun angkatan">
                    <input
                      name="year"
                      inputMode="numeric"
                      pattern="20[0-9]{2}"
                      maxLength={4}
                      required
                    />
                  </Field>
                </div>
                <fieldset>
                  <legend>Mata kuliah yang dikuasai</legend>
                  <Choices
                    options={subjects}
                    values={offered}
                    onChange={setOffered}
                  />
                </fieldset>
                <fieldset>
                  <legend>Format sesi</legend>
                  <Choices
                    options={modes}
                    values={formats}
                    onChange={setFormats}
                  />
                </fieldset>
                <Field label="Bio singkat">
                  <textarea name="bio" rows={2} maxLength={450} />
                </Field>
                <Field
                  label="Bukti penguasaan"
                  hint="PDF, PNG, atau JPG. Maksimal 2 MB. Gunakan dokumen contoh."
                >
                  <input
                    type="file"
                    name="evidence"
                    accept=".pdf,.png,.jpg,.jpeg"
                    required
                  />
                </Field>
              </>
            )}
            {signup && (
              <div className="privacy">
                <p>
                  <ShieldCheck size={19} /> Nama, email, profil, dan aktivitas
                  uji disimpan di server prototipe. Bukti mentor dapat dilihat
                  admin.
                </p>
                <label className="check">
                  <input type="checkbox" name="consent" required /> Saya setuju
                  data tersebut dipakai untuk uji coba STUDYMATE.
                </label>
              </div>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="btn primary portal-button"
              disabled={saving}
            >
              {saving ? 'Memproses…' : signup ? 'Daftar' : 'Masuk'}{' '}
              <ArrowRight size={18} />
            </button>
          </form>
          {role !== 'admin' && (
            <p className="auth-switch">
              {signup ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
              <Link to={signup ? roleLogin[role] : signupUrl}>
                {signup ? 'Masuk' : 'Daftar'}
              </Link>
            </p>
          )}
          {capabilities.data?.demo && (
            <button
              type="button"
              className="btn outline compact portal-demo"
              disabled={saving}
              onClick={() => void enter('demo')}
            >
              AKUN DEMO · {label} <ArrowRight size={16} />
            </button>
          )}
          {capabilities.error && (
            <p role="status" className="muted">
              Status akun demo tidak dapat dimuat.
            </p>
          )}
        </section>
      </div>
    </main>
  )
}
