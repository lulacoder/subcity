import { Outlet, createRootRoute, useLocation } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'

import '../styles.css'

// Visitors never sign in, so only admin pages download the sign-in code
const AdminProviders = lazy(() =>
  import('@/components/admin/admin-providers').then((module) => ({
    default: module.AdminProviders,
  })),
)

export const Route = createRootRoute({
  component: RootComponent,
})

// Keeps one sign-in connection alive across the login page and the admin area
function RootComponent() {
  const isAdmin = useLocation({
    select: ({ pathname }) => /^\/admin(\/|$)/.test(pathname),
  })
  if (!isAdmin) return <Outlet />

  return (
    <Suspense fallback={null}>
      <AdminProviders>
        <Outlet />
      </AdminProviders>
    </Suspense>
  )
}
