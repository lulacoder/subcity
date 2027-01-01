// @vitest-environment node
/// <reference types="node" />
import { existsSync, globSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

import { PROSPERITY_PARTY_LOGO_URL } from '../lib/brand'

test('every landing photo has the AVIF copy that Photo asks for', () => {
  const source = globSync('src/**/*.{ts,tsx}')
    .filter((file) => !file.includes('.test.'))
    .map((file) => readFileSync(file, 'utf8'))
    .join('')
  const photos = new Set(source.match(/(?<=['"])\/images\/[\w/-]+\.webp/g))
  // The logo is a plain image, so it has no AVIF copy
  photos.delete(PROSPERITY_PARTY_LOGO_URL)
  const missing = [...photos].filter(
    (photo) => !existsSync(`public${photo.replace(/\.webp$/, '.avif')}`),
  )

  expect(photos.size).toBeGreaterThan(8)
  expect(missing).toEqual([])
})
