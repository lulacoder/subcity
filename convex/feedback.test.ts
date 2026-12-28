/// <reference types="vite/client" />
import rateLimiter from '@convex-dev/rate-limiter/test'
import { convexTest } from 'convex-test'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { z } from 'zod'

import { api, components } from './_generated/api'
import type { Id } from './_generated/dataModel'
import authSchema from './betterAuth/schema'
import {
  MAX_FEEDBACK_MESSAGE_LENGTH,
  MAX_FEEDBACK_NAME_LENGTH,
} from './lib/feedback'
import schema from './schema'

const modules = import.meta.glob([
  './**/*.ts',
  '!./betterAuth/**',
  '!./**/*.test.ts',
])
const authModules = import.meta.glob('./betterAuth/**/*.ts')
const createdRecord = z.object({ _id: z.string() })
const entry = { name: 'Abebe', rating: 4, message: 'Clear information' }
const firstPage = { paginationOpts: { cursor: null, numItems: 20 } }

// Keep stubbed environment values from leaking between tests
afterEach(() => vi.unstubAllEnvs())

// Creates a test backend with the auth and rate limiter components
function createTest() {
  const t = convexTest(schema, modules)
  t.registerComponent('betterAuth', authSchema, authModules)
  rateLimiter.register(t)
  return t
}

type TestApp = ReturnType<typeof createTest>

// Signs in a new user with the given role
async function signIn(t: TestApp, role: 'admin' | 'user') {
  const now = Date.now()
  const user = createdRecord.parse(
    await t.mutation(components.betterAuth.adapter.create, {
      input: {
        model: 'user',
        data: {
          email: `${role}@example.com`,
          name: role,
          emailVerified: true,
          role,
          createdAt: now,
          updatedAt: now,
        },
      },
    }),
  )
  const session = createdRecord.parse(
    await t.mutation(components.betterAuth.adapter.create, {
      input: {
        model: 'session',
        data: {
          userId: user._id,
          token: `${role}-session`,
          expiresAt: now + 60_000,
          createdAt: now,
          updatedAt: now,
        },
      },
    }),
  )
  return t.withIdentity({ subject: user._id, sessionId: session._id })
}

// Submits an entry and returns its ID
async function submit(t: TestApp, fields: Partial<typeof entry> = {}) {
  await t.mutation(api.feedback.submit, { ...entry, ...fields })
  // Read the newest row, since visitors never receive the ID on submit
  const newest = await t.run((ctx) =>
    ctx.db.query('feedback').order('desc').first(),
  )
  if (!newest) throw new Error('The feedback was not saved.')
  return newest._id
}

