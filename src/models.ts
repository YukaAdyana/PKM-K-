import type { Person } from './domain'

export type Role = 'mentee' | 'mentor' | 'admin'
export type Verification = 'menunggu' | 'disetujui' | 'ditolak'
export type Profile = {
  program: string
  year: string
  subjects: string[]
  level: string
  slots: string[]
  interests: string
}
export type Day =
  'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu' | 'Minggu'
export const days: Day[] = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
]
export type Availability = { day: Day; slot: string }
export type MentorProfile = {
  program: string
  year: string
  subjects: string[]
  bio: string
  modes: string[]
  availability: Availability[]
}
export type Evidence = { name: string; type: string; data: string }
export type User = {
  id: string
  name: string
  email: string
  role: Role
  demo: boolean
  profile?: Profile
  toured?: boolean
  verification?: Verification
  verificationNote?: string
}
export type Status =
  'menunggu' | 'diterima' | 'ditolak' | 'selesai' | 'dibatalkan'
export type Review = { rating: number; text: string; tags: string[] }
export type Session = {
  id: string
  menteeId: string
  personId: string
  subject: string
  date: string
  time: string
  mode: string
  status: Status
  review?: Review
  reason?: string
  proposal?: { date: string; time: string }
  personName: string
  menteeName: string
  simulated: boolean
}
export type MatchLog = {
  id: string
  personId: string
  score: number
  relevant?: boolean
}
export type MatchResult = {
  person: Person
  score: number
  reasons: string[]
  log: MatchLog
}
export type SessionAction =
  'accept' | 'reject' | 'complete' | 'cancel' | 'reschedule' | 'accept-date'
export type ForumAnswer = {
  id: string
  body: string
  name: string
  mine: boolean
  votes: number
  voted: boolean
}
export type ForumQuestion = ForumAnswer & {
  title: string
  subject: string
  bestId?: string
  answers: ForumAnswer[]
}
export type SurveyTask = 'register' | 'match' | 'book'
export const taskLabels: Record<SurveyTask, string> = {
  register: 'Pendaftaran',
  match: 'Menemukan mentor',
  book: 'Menjadwalkan sesi',
}
export type Survey = {
  id: string
  task: SurveyTask
  satisfaction: number
  interest: number
  date: string
  demo: boolean
}
export type PremiumStatus = 'diminta' | 'dibayar' | 'batal'
export type Transaction = {
  id: string
  userId: string
  userName: string
  date: string
  amount: number
  status: PremiumStatus
}
export type AdminUser = User & { active: boolean; evidenceName?: string }
export type ReportItem = {
  id: string
  targetId: string
  kind: 'question' | 'answer'
  body: string
  reason: string
  date: string
  status: 'baru' | 'disembunyikan' | 'dihapus'
}
export type AuditEntry = {
  id: string
  admin: string
  action: string
  target: string
  date: string
}
export type Metrics = {
  registrations: number
  completed: number
  returning: number
  paid: number
  relevance: number
  average: number
  answered: number
  reviews: number
}
export const roleHome: Record<Role, string> = {
  mentee: '/app',
  mentor: '/mentor',
  admin: '/admin',
}
export const roleLogin: Record<Role, string> = {
  mentee: '/masuk',
  mentor: '/mentor/masuk',
  admin: '/admin/masuk',
}
export const programs = [
  'Informatika',
  'Sistem Informasi',
  'Teknik Industri',
  'Akuntansi',
  'Manajemen',
  'Lainnya',
]
export const levels = ['Pemula', 'Menengah', 'Mahir']
export const slots = ['Pagi', 'Sore', 'Malam']
export const modes = ['Online', 'Tatap muka']
export const times: Record<string, string[]> = {
  Pagi: ['08:00', '09:00', '10:00'],
  Sore: ['15:00', '16:00', '17:00'],
  Malam: ['19:00', '20:00', '21:00'],
}
export const wibDate = (date = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'short',
  }).format(date)
export function weekday(date: string) {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(date + 'T12:00:00+07:00'))
}
export const formatDate = (date: string) =>
  new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(date + 'T12:00:00+07:00'))
export const isUpcoming = (session: Session) =>
  session.status === 'menunggu' || session.status === 'diterima'
export const roleLabel = (role: Role) =>
  ({ mentee: 'Mahasiswa', mentor: 'Mentor', admin: 'Admin' })[role]
