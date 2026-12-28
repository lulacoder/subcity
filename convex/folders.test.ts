/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import type { GenericDatabaseWriter, GenericDataModel } from 'convex/server'
import { describe, expect, test } from 'vitest'
import { z } from 'zod'

import { api, components } from './_generated/api'
import type { Id } from './_generated/dataModel'
import authSchema from './betterAuth/schema'
import { getFileType } from './lib/file_types'
import { getFolderNameError, MAX_FOLDERS } from './lib/folders'
import schema from './schema'

const modules = import.meta.glob([
  './**/*.ts',
  '!./betterAuth/**',
  '!./**/*.test.ts',
])
const authModules = import.meta.glob('./betterAuth/**/*.ts')
const createdRecord = z.object({ _id: z.string() })
const paginationOpts = { cursor: null, numItems: 20 }

// Creates a test backend with an admin, a regular user and file helpers
async function setup() {
  const t = convexTest(schema, modules)
  t.registerComponent('betterAuth', authSchema, authModules)

  // Signs in a new user with the given role
  async function signIn(role: 'admin' | 'user') {
    const now = Date.now()
    const user = createdRecord.parse(
      await t.mutation(components.betterAuth.adapter.create, {
        input: {
          model: 'user',
          data: {
            email: `${role}@example.com`,
            name: role,
            emailVerified: true,
            role,
            createdAt: now,
            updatedAt: now,
          },
        },
      }),
    )
    const session = createdRecord.parse(
      await t.mutation(components.betterAuth.adapter.create, {
        input: {
          model: 'session',
          data: {
            userId: user._id,
            token: `${role}-session`,
            expiresAt: now + 60_000,
            createdAt: now,
            updatedAt: now,
          },
        },
      }),
    )
    return t.withIdentity({ subject: user._id, sessionId: session._id })
  }

  const admin = await signIn('admin')
  const user = await signIn('user')

  // Stores bytes the way the real upload endpoint would
  async function upload(name: string) {
    return t.run(async (ctx) => {
      const contentType = getFileType(name)?.contentType
      const storageId = await ctx.storage.store(
        new Blob([new Uint8Array(4)], { type: contentType }),
      )
      // convex-test omits the MIME metadata that a real upload records
      const db: GenericDatabaseWriter<GenericDataModel> = ctx.db
      await db.patch('_storage', storageId, { contentType })
      return storageId
    })
  }

  // Uploads and saves a file, optionally inside a folder
  async function save(name: string, folderId?: Id<'folders'>) {
    return admin.mutation(api.files.save, {
      storageId: await upload(name),
      originalName: name,
      folderId,
    })
  }

  // Returns the file names an admin sees for the given list arguments
  async function names(
    args: {
      folderId?: Id<'folders'> | null
      kind?: 'image' | 'pdf'
      search?: string
    } = {},
  ) {
    const result = await admin.query(api.files.list, {
      paginationOpts,
      ...args,
    })
    return result.page.map((file) => file.name)
  }

  return { t, admin, user, upload, save, names }
}

