import type { AuthUser } from '@cnc/common'
import { prisma } from './db'
import type { Prisma, TicketStatus } from './generated/prisma'
import { normalizeCategory, ticketIdInput, type CreateTicket, type TicketFilters } from './ticket-input'

const legacyFields = { adminReply: true, repliedBy: true, messageBody: true } as const
const newestMessage = [{ createdAt: 'desc' }, { id: 'desc' }] satisfies Prisma.ContactMessageOrderByWithRelationInput[]
const pageSize = 20
export const messagePageSize = 50

function counterpart(role: AuthUser['role']) {
  return role === 'ADMIN' ? 'STUDENT' : 'ADMIN'
}

export function ticketTransaction<T>(work: (db: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(work)
}

export function findVisibleTicket(id: string, actor: AuthUser, db: Prisma.TransactionClient = prisma) {
  return db.contactTicket.findFirst({
    where: { id, ...(actor.role === 'STUDENT' ? { userId: actor.id } : {}) },
    omit: legacyFields,
  })
}

export function insertTicket(userId: string, input: CreateTicket) {
  return prisma.contactTicket.create({
    data: {
      userId, title: input.title, category: normalizeCategory(input.category),
      messageBody: input.description, targetEntityRef: input.targetEntityRef,
      messages: { create: { senderId: userId, senderRole: 'STUDENT', content: input.description } },
    },
    select: { id: true },
  })
}

export async function listTickets(actor: AuthUser, query: TicketFilters) {
  const { q, page } = query
  const date = query.date && new Date(query.date + 'T00:00:00Z')
  const unread = { senderRole: counterpart(actor.role), readAt: null } as const
  const where: Prisma.ContactTicketWhereInput = {
    userId: actor.role === 'STUDENT' ? actor.id : query.studentId,
    category: query.category && normalizeCategory(query.category),
    status: query.status,
    createdAt: date ? { gte: date, lt: new Date(date.getTime() + 86_400_000) } : undefined,
    ...(q ? { OR: [
      { title: { contains: q, mode: 'insensitive' } },
      { targetEntityRef: { contains: q, mode: 'insensitive' } },
      ...(ticketIdInput.safeParse(q).success ? [{ id: q }, ...(actor.role === 'ADMIN' ? [{ userId: q }] : [])] : []),
    ] } : {}),
  }
  const [items, count] = await prisma.$transaction([
    prisma.contactTicket.findMany({
      where, skip: (page - 1) * pageSize, take: pageSize,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], omit: legacyFields,
      include: {
        messages: { take: 1, orderBy: newestMessage, select: { content: true } },
        _count: { select: { messages: { where: unread } } },
      },
    }),
    prisma.contactTicket.count({ where }),
  ])
  return { items, count, pageSize }
}

export async function ticketStatistics() {
  const [open, pending, resolved, recent] = await prisma.$transaction([
    prisma.contactTicket.count({ where: { status: 'OPEN' } }),
    prisma.contactTicket.count({ where: { status: 'IN_PROGRESS' } }),
    prisma.contactTicket.count({ where: { status: 'RESOLVED' } }),
    prisma.contactTicket.findMany({ take: 5, orderBy: newestMessage, select: { id: true, title: true, createdAt: true } }),
  ])
  return { counts: { OPEN: open, IN_PROGRESS: pending, RESOLVED: resolved }, recent }
}

export function findMessageCursor(ticketId: string, id: string) {
  return prisma.contactMessage.findFirst({ where: { ticketId, id }, select: { id: true, createdAt: true } })
}

export function findMessagePage(ticketId: string, before?: string) {
  return prisma.contactMessage.findMany({
    where: { ticketId }, take: messagePageSize + 1, orderBy: newestMessage,
    ...(before ? { cursor: { id: before }, skip: 1 } : {}),
  })
}

export function touchActiveTicket(db: Prisma.TransactionClient, id: string) {
  return db.contactTicket.updateMany({ where: { id, status: { not: 'RESOLVED' } }, data: { updatedAt: new Date() } })
}

export function insertReply(db: Prisma.TransactionClient, ticketId: string, actor: AuthUser, content: string) {
  return db.contactMessage.create({ data: { ticketId, senderId: actor.id, senderRole: actor.role, content } })
}

export function insertReplyNotification(db: Prisma.TransactionClient, ticketId: string, userId: string, createdAt: Date) {
  return db.notification.create({ data: { ticketId, userId, message: 'Nouvelle réponse de l’administration', createdAt } })
}

export function markThreadRead(ticketId: string, actor: AuthUser, through: { id: string; createdAt: Date }, readAt: Date) {
  return prisma.$transaction([
    prisma.contactMessage.updateMany({ where: {
      ticketId, readAt: null, senderRole: counterpart(actor.role),
      OR: [{ createdAt: { lt: through.createdAt } }, { createdAt: through.createdAt, id: { lte: through.id } }],
    }, data: { readAt } }),
    ...(actor.role === 'STUDENT' ? [prisma.notification.updateMany({
      where: { ticketId, userId: actor.id, readAt: null, createdAt: { lte: through.createdAt } }, data: { readAt },
    })] : []),
  ])
}

export function updateTicketStatus(id: string, previous: TicketStatus, status: TicketStatus) {
  return prisma.contactTicket.updateMany({
    where: { id, status: previous }, data: { status, resolvedAt: status === 'RESOLVED' ? new Date() : null },
  })
}

export async function listNotifications(userId: string) {
  const [items, unread] = await prisma.$transaction([
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ])
  return { items, unread }
}

export function markNotificationRead(id: string, userId: string) {
  return prisma.notification.updateMany({ where: { id, userId }, data: { readAt: new Date() } })
}
