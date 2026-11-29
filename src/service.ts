import { useCallback, useEffect, useState } from 'react'
import { parseNeed, people, type Need } from './domain'
import type { Evidence } from './models'

export { levels, modes, programs, slots } from './models'
export type { Profile, User, Session, Status } from './models'
export const subjects = [
  ...new Set(people.flatMap((person) => person.subjects)),
].sort()

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
export function errorText(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Koneksi bermasalah. Coba lagi.'
}

export async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch('/api' + path, {
    method,
    signal,
    credentials: 'same-origin',
    ...(method === 'GET'
      ? {}
      : {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body ?? {}),
        }),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth'))
      window.dispatchEvent(new Event('studymate-session-ended'))
    throw new ApiError(
      response.status,
      data?.error || 'Permintaan gagal. Coba lagi.',
    )
  }
  return data as T
}

export function useData<T>(path: string | null) {
  const [state, set] = useState<{ path: string; data?: T; error?: string }>({
    path: '',
  })
  const [revision, revise] = useState(0)
  const reload = useCallback(() => revise((value) => value + 1), [])
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    api<T>(path, 'GET', undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) set({ path, data })
      })
      .catch((error) => {
        if (!controller.signal.aborted) set({ path, error: errorText(error) })
      })
    return () => controller.abort()
  }, [path, revision])
  const same = state.path === path
  return {
    data: same ? state.data : undefined,
    error: same ? state.error : undefined,
    loading: !!path && !same,
    reload,
  }
}

export interface NeedParser {
  parse(text: string): Promise<Need>
}
export const mockParser: NeedParser = { parse: async (text) => parseNeed(text) }
export const service = {
  async understand(text: string, parser: NeedParser = mockParser) {
    try {
      return { need: await parser.parse(text), fallback: false }
    } catch {
      return { need: parseNeed(text), fallback: true }
    }
  },
}

export async function evidenceFromFile(file: File): Promise<Evidence> {
  if (file.size > 2 * 1024 * 1024)
    throw new Error('Ukuran bukti maksimal 2 MB.')
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(new Error('Berkas tidak dapat dibaca.'))
    reader.readAsDataURL(file)
  })
  return { name: file.name, type: file.type, data }
}
export function useAction(reload?: () => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  async function run(
    operation: () => Promise<unknown>,
    success = 'Perubahan disimpan.',
  ) {
    if (busy) return false
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await operation()
      reload?.()
      setMessage(success)
      return true
    } catch (problem) {
      setError(errorText(problem))
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, message, run }
}
