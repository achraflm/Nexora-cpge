import { currentUser, requireUser } from '@cnc/common'
import { Router } from 'express'
import { classicalFilters, classicalId, documentKind, editProblemInput, reviewProblemInput } from './classical-input'
import { problemInput, progressInput } from './classical-policy'
import * as classical from './classical-service'
import { storagePath } from './resource-files'

export const classicalProblems = Router()
classicalProblems.use(requireUser(), (_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store')
  next()
})

classicalProblems.get('/', async (req, res) => {
  res.json(await classical.listProblems(classicalFilters.parse(req.query), currentUser(req)))
})
classicalProblems.get('/:id', async (req, res) => {
  res.json(await classical.getProblem(classicalId.parse(req.params.id), currentUser(req)))
})
classicalProblems.get('/:id/document/:kind', async (req, res) => {
  const kind = documentKind.parse(req.params.kind)
  const key = await classical.getProblemDocumentKey(classicalId.parse(req.params.id), currentUser(req), kind)
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', 'inline; filename="original.pdf"')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.sendFile(storagePath(key))
})
classicalProblems.get('/:id/reviews', requireUser('ADMIN'), async (req, res) => {
  res.json(await classical.getProblemReviews(classicalId.parse(req.params.id), currentUser(req)))
})
classicalProblems.post('/', requireUser('ADMIN'), async (req, res) => {
  res.status(201).json(await classical.createProblem(problemInput.parse(req.body)))
})
classicalProblems.patch('/:id', requireUser('ADMIN'), async (req, res) => {
  const input = editProblemInput.parse(req.body)
  res.json(await classical.editProblem(classicalId.parse(req.params.id), currentUser(req), input))
})
classicalProblems.post('/:id/review', requireUser('ADMIN'), async (req, res) => {
  const input = reviewProblemInput.parse(req.body)
  res.json(await classical.reviewProblem(classicalId.parse(req.params.id), currentUser(req), input))
})
classicalProblems.put('/:id/progress', requireUser('STUDENT'), async (req, res) => {
  const actor = currentUser(req)
  const row = await classical.getVisibleProblem(classicalId.parse(req.params.id), actor)
  res.json(await classical.saveProblemProgress(row, actor.id, progressInput.parse(req.body)))
})
