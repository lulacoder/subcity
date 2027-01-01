import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import { MAX_THUMBNAIL_SIZE, THUMBNAIL_CONTENT_TYPE } from './file_types'

// Tells whether a library file uses this upload as its content or thumbnail
export async function isStorageInUse(
  ctx: MutationCtx,
  storageId: Id<'_storage'>,
) {
  const file = await ctx.db
    .query('files')
    .withIndex('by_storageId', (q) => q.eq('storageId', storageId))
    .first()
  if (file) return true
  const thumbnail = await ctx.db
    .query('files')
    .withIndex('by_thumbnailId', (q) => q.eq('thumbnailId', storageId))
    .first()
  return thumbnail !== null
}

// Accepts only a small JPEG that no other file is using
export async function isUsableThumbnail(
  ctx: MutationCtx,
  storageId: Id<'_storage'>,
) {
  const metadata = await ctx.db.system.get('_storage', storageId)
  return (
    metadata !== null &&
    metadata.contentType === THUMBNAIL_CONTENT_TYPE &&
    metadata.size > 0 &&
    metadata.size <= MAX_THUMBNAIL_SIZE &&
    !(await isStorageInUse(ctx, storageId))
  )
}
