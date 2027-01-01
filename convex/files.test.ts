/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import type { GenericDatabaseWriter, GenericDataModel } from 'convex/server'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { z } from 'zod'

import { api, components, internal } from './_generated/api'
import authSchema from './betterAuth/schema'
import {
  getFileNameError,
  getFileType,
  MAX_FILE_SIZE,
  MAX_THUMBNAIL_SIZE,
} from './lib/file_types'
import schema from './schema'

const modules = import.meta.glob([
  './**/*.ts',
  '!./betterAuth/**',
  '!./**/*.test.ts',
])
const authModules = import.meta.glob('./betterAuth/**/*.ts')
const createdRecord = z.object({ _id: z.string() })
const paginationOpts = { cursor: null, numItems: 20 }

afterEach(() => vi.useRealTimers())

async function setup() {
  const t = convexTest(schema, modules)
  t.registerComponent('betterAuth', authSchema, authModules)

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

  async function upload(
    name: string,
    contentType = getFileType(name)?.contentType ?? 'application/octet-stream',
    size = 4,
  ) {
    return t.run(async (ctx) => {
      const storageId = await ctx.storage.store(
        new Blob([new Uint8Array(size)], { type: contentType }),
      )
      // convex-test's Blob storage omits MIME metadata that the real upload endpoint records.
      const db: GenericDatabaseWriter<GenericDataModel> = ctx.db
      await db.patch('_storage', storageId, { contentType })
      return storageId
    })
  }

  async function save(name: string) {
    const storageId = await upload(name)
    const fileId = await admin.mutation(api.files.save, {
      storageId,
      originalName: name,
    })
    return { fileId, storageId }
  }

  return { t, admin, user, upload, save }
}

