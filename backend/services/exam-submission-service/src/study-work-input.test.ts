import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseStudyWorkDeposit, studyWorkTarget } from './study-work-input'

test('a written copy is normalized and a blank submission is rejected', async () => {
  assert.deepEqual(await parseStudyWorkDeposit({ latex: '  x\r\ny  ' }),
    { latex: 'x\ny', transcriptionStatus: null })
  await assert.rejects(parseStudyWorkDeposit({ latex: '   ' }), { status: 400 })
  assert.equal(studyWorkTarget.safeParse({ kind: 'qcm', resourceId: 'math' }).success, false)
})

test('a PNG scan may be saved without LaTeX and must match its declared format', async () => {
  const photo = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0, 0, 0, 0, 0])
  for (const type of ['image/png', 'image/jpeg']) {
    const form = new FormData()
    form.set('photo', new File([photo], 'scan', { type }))
    const multipart = new Response(form)
    const body = Buffer.from(await multipart.arrayBuffer())
    const parse = parseStudyWorkDeposit(body, multipart.headers.get('content-type')!)
    if (type === 'image/jpeg') {
      await assert.rejects(parse, { status: 415 })
    } else {
      assert.deepEqual(await parse, {
        latex: '', title: undefined, transcriptionStatus: null, photo: Buffer.from(photo), photoType: 'image/png',
      })
    }
  }
})
