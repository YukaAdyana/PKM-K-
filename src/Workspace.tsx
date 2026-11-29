import {
  CalendarDays,
  ChevronDown,
  CreditCard,
  FileCheck,
  Gauge,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageCircle,
  Settings,
  Star,
  UserRound,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { roleHome, roleLogin, roleLabel, type User } from './models'
import { api, errorText } from './service'
import { Brand } from './ui'
import { useLoopPlayback } from './motion'

type Item = [path: string, label: string, icon: LucideIcon]
const menteeLinks: Item[] = [
  ['/app', 'Dasbor', LayoutDashboard],
  ['/app/teman', 'Cari teman belajar', UsersRound],
  ['/app/sesi', 'Sesi saya', CalendarDays],
  ['/app/forum', 'Forum', MessageCircle],
  ['/app/profil', 'Profil belajar', UserRound],
  ['/app/paket', 'Paket', CreditCard],
]
const mentorLinks: Item[] = [
  ['/mentor', 'Dasbor', LayoutDashboard],
  ['/mentor/sesi', 'Permintaan sesi', CalendarDays],
  ['/mentor/jadwal', 'Ketersediaan', CalendarDays],
  ['/mentor/profil', 'Profil mentor', UserRound],
  ['/mentor/ulasan', 'Ulasan saya', Star],
  ['/mentor/forum', 'Forum', MessageCircle],
  ['/mentor/verifikasi', 'Status verifikasi', FileCheck],
]
const adminLinks: Item[] = [
  ['/admin', 'Pengukuran uji', Gauge],
  ['/admin/verifikasi', 'Verifikasi mentor', FileCheck],
  ['/admin/pengguna', 'Pengguna', UsersRound],
  ['/admin/moderasi', 'Moderasi forum', MessageCircle],
  ['/admin/transaksi', 'Transaksi Premium', CreditCard],
  ['/admin/pencocokan', 'Bobot pencocokan', Settings],
  ['/admin/feedback', 'Kuesioner dan feedback', ListChecks],
  ['/admin/aktivitas', 'Log aktivitas', History],
]

export type LayoutProps = { user: User; signOut: () => void }
function Workspace({ user, signOut, items }: LayoutProps & { items: Item[] }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const { pathname } = useLocation()
  async function logout() {
    setBusy(true)
    setError('')
    try {
      await api('/auth/logout', 'POST')
      signOut()
      navigate(roleLogin[user.role], { replace: true })
    } catch (problem) {
      setError(errorText(problem))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className={'workspace role-' + user.role}>
      <header className="app-header">
        <div className="wrap spread nav-inner">
          <Brand />
          <div className="cluster workspace-account">
            <span className="pill portal-badge">{roleLabel(user.role)}</span>
            {user.demo && <span className="pill demo">AKUN DEMO</span>}
            <span className="user-name">{user.name}</span>
            <button
              className="btn outline compact"
              type="button"
              disabled={busy}
              onClick={() => void logout()}
            >
              <LogOut size={17} /> Keluar
            </button>
          </div>
        </div>
      </header>
      <div className="wrap app-grid role-grid">
        {items.length > 1 && (
          <button
            type="button"
            className="btn outline menu-workspace"
            aria-controls="workspace-nav"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={19} /> : <Menu size={19} />} Menu{' '}
            {roleLabel(user.role)} <ChevronDown size={16} />
          </button>
        )}
        <nav
          id="workspace-nav"
          className={
            'app-nav role-nav' + (open || items.length === 1 ? ' is-open' : '')
          }
          aria-label={'Navigasi ' + roleLabel(user.role)}
        >
          {items.map(([to, label, Icon]) => (
            <NavLink
              key={to}
              end={to === roleHome[user.role]}
              to={to}
              onClick={() => setOpen(false)}
            >
              <Icon size={19} />
              {label}
            </NavLink>
          ))}
        </nav>
        <main id="main" className="app-main">
          <ActionMessage error={error} />
          <div className="route-content" key={pathname}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
export function MenteeLayout(props: LayoutProps) {
  return <Workspace {...props} items={menteeLinks} />
}
export function MentorLayout(props: LayoutProps) {
  return (
    <Workspace
      {...props}
      items={
        props.user.verification === 'disetujui' ? mentorLinks : [mentorLinks[6]]
      }
    />
  )
}
export function AdminLayout(props: LayoutProps) {
  return <Workspace {...props} items={adminLinks} />
}

function LoadSkeleton() {
  const { ref, playing } = useLoopPlayback<HTMLDivElement>()
  return (
    <div className="note load-skeleton" role="status" ref={ref} data-loop-playing={playing}>
      <span className="sr-only">Memuat data…</span>
      <div className="load-skeleton-lines" aria-hidden="true">
        <span /><span />
      </div>
    </div>
  )
}

export function LoadState({
  loading,
  error,
  retry,
  children,
}: {
  loading?: boolean
  error?: string
  retry?: () => void
  children?: ReactNode
}) {
  if (loading) return <LoadSkeleton />
  if (error)
    return (
      <div className="stack error motion-error">
        <p role="alert">{error}</p>
        {retry && (
          <div>
            <button
              type="button"
              className="btn outline compact"
              onClick={retry}
            >
              Coba lagi
            </button>
          </div>
        )}
      </div>
    )
  return <>{children}</>
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="card empty">
      <p>{children}</p>
    </div>
  )
}
export function Example() {
  return <span className="pill demo">Contoh</span>
}
export function BackHome({ user }: { user: User }) {
  return (
    <Link to={roleHome[user.role]} className="btn outline compact">
      Kembali ke dasbor
    </Link>
  )
}

export function ActionMessage({
  error,
  message,
}: {
  error?: string
  message?: string
}) {
  return (
    <>
      {error && (
        <p className="error motion-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="note motion-success" role="status">
          {message}
        </p>
      )}
    </>
  )
}