describe('visitor feedback', () => {
  // This first integration test also loads Better Auth's generated modules
  test(
    'publishes trimmed feedback to signed-out visitors, newest first',
    { timeout: 15_000 },
    async () => {
      const t = createTest()
      expect(await t.query(api.feedback.listPublic, { limit: 10 })).toEqual({
        items: [],
        count: 0,
        average: null,
      })

      await t.mutation(api.feedback.submit, {
        name: '  Abebe  ',
        rating: 5,
        reaction: 'love',
        message: '  Very helpful  ',
      })
      await submit(t, { name: 'Sara', rating: 2 })

      const feed = await t.query(api.feedback.listPublic, { limit: 10 })
      expect(feed.items.map((item) => item.name)).toEqual(['Sara', 'Abebe'])
      expect(feed.items[1]).toMatchObject({
        rating: 5,
        reaction: 'love',
        message: 'Very helpful',
      })
      expect(feed).toMatchObject({ count: 2, average: 3.5 })
      for (const item of feed.items) expect(item).not.toHaveProperty('hidden')
    },
  )

  test('limits the page size while counting all feedback', async () => {
    const t = createTest()
    for (const name of ['One', 'Two', 'Three']) await submit(t, { name })

    // Out-of-range limits fall back to the smallest page
    for (const [limit, expected] of [
      [2, 2],
      [0, 1],
      [-5, 1],
      [Number.NaN, 1],
      [10_000, 3],
    ]) {
      const feed = await t.query(api.feedback.listPublic, { limit })
      expect(feed.items).toHaveLength(expected)
      expect(feed.count).toBe(3)
    }
  })

  test('rejects invalid entries with a translatable code', async () => {
    const t = createTest()
    const cases = [
      [{ name: '   ' }, 'INVALID_NAME'],
      [{ name: 'x'.repeat(MAX_FEEDBACK_NAME_LENGTH + 1) }, 'INVALID_NAME'],
      [{ message: ' ' }, 'INVALID_MESSAGE'],
      [
        { message: 'x'.repeat(MAX_FEEDBACK_MESSAGE_LENGTH + 1) },
        'INVALID_MESSAGE',
      ],
      [{ rating: 0 }, 'INVALID_RATING'],
      [{ rating: 6 }, 'INVALID_RATING'],
      [{ rating: 3.5 }, 'INVALID_RATING'],
    ] as const

    for (const [fields, code] of cases) {
      await expect(
        t.mutation(api.feedback.submit, { ...entry, ...fields }),
      ).rejects.toMatchObject({ data: code })
    }
    expect(await t.query(api.feedback.listPublic, { limit: 10 })).toMatchObject(
      { items: [], count: 0 },
    )
  })

  test('keeps one entry from stretching or disrupting the feed', async () => {
    const t = createTest()
    // Blank lines collapse, and direction overrides disappear
    await submit(t, {
      name: 'Abebe\n\u202eKebede',
      message: `First${'\n'.repeat(300)}Second`,
    })
    // Extra lines join the last one, so nothing written is lost
    await submit(t, {
      message: Array.from({ length: 200 }, (_, i) => `${i}`).join('\n'),
    })
    const { items } = await t.query(api.feedback.listPublic, { limit: 10 })
    expect(items[1]).toMatchObject({
      name: 'Abebe Kebede',
      message: 'First\n\nSecond',
    })
    expect(items[0].message.split('\n')).toHaveLength(15)
    expect(items[0].message.endsWith(' 199')).toBe(true)

    // Zero-width characters alone are not a name or a comment
    await expect(submit(t, { message: '\u200b\u200d' })).rejects.toThrow(
      'INVALID_MESSAGE',
    )
    await expect(submit(t, { name: '\u200b' })).rejects.toThrow('INVALID_NAME')
  })

  test('limits one network without blocking another', async () => {
    vi.stubEnv('SURVEY_API_SECRET', 'test-secret')
    const t = createTest()
    const first = t.withRequestMetadata({ ip: '203.0.113.1' })
    const second = t.withRequestMetadata({ ip: '203.0.113.2' })

    // One network may post ten entries in a row before it has to wait
    for (let count = 0; count < 10; count += 1) {
      await first.mutation(api.feedback.submit, entry)
    }
    await expect(
      first.mutation(api.feedback.submit, entry),
    ).rejects.toMatchObject({ data: 'RATE_LIMITED' })
    await second.mutation(api.feedback.submit, entry)
    const feed = await t.query(api.feedback.listPublic, { limit: 20 })
    expect(feed.count).toBe(11)
  })
})

describe('feedback moderation', () => {
  test('requires an admin', async () => {
    const t = createTest()
    const feedbackId = await submit(t)
    const user = await signIn(t, 'user')

    for (const client of [t, user]) {
      await expect(
        client.query(api.feedback.listAdmin, firstPage),
      ).rejects.toThrow()
      await expect(
        client.mutation(api.feedback.setHidden, { feedbackId, hidden: true }),
      ).rejects.toThrow()
      await expect(
        client.mutation(api.feedback.remove, { feedbackId }),
      ).rejects.toThrow()
    }
    const feed = await t.query(api.feedback.listPublic, { limit: 10 })
    expect(feed.items).toHaveLength(1)
  })

  test('keeps the feed and average in step with hide, show and delete', async () => {
    const t = createTest()
    const admin = await signIn(t, 'admin')
    const good = await submit(t, { name: 'Good', rating: 5 })
    const bad = await submit(t, { name: 'Bad', rating: 1 })

    // Reads what a signed-out visitor currently sees
    async function visible() {
      const feed = await t.query(api.feedback.listPublic, { limit: 10 })
      return [feed.items.map((item) => item.name), feed.count, feed.average]
    }
    // Hides or shows an entry as the admin
    function setHidden(feedbackId: Id<'feedback'>, hidden: boolean) {
      return admin.mutation(api.feedback.setHidden, { feedbackId, hidden })
    }

    expect(await visible()).toEqual([['Bad', 'Good'], 2, 3])

    // Hiding twice must not subtract the rating twice
    await setHidden(bad, true)
    await setHidden(bad, true)
    expect(await visible()).toEqual([['Good'], 1, 5])
    const all = await admin.query(api.feedback.listAdmin, firstPage)
    expect(all.page.map((item) => [item.name, item.hidden])).toEqual([
      ['Bad', true],
      ['Good', false],
    ])

    await setHidden(bad, false)
    expect(await visible()).toEqual([['Bad', 'Good'], 2, 3])

    // Deleting a hidden entry leaves the totals alone
    await setHidden(bad, true)
    await admin.mutation(api.feedback.remove, { feedbackId: bad })
    expect(await visible()).toEqual([['Good'], 1, 5])

    // Deleting again is harmless, so a double click cannot corrupt the totals
    await admin.mutation(api.feedback.remove, { feedbackId: good })
    await admin.mutation(api.feedback.remove, { feedbackId: good })
    expect(await visible()).toEqual([[], 0, null])
  })
})
