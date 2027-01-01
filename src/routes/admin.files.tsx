import { createFileRoute, Navigate } from '@tanstack/react-router'
import {
  useConvexAuth,
  useMutation,
  usePaginatedQuery,
  useQuery,
} from 'convex/react'
import { ConvexError } from 'convex/values'
import { useEffect, useRef, useState } from 'react'

import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { getFileType } from '../../convex/lib/file_types'
import type { FileKind } from '../../convex/lib/file_types'
import { FileLibraryView } from '@/components/admin/file-library'
import type { LibraryFile } from '@/components/admin/file-library'
import { Skeleton } from '@/components/ui/skeleton'
import { authClient } from '@/lib/auth-client'
import {
  downloadFile,
  fileErrorMessage,
  uploadFile,
  validateFile,
} from '@/lib/file-upload'
import type { UploadItem } from '@/lib/file-upload'
import {
  getChildFolders,
  isUploadFolderMissing,
  searchFolders,
} from '@/lib/folders'
import { uploadThumbnail } from '@/lib/thumbnail'
import { runUploadQueue } from '@/lib/upload-queue'
import { useMissingThumbnails } from '@/lib/use-missing-thumbnails'
import { useSettledSearch } from '@/lib/use-settled-search'

const THUMBNAIL_WAIT = 5000

export const Route = createFileRoute('/admin/files')({
  // Keeps the open folder in the URL so links and the Back button work
  // Every page downloads this check, so it stays free of the zod library
  validateSearch: (search): { folder?: string } => ({
    folder: typeof search.folder === 'string' ? search.folder : undefined,
  }),
  component: FileLibraryPage,
})

function FileLibraryPage() {
  const session = authClient.useSession()
  const { isLoading, isAuthenticated } = useConvexAuth()

  if (session.isPending) return <FileLibrarySkeleton />
  if (!session.data?.user) return <Navigate to="/admin/login" />
  const role = 'role' in session.data.user ? session.data.user.role : undefined
  if (role !== 'admin') {
    return (
      <main className="files-page">
        <h1 className="text-xl font-semibold">Admin access required</h1>
        <p className="mt-2 text-muted-foreground">
          This account cannot manage files.
        </p>
      </main>
    )
  }
  if (isLoading) return <FileLibrarySkeleton />
  if (!isAuthenticated) {
    return (
      <main className="files-page">
        <p role="alert">
          Your session could not be verified. Please sign in again.
        </p>
      </main>
    )
  }
  // Mount the paginated library only after authentication, so cached files do
  // not survive a sign-out or an account change.
  return <FileLibrary key={session.data.user.id} />
}

