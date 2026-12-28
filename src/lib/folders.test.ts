import { describe, expect, test } from 'vitest'

import type { Id } from '../../convex/_generated/dataModel'
import {
  formatLocation,
  getChildFolders,
  getFolderOptions,
  getFolderTrail,
  isUploadFolderMissing,
  searchFolders,
} from './folders'
import type { Folder } from './folders'

// Builds a folder whose ID is easy to read in assertions
function folder(id: string, name: string, parentId?: string): Folder {
  return {
    _id: id as Id<'folders'>,
    _creationTime: 0,
    name,
    parentId: parentId as Id<'folders'> | undefined,
    createdBy: 'admin@example.com',
  }
}

const reports = folder('reports', 'Reports')
const year10 = folder('year10', 'Year 10', 'reports')
const year2 = folder('year2', 'year 2', 'reports')
const budget = folder('budget', 'Budget', 'year2')
const events = folder('events', 'events')
const folders = [reports, year10, budget, events, year2]

describe('folder tree helpers', () => {
  test('lists direct children by name with natural number order', () => {
    expect(getChildFolders(folders, null)).toEqual([events, reports])
    expect(getChildFolders(folders, reports._id)).toEqual([year2, year10])
    expect(getChildFolders(folders, budget._id)).toEqual([])
  })

  test('walks from the top level down to a folder', () => {
    expect(getFolderTrail(folders, budget._id)).toEqual([
      reports,
      year2,
      budget,
    ])
    expect(getFolderTrail(folders, null)).toEqual([])
    expect(getFolderTrail(folders, 'gone' as Id<'folders'>)).toEqual([])
  })

  test('stops when damaged data forms a loop', () => {
    const loop = [folder('a', 'A', 'b'), folder('b', 'B', 'a')]
    expect(getFolderTrail(loop, loop[0]._id)).toHaveLength(2)
  })

  test('describes locations, treating missing folders as the top level', () => {
    expect(formatLocation(folders, budget._id)).toBe(
      'Files / Reports / year 2 / Budget',
    )
    expect(formatLocation(folders, undefined)).toBe('Files')
    expect(formatLocation(folders, 'gone' as Id<'folders'>)).toBe('Files')
  })

  test('searches every level without matching letter case', () => {
    expect(searchFolders(folders, ' YEAR ')).toEqual([year2, year10])
    expect(searchFolders(folders, '  ')).toEqual([])
  })

  test('lists move destinations in path order', () => {
    expect(getFolderOptions(folders).map((option) => option.path)).toEqual([
      'Files / events',
      'Files / Reports',
      'Files / Reports / year 2',
      'Files / Reports / year 2 / Budget',
      'Files / Reports / Year 10',
    ])
  })
})

test('spots uploads whose destination folder was deleted', () => {
  const upload = { folderId: reports._id }
  expect(isUploadFolderMissing(upload, folders)).toBe(false)
  expect(isUploadFolderMissing(upload, [events])).toBe(true)
  // The top level always exists, and nothing is known while folders load
  expect(isUploadFolderMissing({ folderId: null }, [])).toBe(false)
  expect(isUploadFolderMissing(upload, undefined)).toBe(false)
})
