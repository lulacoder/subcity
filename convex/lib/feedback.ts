export const MAX_FEEDBACK_NAME_LENGTH = 80
export const MAX_FEEDBACK_MESSAGE_LENGTH = 1_000

// Caps how many entries the landing page can load in one live query
export const MAX_PUBLIC_FEEDBACK = 60

export const feedbackReactions = [
  { value: 'like', emoji: '👍' },
  { value: 'love', emoji: '❤️' },
  { value: 'happy', emoji: '😊' },
  { value: 'amazed', emoji: '😍' },
  { value: 'dislike', emoji: '👎' },
] as const

export type FeedbackReaction = (typeof feedbackReactions)[number]['value']
