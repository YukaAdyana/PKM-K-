import type { NextFunction, Request, Response } from 'express'

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
export function requireValue(
  condition: unknown,
  message: string,
  status = 400,
): asserts condition {
  if (!condition) throw new HttpError(status, message)
}
export function text(value: unknown, max = 120) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}
export function values(value: unknown, options: readonly string[]) {
  return Array.isArray(value)
    ? [
        ...new Set<string>(
          value.filter(
            (item) => typeof item === 'string' && options.includes(item),
          ),
        ),
      ]
    : []
}
export function endpointError(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  if (res.headersSent) {
    next(error)
    return
  }
  const status =
    error instanceof HttpError
      ? error.status
      : (error as { status?: number })?.status
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message })
    return
  }
  if (status === 413 || status === 400) {
    res
      .status(status)
      .json({
        error:
          status === 413
            ? 'Berkas terlalu besar.'
            : 'Permintaan tidak dapat dibaca.',
      })
    return
  }
  console.error('STUDYMATE API:', error)
  res.status(500).json({ error: 'Layanan sedang bermasalah. Coba lagi.' })
}
