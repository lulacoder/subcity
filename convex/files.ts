import {
  paginationOptsValidator,
  paginationResultValidator,
} from 'convex/server'
import { ConvexError, v } from 'convex/values'

import type { Id } from './_generated/dataModel'
import { mutation, query } from './_generated/server'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { requireAdmin } from './lib/auth'
import { isStorageInUse, isUsableThumbnail } from './lib/file_storage'
import {
  getFileType,
  getFileNameError,
  MAX_FILE_NAME_LENGTH,
  MAX_FILE_SIZE,
} from './lib/file_types'
import type { FileKind } from './lib/file_types'
import schema, { fileKindValidator } from './schema'

function validateName(value: string) {
  const error = getFileNameError(value)
  if (error) throw new ConvexError(error)
  return value.trim()
}

// Stops files from landing in a folder that was deleted in the meantime
async function requireFolder(ctx: MutationCtx, folderId: Id<'folders'>) {
  if (!(await ctx.db.get('folders', folderId))) {
    throw new ConvexError('This folder no longer exists.')
  }
}

export const generateUploadUrl = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    await requireAdmin(ctx)
    return ctx.storage.generateUploadUrl()
  },
})

export const save = mutation({
  args: {
    storageId: v.id('_storage'),
    originalName: v.string(),
    folderId: v.optional(v.id('folders')),
    thumbnailId: v.optional(v.id('_storage')),
  },
  returns: v.id('files'),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx)
    const existing = await ctx.db
      .query('files')
      .withIndex('by_storageId', (q) => q.eq('storageId', args.storageId))
      .unique()
    if (existing) return existing._id
    // Sharing one upload would let deleting either file break the other
    if (await isStorageInUse(ctx, args.storageId)) {
      throw new ConvexError('This upload is already in use.')
    }

    if (args.folderId) await requireFolder(ctx, args.folderId)
    const originalName = validateName(args.originalName)
    const type = getFileType(originalName)
    if (!type) throw new ConvexError('This file type is not supported.')

    const metadata = await ctx.db.system.get('_storage', args.storageId)
    if (!metadata)
      throw new ConvexError('The uploaded file could not be found.')
    if (metadata.size <= 0 || metadata.size > MAX_FILE_SIZE) {
      throw new ConvexError('Files must be nonempty and no larger than 25 MB.')
    }
    if (metadata.contentType !== type.contentType) {
      throw new ConvexError(
        'The uploaded file type does not match its extension.',
      )
    }

    // A missing thumbnail is only cosmetic, so a bad one never blocks the file.
    // The scheduled cleanup removes the ones that are not used.
    const thumbnailId =
      type.kind === 'image' &&
      args.thumbnailId &&
      args.thumbnailId !== args.storageId &&
      (await isUsableThumbnail(ctx, args.thumbnailId))
        ? args.thumbnailId
        : undefined

    return ctx.db.insert('files', {
      folderId: args.folderId,
      storageId: args.storageId,
      name: originalName,
      originalName,
      kind: type.kind,
      contentType: type.contentType,
      size: metadata.size,
      uploadedBy: admin.email,
      thumbnailId,
    })
  },
})

// Admins add a thumbnail to an image that was uploaded without one
export const setThumbnail = mutation({
  args: { fileId: v.id('files'), thumbnailId: v.id('_storage') },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    const file = await ctx.db.get('files', args.fileId)
    // Two open tabs can both create one, so keep whichever arrived first
    if (!file || file.kind !== 'image' || file.thumbnailId) return null
    if (!(await isUsableThumbnail(ctx, args.thumbnailId))) {
      throw new ConvexError('This thumbnail cannot be used.')
    }
    await ctx.db.patch('files', file._id, { thumbnailId: args.thumbnailId })
    return null
  },
})

// Lists one folder, or the top level without a folder, newest files first
function listFolder(
  ctx: QueryCtx,
  folderId: Id<'folders'> | undefined,
  kind: FileKind | undefined,
) {
  const files = ctx.db.query('files')
  return kind
    ? files
        .withIndex('by_folderId_and_kind', (q) =>
          q.eq('folderId', folderId).eq('kind', kind),
        )
        .order('desc')
    : files
        .withIndex('by_folderId', (q) => q.eq('folderId', folderId))
        .order('desc')
}

export const list = query({
  args: {
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
    kind: v.optional(fileKindValidator),
    // Null lists unfiled files, and leaving it out lists the whole library
    folderId: v.optional(v.union(v.id('folders'), v.null())),
  },
  returns: paginationResultValidator(
    schema.doc('files').extend({
      url: v.union(v.string(), v.null()),
      thumbnailUrl: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    const search = args.search?.trim() ?? ''
    const kind = args.kind
    if (search.length > MAX_FILE_NAME_LENGTH) {
      throw new ConvexError('The search text is too long.')
    }

    // Searching always covers the whole library, whichever folder is open
    const files = search
      ? ctx.db.query('files').withSearchIndex('search_name', (q) => {
          const matches = q.search('name', search)
          return kind ? matches.eq('kind', kind) : matches
        })
      : args.folderId !== undefined
        ? listFolder(ctx, args.folderId ?? undefined, kind)
        : kind
          ? ctx.db
              .query('files')
              .withIndex('by_kind', (q) => q.eq('kind', kind))
              .order('desc')
          : ctx.db.query('files').withIndex('by_creation_time').order('desc')

    const result = await files.paginate(args.paginationOpts)
    return {
      ...result,
      page: await Promise.all(
        result.page.map(async (file) => ({
          ...file,
          url: await ctx.storage.getUrl(file.storageId),
          thumbnailUrl: file.thumbnailId
            ? await ctx.storage.getUrl(file.thumbnailId)
            : null,
        })),
      ),
    }
  },
})

export const rename = mutation({
  args: { fileId: v.id('files'), name: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    const name = validateName(args.name)
    if (!(await ctx.db.get('files', args.fileId))) {
      throw new ConvexError('File not found.')
    }
    await ctx.db.patch('files', args.fileId, { name })
    return null
  },
})

// Admins move a file into a folder, or back to the top level with null
export const move = mutation({
  args: {
    fileId: v.id('files'),
    folderId: v.union(v.id('folders'), v.null()),
  },
  returns: v.null(),
  // Changes only the location, so the shared link keeps working
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    if (!(await ctx.db.get('files', args.fileId))) {
      throw new ConvexError('File not found.')
    }
    if (args.folderId) await requireFolder(ctx, args.folderId)
    await ctx.db.patch('files', args.fileId, {
      folderId: args.folderId ?? undefined,
    })
    return null
  },
})

export const remove = mutation({
  args: { fileId: v.id('files') },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    const file = await ctx.db.get('files', args.fileId)
    if (file) {
      await ctx.storage.delete(file.storageId)
      if (file.thumbnailId) await ctx.storage.delete(file.thumbnailId)
      await ctx.db.delete('files', file._id)
    }
    return null
  },
})

export const discardUpload = mutation({
  args: { storageId: v.id('_storage') },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    // A save may have succeeded even if its response never reached the browser.
    if (await isStorageInUse(ctx, args.storageId)) return null

    if (await ctx.db.system.get('_storage', args.storageId)) {
      await ctx.storage.delete(args.storageId)
    }
    return null
  },
})
