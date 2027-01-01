import { createMemoryHistory } from '@tanstack/react-router'
import { prerender } from 'react-dom/static'

import { App } from './app'
import { getRouter } from './router'

// Returns the home page as HTML for scripts/prerender.mjs
export async function renderHome() {
  const router = getRouter(createMemoryHistory({ initialEntries: ['/'] }))
  await router.load()
  const { prelude } = await prerender(<App router={router} />)
  return new Response(prelude).text()
}
