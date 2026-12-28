import { ConvexError, v } from 'convex/values'

import type { Id } from './_generated/dataModel'
import { mutation, query } from './_generated/server'
import type { MutationCtx } from './_generated/server'
import { requireAdmin } from './lib/auth'
import { getFolderNameError, MAX_FOLDERS } from './lib/folders'
import schema from './schema'

// Rejects invalid names and names already used by a sibling folder
async function requireAvailableName(
  ctx: MutationCtx,
  args: {
    name: string
    parentId?: Id<'folders'>
    ignoreId?: Id<'folders'>
  },
) {
  const error = getFolderNameError(args.name)
  if (error) throw new ConvexError(error)

  const name = args.name.trim()
  const siblings = await ctx.db
    .query('folders')
    .withIndex('by_parentId', (q) => q.eq('parentId', args.parentId))
    .take(MAX_FOLDERS)
  // Names that differ only by letter case would look like duplicates to admins
  const taken = siblings.some(
    (folder) =>
      folder._id !== args.ignoreId &&
      folder.name.toLowerCase() === name.toLowerCase(),
  )
  if (taken) {
    throw new ConvexError('A folder with this name already exists here.')
  }
  return name
}

// Admins load the full folder tree, which creation caps at MAX_FOLDERS
export const list = query({
  args: {},
  returns: v.array(schema.doc('folders')),
  // Returns every folder so the client can build paths and breadcrumbs
  handler: async (ctx) => {
    await requireAdmin(ctx)
    return ctx.db.query('folders').take(MAX_FOLDERS)
  },
})

// Admins create a folder at the top level or inside another folder
export const create = mutation({
  args: { name: v.string(), parentId: v.optional(v.id('folders')) },
  returns: v.id('folders'),
  // Checks the parent, the name and the folder limit before inserting
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx)
    if (args.parentId && !(await ctx.db.get('folders', args.parentId))) {
      throw new ConvexError('The parent folder no longer exists.')
    }
    const name = await requireAvailableName(ctx, args)
    const existing = await ctx.db.query('folders').take(MAX_FOLDERS)
    if (existing.length >= MAX_FOLDERS) {
      throw new ConvexError(`You can have at most ${MAX_FOLDERS} folders.`)
    }
    return ctx.db.insert('folders', {
      name,
      parentId: args.parentId,
      createdBy: admin.email,
    })
  },
})

// Admins rename a folder without affecting the files inside it
export const rename = mutation({
  args: { folderId: v.id('folders'), name: v.string() },
  returns: v.null(),
  // Keeps the name unique among sibling folders
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    const folder = await ctx.db.get('folders', args.folderId)
    if (!folder) throw new ConvexError('Folder not found.')
    const name = await requireAvailableName(ctx, {
      name: args.name,
      parentId: folder.parentId,
      ignoreId: folder._id,
    })
    await ctx.db.patch('folders', folder._id, { name })
    return null
  },
})

// Admins delete an empty folder, so shared file links never break by surprise
export const remove = mutation({
  args: { folderId: v.id('folders') },
  returns: v.null(),
  // Refuses to delete while the folder still holds files or folders
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    if (!(await ctx.db.get('folders', args.folderId))) return null

    const file = await ctx.db
      .query('files')
      .withIndex('by_folderId', (q) => q.eq('folderId', args.folderId))
      .first()
    const child = await ctx.db
      .query('folders')
      .withIndex('by_parentId', (q) => q.eq('parentId', args.folderId))
      .first()
    if (file || child) {
      throw new ConvexError(
        'This folder is not empty. Move or delete its contents first.',
      )
    }
    await ctx.db.delete('folders', args.folderId)
    return null
  },
})
