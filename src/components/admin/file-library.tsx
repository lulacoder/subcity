import {
  Add01Icon,
  File01Icon,
  Folder01Icon,
  FolderAddIcon,
  LinkSquare02Icon,
  Search01Icon,
  Upload04Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import type { FunctionReturnType } from 'convex/server'
import type { PaginationStatus } from 'convex/react'

import type { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import {
  FILE_ACCEPT,
  MAX_FILE_NAME_LENGTH,
} from '../../../convex/lib/file_types'
import type { FileKind } from '../../../convex/lib/file_types'
import { FileRow } from '@/components/admin/library-file-row'
import { LibraryDialog } from '@/components/admin/library-dialog'
import type {
  LibraryAction,
  LibraryHandlers,
} from '@/components/admin/library-dialog'
import {
  FolderBreadcrumbs,
  FolderRow,
} from '@/components/admin/library-folders'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import type { SelectOption } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import type { UploadItem } from '@/lib/file-upload'
import { isUploadFolderMissing } from '@/lib/folders'
import type { Folder } from '@/lib/folders'
import '@/file-library.css'

export type LibraryFile = FunctionReturnType<
  typeof api.files.list
>['page'][number]

const kindOptions: SelectOption<FileKind | 'all'>[] = [
  { value: 'all', label: 'All file types' },
  { value: 'image', label: 'Images' },
  { value: 'pdf', label: 'PDFs' },
  { value: 'document', label: 'Word' },
  { value: 'spreadsheet', label: 'Excel' },
  { value: 'presentation', label: 'PowerPoint' },
]

const UPLOAD_HINT =
  'Images, PDF, Word, Excel and PowerPoint. Up to 25 MB per file.'

type FileLibraryProps = LibraryHandlers & {
  files: LibraryFile[]
  // Every folder in the library, or undefined while they load
  folders: Folder[] | undefined
  // The folders to list beside the files
  visibleFolders: Folder[]
  // The open folder, or null at the top level
  folder: Folder | null
  folderMissing: boolean
  // True while the list shows results from the whole library
  searching: boolean
  status: PaginationStatus
  search: string
  kind: FileKind | 'all'
  onSearch: (value: string) => void
  onKindChange: (value: FileKind | 'all') => void
  uploads: UploadItem[]
  uploading: boolean
  discardingId: string | null
  error: string
  notice: string
  downloadingId: Id<'files'> | null
  onUpload: (files: File[]) => void
  onRetry: (item: UploadItem) => void
  onDiscard: (item: UploadItem) => void
  onClearUploads: () => void
  onCopyLink: (file: LibraryFile) => void
  onDownload: (file: LibraryFile) => void
  onDismissError: () => void
  onLoadMore: () => void
}

// Shows the uploads, folders and files of the admin library
export function FileLibraryView(props: FileLibraryProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const uploadsRef = useRef<HTMLElement>(null)
  const [dragging, setDragging] = useState(false)
  // Keep the last action while the dialog animates out
  const [dialog, setDialog] = useState<{
    open: boolean
    action: LibraryAction | null
  }>({ open: false, action: null })
  const hasFilters = Boolean(props.search.trim()) || props.kind !== 'all'
  const busy = props.uploading || props.discardingId !== null
  const folders = props.folders ?? []
  // Uploads need a confirmed destination, so wait until the folder is known
  const uploadDisabled =
    busy || props.folderMissing || props.folders === undefined
  const isEmpty = props.files.length === 0 && props.visibleFolders.length === 0
  const emptyCopy = getEmptyCopy(hasFilters, props.folder)
  const newFolderDisabled = props.folderMissing || props.folders === undefined

  const newestUploadId = props.uploads.at(-1)?.id

  // Bring new uploads into view, including files that were rejected at once
  useEffect(() => {
    if (newestUploadId) {
      uploadsRef.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [newestUploadId])

  // Opens the file picker for the open folder
  function chooseFiles() {
    inputRef.current?.click()
  }

  // Starts a new folder inside the open folder
  function createFolder() {
    openDialog({ kind: 'create-folder', parent: props.folder })
  }

  // Opens the dialog for one library action
  function openDialog(action: LibraryAction) {
    setDialog({ open: true, action })
  }

  // Leaves the search results so the opened folder is visible
  function clearSearch() {
    props.onSearch('')
  }

  return (
    <main className="files-page">
      <header className="files-header">
        <div className="files-header-copy">
          {props.folder ? (
            <FolderBreadcrumbs folders={folders} folder={props.folder} />
          ) : (
            <p className="files-eyebrow">Admin workspace</p>
          )}
          <h1>{props.folder?.name ?? 'Files'}</h1>
          <p>
            {props.folder
              ? 'New files and folders you add here are kept in this folder.'
              : 'Upload images and documents, then share a link with anyone.'}
          </p>
        </div>
        <div className="files-header-actions">
          <Button
            variant="outline"
            size="lg"
            disabled={newFolderDisabled}
            onClick={createFolder}
          >
            <HugeiconsIcon icon={FolderAddIcon} size={18} />
            New folder
          </Button>
          <Button size="lg" disabled={uploadDisabled} onClick={chooseFiles}>
            <HugeiconsIcon icon={Upload04Icon} size={18} />
            {props.uploading ? 'Uploading files...' : 'Upload files'}
          </Button>
        </div>
      </header>

      <input
        ref={inputRef}
        type="file"
        accept={FILE_ACCEPT}
        multiple
        className="sr-only"
        aria-label="Choose files to upload"
        disabled={uploadDisabled}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? [])
          event.currentTarget.value = ''
          props.onUpload(files)
        }}
      />

      <button
        type="button"
        className="files-dropzone"
        data-dragging={dragging}
        disabled={uploadDisabled}
        onClick={chooseFiles}
        onDragOver={(event) => {
          event.preventDefault()
          event.dataTransfer.dropEffect = uploadDisabled ? 'none' : 'copy'
          if (!uploadDisabled) setDragging(true)
        }}
        onDragLeave={(event) => {
          if (
            !(event.relatedTarget instanceof Node) ||
            !event.currentTarget.contains(event.relatedTarget)
          ) {
            setDragging(false)
          }
        }}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          if (!uploadDisabled)
            props.onUpload(Array.from(event.dataTransfer.files))
        }}
      >
        <span className="files-dropzone-icon">
          <HugeiconsIcon icon={Upload04Icon} size={24} />
        </span>
        <span className="files-dropzone-copy">
          <strong>
            {dragging
              ? 'Drop to upload'
              : props.folder
                ? `Drop files here to add them to "${props.folder.name}"`
                : 'Drop files here or browse your computer'}
          </strong>
          <small>{UPLOAD_HINT}</small>
        </span>
      </button>

      {props.uploads.length > 0 && (
        <section
          ref={uploadsRef}
          className="files-upload-list"
          aria-label="Uploads"
        >
          <div className="files-upload-heading">
            <h2>{props.uploading ? 'Uploading your files' : 'Uploads'}</h2>
            {!busy &&
              props.uploads.some(
                (item) =>
                  item.status === 'done' ||
                  (item.status === 'error' && !item.retryable),
              ) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={props.onClearUploads}
                >
                  Clear finished
                </Button>
              )}
          </div>
          <ul>
            {props.uploads.map((item) => (
              <li
                key={item.id}
                className="files-upload-item"
                data-status={item.status}
              >
                <HugeiconsIcon icon={File01Icon} size={20} />
                <div className="files-upload-detail">
                  <strong>{item.file.name}</strong>
                  <span role={item.status === 'error' ? 'alert' : undefined}>
                    {item.status === 'waiting' && 'Waiting to upload'}
                    {item.status === 'uploading' &&
                      `Uploading ${item.progress}%`}
                    {item.status === 'saving' && 'Finishing upload...'}
                    {item.status === 'done' && 'Uploaded and ready to share'}
                    {item.status === 'error' && item.message}
                  </span>
                  {item.status === 'uploading' && (
                    <progress
                      value={item.progress}
                      max={100}
                      aria-label={`Uploading ${item.file.name}`}
                    />
                  )}
                </div>
                {item.status === 'error' && item.retryable && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy || props.folderMissing}
                    onClick={() => props.onRetry(item)}
                  >
                    {isUploadFolderMissing(item, props.folders)
                      ? 'Save to open folder'
                      : 'Retry'}
                  </Button>
                )}
                {item.status === 'error' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    aria-label={`Discard ${item.file.name}`}
                    onClick={() => props.onDiscard(item)}
                  >
                    {props.discardingId === item.id
                      ? 'Discarding...'
                      : 'Discard'}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="files-library" aria-label="File library">
        <div className="files-toolbar">
          <label className="files-search">
            <HugeiconsIcon icon={Search01Icon} size={18} />
            <Input
              type="search"
              aria-label="Search all files and folders by name"
              placeholder="Search all files and folders"
              value={props.search}
              maxLength={MAX_FILE_NAME_LENGTH}
              onChange={(event) => props.onSearch(event.target.value)}
            />
          </label>
          <Select
            aria-label="Filter by file type"
            className="files-filter"
            value={props.kind}
            options={kindOptions}
            onChange={props.onKindChange}
          />
        </div>

        {props.folderMissing ? (
          <div className="files-empty">
            <span className="files-empty-icon">
              <HugeiconsIcon icon={Folder01Icon} size={30} />
            </span>
            <h2>This folder no longer exists</h2>
            <p>It may have been deleted, or the link may be incomplete.</p>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link to="/admin/files" search={{}} />}
            >
              Back to all files
            </Button>
          </div>
        ) : props.folders === undefined ||
          props.status === 'LoadingFirstPage' ? (
          <div
            className="files-loading"
            aria-label="Loading files"
            aria-busy="true"
          >
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-16 rounded-lg" />
            ))}
          </div>
        ) : isEmpty ? (
          <div className="files-empty">
            <span className="files-empty-icon">
              <HugeiconsIcon
                icon={hasFilters ? Search01Icon : Folder01Icon}
                size={30}
              />
            </span>
            <h2>{emptyCopy.title}</h2>
            <p>{emptyCopy.body}</p>
            {hasFilters ? (
              <Button
                variant="outline"
                onClick={() => {
                  props.onSearch('')
                  props.onKindChange('all')
                }}
              >
                Clear filters
              </Button>
            ) : (
              <div className="files-empty-actions">
                <Button disabled={uploadDisabled} onClick={chooseFiles}>
                  <HugeiconsIcon icon={Upload04Icon} size={17} />
                  Upload files
                </Button>
                <Button
                  variant="outline"
                  disabled={newFolderDisabled}
                  onClick={createFolder}
                >
                  <HugeiconsIcon icon={FolderAddIcon} size={17} />
                  New folder
                </Button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="files-column-headings" aria-hidden="true">
              <span>Name</span>
              <span>Type</span>
              <span>Size</span>
              <span>Uploaded</span>
              <span>Actions</span>
            </div>
            <ul className="files-rows">
              {props.visibleFolders.map((folder) => (
                <FolderRow
                  key={folder._id}
                  folder={folder}
                  folders={folders}
                  showLocation={props.searching}
                  onOpen={clearSearch}
                  onRename={() => openDialog({ kind: 'rename-folder', folder })}
                  onDelete={() => openDialog({ kind: 'delete-folder', folder })}
                />
              ))}
              {props.files.map((file) => (
                <FileRow
                  key={file._id}
                  file={file}
                  folders={folders}
                  showLocation={props.searching}
                  downloadingId={props.downloadingId}
                  onOpenLocation={clearSearch}
                  onCopyLink={() => props.onCopyLink(file)}
                  onDownload={() => props.onDownload(file)}
                  onMove={() => openDialog({ kind: 'move-file', file })}
                  onRename={() => openDialog({ kind: 'rename-file', file })}
                  onDelete={() => openDialog({ kind: 'delete-file', file })}
                />
              ))}
            </ul>
            {props.files.length === 0 && hasFilters && (
              <p className="files-no-matches">No matching files.</p>
            )}
          </>
        )}
        {(props.status === 'CanLoadMore' || props.status === 'LoadingMore') && (
          <div className="files-load-more">
            <Button
              variant="outline"
              disabled={props.status === 'LoadingMore'}
              onClick={props.onLoadMore}
            >
              {props.status === 'LoadingMore'
                ? 'Loading...'
                : 'Load more files'}
            </Button>
          </div>
        )}
        <footer className="files-library-footer">
          <HugeiconsIcon icon={LinkSquare02Icon} size={15} />
          <span>Anyone with a shared link can open the file.</span>
        </footer>
      </section>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button size="lg" />}
          className="files-add-button"
          disabled={newFolderDisabled}
        >
          <HugeiconsIcon icon={Add01Icon} className="size-5" strokeWidth={2} />
          Add
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-72" sideOffset={10}>
          <DropdownMenuItem
            className="py-2"
            disabled={uploadDisabled}
            onClick={chooseFiles}
          >
            <HugeiconsIcon icon={Upload04Icon} size={20} />
            <span>
              {props.uploading ? 'Uploading files...' : 'Upload files'}
              <small className="block text-xs font-normal text-muted-foreground">
                {UPLOAD_HINT}
              </small>
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={createFolder}>
            <HugeiconsIcon icon={FolderAddIcon} size={20} />
            New folder
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Pinned to the screen so feedback shows wherever the row was tapped */}
      <div className="files-messages">
        <div className="files-notice" role="status">
          {props.notice}
        </div>
        {props.error && (
          <div className="files-error" role="alert">
            <span>{props.error}</span>
            <Button variant="ghost" size="sm" onClick={props.onDismissError}>
              Dismiss
            </Button>
          </div>
        )}
      </div>

      <LibraryDialog
        open={dialog.open}
        action={dialog.action}
        folders={folders}
        handlers={props}
        onClose={() => setDialog((current) => ({ ...current, open: false }))}
      />
    </main>
  )
}

// Explains why the list is empty and what to do next
function getEmptyCopy(hasFilters: boolean, folder: Folder | null) {
  if (hasFilters) {
    return {
      title: 'Nothing matches',
      body: 'Try another name or file type.',
    }
  }
  if (folder) {
    return {
      title: 'This folder is empty',
      body: 'Upload files here, or move existing files into this folder.',
    }
  }
  return {
    title: 'Your file library starts here',
    body: 'Upload your first image or document to get a shareable link.',
  }
}
