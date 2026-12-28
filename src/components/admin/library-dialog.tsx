import { useId, useState } from 'react'

import type { Id } from '../../../convex/_generated/dataModel'
import { MAX_FILE_NAME_LENGTH } from '../../../convex/lib/file_types'
import { MAX_FOLDER_NAME_LENGTH } from '../../../convex/lib/folders'
import type { LibraryFile } from '@/components/admin/file-library'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { fileErrorMessage } from '@/lib/file-upload'
import { getFolderOptions, LIBRARY_ROOT_LABEL } from '@/lib/folders'
import type { Folder } from '@/lib/folders'

export type LibraryAction =
  | { kind: 'rename-file' | 'delete-file' | 'move-file'; file: LibraryFile }
  | { kind: 'create-folder'; parent: Folder | null }
  | { kind: 'rename-folder' | 'delete-folder'; folder: Folder }

export type LibraryHandlers = {
  onRename: (file: LibraryFile, name: string) => Promise<void>
  onDelete: (file: LibraryFile) => Promise<void>
  onMove: (file: LibraryFile, folderId: Id<'folders'> | null) => Promise<void>
  onCreateFolder: (name: string, parent: Folder | null) => Promise<void>
  onRenameFolder: (folder: Folder, name: string) => Promise<void>
  onDeleteFolder: (folder: Folder) => Promise<void>
}

// Returns the wording for each action the dialog can confirm
function getDialogCopy(action: LibraryAction) {
  switch (action.kind) {
    case 'rename-file':
      return {
        title: 'Rename file',
        description:
          'Choose a name that is easy to find. The shared link will stay the same.',
        submit: 'Save name',
      }
    case 'delete-file':
      return {
        title: 'Delete file?',
        description: `"${action.file.name}" will be permanently deleted. Its shared link will stop working.`,
        submit: 'Delete file',
      }
    case 'move-file':
      return {
        title: 'Move file',
        description: `Choose where to keep "${action.file.name}". The shared link will stay the same.`,
        submit: 'Move here',
      }
    case 'create-folder':
      return {
        title: 'New folder',
        description: action.parent
          ? `The folder will be created inside "${action.parent.name}".`
          : 'The folder will sit beside your other files.',
        submit: 'Create folder',
      }
    case 'rename-folder':
      return {
        title: 'Rename folder',
        description: 'The files inside and their shared links stay the same.',
        submit: 'Save name',
      }
    case 'delete-folder':
      return {
        title: 'Delete folder?',
        description: `"${action.folder.name}" will be deleted. Only empty folders can be deleted.`,
        submit: 'Delete folder',
      }
  }
}

// Returns the name the text field starts with
function getInitialName(action: LibraryAction) {
  if (action.kind === 'rename-file') return action.file.name
  if (action.kind === 'rename-folder') return action.folder.name
  return ''
}

// Collects the details for one library action and runs it
function LibraryActionForm({
  action,
  folders,
  handlers,
  saving,
  onSavingChange,
  onClose,
}: {
  action: LibraryAction
  folders: Folder[]
  handlers: LibraryHandlers
  saving: boolean
  onSavingChange: (saving: boolean) => void
  onClose: () => void
}) {
  const [name, setName] = useState(() => getInitialName(action))
  const [destination, setDestination] = useState<
    Id<'folders'> | null | undefined
  >(undefined)
  const [error, setError] = useState('')
  const destinationName = useId()
  const copy = getDialogCopy(action)
  const destructive =
    action.kind === 'delete-file' || action.kind === 'delete-folder'
  const needsName =
    action.kind === 'rename-file' ||
    action.kind === 'rename-folder' ||
    action.kind === 'create-folder'
  const incomplete =
    (needsName && !name.trim()) ||
    (action.kind === 'move-file' && destination === undefined)

  // Runs the handler that matches the open action
  async function runAction() {
    switch (action.kind) {
      case 'rename-file':
        return handlers.onRename(action.file, name.trim())
      case 'delete-file':
        return handlers.onDelete(action.file)
      case 'move-file':
        if (destination === undefined) return
        return handlers.onMove(action.file, destination)
      case 'create-folder':
        return handlers.onCreateFolder(name.trim(), action.parent)
      case 'rename-folder':
        return handlers.onRenameFolder(action.folder, name.trim())
      case 'delete-folder':
        return handlers.onDeleteFolder(action.folder)
    }
  }

  // Closes on success and keeps the dialog open with the reason on failure
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || incomplete) return
    setError('')
    onSavingChange(true)
    try {
      await runAction()
      onClose()
    } catch (submitError) {
      setError(
        fileErrorMessage(
          submitError,
          'Could not complete this action. Please retry.',
        ),
      )
    } finally {
      onSavingChange(false)
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="grid min-w-0 gap-6"
    >
      <DialogHeader>
        <DialogTitle>{copy.title}</DialogTitle>
        <DialogDescription className="break-words">
          {copy.description}
        </DialogDescription>
      </DialogHeader>

      {needsName && (
        <label className="grid gap-2 text-sm font-medium">
          {action.kind === 'rename-file' ? 'File name' : 'Folder name'}
          <Input
            autoFocus
            value={name}
            maxLength={
              action.kind === 'rename-file'
                ? MAX_FILE_NAME_LENGTH
                : MAX_FOLDER_NAME_LENGTH
            }
            required
            disabled={saving}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
      )}

      {action.kind === 'move-file' && (
        <fieldset className="files-destinations" disabled={saving}>
          <legend className="sr-only">Destination</legend>
          {[
            { id: null, path: `${LIBRARY_ROOT_LABEL} (top level)` },
            ...getFolderOptions(folders),
          ].map((option) => {
            const current = (action.file.folderId ?? null) === option.id
            return (
              <label key={option.id ?? 'root'} data-disabled={current}>
                <input
                  type="radio"
                  name={destinationName}
                  disabled={current}
                  checked={destination === option.id}
                  onChange={() => setDestination(option.id)}
                />
                <span>{option.path}</span>
                {current && <small>Current location</small>}
              </label>
            )
          })}
          {folders.length === 0 && (
            <p>Create a folder first, then move files into it.</p>
          )}
        </fieldset>
      )}

      {error && (
        <p role="alert" className="files-dialog-error">
          {error}
        </p>
      )}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant={destructive ? 'destructive' : 'default'}
          disabled={saving || incomplete}
        >
          {saving ? 'Saving...' : copy.submit}
        </Button>
      </DialogFooter>
    </form>
  )
}

// Shows the dialog for creating, renaming, moving or deleting library items
export function LibraryDialog({
  open,
  action,
  folders,
  handlers,
  onClose,
}: {
  open: boolean
  action: LibraryAction | null
  folders: Folder[]
  handlers: LibraryHandlers
  onClose: () => void
}) {
  const [saving, setSaving] = useState(false)

  return (
    <Dialog
      open={open}
      // Keep the dialog open while a change is being saved
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !saving) onClose()
      }}
    >
      <DialogContent showCloseButton={!saving}>
        {action && (
          <LibraryActionForm
            action={action}
            folders={folders}
            handlers={handlers}
            saving={saving}
            onSavingChange={setSaving}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
