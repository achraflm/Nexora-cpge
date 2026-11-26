import { optionalEnv, portEnv, requireEnv } from '@cnc/common'
import { createGatewayApp } from './app'
import { readRateLimitConfig } from './rate-limit'
import { createRedisQuotaStore } from './redis-quota-store'
import { SERVICE_ROUTES } from './routes'

const port = portEnv('GATEWAY_PORT', 4000)
const rateLimits = readRateLimitConfig()
const store = createRedisQuotaStore(optionalEnv('REDIS_URL', 'redis://127.0.0.1:6379'), rateLimits.timeoutMs)
const app = createGatewayApp({
  accessSecret: requireEnv('JWT_ACCESS_SECRET'),
  internalSecret: requireEnv('INTERNAL_SECRET'),
  corsOrigins: optionalEnv('CORS_ORIGIN', 'http://localhost:3000').split(','),
  rateLimits, store,
})

// Keep the health endpoints available during Redis startup and reconnects.
void store.connect().catch(() => {})
const server = app.listen(port, () => {
  console.log(`[gateway] a l'ecoute sur http://localhost:${port}`)
  for (const route of SERVICE_ROUTES) console.log(`  ${route.prefix.padEnd(15)} -> ${route.service} (${route.target})`)
})
server.once('close', () => store.close())
