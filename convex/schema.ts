import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

export const fileKindValidator = v.union(
  v.literal('image'),
  v.literal('pdf'),
  v.literal('document'),
  v.literal('spreadsheet'),
  v.literal('presentation'),
)

export const feedbackReactionValidator = v.union(
  v.literal('like'),
  v.literal('love'),
  v.literal('happy'),
  v.literal('amazed'),
  v.literal('dislike'),
)

export const socialLinksValidator = v.object({
  facebook: v.optional(v.string()),
  instagram: v.optional(v.string()),
  tiktok: v.optional(v.string()),
  youtube: v.optional(v.string()),
  x: v.optional(v.string()),
})

export const areaTypeValidator = v.union(
  v.literal('city'),
  v.literal('subcity'),
  v.literal('woreda'),
)

export const surveyStatusValidator = v.union(
  v.literal('draft'),
  v.literal('live'),
  v.literal('closed'),
)

export const surveyQuestionTypeValidator = v.union(
  v.literal('short_text'),
  v.literal('long_text'),
  v.literal('single_choice'),
  v.literal('rating'),
)

export const surveyQuestionValidator = v.object({
  id: v.string(),
  type: surveyQuestionTypeValidator,
  prompt: v.string(),
  required: v.boolean(),
  active: v.boolean(),
  displayOrder: v.number(),
  options: v.array(
    v.object({
      id: v.string(),
      label: v.string(),
    }),
  ),
})

export const surveyAnswerValidator = v.object({
  questionId: v.string(),
  value: v.union(v.string(), v.number()),
})

export default defineSchema({
  // A folder without a parent sits at the top level beside unfiled files
  folders: defineTable({
    name: v.string(),
    parentId: v.optional(v.id('folders')),
    createdBy: v.string(),
  }).index('by_parentId', ['parentId']),
  files: defineTable({
    // Files without a folder stay at the top level of the library
    folderId: v.optional(v.id('folders')),
    storageId: v.id('_storage'),
    name: v.string(),
    originalName: v.string(),
    kind: fileKindValidator,
    contentType: v.string(),
    size: v.number(),
    uploadedBy: v.string(),
    // A tiny JPEG for the library list, missing until a browser creates it
    thumbnailId: v.optional(v.id('_storage')),
  })
    .index('by_storageId', ['storageId'])
    .index('by_thumbnailId', ['thumbnailId'])
    .index('by_kind', ['kind'])
    // eslint-disable-next-line @convex-dev/no-duplicate-indexes -- Folder listings need newest-first order, which the kind index cannot give.
    .index('by_folderId', ['folderId'])
    .index('by_folderId_and_kind', ['folderId', 'kind'])
    .searchIndex('search_name', {
      searchField: 'name',
      filterFields: ['kind'],
    }),
  feedback: defineTable({
    name: v.string(),
    rating: v.number(),
    reaction: v.optional(feedbackReactionValidator),
    message: v.string(),
    hidden: v.boolean(),
  }).index('by_hidden', ['hidden']),
  // A single row keeps the public average readable without scanning feedback
  feedbackTotals: defineTable({
    count: v.number(),
    ratingSum: v.number(),
  }),
  areas: defineTable({
    type: areaTypeValidator,
    name: v.string(),
    parentId: v.optional(v.id('areas')),
    woredaNumber: v.optional(v.number()),
    displayOrder: v.number(),
    active: v.boolean(),
    links: socialLinksValidator,
    updatedAt: v.number(),
    updatedBy: v.string(),
  })
    .index('by_active_and_type_and_displayOrder', ['active', 'type', 'displayOrder'])
    .index('by_type_and_displayOrder', ['type', 'displayOrder'])
    .index('by_parentId_and_displayOrder', ['parentId', 'displayOrder'])
    .index('by_type_and_woredaNumber', ['type', 'woredaNumber']),
  surveys: defineTable({
    title: v.string(),
    description: v.optional(v.string()),
    slug: v.string(),
    status: surveyStatusValidator,
    featured: v.boolean(),
    questions: v.array(surveyQuestionValidator),
    responseCount: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
    updatedBy: v.string(),
  })
    .index('by_slug', ['slug'])
    .index('by_featured', ['featured'])
    .index('by_status', ['status']),
  surveyResponses: defineTable({
    surveyId: v.id('surveys'),
    answers: v.array(surveyAnswerValidator),
    submittedAt: v.number(),
  }).index('by_surveyId', ['surveyId']),
  surveyIpLimits: defineTable({
    surveyId: v.id('surveys'),
    ipHash: v.string(),
    submissionCount: v.number(),
    updatedAt: v.number(),
  }).index('by_surveyId_and_ipHash', ['surveyId', 'ipHash']),
  surveyAnswerStats: defineTable({
    surveyId: v.id('surveys'),
    questionId: v.string(),
    valueKey: v.string(),
    count: v.number(),
  }).index('by_surveyId_and_questionId_and_valueKey', [
    'surveyId',
    'questionId',
    'valueKey',
  ]),
})
