import { createServiceApp, startService } from '@cnc/common'
import { config } from './config'
import { prisma } from './db'
import { router } from './routes'

/** auth-user-service (CDC 3.1 - service 1) : comptes, JWT, profils CPGE. */
const app = createServiceApp({
  name: 'auth-user-service', internalSecret: config.internalSecret, router,
  checkPostgres: () => prisma.$queryRaw`SELECT 1`,
})
startService(app, 'auth-user-service', config.port)
