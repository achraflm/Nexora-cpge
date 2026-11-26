import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { createServiceApp, portEnv, requireEnv, startService } from '@cnc/common'
import { Router } from 'express'
import { prisma } from '../db'
import { shutdownCvWorker, warmupCvWorker } from './cv-scan'
import { claimJob, resumeLegacyScanJobs, runJob } from './jobs'

const pidFile = join(tmpdir(), 'nexora-document-worker.pid')

async function releasePreviousWorker() {
  if (!existsSync(pidFile)) return
  const raw = readFileSync(pidFile, 'utf8').trim()
  const oldPid = Number(raw)
  if (!Number.isInteger(oldPid) || oldPid <= 0 || oldPid === process.pid) return
  try {
    process.kill(oldPid, 'SIGTERM')
  } catch {
    return
  }
  for (let i = 0; i < 20; i++) {
    await setTimeout(125)
    try {
      process.kill(oldPid, 0)
    } catch {
      return
    }
  }
}

await releasePreviousWorker()
try { writeFileSync(pidFile, String(process.pid), 'utf8') } catch {}

const shutdown = new AbortController()
process.once('SIGTERM', () => shutdown.abort())
process.once('SIGINT', () => shutdown.abort())

const healthApp = createServiceApp({
  name: 'document-worker', internalSecret: requireEnv('INTERNAL_SECRET'), router: Router(),
  checkPostgres: () => prisma.$queryRaw`SELECT 1`,
})
const server = startService(healthApp, 'document-worker', portEnv('DOCUMENT_WORKER_PORT', 4007))
shutdown.signal.addEventListener('abort', () => {
  shutdownCvWorker()
  server.close()
}, { once: true })

console.info('[digitization] workspace worker started')
warmupCvWorker()
try {
  let migrated = false
  while (!shutdown.signal.aborted) {
    try {
      if (!migrated) {
        await resumeLegacyScanJobs()
        migrated = true
      }
      const job = await claimJob()
      if (job) {
        await runJob(job, shutdown.signal)
        continue
      }
    } catch {
      console.warn('[digitization] queue unavailable, retrying')
    }
    await setTimeout(400, undefined, { signal: shutdown.signal }).catch(() => {})
  }
} finally {
  shutdownCvWorker()
  if (server.listening) server.close()
  try {
    if (existsSync(pidFile) && readFileSync(pidFile, 'utf8').trim() === String(process.pid)) {
      rmSync(pidFile, { force: true })
    }
  } catch {}
  await prisma.$disconnect()
}