describe('file library folders', () => {
  test('validates folder names', () => {
    expect(getFolderNameError(' Reports 2026 ')).toBeNull()
    expect(getFolderNameError('ሪፖርቶች')).toBeNull()
    for (const name of [' ', 'x'.repeat(81), 'a/b', 'a\\b', 'a\u0000']) {
      expect(getFolderNameError(name)).not.toBeNull()
    }
  })

  // This first integration test also loads Better Auth's generated modules
  test(
    'requires an admin for every folder operation',
    { timeout: 15_000 },
    async () => {
      const { t, admin, user, save } = await setup()
      const folderId = await admin.mutation(api.folders.create, {
        name: 'Private',
      })
      const fileId = await save('report.pdf')

      for (const client of [t, user]) {
        await expect(client.query(api.folders.list, {})).rejects.toThrow()
        await expect(
          client.mutation(api.folders.create, { name: 'Other' }),
        ).rejects.toThrow()
        await expect(
          client.mutation(api.folders.rename, { folderId, name: 'Other' }),
        ).rejects.toThrow()
        await expect(
          client.mutation(api.folders.remove, { folderId }),
        ).rejects.toThrow()
        await expect(
          client.mutation(api.files.move, { fileId, folderId }),
        ).rejects.toThrow()
      }

      expect(await admin.query(api.folders.list, {})).toMatchObject([
        { _id: folderId, name: 'Private', createdBy: 'admin@example.com' },
      ])
    },
  )

  test('creates nested folders and keeps names unique among siblings', async () => {
    const { admin } = await setup()
    const reports = await admin.mutation(api.folders.create, {
      name: '  Reports ',
    })
    const nested = await admin.mutation(api.folders.create, {
      name: 'Reports',
      parentId: reports,
    })
    const events = await admin.mutation(api.folders.create, { name: 'Events' })

    const folders = await admin.query(api.folders.list, {})
    expect(folders.find((folder) => folder._id === reports)).toMatchObject({
      name: 'Reports',
    })
    expect(folders.find((folder) => folder._id === nested)?.parentId).toBe(
      reports,
    )

    await expect(
      admin.mutation(api.folders.create, { name: 'reports' }),
    ).rejects.toThrow('already exists')
    await expect(
      admin.mutation(api.folders.rename, { folderId: events, name: 'REPORTS' }),
    ).rejects.toThrow('already exists')
    await expect(
      admin.mutation(api.folders.create, { name: 'a/b' }),
    ).rejects.toThrow('path separators')

    // A folder may change only the letter case of its own name
    await admin.mutation(api.folders.rename, {
      folderId: reports,
      name: 'REPORTS',
    })
    expect(
      (await admin.query(api.folders.list, {})).find(
        (folder) => folder._id === reports,
      )?.name,
    ).toBe('REPORTS')
  })

  test('stops at the folder limit', async () => {
    const { t, admin } = await setup()
    await t.run(async (ctx) => {
      for (let index = 0; index < MAX_FOLDERS; index++) {
        await ctx.db.insert('folders', {
          name: `Folder ${index}`,
          createdBy: 'admin@example.com',
        })
      }
    })
    await expect(
      admin.mutation(api.folders.create, { name: 'One more' }),
    ).rejects.toThrow('at most')
  })

  test('lists files by folder, top level, kind and whole library', async () => {
    const { admin, save, names } = await setup()
    const folderId = await admin.mutation(api.folders.create, {
      name: 'Reports',
    })
    await save('loose.pdf')
    await save('photo.png', folderId)
    await save('budget.pdf', folderId)

    expect(await names({ folderId })).toEqual(['budget.pdf', 'photo.png'])
    expect(await names({ folderId, kind: 'pdf' })).toEqual(['budget.pdf'])
    expect(await names({ folderId: null })).toEqual(['loose.pdf'])
    expect(await names({ folderId: null, kind: 'image' })).toEqual([])
    // Clients from before folders existed omit the argument and see everything
    expect(await names()).toEqual(['budget.pdf', 'photo.png', 'loose.pdf'])
    expect(await names({ kind: 'pdf' })).toEqual(['budget.pdf', 'loose.pdf'])
    // Searching ignores the open folder
    expect(await names({ folderId: null, search: 'budget' })).toEqual([
      'budget.pdf',
    ])
  })

  test('moves a file in and out of a folder without changing its link', async () => {
    const { t, admin, save, names } = await setup()
    const folderId = await admin.mutation(api.folders.create, {
      name: 'Reports',
    })
    const fileId = await save('report.pdf')
    const before = await t.run((ctx) => ctx.db.get('files', fileId))

    await admin.mutation(api.files.move, { fileId, folderId })
    expect(await names({ folderId })).toEqual(['report.pdf'])
    expect(await names({ folderId: null })).toEqual([])

    await admin.mutation(api.files.move, { fileId, folderId: null })
    expect(await names({ folderId })).toEqual([])
    expect(await names({ folderId: null })).toEqual(['report.pdf'])
    expect(await t.run((ctx) => ctx.db.get('files', fileId))).toEqual(before)
  })

  test('deletes only empty folders', async () => {
    const { admin, save } = await setup()
    const parent = await admin.mutation(api.folders.create, { name: 'Parent' })
    const child = await admin.mutation(api.folders.create, {
      name: 'Child',
      parentId: parent,
    })
    const fileId = await save('report.pdf', child)

    for (const folderId of [parent, child]) {
      await expect(
        admin.mutation(api.folders.remove, { folderId }),
      ).rejects.toThrow('not empty')
    }

    await admin.mutation(api.files.move, { fileId, folderId: null })
    await admin.mutation(api.folders.remove, { folderId: child })
    await admin.mutation(api.folders.remove, { folderId: parent })
    // Deleting twice is harmless when two admins act at once
    await admin.mutation(api.folders.remove, { folderId: parent })
    expect(await admin.query(api.folders.list, {})).toEqual([])
  })

  test('rejects work that targets a deleted folder or file', async () => {
    const { admin, save, upload, names } = await setup()
    const folderId = await admin.mutation(api.folders.create, { name: 'Gone' })
    const fileId = await save('report.pdf')
    await admin.mutation(api.folders.remove, { folderId })

    await expect(
      admin.mutation(api.files.save, {
        storageId: await upload('late.pdf'),
        originalName: 'late.pdf',
        folderId,
      }),
    ).rejects.toThrow('no longer exists')
    await expect(
      admin.mutation(api.files.move, { fileId, folderId }),
    ).rejects.toThrow('no longer exists')
    await expect(
      admin.mutation(api.folders.create, { name: 'Child', parentId: folderId }),
    ).rejects.toThrow('no longer exists')
    await expect(
      admin.mutation(api.folders.rename, { folderId, name: 'Back' }),
    ).rejects.toThrow('not found')
    expect(await names()).toEqual(['report.pdf'])

    await admin.mutation(api.files.remove, { fileId })
    await expect(
      admin.mutation(api.files.move, { fileId, folderId: null }),
    ).rejects.toThrow('not found')
  })
})
