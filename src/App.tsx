import { useCallback, useEffect, useRef, useState } from 'react'
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import { ProfilePage } from './Account'
import {
  AdminActivity,
  AdminDashboard,
  AdminFeedback,
  AdminModeration,
  AdminTransactions,
  AdminUsers,
  AdminVerification,
  AdminWeights,
} from './Admin'
import { Forum, Premium } from './Community'
import Landing from './Landing'
import { Dashboard, Directory, PersonProfile } from './Match'
import {
  AvailabilityPage,
  MentorDashboard,
  MentorProfilePage,
  MentorReviews,
  VerificationPage,
} from './Mentor'
import { Portal } from './Portal'
import { Sessions } from './Sessions'
import { AdminLayout, LoadState, MenteeLayout, MentorLayout } from './Workspace'
import { roleHome, roleLogin, type Role, type User } from './models'
import { api, errorText } from './service'
import { Heading } from './ui'

function home(user: User) {
  if (user.role === 'mentor' && user.verification !== 'disetujui')
    return '/mentor/verifikasi'
  if (user.role === 'mentee' && !user.profile) return '/app/profil'
  return roleHome[user.role]
}

function Gate({
  role,
  user,
  loading,
  error,
  signOut,
  retry,
}: {
  role: Role
  user: User | null
  loading: boolean
  error: string
  signOut: () => void
  retry: () => void
}) {
  const { pathname } = useLocation()
  if (loading || error)
    return (
      <main id="main" className="wrap section">
        <LoadState loading={loading} error={error} retry={retry} />
      </main>
    )
  if (!user) return <Navigate to={roleLogin[role]} replace />
  if (user.role !== role) return <Navigate to={home(user)} replace />
  if (role === 'mentee' && !user.profile && pathname !== '/app/profil')
    return <Navigate to="/app/profil" replace />
  if (
    role === 'mentor' &&
    user.verification !== 'disetujui' &&
    pathname !== '/mentor/verifikasi'
  )
    return <Navigate to="/mentor/verifikasi" replace />
  const Layout =
    role === 'mentor'
      ? MentorLayout
      : role === 'admin'
        ? AdminLayout
        : MenteeLayout
  return <Layout user={user} signOut={signOut} />
}
function ScrollOnNavigation() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

function Site() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const revision = useRef(0)
  const retry = useCallback(() => {
    const requestId = ++revision.current
    return api<User | null>('/auth/me')
      .then((account) => {
        if (requestId === revision.current) {
          setUser(account)
          setError('')
        }
      })
      .catch((problem) => {
        if (requestId === revision.current) setError(errorText(problem))
      })
      .finally(() => {
        if (requestId === revision.current) setLoading(false)
      })
  }, [])
  const refresh = useCallback((account: User | null) => {
    revision.current += 1
    setUser(account)
    setError('')
    setLoading(false)
  }, [])
  useEffect(() => {
    const ended = () => refresh(null)
    const focused = () => void retry()
    void retry()
    window.addEventListener('studymate-session-ended', ended)
    window.addEventListener('focus', focused)
    return () => {
      revision.current += 1
      window.removeEventListener('studymate-session-ended', ended)
      window.removeEventListener('focus', focused)
    }
  }, [refresh, retry])
  const shared = {
    user,
    error,
    loading,
    signOut: () => refresh(null),
    retry: () => void retry(),
  }
  return (
    <>
      <a className="skip-link" href="#main">
        Langsung ke konten
      </a>
      <ScrollOnNavigation />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route
          path={roleLogin.mentee}
          element={
            <Portal key="mentee-login" role="mentee" setUser={refresh} />
          }
        />
        <Route
          path="/daftar"
          element={
            <Portal
              key="mentee-signup"
              role="mentee"
              signup
              setUser={refresh}
            />
          }
        />
        <Route
          path={roleLogin.mentor}
          element={
            <Portal key="mentor-login" role="mentor" setUser={refresh} />
          }
        />
        <Route
          path="/mentor/daftar"
          element={
            <Portal
              key="mentor-signup"
              role="mentor"
              signup
              setUser={refresh}
            />
          }
        />
        <Route
          path={roleLogin.admin}
          element={<Portal key="admin-login" role="admin" setUser={refresh} />}
        />
        <Route path="/app" element={<Gate role="mentee" {...shared} />}>
          <Route
            index
            element={user && <Dashboard user={user} refresh={refresh} />}
          />
          <Route
            path="profil"
            element={
              user && (
                <ProfilePage key={user.id} user={user} refresh={refresh} />
              )
            }
          />
          <Route path="teman" element={user && <Directory user={user} />} />
          <Route
            path="teman/:id"
            element={user && <PersonProfile user={user} />}
          />
          <Route path="sesi" element={<Sessions />} />
          <Route path="forum" element={<Forum />} />
          <Route path="paket" element={<Premium />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Route>
        <Route path="/mentor" element={<Gate role="mentor" {...shared} />}>
          <Route index element={user && <MentorDashboard user={user} />} />
          <Route path="sesi" element={<Sessions mentor />} />
          <Route path="jadwal" element={<AvailabilityPage />} />
          <Route
            path="profil"
            element={<MentorProfilePage refresh={refresh} />}
          />
          <Route path="ulasan" element={<MentorReviews />} />
          <Route path="forum" element={<Forum />} />
          <Route
            path="verifikasi"
            element={user && <VerificationPage user={user} refresh={refresh} />}
          />
          <Route path="*" element={<Navigate to="/mentor" replace />} />
        </Route>
        <Route path="/admin" element={<Gate role="admin" {...shared} />}>
          <Route index element={<AdminDashboard />} />
          <Route path="verifikasi" element={<AdminVerification />} />
          <Route path="pengguna" element={<AdminUsers />} />
          <Route path="moderasi" element={<AdminModeration />} />
          <Route path="transaksi" element={<AdminTransactions />} />
          <Route path="pencocokan" element={<AdminWeights />} />
          <Route path="feedback" element={<AdminFeedback />} />
          <Route path="aktivitas" element={<AdminActivity />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
        <Route
          path="*"
          element={
            <main id="main" className="wrap section stack">
              <Heading title="Halaman tidak ditemukan" />
              <div>
                <Link to="/" className="btn primary">
                  Kembali ke beranda
                </Link>
              </div>
            </main>
          }
        />
      </Routes>
    </>
  )
}
export default function App() {
  return (
    <BrowserRouter>
      <Site />
    </BrowserRouter>
  )
}
