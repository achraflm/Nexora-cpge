import { errorHandler, notFoundHandler } from '@cnc/common'
import cors from 'cors'
import express from 'express'
import { createProxyMiddleware } from 'http-proxy-middleware'
import { authenticate, identifyAccessToken } from './authenticate'
import { createHealthRouter, type HealthTarget } from './health'
import { createRateLimits, type RateLimitConfig } from './rate-limit'
import type { QuotaStore } from './redis-quota-store'
import { HEALTH_TARGETS, SERVICE_ROUTES, type ServiceRoute } from './routes'

interface GatewayOptions {
  accessSecret: string
  internalSecret: string
  corsOrigins: string[]
  rateLimits: RateLimitConfig
  store: QuotaStore
  authUrl?: string
  healthTargets?: HealthTarget[]
  serviceRoutes?: ServiceRoute[]
}

export function createGatewayApp({
  accessSecret, internalSecret, corsOrigins, rateLimits, store, authUrl,
  healthTargets = HEALTH_TARGETS, serviceRoutes = SERVICE_ROUTES,
}: GatewayOptions) {
  const app = express()
  const quota = createRateLimits(rateLimits, store, internalSecret)
  app.disable('x-powered-by')
  app.set('trust proxy', rateLimits.trustedProxies)
  app.use(cors({ origin: corsOrigins, credentials: true }))
  app.use('/api/health', createHealthRouter(healthTargets, internalSecret, quota.checkStore))
  app.use(identifyAccessToken(accessSecret))
  app.use(quota.beforeAuthentication)
  app.use(authenticate(internalSecret, authUrl))
  app.use(quota.afterAuthentication)

  for (const route of serviceRoutes) {
    app.use(createProxyMiddleware({
      target: route.target,
      pathFilter: route.prefix,
      pathRewrite: { '^/api': '' },
      on: {
        error: (_err, _req, res) => {
          if ('writeHead' in res && !res.headersSent) {
            res.writeHead(503, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'SERVICE_UNAVAILABLE', message: `${route.service} indisponible` }))
          }
        },
      },
    }))
  }

  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
