export const MAX_FOLDER_NAME_LENGTH = 80

// Keeps the whole folder tree small enough to load and browse in one query
export const MAX_FOLDERS = 500

// Explains why a folder name is not allowed, or returns null when it is fine
export function getFolderNameError(value: string): string | null {
  const name = value.trim()
  if (!name || name.length > MAX_FOLDER_NAME_LENGTH) {
    return `Folder names must be between 1 and ${MAX_FOLDER_NAME_LENGTH} characters.`
  }
  for (const character of name) {
    const code = character.charCodeAt(0)
    if (character === '/' || character === '\\' || code < 32 || code === 127) {
      return 'Folder names cannot include path separators or control characters.'
    }
  }
  return null
}
