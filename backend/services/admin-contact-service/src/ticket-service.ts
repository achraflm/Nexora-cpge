import { HttpError, type AuthUser } from '@cnc/common'
import type { Prisma, TicketStatus } from './generated/prisma'
import * as repository from './ticket-repository'

const notFound = () => new HttpError(404, 'Demande introuvable.')

export async function getTicket(id: string, actor: AuthUser, db?: Prisma.TransactionClient) {
  const ticket = await repository.findVisibleTicket(id, actor, db)
  if (!ticket) throw notFound()
  return ticket
}

export async function listMessages(ticketId: string, before?: string) {
  if (before && !await repository.findMessageCursor(ticketId, before)) throw notFound()
  const messages = await repository.findMessagePage(ticketId, before)
  const hasMore = messages.length > repository.messagePageSize
  if (hasMore) messages.pop()
  return { before: hasMore ? messages.at(-1)?.id : null, messages: messages.reverse() }
}

export function replyToTicket(id: string, actor: AuthUser, text: string) {
  return repository.ticketTransaction(async db => {
    const ticket = await getTicket(id, actor, db)
    const active = await repository.touchActiveTicket(db, ticket.id)
    if (!active.count) throw new HttpError(409, 'Cette demande est résolue.')
    const message = await repository.insertReply(db, ticket.id, actor, text)
    if (actor.role === 'ADMIN') await repository.insertReplyNotification(db, ticket.id, ticket.userId, message.createdAt)
    return message
  })
}

export async function readThread(id: string, actor: AuthUser, through: string) {
  const ticket = await getTicket(id, actor)
  const cursor = await repository.findMessageCursor(ticket.id, through)
  if (!cursor) throw notFound()
  await repository.markThreadRead(ticket.id, actor, cursor, new Date())
}

export async function changeTicketStatus(id: string, actor: AuthUser, status: TicketStatus) {
  const ticket = await getTicket(id, actor)
  if (status === ticket.status) return ticket
  if (!((ticket.status === 'OPEN' && status === 'IN_PROGRESS') ||
    (ticket.status === 'IN_PROGRESS' && status === 'RESOLVED'))) {
    throw new HttpError(409, 'Transition de statut non autorisée.')
  }
  const changed = await repository.updateTicketStatus(ticket.id, ticket.status, status)
  if (!changed.count) throw new HttpError(409, 'Le statut a déjà changé.')
  return getTicket(id, actor)
}

export async function readNotification(id: string, userId: string) {
  if (!(await repository.markNotificationRead(id, userId)).count) throw notFound()
}
