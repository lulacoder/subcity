// @vitest-environment node
/// <reference types="node" />
import { globSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const ETHIOPIC_FONT = 'noto-serif-ethiopic-site.woff2'

// Lists every code point covered by the small Ethiopic font
function getCoveredCodes() {
  const faces = readFileSync('src/fonts/site-fonts.css', 'utf8').split(
    '@font-face',
  )
  const face = faces.find((rule) => rule.includes(ETHIOPIC_FONT))
  if (!face) throw new Error(`${ETHIOPIC_FONT} is not in site-fonts.css.`)

  const covered = new Set<number>()
  for (const [range] of face.matchAll(/U\+[0-9A-F]+(-[0-9A-F]+)?/g)) {
    const bounds = range.slice(2).split('-')
    const first = parseInt(bounds[0], 16)
    const last = parseInt(bounds[bounds.length - 1], 16)
    for (let code = first; code <= last; code++) covered.add(code)
  }
  return covered
}

test('the small Ethiopic font covers all Amharic text on the site', () => {
  const source = globSync('src/**/*.{ts,tsx}')
    .filter((file) => !file.includes('.test.'))
    .map((file) => readFileSync(file, 'utf8'))
    .join('')
  const used = new Set(source.match(/\p{Script=Ethiopic}/gu))
  const covered = getCoveredCodes()
  const missing = [...used].filter(
    (character) => !covered.has(character.codePointAt(0)!),
  )

  expect(used.size).toBeGreaterThan(100)
  expect(missing, 'Run `pnpm fonts:subset` to add these').toEqual([])
})
