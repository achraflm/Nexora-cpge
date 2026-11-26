export const HEADER_HEALTH_POSTGRES = 'x-health-postgres'

/** Bound the response and keep at most one outstanding Prisma query. */
export function postgresReadiness(check: () => Promise<unknown>): () => Promise<boolean> {
  let inFlight: Promise<boolean> | undefined
  return () => {
    if (inFlight) return inFlight

    const query = Promise.resolve().then(check).then(() => true, () => false)
    let timer: ReturnType<typeof setTimeout>
    const deadline = new Promise<boolean>(resolve => { timer = setTimeout(() => resolve(false), 750) })
    inFlight = Promise.race([query, deadline])
    // Prisma does not take an AbortSignal for a raw query. Keep sharing the
    // timed-out result until the query settles so repeated probes cannot fill the pool.
    void query.then(() => {
      clearTimeout(timer)
      inFlight = undefined
    })
    return inFlight
  }
}
