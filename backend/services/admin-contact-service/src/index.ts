import { createServiceApp, portEnv, requireEnv, startService } from '@cnc/common'
import { prisma } from './db'
import router from './tickets'

const app = createServiceApp({
  name: 'admin-contact-service', internalSecret: requireEnv('INTERNAL_SECRET'), router,
  checkPostgres: () => prisma.$queryRaw`SELECT 1`,
})
startService(app, 'admin-contact-service', portEnv('CONTACT_PORT', 4005))
