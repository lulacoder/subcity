import type { Doc, Id } from '../../convex/_generated/dataModel'

export type Folder = Doc<'folders'>
export type FolderOption = { id: Id<'folders'>; path: string }

export const LIBRARY_ROOT_LABEL = 'Files'

// Sorts names the way people expect, so "Report 2" comes before "Report 10"
const nameOrder = new Intl.Collator('en', {
  numeric: true,
  sensitivity: 'base',
})

// Orders two folders by name
function compareFolders(a: Folder, b: Folder) {
  return nameOrder.compare(a.name, b.name)
}

// Lists the folders directly inside a parent, or at the top level for null
export function getChildFolders(
  folders: Folder[],
  parentId: Id<'folders'> | null,
) {
  return folders
    .filter((folder) => (folder.parentId ?? null) === parentId)
    .sort(compareFolders)
}

// Lists the folders from the top level down to the given folder
export function getFolderTrail(
  folders: Folder[],
  folderId: Id<'folders'> | null | undefined,
) {
  const byId = new Map(folders.map((folder) => [folder._id, folder]))
  const trail: Folder[] = []
  let current = folderId ? byId.get(folderId) : undefined
  // Stop on a repeated folder so damaged data cannot hang the page
  while (current && !trail.includes(current)) {
    trail.unshift(current)
    current = current.parentId ? byId.get(current.parentId) : undefined
  }
  return trail
}

// Describes a location in words, such as "Files / Reports / 2026"
export function formatLocation(
  folders: Folder[],
  folderId: Id<'folders'> | null | undefined,
) {
  return [
    LIBRARY_ROOT_LABEL,
    ...getFolderTrail(folders, folderId).map((folder) => folder.name),
  ].join(' / ')
}

// Finds folders anywhere in the library whose name contains the text
export function searchFolders(folders: Folder[], search: string) {
  const text = search.trim().toLowerCase()
  if (!text) return []
  return folders
    .filter((folder) => folder.name.toLowerCase().includes(text))
    .sort(compareFolders)
}

// Lists every folder with its full path, in path order, for the move picker
export function getFolderOptions(folders: Folder[]): FolderOption[] {
  return folders
    .map((folder) => ({
      id: folder._id,
      path: formatLocation(folders, folder._id),
    }))
    .sort((a, b) => nameOrder.compare(a.path, b.path))
}

// Tells whether an upload points at a folder that has since been deleted
export function isUploadFolderMissing(
  upload: { folderId: Id<'folders'> | null },
  folders: Folder[] | undefined,
) {
  return Boolean(
    upload.folderId &&
    folders &&
    !folders.some((folder) => folder._id === upload.folderId),
  )
}