// Loads the open folder and connects the library view to the backend
function FileLibrary() {
  const { folder: folderParam } = Route.useSearch()
  const [search, setSearch] = useState('')
  const settledSearch = useSettledSearch(search.trim())
  const [kind, setKind] = useState<FileKind | 'all'>('all')
  const [uploads, setUploads] = useState<UploadItem[]>([])
  const [uploading, setUploading] = useState(false)
  const uploadLock = useRef(false)
  const uploadController = useRef<AbortController | null>(null)
  const pendingStorageIds = useRef(new Set<Id<'_storage'>>())
  const addMissingThumbnail = useMissingThumbnails()
  const [discardingId, setDiscardingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [downloadingId, setDownloadingId] = useState<Id<'files'> | null>(null)

  // Leave the search results behind when another folder opens
  const [searchedFolder, setSearchedFolder] = useState(folderParam)
  if (searchedFolder !== folderParam) {
    setSearchedFolder(folderParam)
    setSearch('')
  }

  // Clear each confirmation after a moment so it never covers the list for long
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  const folders = useQuery(api.folders.list, {})
  const folder = folders?.find((item) => item._id === folderParam) ?? null
  const folderMissing = Boolean(folderParam && folders && !folder)
  const searching = Boolean(settledSearch)
  // Folders have no file type, so a type filter leaves them out of a search
  const visibleFolders = !folders
    ? []
    : !searching
      ? getChildFolders(folders, folder?._id ?? null)
      : kind === 'all'
        ? searchFolders(folders, settledSearch)
        : []

  const { results, status, loadMore } = usePaginatedQuery(
    api.files.list,
    // The top level loads together with the folders, while an ID from the URL
    // must match a real folder first
    folderParam && !folder
      ? 'skip'
      : {
          search: settledSearch || undefined,
          kind: kind === 'all' ? undefined : kind,
          folderId: folder?._id ?? null,
        },
    { initialNumItems: 20 },
  )
  const generateUploadUrl = useMutation(api.files.generateUploadUrl)
  const saveFile = useMutation(api.files.save)
  const renameFile = useMutation(api.files.rename)
  const removeFile = useMutation(api.files.remove)
  const moveFile = useMutation(api.files.move)
  const createFolder = useMutation(api.folders.create)
  const renameFolder = useMutation(api.folders.rename)
  const removeFolder = useMutation(api.folders.remove)
  const discardUpload = useMutation(api.files.discardUpload)

  useEffect(() => {
    const pending = pendingStorageIds.current
    return () => {
      uploadController.current?.abort()
      for (const storageId of pending) {
        // The scheduled cleanup handles offline/browser-close failures.
        void discardUpload({ storageId }).catch(() => {})
      }
    }
  }, [discardUpload])

  function updateUpload(item: UploadItem) {
    setUploads((current) =>
      current.map((entry) => (entry.id === item.id ? item : entry)),
    )
  }

  // Uploads and saves one file, and reports each step in the upload list
  async function processUpload(item: UploadItem, signal: AbortSignal) {
    if (item.status === 'error' && !item.retryable) return
    let storageId = item.status === 'error' ? item.storageId : null
    const thumbnail =
      getFileType(item.file.name)?.kind === 'image'
        ? uploadThumbnail(item.file, () => generateUploadUrl(), signal)
        : null
    try {
      if (!storageId) {
        updateUpload({ ...item, status: 'uploading', progress: 0 })
        const url = await generateUploadUrl()
        signal.throwIfAborted()
        storageId = await uploadFile({
          file: item.file,
          url,
          signal,
          onProgress: (progress) =>
            updateUpload({ ...item, status: 'uploading', progress }),
        })
      }
      pendingStorageIds.current.add(storageId)
      signal.throwIfAborted()
      updateUpload({ ...item, status: 'saving', storageId })
      // The list can add a thumbnail later, so never hold up the file for it
      const thumbnailId = await Promise.race([thumbnail, wait(THUMBNAIL_WAIT)])
      signal.throwIfAborted()
      await saveFile({
        storageId,
        originalName: item.file.name.trim(),
        folderId: item.folderId ?? undefined,
        thumbnailId: thumbnailId ?? undefined,
      })
      pendingStorageIds.current.delete(storageId)
      signal.throwIfAborted()
      updateUpload({ ...item, status: 'done' })
    } catch (uploadError) {
      if (signal.aborted) {
        if (storageId && pendingStorageIds.current.has(storageId)) {
          void discardUpload({ storageId }).catch(() => {})
        }
        return
      }
      updateUpload({
        ...item,
        status: 'error',
        storageId,
        retryable: true,
        // The backend explains problems such as a folder that was deleted
        message:
          storageId && !(uploadError instanceof ConvexError)
            ? 'The upload could not be finished. Retry to save this file.'
            : fileErrorMessage(uploadError, 'Upload failed. Please retry.'),
      })
    }
  }

  async function processUploads(items: UploadItem[]) {
    if (uploadLock.current) return
    uploadLock.current = true
    const controller = new AbortController()
    uploadController.current = controller
    const { signal } = controller
    setUploading(true)
    setError('')
    setNotice('')
    try {
      await runUploadQueue(items, (item) => processUpload(item, signal), signal)
    } finally {
      uploadLock.current = false
      uploadController.current = null
      if (!signal.aborted) setUploading(false)
    }
  }

  async function discard(item: UploadItem) {
    if (uploadLock.current || item.status !== 'error') return
    uploadLock.current = true
    setDiscardingId(item.id)
    setError('')
    try {
      if (item.storageId) {
        await discardUpload({ storageId: item.storageId })
        pendingStorageIds.current.delete(item.storageId)
      }
      setUploads((current) => current.filter((entry) => entry.id !== item.id))
    } catch (discardError) {
      setError(
        fileErrorMessage(
          discardError,
          'Could not discard this upload. Please retry.',
        ),
      )
    } finally {
      uploadLock.current = false
      setDiscardingId(null)
    }
  }

  function addFiles(files: File[]) {
    if (uploadLock.current || files.length === 0) return
    if (!folders || folderMissing) return
    const items = files.map((file): UploadItem => {
      const message = validateFile(file)
      const base = {
        id: crypto.randomUUID(),
        file,
        folderId: folder?._id ?? null,
      }
      return message
        ? {
            ...base,
            status: 'error',
            message,
            retryable: false,
            storageId: null,
          }
        : { ...base, status: 'waiting' }
    })
    setUploads((current) => [
      ...current.filter((item) => item.status !== 'done'),
      ...items,
    ])
    void processUploads(items)
  }

  async function copyLink(file: LibraryFile) {
    setError('')
    setNotice('')
    if (!file.url) return
    try {
      await navigator.clipboard.writeText(file.url)
      setNotice(`Link copied for "${file.name}".`)
    } catch {
      setError(
        'Could not copy the link. Allow clipboard access in your browser and retry.',
      )
    }
  }

  async function download(file: LibraryFile) {
    if (!file.url || downloadingId) return
    setError('')
    setNotice('')
    setDownloadingId(file._id)
    try {
      await downloadFile({
        url: file.url,
        name: file.name,
        originalName: file.originalName,
      })
    } catch (downloadError) {
      setError(
        fileErrorMessage(downloadError, 'Download failed. Please retry.'),
      )
    } finally {
      setDownloadingId(null)
    }
  }

  return (
    <FileLibraryView
      files={results}
      folders={folders}
      visibleFolders={visibleFolders}
      folder={folder}
      folderMissing={folderMissing}
      searching={searching}
      status={status}
      search={search}
      kind={kind}
      onSearch={setSearch}
      onKindChange={setKind}
      uploads={uploads}
      uploading={uploading}
      discardingId={discardingId}
      error={error}
      notice={notice}
      downloadingId={downloadingId}
      onUpload={addFiles}
      // Save into the open folder when the original destination was deleted
      onRetry={(item) =>
        void processUploads([
          isUploadFolderMissing(item, folders)
            ? { ...item, folderId: folder?._id ?? null }
            : item,
        ])
      }
      onDiscard={(item) => void discard(item)}
      onClearUploads={() =>
        setUploads((current) =>
          current.filter(
            (item) =>
              item.status !== 'done' &&
              !(item.status === 'error' && !item.retryable),
          ),
        )
      }
      onCopyLink={(file) => void copyLink(file)}
      onDownload={(file) => void download(file)}
      // Confirm each change once the backend accepts it, and clear the last
      // confirmation first so a repeated one is announced again
      onRename={async (file, name) => {
        setNotice('')
        await renameFile({ fileId: file._id, name })
        setNotice('File renamed.')
      }}
      onDelete={async (file) => {
        setNotice('')
        await removeFile({ fileId: file._id })
        setNotice('File deleted. Its shared link no longer works.')
      }}
      onMove={async (file, folderId) => {
        setNotice('')
        await moveFile({ fileId: file._id, folderId })
        const target = folders?.find((item) => item._id === folderId)
        setNotice(
          `"${file.name}" moved to ${target ? `"${target.name}"` : 'the top level'}.`,
        )
      }}
      onCreateFolder={async (name, parent) => {
        setNotice('')
        await createFolder({ name, parentId: parent?._id })
        setNotice(`Folder "${name}" created.`)
      }}
      onRenameFolder={async (item, name) => {
        setNotice('')
        await renameFolder({ folderId: item._id, name })
        setNotice('Folder renamed.')
      }}
      onDeleteFolder={async (item) => {
        setNotice('')
        await removeFolder({ folderId: item._id })
        setNotice(`Folder "${item.name}" deleted.`)
      }}
      onMissingThumbnail={addMissingThumbnail}
      onDismissError={() => setError('')}
      onLoadMore={() => loadMore(20)}
    />
  )
}

// Gives up waiting after a while
function wait(duration: number) {
  return new Promise<null>((resolve) =>
    setTimeout(() => resolve(null), duration),
  )
}

function FileLibrarySkeleton() {
  return (
    <main className="files-page" aria-label="Loading files" aria-busy="true">
      <Skeleton className="mb-8 h-12 w-40" />
      <Skeleton className="mb-8 h-40 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </main>
  )
}
