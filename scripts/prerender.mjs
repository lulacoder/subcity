// Runs after `vite build` and writes two pages into the output folder:
//   index.html  the home page with its content already in the HTML
//   app.html    an empty shell for every other address, such as /admin
import { readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'

const root = path.resolve(import.meta.dirname, '..')
const dist = path.join(root, 'dist')
const serverDir = path.join(root, 'node_modules/.cache/prerender')
const manifestPath = path.join(dist, '.vite/manifest.json')
const HOME_ROUTE = 'src/routes/index.tsx?tsr-split=component'
// The fonts and the background that the top of the page shows first
const FONTS = [
  'noto-serif-ethiopic-site.woff2',
  'figtree-latin-wght-normal.woff2',
]
const HERO_IMAGE = '/images/rebika/brand-pattern.webp'
const EMPTY_ROOT = '<div id="app"></div>'

// Builds the home page for Node and returns its HTML
async function renderHome() {
  await build({
    root,
    logLevel: 'warn',
    build: {
      ssr: 'src/prerender.tsx',
      outDir: serverDir,
      emptyOutDir: true,
      copyPublicDir: false,
      manifest: false,
    },
    // Bundling the packages lets Node run them from the cache folder
    ssr: { noExternal: true },
  })
  const entry = pathToFileURL(path.join(serverDir, 'prerender.js')).href
  const page = await import(entry)
  return page.renderHome()
}

// Finds the published name of a font, wherever pnpm keeps its package
function findFont(manifest, name) {
  const entry = Object.values(manifest).find(
    (chunk) => chunk.src && path.basename(chunk.src) === name,
  )
  if (!entry) throw new Error(`"${name}" is missing from the build manifest.`)
  return entry.file
}

// Lists the scripts and styles the home page needs beyond the shared entry
function collectFiles(manifest) {
  const scripts = new Set()
  const styles = new Set()
  const visited = new Set()

  function visit(key) {
    if (visited.has(key)) return
    visited.add(key)
    const chunk = manifest[key]
    if (!chunk) throw new Error(`"${key}" is missing from the build manifest.`)
    scripts.add(chunk.file)
    for (const file of chunk.css ?? []) styles.add(file)
    for (const imported of chunk.imports ?? []) visit(imported)
  }

  visit(HOME_ROUTE)
  return { scripts: [...scripts], styles: [...styles] }
}

const shell = await readFile(path.join(dist, 'index.html'), 'utf8')
if (!shell.includes(EMPTY_ROOT)) {
  throw new Error('dist/index.html has no empty #app element to fill.')
}
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
const { scripts, styles } = collectFiles(manifest)
const html = await renderHome()
if (!html.includes('<h1')) {
  throw new Error('The prerendered home page has no heading.')
}

// Naming these files up front saves a round trip after the main script runs
const tags = [
  `<link rel="preload" as="image" type="image/webp" fetchpriority="high" href="${HERO_IMAGE}">`,
  ...FONTS.map(
    (font) =>
      `<link rel="preload" as="font" type="font/woff2" crossorigin href="/${findFont(manifest, font)}">`,
  ),
  ...styles.map(
    (file) => `<link rel="stylesheet" crossorigin href="/${file}">`,
  ),
  ...scripts.map(
    (file) => `<link rel="modulepreload" crossorigin href="/${file}">`,
  ),
].filter((tag) => !shell.includes(tag))

// Functions keep "$" in the page text from being read as a replacement pattern
const home = shell
  .replace('</head>', () => `${tags.join('\n    ')}\n  </head>`)
  .replace(EMPTY_ROOT, () => `<div id="app">${html}</div>`)

await writeFile(path.join(dist, 'app.html'), shell)
await writeFile(path.join(dist, 'index.html'), home)
// The manifest only serves this script, so it is not published
await rm(path.dirname(manifestPath), { recursive: true })
await rm(serverDir, { recursive: true })
console.log(`Prerendered the home page (${Math.round(home.length / 1024)} KB).`)
