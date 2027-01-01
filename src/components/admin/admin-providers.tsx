import { ConvexBetterAuthProvider } from '@convex-dev/better-auth/react'
import { ConvexQueryClient } from '@convex-dev/react-query'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ConvexReactClient } from 'convex/react'
import type { ComponentProps, ReactNode } from 'react'

import { authClient } from '@/lib/auth-client'

const convexUrl = import.meta.env.VITE_CONVEX_URL
if (!convexUrl) throw new Error('VITE_CONVEX_URL is not set.')

const convexClient = new ConvexReactClient(convexUrl, { expectAuth: true })
const convexQueryClient = new ConvexQueryClient(convexClient)
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryKeyHashFn: convexQueryClient.hashFn(),
      queryFn: convexQueryClient.queryFn(),
    },
  },
})
convexQueryClient.connect(queryClient)

const providerAuthClient = authClient as unknown as ComponentProps<
  typeof ConvexBetterAuthProvider
>['authClient']

// Gives the admin pages their signed-in backend connection
export function AdminProviders({ children }: { children: ReactNode }) {
  return (
    <ConvexBetterAuthProvider
      client={convexClient}
      authClient={providerAuthClient}
    >
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ConvexBetterAuthProvider>
  )
}
