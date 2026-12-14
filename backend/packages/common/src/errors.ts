import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError } from 'zod'

/** Erreur metier avec code HTTP. Lancer `throw new HttpError(404, '...')` dans un service. */
export class HttpError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, message: string, code = 'ERROR') {
    super(message)
    this.status = status
    this.code = code
  }
}

/** Route inconnue -> 404 JSON. */
export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ error: 'NOT_FOUND', message: `Route inconnue : ${req.method} ${req.path}` })
}

/**
 * Gestionnaire d'erreurs central. Express 5 transmet automatiquement les
 * promesses rejetees des handlers async ici.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err?.type === 'encoding.unsupported' || err?.type === 'charset.unsupported') {
    res.status(415).json({ error: 'UNSUPPORTED_BODY_ENCODING', message: 'Encodage du corps non pris en charge' })
    return
  }
  if (err?.type === 'entity.parse.failed' || err?.type === 'entity.too.large') {
    res.status(err.type === 'entity.too.large' ? 413 : 400).json({ error: 'INVALID_BODY', message: 'Corps JSON invalide ou trop volumineux' })
    return
  }
  if (err?.code === 'P2002') {
    res.status(409).json({ error: 'CONFLICT', message: 'Une valeur existe deja' })
    return
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.code, message: err.message })
    return
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Donnees invalides',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    })
    return
  }
  console.error(err)
  res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Erreur interne du serveur' })
}