describe('admin file library', () => {
  test('shares filename validation with the browser before upload', () => {
    expect(getFileNameError('  Annual report.pdf  ')).toBeNull()
    expect(getFileNameError(' ')).toContain('between 1 and 180')
    expect(getFileNameError(`${'x'.repeat(180)}.pdf`)).toContain(
      'between 1 and 180',
    )
    for (const name of [
      '../report.pdf',
      'folder\\report.pdf',
      'bad\u0000.pdf',
      'bad\u007f.pdf',
    ]) {
      expect(getFileNameError(name)).toContain('path separators or control')
    }
  })

  // This first integration test also loads Better Auth's generated modules.
  test(
    'requires an admin for every library operation',
    { timeout: 15_000 },
    async () => {
      const { t, admin, user, save } = await setup()
      const { fileId, storageId } = await save('private-management.pdf')

      for (const client of [t, user]) {
        await expect(
          client.mutation(api.files.generateUploadUrl, {}),
        ).rejects.toThrow()
        await expect(
          client.query(api.files.list, { paginationOpts }),
        ).rejects.toThrow()
        await expect(
          client.mutation(api.files.save, {
            storageId,
            originalName: 'copy.pdf',
          }),
        ).rejects.toThrow()
        await expect(
          client.mutation(api.files.rename, { fileId, name: 'Changed.pdf' }),
        ).rejects.toThrow()
        await expect(
          client.mutation(api.files.remove, { fileId }),
        ).rejects.toThrow()
        await expect(
          client.mutation(api.files.discardUpload, { storageId }),
        ).rejects.toThrow()
        await expect(
          client.mutation(api.files.setThumbnail, {
            fileId,
            thumbnailId: storageId,
          }),
        ).rejects.toThrow()
      }

      expect(
        (await admin.query(api.files.list, { paginationOpts })).page,
      ).toHaveLength(1)
      expect(await admin.mutation(api.files.generateUploadUrl, {})).toContain(
        '/api/storage/upload',
      )
    },
  )

  test.each([
    'photo.jpg',
    'photo.JPEG',
    'photo.png',
    'photo.webp',
    'photo.gif',
    'report.pdf',
    'letter.docx',
    'budget.xlsx',
    'slides.pptx',
  ])(
    'registers %s with verified metadata and an unauthenticated storage URL',
    async (name) => {
      const { t, admin, save } = await setup()
      const { fileId, storageId } = await save(name)
      const result = await admin.query(api.files.list, { paginationOpts })
      const directUrl = await t.run((ctx) => ctx.storage.getUrl(storageId))
      expect(result.page).toHaveLength(1)
      expect(result.page[0]).toMatchObject({
        _id: fileId,
        name,
        originalName: name,
        kind: getFileType(name)?.kind,
        contentType: getFileType(name)?.contentType,
        size: 4,
        uploadedBy: 'admin@example.com',
        url: directUrl,
      })
      expect(directUrl).toMatch(/^https:\/\//)
    },
  )

  test('registering the same storage ID is idempotent', async () => {
    const { admin, save } = await setup()
    const { fileId, storageId } = await save('report.pdf')
    expect(
      await admin.mutation(api.files.save, {
        storageId,
        originalName: 'retry.pdf',
      }),
    ).toBe(fileId)
    expect(
      (await admin.query(api.files.list, { paginationOpts })).page,
    ).toHaveLength(1)
  })

  test('normalizes surrounding spaces before accepting and saving a filename', async () => {
    const { admin, save } = await setup()
    await save('  report.PDF  ')
    expect(
      (await admin.query(api.files.list, { paginationOpts })).page[0],
    ).toMatchObject({
      name: 'report.PDF',
      originalName: 'report.PDF',
      contentType: 'application/pdf',
    })
  })

  test('rejects unsupported extensions, MIME mismatch, empty, oversized, missing files, and invalid names', async () => {
    const { t, admin, upload } = await setup()
    for (const name of [
      'movie.mp4',
      'audio.mp3',
      'page.html',
      'vector.svg',
      'old.doc',
      'old.xls',
      'old.ppt',
    ]) {
      const storageId = await upload(name)
      await expect(
        admin.mutation(api.files.save, { storageId, originalName: name }),
      ).rejects.toThrow('not supported')
      await admin.mutation(api.files.discardUpload, { storageId })
    }

    const mismatched = await upload('report.pdf', 'image/png')
    await expect(
      admin.mutation(api.files.save, {
        storageId: mismatched,
        originalName: 'report.pdf',
      }),
    ).rejects.toThrow('does not match')

    for (const size of [0, MAX_FILE_SIZE + 1]) {
      const storageId = await upload('report.pdf', 'application/pdf', size)
      await expect(
        admin.mutation(api.files.save, {
          storageId,
          originalName: 'report.pdf',
        }),
      ).rejects.toThrow('25 MB')
    }

    const missing = await upload('report.pdf')
    await t.run((ctx) => ctx.storage.delete(missing))
    await expect(
      admin.mutation(api.files.save, {
        storageId: missing,
        originalName: 'report.pdf',
      }),
    ).rejects.toThrow('could not be found')

    const storageId = await upload('report.pdf')
    for (const name of [
      ' ',
      '../report.pdf',
      'folder\\report.pdf',
      'bad\u0000.pdf',
      `${'x'.repeat(181)}.pdf`,
    ]) {
      await expect(
        admin.mutation(api.files.save, { storageId, originalName: name }),
      ).rejects.toThrow()
    }
    expect(
      (await admin.query(api.files.list, { paginationOpts })).page,
    ).toHaveLength(0)
  })

  test('paginates and searches the whole library with indexed kind filters', async () => {
    const { admin, save } = await setup()
    await save('annual archive.pdf')
    await save('annual portrait.png')
    await save('newest notice.pdf')

    const first = await admin.query(api.files.list, {
      paginationOpts: { cursor: null, numItems: 1 },
    })
    expect(first.page.map((file) => file.name)).toEqual(['newest notice.pdf'])
    expect(first.isDone).toBe(false)
    const next = await admin.query(api.files.list, {
      paginationOpts: { cursor: first.continueCursor, numItems: 2 },
    })
    expect(next.page.map((file) => file.name)).toEqual([
      'annual portrait.png',
      'annual archive.pdf',
    ])

    const search = await admin.query(api.files.list, {
      paginationOpts,
      search: 'archive',
    })
    expect(search.page.map((file) => file.name)).toEqual(['annual archive.pdf'])
    const filtered = await admin.query(api.files.list, {
      paginationOpts,
      search: 'annual',
      kind: 'image',
    })
    expect(filtered.page.map((file) => file.name)).toEqual([
      'annual portrait.png',
    ])
    const pdfs = await admin.query(api.files.list, {
      paginationOpts,
      kind: 'pdf',
    })
    expect(pdfs.page.map((file) => file.name)).toEqual([
      'newest notice.pdf',
      'annual archive.pdf',
    ])
  })

  test('renames the display name while preserving file data and the shared URL', async () => {
    const { t, admin, save } = await setup()
    const { fileId, storageId } = await save('original.pdf')
    const url = await t.run((ctx) => ctx.storage.getUrl(storageId))
    await admin.mutation(api.files.rename, {
      fileId,
      name: '  New title.pdf  ',
    })
    expect(
      (await admin.query(api.files.list, { paginationOpts })).page[0],
    ).toMatchObject({
      name: 'New title.pdf',
      originalName: 'original.pdf',
      storageId,
      url,
    })
    expect(
      (await admin.query(api.files.list, { paginationOpts, search: 'New' }))
        .page,
    ).toHaveLength(1)
    await expect(
      admin.mutation(api.files.rename, { fileId, name: '../bad.pdf' }),
    ).rejects.toThrow()
  })

  test('discard only removes unregistered uploads, while deleting removes bytes and the library record', async () => {
    const { t, admin, save, upload } = await setup()
    const { fileId, storageId } = await save('report.pdf')
    // A lost save response can leave a registered file in the failed upload list.
    await admin.mutation(api.files.discardUpload, { storageId })
    await admin.mutation(api.files.discardUpload, { storageId })
    expect(await t.run((ctx) => ctx.db.get('files', fileId))).not.toBeNull()
    expect(
      await t.run(async (ctx) => (await ctx.storage.get(storageId))?.size),
    ).toBe(4)

    await admin.mutation(api.files.remove, { fileId })
    expect(await t.run((ctx) => ctx.db.get('files', fileId))).toBeNull()
    expect(await t.run((ctx) => ctx.storage.get(storageId))).toBeNull()
    expect(await t.run((ctx) => ctx.storage.getUrl(storageId))).toBeNull()
    await admin.mutation(api.files.remove, { fileId })

    const abandoned = await upload('abandoned.pdf')
    await admin.mutation(api.files.discardUpload, { storageId: abandoned })
    expect(await t.run((ctx) => ctx.storage.get(abandoned))).toBeNull()
    await admin.mutation(api.files.discardUpload, { storageId: abandoned })
    await expect(
      admin.mutation(api.files.rename, { fileId, name: 'Missing.pdf' }),
    ).rejects.toThrow('not found')
  })

  test('keeps a thumbnail with its image and deletes both together', async () => {
    const { t, admin, upload } = await setup()
    const thumbnailId = await upload('thumbnail.jpg')
    const fileId = await admin.mutation(api.files.save, {
      storageId: await upload('photo.png'),
      originalName: 'photo.png',
      thumbnailId,
    })
    const url = await t.run((ctx) => ctx.storage.getUrl(thumbnailId))
    expect(url).not.toBeNull()
    expect(
      (await admin.query(api.files.list, { paginationOpts })).page[0],
    ).toMatchObject({ thumbnailId, thumbnailUrl: url })

    // Discarding must not take away a thumbnail that is in use
    await admin.mutation(api.files.discardUpload, { storageId: thumbnailId })
    expect(await t.run((ctx) => ctx.storage.getUrl(thumbnailId))).not.toBeNull()

    await admin.mutation(api.files.remove, { fileId })
    expect(await t.run((ctx) => ctx.storage.get(thumbnailId))).toBeNull()
  })

  test('refuses to save the thumbnail of one image as another file', async () => {
    const { t, admin, save, upload } = await setup()
    const { fileId, storageId } = await save('photo.jpg')
    const thumbnailId = await upload('thumbnail.jpg')
    await admin.mutation(api.files.setThumbnail, { fileId, thumbnailId })

    await expect(
      admin.mutation(api.files.save, {
        storageId: thumbnailId,
        originalName: 'copy.jpg',
      }),
    ).rejects.toThrow('already in use')
    expect(await t.run((ctx) => ctx.storage.getUrl(thumbnailId))).not.toBeNull()
    // Saving the same original again is still a safe retry
    expect(
      await admin.mutation(api.files.save, {
        storageId,
        originalName: 'photo.jpg',
      }),
    ).toBe(fileId)
  })

  test('saves the file without a thumbnail that cannot be used', async () => {
    const { t, admin, save, upload } = await setup()
    const other = await save('other.jpg')
    const taken = await upload('thumbnail.jpg')
    await admin.mutation(api.files.setThumbnail, {
      fileId: other.fileId,
      thumbnailId: taken,
    })
    const own = await upload('photo.jpg')
    const deleted = await upload('thumbnail.jpg')
    await t.run((ctx) => ctx.storage.delete(deleted))

    const cases: Array<[string, typeof own, typeof own]> = [
      ['photo.jpg', own, own],
      ['photo.jpg', await upload('photo.jpg'), deleted],
      ['photo.jpg', await upload('photo.jpg'), other.storageId],
      ['photo.jpg', await upload('photo.jpg'), taken],
      ['photo.jpg', await upload('photo.jpg'), await upload('large.png')],
      [
        'photo.jpg',
        await upload('photo.jpg'),
        await upload('large.jpg', 'image/jpeg', MAX_THUMBNAIL_SIZE + 1),
      ],
      ['report.pdf', await upload('report.pdf'), await upload('small.jpg')],
    ]
    for (const [originalName, storageId, thumbnailId] of cases) {
      const fileId = await admin.mutation(api.files.save, {
        storageId,
        originalName,
        thumbnailId,
      })
      const file = await t.run((ctx) => ctx.db.get('files', fileId))
      expect(file).not.toBeNull()
      expect(file?.thumbnailId).toBeUndefined()
    }
  })

  test('adds a missing thumbnail once, and only to images', async () => {
    const { t, admin, save, upload } = await setup()
    const image = await save('photo.jpg')
    const pdf = await save('report.pdf')
    const first = await upload('first.jpg')
    const second = await upload('second.jpg')

    await expect(
      admin.mutation(api.files.setThumbnail, {
        fileId: image.fileId,
        thumbnailId: pdf.storageId,
      }),
    ).rejects.toThrow('cannot be used')
    for (const thumbnailId of [first, second]) {
      for (const { fileId } of [image, pdf]) {
        await admin.mutation(api.files.setThumbnail, { fileId, thumbnailId })
      }
    }
    expect(
      (await t.run((ctx) => ctx.db.get('files', image.fileId)))?.thumbnailId,
    ).toBe(first)
    expect(
      (await t.run((ctx) => ctx.db.get('files', pdf.fileId)))?.thumbnailId,
    ).toBeUndefined()
  })

  test('scheduled cleanup keeps thumbnails in use and removes unused ones', async () => {
    vi.useFakeTimers()
    const { t, admin, save, upload } = await setup()
    const { fileId } = await save('photo.jpg')
    const used = await upload('used.jpg')
    const unused = await upload('unused.jpg')
    await admin.mutation(api.files.setThumbnail, { fileId, thumbnailId: used })

    await t.mutation(internal.file_cleanup.removeAbandonedUploads, {
      before: Date.now() + 1000,
    })
    await t.finishAllScheduledFunctions(() => vi.runAllTimers())
    expect(await t.run((ctx) => ctx.storage.getUrl(used))).not.toBeNull()
    expect(await t.run((ctx) => ctx.storage.get(unused))).toBeNull()
  })

  test('scheduled cleanup removes only unregistered files older than 24 hours', async () => {
    vi.useFakeTimers()
    const started = Date.now()
    const { t, save, upload } = await setup()
    const registered = await save('registered.pdf')
    const abandoned = await upload('abandoned.pdf')

    vi.setSystemTime(started + 25 * 60 * 60 * 1000)
    const recent = await upload('recent.pdf')
    await t.mutation(internal.file_cleanup.removeAbandonedUploads, {})
    await t.finishAllScheduledFunctions(() => vi.runAllTimers())

    expect(await t.run((ctx) => ctx.storage.get(abandoned))).toBeNull()
    expect(
      await t.run(async (ctx) => (await ctx.storage.get(recent))?.size),
    ).toBe(4)
    expect(
      await t.run(
        async (ctx) => (await ctx.storage.get(registered.storageId))?.size,
      ),
    ).toBe(4)
    expect(
      await t.run((ctx) => ctx.db.get('files', registered.fileId)),
    ).not.toBeNull()

    await t.mutation(internal.file_cleanup.removeAbandonedUploads, {})
    await t.finishAllScheduledFunctions(() => vi.runAllTimers())
    expect(
      await t.run(async (ctx) => (await ctx.storage.get(recent))?.size),
    ).toBe(4)
    expect(
      await t.run((ctx) => ctx.storage.getUrl(registered.storageId)),
    ).not.toBeNull()
  })

  test('cleanup continues across registered-only batches and preserves files registered before the next batch', async () => {
    vi.useFakeTimers()
    const { t, admin, save, upload } = await setup()
    const registered = []
    for (let index = 0; index < 55; index++) {
      registered.push(await save(`registered-${index}.pdf`))
    }
    const abandoned = []
    for (let index = 0; index < 60; index++) {
      abandoned.push(await upload(`abandoned-${index}.pdf`))
    }
    const savedBetweenBatches = await upload('late-save.pdf')

    await t.mutation(internal.file_cleanup.removeAbandonedUploads, {
      before: Date.now() + 1000,
    })
    await admin.mutation(api.files.save, {
      storageId: savedBetweenBatches,
      originalName: 'late-save.pdf',
    })
    await t.finishAllScheduledFunctions(() => vi.runAllTimers())

    for (const storageId of abandoned) {
      expect(await t.run((ctx) => ctx.storage.get(storageId))).toBeNull()
    }
    expect(
      await t.run(
        async (ctx) => (await ctx.storage.get(savedBetweenBatches))?.size,
      ),
    ).toBe(4)
    for (const file of registered) {
      expect(
        await t.run(
          async (ctx) => (await ctx.storage.get(file.storageId))?.size,
        ),
      ).toBe(4)
    }
  })
})
