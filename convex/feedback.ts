import { HOUR, RateLimiter } from '@convex-dev/rate-limiter'
import {
  paginationOptsValidator,
  paginationResultValidator,
} from 'convex/server'
import { ConvexError, v } from 'convex/values'

import { components } from './_generated/api'
import { env, mutation, query } from './_generated/server'
import type { MutationCtx } from './_generated/server'
import { requireAdmin } from './lib/auth'
import {
  cleanFeedbackMessage,
  cleanFeedbackName,
  hasVisibleText,
  MAX_FEEDBACK_MESSAGE_LENGTH,
  MAX_FEEDBACK_NAME_LENGTH,
  MAX_PUBLIC_FEEDBACK,
} from './lib/feedback'
import schema, { feedbackReactionValidator } from './schema'

// Mobile carriers share one address between many residents, so the network
// limit stays generous while the overall limit absorbs floods
const rateLimiter = new RateLimiter(components.rateLimiter, {
  feedbackPerNetwork: {
    kind: 'token bucket',
    rate: 20,
    period: HOUR,
    capacity: 10,
  },
  feedbackOverall: {
    kind: 'token bucket',
    rate: 300,
    period: HOUR,
    capacity: 100,
  },
})

// Turns the visitor address into a keyed hash so it is never stored
async function getNetworkKey(ctx: MutationCtx) {
  const { ip } = await ctx.meta.getRequestMetadata()
  const secret = env.SURVEY_API_SECRET
  // Requests that cannot be told apart share one bucket instead of skipping it
  if (!ip || !secret) return 'unknown'

  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(`feedback:${ip}`),
  )
  return Array.from(new Uint8Array(signature), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
}

// Adds or removes one rating from the totals behind the public average
async function adjustTotals(
  ctx: MutationCtx,
  rating: number,
  direction: 1 | -1,
) {
  const totals = await ctx.db.query('feedbackTotals').first()
  if (!totals) {
    await ctx.db.insert('feedbackTotals', {
      count: Math.max(0, direction),
      ratingSum: Math.max(0, rating * direction),
    })
    return
  }
  await ctx.db.patch('feedbackTotals', totals._id, {
    count: totals.count + direction,
    ratingSum: totals.ratingSum + rating * direction,
  })
}

// Anyone can read the newest visible feedback and the overall average
// eslint-disable-next-line @convex-dev/require-access-control -- The landing page shows visitor feedback without signing in.
export const listPublic = query({
  args: { limit: v.number() },
  returns: v.object({
    items: v.array(
      schema
        .doc('feedback')
        .pick('_id', '_creationTime', 'name', 'rating', 'reaction', 'message'),
    ),
    count: v.number(),
    average: v.union(v.number(), v.null()),
  }),
  // Clamps the page size so one visitor cannot request the whole table
  handler: async (ctx, args) => {
    const limit = Number.isFinite(args.limit)
      ? Math.min(MAX_PUBLIC_FEEDBACK, Math.max(1, Math.floor(args.limit)))
      : 1
    const items = await ctx.db
      .query('feedback')
      .withIndex('by_hidden', (q) => q.eq('hidden', false))
      .order('desc')
      .take(limit)
    const totals = await ctx.db.query('feedbackTotals').first()
    const count = totals?.count ?? 0

    return {
      items: items.map(({ hidden: _hidden, ...item }) => item),
      count,
      average: totals && count > 0 ? totals.ratingSum / count : null,
    }
  },
})

// Anyone can post feedback, which appears publicly right away
// No sign-in is needed, so the rate limits below are the only gate
export const submit = mutation({
  args: {
    name: v.string(),
    rating: v.number(),
    reaction: v.optional(feedbackReactionValidator),
    message: v.string(),
  },
  returns: v.null(),
  // Validates the entry, applies the rate limits and publishes it
  handler: async (ctx, args) => {
    const name = cleanFeedbackName(args.name)
    const message = cleanFeedbackMessage(args.message)
    if (!hasVisibleText(name) || name.length > MAX_FEEDBACK_NAME_LENGTH) {
      throw new ConvexError('INVALID_NAME')
    }
    if (
      !hasVisibleText(message) ||
      message.length > MAX_FEEDBACK_MESSAGE_LENGTH
    ) {
      throw new ConvexError('INVALID_MESSAGE')
    }
    if (!Number.isInteger(args.rating) || args.rating < 1 || args.rating > 5) {
      throw new ConvexError('INVALID_RATING')
    }

    // Block repeat posting from one network before spending the shared limit
    const network = await rateLimiter.limit(ctx, 'feedbackPerNetwork', {
      key: await getNetworkKey(ctx),
    })
    if (!network.ok) throw new ConvexError('RATE_LIMITED')
    const overall = await rateLimiter.limit(ctx, 'feedbackOverall')
    if (!overall.ok) throw new ConvexError('RATE_LIMITED')

    await ctx.db.insert('feedback', {
      name,
      rating: args.rating,
      reaction: args.reaction,
      message,
      hidden: false,
    })
    await adjustTotals(ctx, args.rating, 1)
    return null
  },
})

// Admins page through all feedback, including hidden entries
export const listAdmin = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(schema.doc('feedback')),
  // Returns the newest feedback first
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    return ctx.db.query('feedback').order('desc').paginate(args.paginationOpts)
  },
})

// Admins hide feedback from the landing page or show it again
export const setHidden = mutation({
  args: { feedbackId: v.id('feedback'), hidden: v.boolean() },
  returns: v.null(),
  // Keeps the public average in step with what visitors can see
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    const feedback = await ctx.db.get('feedback', args.feedbackId)
    if (!feedback) throw new ConvexError('Feedback not found.')
    if (feedback.hidden === args.hidden) return null

    await ctx.db.patch('feedback', feedback._id, { hidden: args.hidden })
    await adjustTotals(ctx, feedback.rating, args.hidden ? -1 : 1)
    return null
  },
})

// Admins permanently delete feedback
export const remove = mutation({
  args: { feedbackId: v.id('feedback') },
  returns: v.null(),
  // Drops visible feedback from the public average as well
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    const feedback = await ctx.db.get('feedback', args.feedbackId)
    if (!feedback) return null

    await ctx.db.delete('feedback', feedback._id)
    if (!feedback.hidden) await adjustTotals(ctx, feedback.rating, -1)
    return null
  },
})
