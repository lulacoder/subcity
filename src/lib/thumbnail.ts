import {
  MAX_THUMBNAIL_SIZE,
  THUMBNAIL_CONTENT_TYPE,
} from '../../convex/lib/file_types'
import { uploadFile } from '@/lib/file-upload'

// The list shows 44 px squares, so this stays sharp on high density screens
const THUMBNAIL_PIXELS = 128

// Draws the middle of an image as a small square JPEG, or gives null when the
// browser cannot read the image
async function createThumbnail(source: Blob | HTMLImageElement) {
  try {
    const image = await createImageBitmap(source)
    const canvas = document.createElement('canvas')
    canvas.width = THUMBNAIL_PIXELS
    canvas.height = THUMBNAIL_PIXELS
    const context = canvas.getContext('2d')
    if (!context) return null
    // JPEG has no transparency, and would otherwise turn it black
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, THUMBNAIL_PIXELS, THUMBNAIL_PIXELS)
    context.imageSmoothingQuality = 'high'
    const side = Math.min(image.width, image.height)
    context.drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      THUMBNAIL_PIXELS,
      THUMBNAIL_PIXELS,
    )
    image.close()
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, THUMBNAIL_CONTENT_TYPE, 0.75),
    )
    if (!blob || blob.size > MAX_THUMBNAIL_SIZE) return null
    return new File([blob], 'thumbnail.jpg', { type: THUMBNAIL_CONTENT_TYPE })
  } catch {
    return null
  }
}

// Stores a preview of an image, or gives null when that is not possible
export async function uploadThumbnail(
  source: Blob | HTMLImageElement,
  getUploadUrl: () => Promise<string>,
  signal?: AbortSignal,
) {
  try {
    const file = await createThumbnail(source)
    if (!file) return null
    const url = await getUploadUrl()
    return await uploadFile({ file, url, signal, onProgress: () => {} })
  } catch {
    return null
  }
}
