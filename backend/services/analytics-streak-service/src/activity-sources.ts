import { activityGroups, HEADER_INTERNAL_SECRET, HttpError, optionalEnv, requireEnv } from '@cnc/common'

async function loadSource(name: 'CATALOG' | 'EXAM', defaultPort: number, userId: string) {
  const target = optionalEnv(`${name}_URL`, `http://127.0.0.1:${optionalEnv(`${name}_PORT`, String(defaultPort))}`)
  try {
    const url = new URL(`${target.replace(/\/+$/, '')}/internal/activity-events`)
    url.searchParams.set('userId', userId)
    const response = await fetch(url, {
      headers: { [HEADER_INTERNAL_SECRET]: requireEnv('INTERNAL_SECRET') },
      signal: AbortSignal.timeout(1500), redirect: 'error',
    })
    if (!response.ok) {
      void response.body?.cancel().catch(() => {})
      throw new Error('Activity source unavailable')
    }
    return activityGroups.parse(await response.json())
  } catch {
    throw new HttpError(503, 'Activité pédagogique momentanément indisponible.', 'ACTIVITY_UNAVAILABLE')
  }
}

export async function loadBusinessActivity(userId: string) {
  const [catalog, exam] = await Promise.all([loadSource('CATALOG', 4002, userId), loadSource('EXAM', 4003, userId)])
  return [...catalog, ...exam]
}
