import { File01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useState } from 'react'

import type { LibraryFile } from '@/components/admin/file-library'

// Shows a small preview for images and an icon for everything else
export function FileThumbnail({
  file,
  onMissingThumbnail,
}: {
  file: LibraryFile
  // Receives the loaded original of an image that has no thumbnail yet
  onMissingThumbnail: (file: LibraryFile, image: HTMLImageElement) => void
}) {
  // Browsers only let a page read images that were loaded with CORS
  const [readable, setReadable] = useState(true)

  return (
    <span className="files-thumbnail" data-kind={file.kind}>
      {file.kind === 'image' && file.thumbnailUrl ? (
        <img
          key="thumbnail"
          src={file.thumbnailUrl}
          alt=""
          loading="lazy"
          width={44}
          height={44}
        />
      ) : file.kind === 'image' && file.url ? (
        <img
          key={readable ? 'readable' : 'plain'}
          crossOrigin={readable ? 'anonymous' : undefined}
          src={file.url}
          alt=""
          loading="lazy"
          width={44}
          height={44}
          onLoad={(event) => {
            if (readable) onMissingThumbnail(file, event.currentTarget)
          }}
          // A copy cached without CORS fails here but still displays normally
          onError={() => setReadable(false)}
        />
      ) : (
        <HugeiconsIcon icon={File01Icon} size={23} />
      )}
    </span>
  )
}
