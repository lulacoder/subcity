import rateLimiter from '@convex-dev/rate-limiter/convex.config'
import { defineApp } from 'convex/server'
import { v } from 'convex/values'

import betterAuth from './betterAuth/convex.config'

const app = defineApp({
  env: {
    SITE_URL: v.optional(v.string()),
    SURVEY_API_SECRET: v.optional(v.string()),
  },
})

app.use(betterAuth)
app.use(rateLimiter)

export default app
