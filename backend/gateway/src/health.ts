import { HEADER_HEALTH_POSTGRES, HEADER_INTERNAL_SECRET, requireGateway } from '@cnc/common'
import { Router } from 'express'

export interface HealthTarget {
  service: string
  target: string
  required: boolean
  postgres: boolean
}

type PostgresStatus = 'up' | 'down' | 'unknown'
type ServiceStatus = 'up' | 'down' | 'timeout'

function cachedProbe<T>(probe: () => Promise<T>) {
  let sample: Promise<T> | undefined
  let refreshAt = 0
  return () => {
    if (!sample || performance.now() >= refreshAt) {
      refreshAt = Infinity
      sample = probe().finally(() => { refreshAt = performance.now() + 5000 })
    }
    return sample
  }
}

function createProbe({ service, target, required, postgres }: HealthTarget, internalSecret: string) {
  function result(status: ServiceStatus, database: PostgresStatus = 'unknown') {
    return { service, required, status, dependencies: postgres ? { postgres: database } : {} }
  }

  async function probe() {
    const signal = AbortSignal.timeout(1500)
    try {
      const response = await fetch(`${target.replace(/\/+$/, '')}/ready`, {
        headers: { [HEADER_INTERNAL_SECRET]: internalSecret },
        redirect: 'error',
        signal,
      })
      void response.body?.cancel().catch(() => {})
      const database = response.headers.get(HEADER_HEALTH_POSTGRES)
      if (response.status === 204 && (!postgres || database === 'up')) return result('up', 'up')
      if (response.status === 503 && database === 'down') return result('down', 'down')
      return result('down')
    } catch {
      return result(signal.aborted ? 'timeout' : 'down')
    }
  }

  return {
    required,
    read: cachedProbe(probe),
  }
}

export function createHealthRouter(targets: HealthTarget[], internalSecret: string, checkQuotaStore?: () => Promise<void>): Router {
  const router = Router()
  const probes = targets.map(target => createProbe(target, internalSecret))
  const required = probes.filter(probe => probe.required)
  const quotaReady = checkQuotaStore && cachedProbe(async () => {
    try {
      await checkQuotaStore()
      return true
    } catch {
      return false
    }
  })

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  router.get('/live', (_req, res) => {
    res.json({ status: 'alive' })
  })
  router.get(['/', '/ready'], async (_req, res) => {
    const [results, redis] = await Promise.all([Promise.all(required.map(probe => probe.read())), quotaReady?.()])
    const ready = redis !== false && results.every(result => result.status === 'up')
    res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'not_ready' })
  })
  router.get('/details', requireGateway(internalSecret), async (_req, res) => {
    const [services, redis] = await Promise.all([Promise.all(probes.map(probe => probe.read())), quotaReady?.()])
    const unavailable = redis === false || services.some(service => service.required && service.status !== 'up')
    const degraded = services.some(service => service.status !== 'up')
    const status = unavailable ? 'unavailable' : degraded ? 'degraded' : 'ok'
    res.status(unavailable ? 503 : 200).json({
      status, services, ...(redis !== undefined && { dependencies: { redis: redis ? 'up' : 'down' } }),
    })
  })
  return router
}
