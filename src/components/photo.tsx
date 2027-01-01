import type { ComponentProps } from 'react'

// Shows a WebP photo, or its smaller AVIF copy in browsers that support it
// Every WebP passed here needs an AVIF file with the same name next to it
export function Photo({
  src,
  ...props
}: ComponentProps<'img'> & { src: `${string}.webp` }) {
  return (
    <picture className="contents">
      <source type="image/avif" srcSet={src.replace(/\.webp$/, '.avif')} />
      <img loading="lazy" decoding="async" {...props} src={src} />
    </picture>
  )
}
