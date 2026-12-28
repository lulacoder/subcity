import { ConvexReactClient } from 'convex/react'

const convexUrl = import.meta.env.VITE_CONVEX_URL
if (!convexUrl) throw new Error('VITE_CONVEX_URL is not set.')

// The main client waits for a sign-in before it sends anything, so visitors
// who never sign in need this separate client for live public data
export const publicConvexClient = new ConvexReactClient(convexUrl)
