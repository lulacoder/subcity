import {
  Copy01Icon,
  Delete02Icon,
  Download04Icon,
  Edit02Icon,
  File01Icon,
  FolderTransferIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'

import type { FileKind } from '../../../convex/lib/file_types'
import type { LibraryFile } from '@/components/admin/file-library'
import { LocationLink } from '@/components/admin/library-folders'
import { RowActions } from '@/components/admin/library-row-actions'
import { formatDate, formatSize } from '@/lib/file-format'
import type { Folder } from '@/lib/folders'

const typeLabels: Record<FileKind, string> = {
  image: 'Image',
  pdf: 'PDF',
  document: 'Word',
  spreadsheet: 'Excel',
  presentation: 'PowerPoint',
}

// Makes the whole row open the file, or download it when browsers cannot show it
function FileName({
  file,
  downloading,
  onDownload,
}: {
  file: LibraryFile
  downloading: boolean
  onDownload: () => void
}) {
  if (!file.url) return <strong>{file.name}</strong>
  if (file.kind === 'image' || file.kind === 'pdf') {
    return (
      <a
        className="files-open"
        href={file.url}
        target="_blank"
        rel="noreferrer"
        aria-label={`Open ${file.name}`}
      >
        {file.name}
      </a>
    )
  }
  return (
    <button
      type="button"
      className="files-open"
      // Unlike disabled, this keeps keyboard focus on the row while it downloads
      aria-disabled={downloading}
      onClick={onDownload}
      aria-label={`Download ${file.name}`}
      title="Download"
    >
      {file.name}
    </button>
  )
}

// Shows one file with its details and actions
export function FileRow({
  file,
  folders,
  showLocation,
  downloadingId,
  onOpenLocation,
  onCopyLink,
  onDownload,
  onMove,
  onRename,
  onDelete,
}: {
  file: LibraryFile
  folders: Folder[]
  showLocation: boolean
  // The file being downloaded, since only one can download at a time
  downloadingId: LibraryFile['_id'] | null
  onOpenLocation: () => void
  onCopyLink: () => void
  onDownload: () => void
  onMove: () => void
  onRename: () => void
  onDelete: () => void
}) {
  // The upload name only helps once the file has been renamed
  const detail = !file.url
    ? 'File is unavailable'
    : file.originalName !== file.name
      ? file.originalName
      : null

  return (
    <li className="files-row">
      <div className="files-name-cell">
        <span className="files-thumbnail" data-kind={file.kind}>
          {file.kind === 'image' && file.url ? (
            <img src={file.url} alt="" loading="lazy" width={44} height={44} />
          ) : (
            <HugeiconsIcon icon={File01Icon} size={23} />
          )}
        </span>
        <div>
          <FileName
            file={file}
            downloading={downloadingId !== null}
            onDownload={onDownload}
          />
          {downloadingId === file._id ? (
            <small role="status">Downloading...</small>
          ) : (
            detail && <small>{detail}</small>
          )}
          {showLocation && (
            <LocationLink
              folders={folders}
              folderId={file.folderId}
              onOpen={onOpenLocation}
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
      <RowActions
        itemName={file.name}
        actions={[
          {
            label: 'Copy link',
            icon: Copy01Icon,
            onSelect: onCopyLink,
            disabled: !file.url,
            showLabel: true,
          },
          {
            label: 'Download',
            icon: Download04Icon,
            onSelect: onDownload,
            disabled: !file.url || downloadingId !== null,
          },
          {
            label: 'Move to folder',
            icon: FolderTransferIcon,
            onSelect: onMove,
          },
          { label: 'Rename', icon: Edit02Icon, onSelect: onRename },
          {
            label: 'Delete',
            icon: Delete02Icon,
            onSelect: onDelete,
            destructive: true,
          },
        ]}
      />
    </li>
  )
}
