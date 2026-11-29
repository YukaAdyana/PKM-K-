import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type {
  AuditEntry,
  Evidence,
  MatchLog,
  MentorProfile,
  ReportItem,
  Session,
  Survey,
  Transaction,
  User,
} from '../src/models'
import { weights, type MatchWeights } from '../src/matching'

export type Account = User & {
  hash: string
  active: boolean
  consentAt?: string
  mentor?: MentorProfile
  evidence?: Evidence
  signInDays: string[]
}
type ForumPost = {
  id: string
  body: string
  userId: string
  anonymous: boolean
  voters: string[]
  hidden?: boolean
}
export type Question = ForumPost & {
  title: string
  subject: string
  bestId?: string
  answers: ForumPost[]
}
export type Database = {
  accounts: Account[]
  sessions: Session[]
  matches: (MatchLog & { userId: string })[]
  questions: Question[]
  reports: (ReportItem & { reporterId: string })[]
  transactions: Transaction[]
  surveys: (Survey & { userId: string })[]
  audit: AuditEntry[]
  weights: MatchWeights
}
function empty(): Database {
  return {
    accounts: [],
    sessions: [],
    matches: [],
    questions: [],
    reports: [],
    transactions: [],
    surveys: [],
    audit: [],
    weights: { ...weights },
  }
}
export function openStore(file?: string) {
  let data = empty()
  if (file) {
    try {
      data = { ...data, ...JSON.parse(readFileSync(file, 'utf8')) }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
  }
  return {
    get data() {
      return data
    },
    change<Result>(operation: (next: Database) => Result): Result {
      const next = structuredClone(data)
      const result = operation(next)
      if (file) {
        mkdirSync(dirname(file), { recursive: true })
        const temporary = file + '.tmp'
        writeFileSync(temporary, JSON.stringify(next), { mode: 0o600 })
        renameSync(temporary, file)
      }
      data = next
      return result
    },
  }
}
export type Store = ReturnType<typeof openStore>
export function safeUser(account: Account): User {
  const {
    id,
    name,
    email,
    role,
    demo,
    profile,
    toured,
    verification,
    verificationNote,
  } = account
  return {
    id,
    name,
    email,
    role,
    demo,
    profile,
    toured,
    verification,
    verificationNote,
  }
}
