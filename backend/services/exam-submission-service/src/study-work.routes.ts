import { currentUser, requireUser } from '@cnc/common'
import { raw, Router } from 'express'
import { parseStudyWorkDeposit, studyWorkTarget } from './study-work-input'
import { getStudyWork, getStudyWorkPhoto, listStudyWork, saveStudyWork } from './study-work.service'

export const studyWorkRouter = Router()

studyWorkRouter.use(requireUser(), (_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store')
  next()
})

studyWorkRouter.get('/', async (req, res) => {
  const userId = currentUser(req).id
  if (!Object.hasOwn(req.query, 'kind') && !Object.hasOwn(req.query, 'resourceId')) {
    res.json(await listStudyWork(userId))
    return
  }
  res.json(await getStudyWork({ userId, ...studyWorkTarget.parse(req.query) }))
})

studyWorkRouter.get('/photo', async (req, res) => {
  const key = { userId: currentUser(req).id, ...studyWorkTarget.parse(req.query) }
  const { photo, photoType } = await getStudyWorkPhoto(key)
  res.set('X-Content-Type-Options', 'nosniff').type(photoType).send(photo)
})

studyWorkRouter.put('/', raw({ type: 'multipart/form-data', limit: '16mb', inflate: false }), async (req, res) => {
  const key = { userId: currentUser(req).id, ...studyWorkTarget.parse(req.query) }
  const content = await parseStudyWorkDeposit(req.body, req.is('multipart/form-data') ? req.get('content-type') : undefined)
  res.json(await saveStudyWork(key, content))
})
