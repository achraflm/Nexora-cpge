import express, { type Express, type Router } from 'express'
import type { Server } from 'node:http'
import { requireGateway } from './auth-context'
import { errorHandler, notFoundHandler } from './errors'
import { HEADER_HEALTH_POSTGRES, postgresReadiness } from './readiness'

interface ServiceOptions {
  /** Nom du microservice (affiche dans /health et les logs). */
  name: string
  /** Secret partage avec la gateway. */
  internalSecret: string
  /** Routeur Express contenant les routes metier du service. */
  router: Router
  checkPostgres?: () => Promise<unknown>
}

/**
 * Construit l'application Express standard d'un microservice :
 *   GET /health (public) -> verification de vie
 *   GET /ready (interne) -> vérification de la dépendance PostgreSQL si utilisée
 *   tout le reste       -> uniquement via la gateway, JSON, gestion d'erreurs commune
 */
export function createServiceApp({ name, internalSecret, router, checkPostgres }: ServiceOptions): Express {
  const app = express()
  const checkReadiness = checkPostgres && postgresReadiness(checkPostgres)
  app.disable('x-powered-by')

  app.get('/health', (_req, res) => {
    res.json({ service: name, status: 'ok', time: new Date().toISOString() })
  })

  app.use(requireGateway(internalSecret))
  app.get('/ready', async (_req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!checkReadiness) {
      res.status(204).end()
      return
    }
    const ready = await checkReadiness()
    res.set(HEADER_HEALTH_POSTGRES, ready ? 'up' : 'down')
    res.status(ready ? 204 : 503).end()
  })
  app.use(express.json({ limit: '1mb' }))
  app.use(router)

  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}

export function startService(app: Express, name: string, port: number): Server {
  return app.listen(port, () => console.log(`[${name}] a l'ecoute sur http://localhost:${port}`))
}
