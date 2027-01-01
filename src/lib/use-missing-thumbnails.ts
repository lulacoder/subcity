import { ConvexHttpClient } from 'convex/browser'
import { useCallback, useEffect, useRef } from 'react'

import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { authClient } from '@/lib/auth-client'
import { uploadThumbnail } from '@/lib/thumbnail'

// Connects without the live client, which would warn the admin about unsaved
// changes if they left the page during this background work
async function createBackgroundClient() {
  const { data } = await authClient.convex.token()
  if (!data?.token) throw new Error('The session has ended.')
  return new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL, {
    auth: data.token,
  })
}

// Creates thumbnails for older images the first time the list shows them
export function useMissingThumbnails() {
  const attempted = useRef(new Set<Id<'files'>>())
  const waiting = useRef<{ fileId: Id<'files'>; image: HTMLImageElement }[]>([])
  const running = useRef(false)
  const open = useRef(false)

  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
    }
  }, [])

  return useCallback(
    async (file: { _id: Id<'files'> }, image: HTMLImageElement) => {
      if (attempted.current.has(file._id)) return
      attempted.current.add(file._id)
      waiting.current.push({ fileId: file._id, image })
      if (running.current) return
      running.current = true
      try {
        const client = await createBackgroundClient()
        // One at a time, so this never competes with what the admin is doing
        for (
          let next = waiting.current.shift();
          next && open.current;
          next = waiting.current.shift()
        ) {
          const thumbnailId = await uploadThumbnail(next.image, () =>
            client.mutation(api.files.generateUploadUrl, {}),
          )
          if (!thumbnailId) continue
          await client.mutation(api.files.setThumbnail, {
            fileId: next.fileId,
            thumbnailId,
          })
        }
      } catch {
        // The originals still display, and the next visit tries again
      } finally {
        running.current = false
      }
    },
    [],
  )
}
