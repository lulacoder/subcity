import {
  Delete02Icon,
  Edit02Icon,
  Folder01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link } from '@tanstack/react-router'
import { Fragment } from 'react'

import type { Id } from '../../../convex/_generated/dataModel'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/file-format'
import {
  formatLocation,
  getFolderTrail,
  LIBRARY_ROOT_LABEL,
} from '@/lib/folders'
import type { Folder } from '@/lib/folders'

// Shows the path to the open folder, with a link back to each level
export function FolderBreadcrumbs({
  folders,
  folder,
}: {
  folders: Folder[]
  folder: Folder
}) {
  const trail = getFolderTrail(folders, folder._id)

  return (
    <nav className="files-breadcrumbs" aria-label="Folder path">
      <Link to="/admin/files" search={{}}>
        {LIBRARY_ROOT_LABEL}
      </Link>
      {trail.map((item) => (
        <Fragment key={item._id}>
          <span aria-hidden="true">/</span>
          {item._id === folder._id ? (
            <strong aria-current="page">{item.name}</strong>
          ) : (
            <Link to="/admin/files" search={{ folder: item._id }}>
              {item.name}
            </Link>
          )}
        </Fragment>
      ))}
    </nav>
  )
}

// Links a search result to the place it is kept
export function LocationLink({
  folders,
  folderId,
  onOpen,
}: {
  folders: Folder[]
  folderId: Id<'folders'> | undefined
  onOpen: () => void
}) {
  // A folder deleted moments ago must not produce a dead link
  const known = getFolderTrail(folders, folderId).length > 0
  return (
    <Link
      className="files-location"
      to="/admin/files"
      search={known ? { folder: folderId } : {}}
      onClick={onOpen}
    >
      In {formatLocation(folders, folderId)}
    </Link>
  )
}

// Shows one folder in the same list as the files
export function FolderRow({
  folder,
  folders,
  showLocation,
  onOpen,
  onRename,
  onDelete,
}: {
  folder: Folder
  folders: Folder[]
  showLocation: boolean
  // Runs even when the folder is already open and the URL stays the same
  onOpen: () => void
  onRename: () => void
  onDelete: () => void
}) {
  return (
    <li className="files-row" data-folder="true">
      <div className="files-name-cell">
        <span className="files-thumbnail" data-kind="folder">
          <HugeiconsIcon icon={Folder01Icon} size={23} />
        </span>
        <div>
          <Link
            className="files-folder-link"
            to="/admin/files"
            search={{ folder: folder._id }}
            onClick={onOpen}
          >
            {folder.name}
          </Link>
          {showLocation && (
            <LocationLink
              folders={folders}
              folderId={folder.parentId}
              onOpen={onOpen}
            />
          )}
        </div>
      </div>
      <span className="files-type">Folder</span>
      <span className="files-size" aria-hidden="true">
        –
      </span>
      <span className="files-uploaded">
        <time dateTime={new Date(folder._creationTime).toISOString()}>
          {formatDate(folder._creationTime)}
        </time>
        <small title={folder.createdBy}>{folder.createdBy}</small>
      </span>
      <div className="files-actions">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onRename}
          aria-label={`Rename folder ${folder.name}`}
          title="Rename"
        >
          <HugeiconsIcon icon={Edit02Icon} size={17} />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="files-delete-button"
          onClick={onDelete}
          aria-label={`Delete folder ${folder.name}`}
          title="Delete"
        >
          <HugeiconsIcon icon={Delete02Icon} size={17} />
        </Button>
      </div>
    </li>
  )
}
