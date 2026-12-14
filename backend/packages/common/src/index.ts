// Point d'entree du package partage @cnc/common.
// IMPORTANT : env.ts est importe en premier pour charger backend/.env.
export * from './env'
export * from './errors'
export * from './auth-context'
export * from './service-app'
export { HEADER_HEALTH_POSTGRES } from './readiness'
export * from './not-implemented'
export * from './student-activity'
