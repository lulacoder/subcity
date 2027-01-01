import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'

import type { getRouter } from './router'

// Only public pages use this client, since admin pages bring their own
const queryClient = new QueryClient()

// Renders the same tree in the browser and in the prerender step
export function App({ router }: { router: ReturnType<typeof getRouter> }) {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}
