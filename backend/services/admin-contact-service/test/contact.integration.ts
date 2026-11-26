import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { createServiceApp, HEADER_INTERNAL_SECRET, HEADER_USER_ID, HEADER_USER_ROLE } from '@cnc/common'

const value = process.env.CONTACT_DATABASE_URL
const url = value && new URL(value)
if (!url || !['127.0.0.1', 'localhost'].includes(url.hostname) || url.pathname !== '/nexora_responsibilities_test' || url.searchParams.get('schema') !== 'contact') {
  throw new Error('Use the contact schema of a disposable local nexora_responsibilities_test database.')
}

const { prisma } = await import('../src/db')
const { default: router } = await import('../src/tickets')
const secret = randomUUID()
const owner = { id: randomUUID(), role: 'STUDENT' }
const other = { id: randomUUID(), role: 'STUDENT' }
const admin = { id: randomUUID(), role: 'ADMIN' }
const server = createServiceApp({ name: 'contact-contract-test', router, internalSecret: secret }).listen(0, '127.0.0.1')
await once(server, 'listening')
const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}/contact`

async function request(path: string, expected: number, actor = owner, method = 'GET', data?: object) {
  const headers = { [HEADER_INTERNAL_SECRET]: secret, 'Content-Type': 'application/json' }
  if (actor.id) Object.assign(headers, { [HEADER_USER_ID]: actor.id, [HEADER_USER_ROLE]: actor.role })
  const response = await fetch(origin + path, { headers, method, body: data && JSON.stringify(data), signal: AbortSignal.timeout(5000) })
  const result = await response.json()
  assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(result)}`)
  if (response.ok) assert.equal(response.headers.get('cache-control'), 'private, no-store')
  return result
}

try {
  const draft = { title: 'Contrat contact', category: 'TECHNICAL_PROBLEM', description: ' Question initiale ' }
  await request('/tickets/mine', 401, { id: '', role: '' })
  assert.equal((await fetch(origin + '/tickets/mine')).status, 403)
  await request('/tickets', 403, admin, 'POST', draft)
  await request('/tickets', 400, owner, 'POST', { ...draft, unexpected: true })
  const { id } = await request('/tickets', 201, owner, 'POST', draft)
  const { id: otherId } = await request('/tickets', 201, other, 'POST', draft)
  const path = `/tickets/${id}`
  const adminPath = `/admin${path}`
  const detail = await request(path, 200)
  assert.equal(detail.category, 'TECHNICAL_ISSUE')
  assert.equal(detail.status, 'OPEN')
  assert.ok(!('messageBody' in detail || 'adminReply' in detail || 'repliedBy' in detail))
  assert.deepEqual(await request(adminPath, 200, admin), detail)
  await request(adminPath, 403)
  await request(path, 404, other)
  await request(path + '/messages?before=invalid', 404, other)
  await request(path + '/messages?before=invalid', 400)
  await request(path, 403, admin, 'DELETE')
  const mine = await request(`/tickets/mine?studentId=${other.id}&category=TECHNICAL_PROBLEM`, 200)
  assert.equal(mine.pageSize, 20)
  assert.equal(mine.count, 1)
  assert.equal(mine.items[0].id, id)
  assert.equal(mine.items[0].messages[0].content, 'Question initiale')
  assert.equal((await request(`/admin/tickets?studentId=${other.id}`, 200, admin)).items[0].id, otherId)
  await request('/admin/tickets/statistics', 403)
  const stats = await request('/admin/tickets/statistics', 200, admin)
  assert.deepEqual(Object.keys(stats.counts).sort(), ['IN_PROGRESS', 'OPEN', 'RESOLVED'])
  assert.ok(stats.recent.some((ticket: { id: string }) => ticket.id === id))

  const { messages: initial } = await request(path + '/messages', 200)
  assert.equal(initial.length, 1)
  const { messages: foreign } = await request(`/tickets/${otherId}/messages`, 200, other)
  await request(path + `/messages?before=${foreign[0].id}`, 404)
  await request(path + '/read', 404, owner, 'PATCH', { through: foreign[0].id })
  await prisma.contactMessage.createMany({ data: Array.from({ length: 50 }, (_, index) => ({
    ticketId: id, senderId: owner.id, senderRole: 'STUDENT', content: `Message ${index}`, createdAt: new Date(Date.now() + 1000 + index),
  })) })
  const latest = await request(path + '/messages', 200)
  assert.equal(latest.messages.length, 50)
  assert.equal(latest.messages[0].content, 'Message 0')
  assert.equal(latest.before, latest.messages[0].id)
  const older = await request(path + `/messages?before=${latest.before}`, 200)
  assert.deepEqual(older, { before: null, messages: initial })

  await request(adminPath + '/status', 409, admin, 'PATCH', { status: 'RESOLVED' })
  const pending = await request(adminPath + '/status', 200, admin, 'PATCH', { status: 'IN_PROGRESS' })
  assert.deepEqual(await request(adminPath + '/status', 200, admin, 'PATCH', { status: 'IN_PROGRESS' }), pending)
  const reply = await request(adminPath + '/messages', 201, admin, 'POST', { text: ' Réponse ' })
  assert.equal(reply.content, 'Réponse')
  assert.equal(reply.senderRole, 'ADMIN')
  const { items, unread } = await request('/notifications', 200)
  assert.equal(unread, 1)
  assert.equal(items[0].ticketId, id)
  await request(`/notifications/${items[0].id}/read`, 404, other, 'PATCH')
  assert.deepEqual(await request(path + '/read', 200, owner, 'PATCH', { through: reply.id }), { ok: true })
  assert.equal((await request('/notifications', 200)).unread, 0)
  assert.ok((await prisma.contactMessage.findUniqueOrThrow({ where: { id: reply.id } })).readAt)
  assert.equal((await prisma.contactMessage.findUniqueOrThrow({ where: { id: initial[0].id } })).readAt, null)
  assert.ok((await request(adminPath + '/status', 200, admin, 'PATCH', { status: 'RESOLVED' })).resolvedAt)
  await request(path + '/messages', 409, owner, 'POST', { text: ' Après résolution ' })
  console.log('Contact HTTP contract verified: roles, validation, ownership, pagination, transitions and read receipts.')
} finally {
  server.closeAllConnections()
  await new Promise<void>(resolve => server.close(() => resolve()))
  await prisma.contactTicket.deleteMany({ where: { userId: { in: [owner.id, other.id] } } })
  await prisma.$disconnect()
}
