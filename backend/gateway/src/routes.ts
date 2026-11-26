import { optionalEnv } from '@cnc/common'
import type { HealthTarget } from './health'

/**
 * Table de routage de la gateway (CDC 3.1).
 * Chaque prefixe public /api/<x> est redirige vers un microservice.
 * Le prefixe "/api" est retire : /api/auth/login -> http://auth:4001/auth/login
 */
export interface ServiceRoute {
  prefix: string
  service: string
  target: string
}

/** URL d'un service : variable XXX_URL si definie (Docker/prod), sinon localhost:XXX_PORT. */
function serviceUrl(name: string, defaultPort: number): string {
  return optionalEnv(`${name}_URL`, `http://127.0.0.1:${optionalEnv(`${name}_PORT`, String(defaultPort))}`)
}

export const authServiceUrl = serviceUrl('AUTH', 4001)

const services: Array<HealthTarget & { prefixes: string[] }> = [
  { prefixes: ['/api/auth', '/api/users'], service: 'auth-user-service', target: authServiceUrl, required: true, postgres: true },
  { prefixes: ['/api/catalog'], service: 'catalog-course-service', target: serviceUrl('CATALOG', 4002), required: false, postgres: true },
  { prefixes: ['/api/exams'], service: 'exam-submission-service', target: serviceUrl('EXAM', 4003), required: false, postgres: true },
  { prefixes: ['/api/analytics'], service: 'analytics-streak-service', target: serviceUrl('ANALYTICS', 4004), required: false, postgres: true },
  { prefixes: ['/api/contact'], service: 'admin-contact-service', target: serviceUrl('CONTACT', 4005), required: false, postgres: true },
  { prefixes: ['/api/qcm'], service: 'adaptive-qcm-service', target: serviceUrl('QCM', 4006), required: false, postgres: false },
]

export const SERVICE_ROUTES: ServiceRoute[] = services.flatMap(({ prefixes, service, target }) =>
  prefixes.map(prefix => ({ prefix, service, target })),
)

export const HEALTH_TARGETS: HealthTarget[] = [
  ...services,
  { service: 'document-worker', target: serviceUrl('DOCUMENT_WORKER', 4007), required: false, postgres: true },
]

/** Routes accessibles sans access token (tout le reste exige un JWT valide). */
export const PUBLIC_ROUTES: Array<{ method: string; path: string }> = [
  { method: 'POST', path: '/api/auth/session' },
  { method: 'POST', path: '/api/auth/register' },
  { method: 'POST', path: '/api/auth/login' },
  { method: 'POST', path: '/api/auth/refresh' },
  { method: 'POST', path: '/api/auth/logout' },
]

export function isPublicRoute(method: string, path: string): boolean {
  const cleanPath = path.replace(/\/+$/, '') || '/'
  return PUBLIC_ROUTES.some((r) => r.method === method && r.path === cleanPath)
}
