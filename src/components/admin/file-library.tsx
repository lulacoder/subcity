import {
  Copy01Icon,
  Delete02Icon,
  Download04Icon,
  Edit02Icon,
  File01Icon,
  Folder01Icon,
  FolderAddIcon,
  FolderTransferIcon,
  LinkSquare02Icon,
  Search01Icon,
  Upload04Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import type { FunctionReturnType } from 'convex/server'
import type { PaginationStatus } from 'convex/react'

import type { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import {
  FILE_ACCEPT,
  MAX_FILE_NAME_LENGTH,
} from '../../../convex/lib/file_types'
import type { FileKind } from '../../../convex/lib/file_types'
import { LibraryDialog } from '@/components/admin/library-dialog'
import type {
  LibraryAction,
  LibraryHandlers,
} from '@/components/admin/library-dialog'
import {
  FolderBreadcrumbs,
  FolderRow,
  LocationLink,
} from '@/components/admin/library-folders'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import type { UploadItem } from '@/lib/file-upload'
import { formatDate, formatSize } from '@/lib/file-format'
import { isUploadFolderMissing } from '@/lib/folders'
import type { Folder } from '@/lib/folders'
import '@/file-library.css'

export type LibraryFile = FunctionReturnType<
  typeof api.files.list
>['page'][number]

const fileKinds: { kind: FileKind; label: string }[] = [
  { kind: 'image', label: 'Images' },
  { kind: 'pdf', label: 'PDFs' },
  { kind: 'document', label: 'Word' },
  { kind: 'spreadsheet', label: 'Excel' },
  { kind: 'presentation', label: 'PowerPoint' },
]

const typeLabels: Record<FileKind, string> = {
  image: 'Image',
  pdf: 'PDF',
  document: 'Word',
  spreadsheet: 'Excel',
  presentation: 'PowerPoint',
}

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
  onLoadMore: () => void
}

// Shows the uploads, folders and files of the admin library
export function FileLibraryView(props: FileLibraryProps) {
  const inputRef = useRef<HTMLInputElement>(null)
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
        <div>
          <p className="files-eyebrow">Admin workspace</p>
          <h1>Files</h1>
          <p>Upload images and documents, then share a link with anyone.</p>
        </div>
        <div className="files-header-actions">
          <Button
            variant="outline"
            size="lg"
            disabled={props.folderMissing || props.folders === undefined}
            onClick={() =>
              openDialog({ kind: 'create-folder', parent: props.folder })
            }
          >
            <HugeiconsIcon icon={FolderAddIcon} size={18} />
            New folder
          </Button>
          <Button
            size="lg"
            disabled={uploadDisabled}
            onClick={() => inputRef.current?.click()}
          >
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
        onClick={() => inputRef.current?.click()}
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
          <small>
            Images, PDF, Word, Excel and PowerPoint. Up to 25 MB per file.
          </small>
        </span>
      </button>

      {props.uploads.length > 0 && (
        <section className="files-upload-list" aria-label="Uploads">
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

      <div className="files-notice" role="status">
        {props.notice}
      </div>
      {props.error && (
        <div className="files-error" role="alert">
          {props.error}
        </div>
      )}

      <section className="files-library" aria-label="File library">
        {props.folder && (
          <FolderBreadcrumbs folders={folders} folder={props.folder} />
        )}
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
          <label className="files-filter">
            <span className="sr-only">Filter by file type</span>
            <select
              value={props.kind}
              onChange={(event) =>
                props.onKindChange(
                  fileKinds.find((item) => item.kind === event.target.value)
                    ?.kind ?? 'all',
                )
              }
            >
              <option value="all">All file types</option>
              {fileKinds.map((item) => (
                <option key={item.kind} value={item.kind}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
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
              <Button
                variant="outline"
                disabled={uploadDisabled}
                onClick={() => inputRef.current?.click()}
              >
                Choose files
              </Button>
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
                <li key={file._id} className="files-row">
                  <div className="files-name-cell">
                    <span className="files-thumbnail" data-kind={file.kind}>
                      {file.kind === 'image' && file.url ? (
                        <a
                          href={file.url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open ${file.name}`}
                        >
                          <img
                            src={file.url}
                            alt=""
                            loading="lazy"
                            width={44}
                            height={44}
                          />
                        </a>
                      ) : (
                        <HugeiconsIcon icon={File01Icon} size={23} />
                      )}
                    </span>
                    <div>
                      <strong>{file.name}</strong>
                      <small>
                        {file.url ? file.originalName : 'File is unavailable'}
                      </small>
                      {props.searching && (
                        <LocationLink
                          folders={folders}
                          folderId={file.folderId}
                          onOpen={clearSearch}
                        />
                      )}
                    </div>
                  </div>
                  <span className="files-type" data-kind={file.kind}>
                    {typeLabels[file.kind]}
                  </span>
                  <span className="files-size">{formatSize(file.size)}</span>
                  <span className="files-uploaded">
                    <time dateTime={new Date(file._creationTime).toISOString()}>
                      {formatDate(file._creationTime)}
                    </time>
                    <small title={file.uploadedBy}>{file.uploadedBy}</small>
                  </span>
                  <div className="files-actions">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!file.url}
                      onClick={() => props.onCopyLink(file)}
                      aria-label={`Copy link for ${file.name}`}
                    >
                      <HugeiconsIcon icon={Copy01Icon} size={15} />
                      Copy link
                    </Button>
                    {file.url &&
                      (file.kind === 'image' || file.kind === 'pdf') && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          nativeButton={false}
                          render={
                            <a
                              href={file.url}
                              target="_blank"
                              rel="noreferrer"
                            />
                          }
                          aria-label={`Open ${file.name}`}
                          title="Open file"
                        >
                          <HugeiconsIcon icon={LinkSquare02Icon} size={17} />
                        </Button>
                      )}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={!file.url || props.downloadingId !== null}
                      onClick={() => props.onDownload(file)}
                      aria-label={`Download ${file.name}`}
                      title={
                        props.downloadingId === file._id
                          ? 'Downloading...'
                          : 'Download'
                      }
                    >
                      <HugeiconsIcon icon={Download04Icon} size={17} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => openDialog({ kind: 'move-file', file })}
                      aria-label={`Move ${file.name}`}
                      title="Move to folder"
                    >
                      <HugeiconsIcon icon={FolderTransferIcon} size={17} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => openDialog({ kind: 'rename-file', file })}
                      aria-label={`Rename ${file.name}`}
                      title="Rename"
                    >
                      <HugeiconsIcon icon={Edit02Icon} size={17} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="files-delete-button"
                      onClick={() => openDialog({ kind: 'delete-file', file })}
                      aria-label={`Delete ${file.name}`}
                      title="Delete"
                    >
                      <HugeiconsIcon icon={Delete02Icon} size={17} />
                    </Button>
                  </div>
                </li>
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
