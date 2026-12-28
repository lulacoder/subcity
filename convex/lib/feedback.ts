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

const MAX_FEEDBACK_LINES = 15

// Removes invisible direction and control characters that can disrupt a page
function stripControls(value: string) {
  return value.replace(
    // eslint-disable-next-line no-control-regex -- Control characters are exactly what this removes.
    /[\u0000-\u0009\u000b-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,
    ' ',
  )
}

// Tells whether text shows anything once spaces and invisible marks are ignored
export function hasVisibleText(value: string) {
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(value)
}

// Keeps a name on one line
export function cleanFeedbackName(value: string) {
  return stripControls(value).replace(/\s+/g, ' ').trim()
}

// Limits blank lines and total lines so one comment cannot stretch the feed
export function cleanFeedbackMessage(value: string) {
  const lines = stripControls(value.replace(/\r\n?/g, '\n'))
    .split('\n')
    .map((line) => line.trim())
  const text = lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  const kept = text.split('\n')
  if (kept.length <= MAX_FEEDBACK_LINES) return text
  // Join the overflow onto the last line instead of dropping what was written
  return [
    ...kept.slice(0, MAX_FEEDBACK_LINES - 1),
    kept
      .slice(MAX_FEEDBACK_LINES - 1)
      .filter(Boolean)
      .join(' '),
  ].join('\n')
}
