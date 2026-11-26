import { currentUser, HttpError, requireUser } from '@cnc/common'
import { Router, type Request } from 'express'
import { changeStatusInput, createTicketInput, messageCursorInput, readThreadInput, replyInput, ticketFilters, ticketIdInput } from './ticket-input'
import { insertTicket, listNotifications, listTickets, ticketStatistics } from './ticket-repository'
import { changeTicketStatus, getTicket, listMessages, readNotification, readThread, replyToTicket } from './ticket-service'

const router = Router()
const ticketId = (req: Request) => ticketIdInput.parse(req.params.id)

router.use('/contact', requireUser(), (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store')
  next()
})
// L’historique est conservé : aucune suppression n’est exposée aux comptes de l’application.
router.use('/contact', (req, _res, next) => {
  if (req.method === 'DELETE') return next(new HttpError(403, 'La suppression des messages et des demandes est interdite.'))
  next()
})
router.use('/contact/admin', requireUser('ADMIN'))

router.post('/contact/tickets', requireUser('STUDENT'), async (req, res) => {
  const input = createTicketInput.parse(req.body)
  res.status(201).json(await insertTicket(currentUser(req).id, input))
})
router.get(['/contact/tickets/mine', '/contact/admin/tickets'], async (req, res) => {
  res.json(await listTickets(currentUser(req), ticketFilters.parse(req.query)))
})
router.get('/contact/admin/tickets/statistics', async (_req, res) => {
  res.json(await ticketStatistics())
})

const paths = ['/contact/tickets/:id', '/contact/admin/tickets/:id']
router.get(paths, async (req, res) => {
  const actor = currentUser(req)
  res.json(await getTicket(ticketId(req), actor))
})
router.get(paths.map(path => path + '/messages'), async (req, res) => {
  const actor = currentUser(req)
  const ticket = await getTicket(ticketId(req), actor)
  const { before } = messageCursorInput.parse(req.query)
  res.json(await listMessages(ticket.id, before))
})
router.post(paths.map(path => path + '/messages'), async (req, res) => {
  const { text } = replyInput.parse(req.body)
  const actor = currentUser(req)
  res.status(201).json(await replyToTicket(ticketId(req), actor, text))
})
router.patch(paths.map(path => path + '/read'), async (req, res) => {
  const { through } = readThreadInput.parse(req.body)
  const actor = currentUser(req)
  await readThread(ticketId(req), actor, through)
  res.json({ ok: true })
})
router.patch('/contact/admin/tickets/:id/status', async (req, res) => {
  const { status } = changeStatusInput.parse(req.body)
  const actor = currentUser(req)
  res.json(await changeTicketStatus(ticketId(req), actor, status))
})
router.get('/contact/notifications', async (req, res) => {
  res.json(await listNotifications(currentUser(req).id))
})
router.patch('/contact/notifications/:id/read', async (req, res) => {
  await readNotification(ticketId(req), currentUser(req).id)
  res.json({ ok: true })
})

export default router
