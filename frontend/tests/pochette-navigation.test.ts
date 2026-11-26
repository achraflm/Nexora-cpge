import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupPochettePages } from '../lib/pochette-navigation'

test('groups only the current pochette sheets and keeps older unfiled sheets reachable', () => {
  const groups = [{ id: 'course', name: 'Cours' }, { id: 'empty', name: 'Vide' }, { id: 'td', name: 'TD' }]
  const pages = [
    { id: 'other-sheet', folderId: 'other', subfolderId: 'course' },
    { id: 'td-sheet', folderId: 'active', subfolderId: 'td' },
    { id: 'old-sheet', folderId: 'active', subfolderId: 'removed' },
    { id: 'course-sheet', folderId: 'active', subfolderId: 'course' },
    { id: 'another-td', folderId: 'active', subfolderId: 'td' },
  ]
  assert.deepEqual(
    groupPochettePages('active', groups, pages).map(group => [group.name, group.pages.map(page => page.id)]),
    [['Cours', ['course-sheet']], ['TD', ['td-sheet', 'another-td']], ['Sans sous-dossier', ['old-sheet']]],
  )
  assert.deepEqual(groupPochettePages('missing', groups, pages), [])
})
