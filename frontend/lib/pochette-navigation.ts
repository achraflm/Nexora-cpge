type Subfolder = { id: string; name: string }
type SheetLocation = { folderId: string; subfolderId: string }

export function groupPochettePages<T extends SheetLocation>(folderId: string, subfolders: Subfolder[], pages: T[]) {
  const groups = subfolders.map(folder => ({ ...folder, pages: [] as T[] }))
  const groupsById = new Map(groups.map(group => [group.id, group]))
  const unfiled = { id: 'unfiled', name: 'Sans sous-dossier', pages: [] as T[] }
  for (const page of pages) {
    if (page.folderId !== folderId) continue
    const group = groupsById.get(page.subfolderId) ?? unfiled
    group.pages.push(page)
  }
  return [...groups, unfiled].filter(group => group.pages.length > 0)
}
