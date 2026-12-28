import { ConvexError } from 'convex/values'

import type { FeedbackReaction } from '../../convex/lib/feedback'
import type { Language } from './landing-content'

type FeedbackErrorCode =
  'INVALID_NAME' | 'INVALID_MESSAGE' | 'INVALID_RATING' | 'RATE_LIMITED'

type FeedbackCopy = {
  nav: string
  eyebrow: string
  title: string
  intro: string
  formTitle: string
  nameLabel: string
  namePlaceholder: string
  ratingLabel: string
  starLabel: (rating: number) => string
  reactionLabel: string
  optional: string
  reactions: Record<FeedbackReaction, string>
  messageLabel: string
  messagePlaceholder: string
  publicNote: string
  submit: string
  submitting: string
  success: string
  feedTitle: string
  averageLabel: (average: string) => string
  countLabel: (count: number) => string
  loading: string
  empty: string
  unavailable: string
  retry: string
  showMore: string
  loadingMore: string
  justNow: string
  minutesAgo: (count: number) => string
  hoursAgo: (count: number) => string
  daysAgo: (count: number) => string
  errors: Record<FeedbackErrorCode, string>
  genericError: string
}

export const feedbackCopy: Record<Language, FeedbackCopy> = {
  am: {
    nav: 'አስተያየት',
    eyebrow: 'የህዝብ ድምጽ',
    title: 'አስተያየትዎን ያካፍሉን',
    intro: 'ስለ ክፍለ ከተማችን ያለዎትን ሀሳብ ይንገሩን፤ ሌሎች ያሉትንም በቀጥታ ይመልከቱ።',
    formTitle: 'አስተያየት ይስጡ',
    nameLabel: 'ሙሉ ስም',
    namePlaceholder: 'ስምዎን ያስገቡ',
    ratingLabel: 'ደረጃ ይስጡ',
    starLabel: (rating) => `ከ5 ኮከብ ${rating}`,
    reactionLabel: 'ስሜትዎ',
    optional: 'አማራጭ',
    reactions: {
      like: 'ወድጄዋለሁ',
      love: 'በጣም ወድጄዋለሁ',
      happy: 'ደስተኛ ነኝ',
      amazed: 'ተደንቄያለሁ',
      dislike: 'አልወደድኩትም',
    },
    messageLabel: 'አስተያየትዎ',
    messagePlaceholder: 'አስተያየትዎን እዚህ ይጻፉ...',
    publicNote: 'ስምዎ እና አስተያየትዎ በዚህ ገጽ ላይ ለሁሉም ይታያሉ።',
    submit: 'ላክ',
    submitting: 'በመላክ ላይ...',
    success: 'እናመሰግናለን። አስተያየትዎ ታትሟል።',
    feedTitle: 'የቅርብ ጊዜ አስተያየቶች',
    averageLabel: (average) => `አማካይ ደረጃ ከ5 ${average}`,
    countLabel: (count) => `${count} አስተያየቶች`,
    loading: 'አስተያየቶችን በመጫን ላይ...',
    empty: 'እስካሁን አስተያየት የለም። የመጀመሪያው ይሁኑ።',
    unavailable: 'አስተያየቶችን አሁን ማሳየት አልተቻለም። እባክዎ ቆየት ብለው ይሞክሩ።',
    retry: 'እንደገና ይሞክሩ',
    showMore: 'ተጨማሪ አሳይ',
    loadingMore: 'በመጫን ላይ...',
    justNow: 'አሁን',
    minutesAgo: (count) => `ከ${count} ደቂቃ በፊት`,
    hoursAgo: (count) => `ከ${count} ሰዓት በፊት`,
    daysAgo: (count) => `ከ${count} ቀን በፊት`,
    errors: {
      INVALID_NAME: 'እባክዎ ትክክለኛ ስም ያስገቡ።',
      INVALID_MESSAGE: 'እባክዎ አስተያየትዎን ይጻፉ።',
      INVALID_RATING: 'እባክዎ ከ1 እስከ 5 ኮከብ ይምረጡ።',
      RATE_LIMITED: 'በአሁኑ ጊዜ ብዙ አስተያየቶች ተልከዋል። እባክዎ ቆየት ብለው ይሞክሩ።',
    },
    genericError: 'አስተያየትዎን መላክ አልተቻለም። እባክዎ እንደገና ይሞክሩ።',
  },
  om: {
    nav: 'Yaada',
    eyebrow: 'Sagalee uummataa',
    title: 'Yaada keessan nuuf qoodaa',
    intro:
      'Waa’ee kutaa magaalaa keenyaa yaada qabdan nutti himaa; kan warri biroo jedhanis kallattiin ilaalaa.',
    formTitle: 'Yaada kennaa',
    nameLabel: 'Maqaa guutuu',
    namePlaceholder: 'Maqaa keessan galchaa',
    ratingLabel: 'Sadarkaa kennaa',
    starLabel: (rating) => `Urjii 5 keessaa ${rating}`,
    reactionLabel: 'Miira keessan',
    optional: 'Filannoo',
    reactions: {
      like: 'Natti tole',
      love: 'Baay’ee natti tole',
      happy: 'Gammadeera',
      amazed: 'Ajaa’ibsiifadheera',
      dislike: 'Natti hin tolle',
    },
    messageLabel: 'Yaada keessan',
    messagePlaceholder: 'Yaada keessan asitti barreessaa...',
    publicNote:
      'Maqaan fi yaadni keessan fuula kana irratti hundaaf ni mul’ata.',
    submit: 'Ergi',
    submitting: 'Ergaa jira...',
    success: 'Galatoomaa. Yaadni keessan maxxanfameera.',
    feedTitle: 'Yaadota dhiyoo',
    averageLabel: (average) => `Giddugaleessa sadarkaa 5 keessaa ${average}`,
    countLabel: (count) => `Yaadota ${count}`,
    loading: 'Yaadota fe’aa jira...',
    empty: 'Hanga ammaatti yaadni hin jiru. Kan jalqabaa ta’aa.',
    unavailable:
      'Yaadota amma agarsiisuun hin danda’amne. Maaloo booda irra deebi’aa yaalaa.',
    retry: 'Irra deebi’ii yaali',
    showMore: 'Dabalata agarsiisi',
    loadingMore: 'Fe’aa jira...',
    justNow: 'Amma',
    minutesAgo: (count) => `Daqiiqaa ${count} dura`,
    hoursAgo: (count) => `Sa’aatii ${count} dura`,
    daysAgo: (count) => `Guyyaa ${count} dura`,
    errors: {
      INVALID_NAME: 'Maaloo maqaa sirrii galchaa.',
      INVALID_MESSAGE: 'Maaloo yaada keessan barreessaa.',
      INVALID_RATING: 'Maaloo urjii 1 hanga 5 filadhaa.',
      RATE_LIMITED:
        'Yeroo ammaa yaadni baay’een ergameera. Maaloo booda irra deebi’aa yaalaa.',
    },
    genericError:
      'Yaada keessan erguun hin danda’amne. Maaloo irra deebi’aa yaalaa.',
  },
  en: {
    nav: 'Feedback',
    eyebrow: 'Public voice',
    title: 'Share your feedback',
    intro:
      'Tell us what you think about our sub-city, and see what others are saying as it comes in.',
    formTitle: 'Leave your feedback',
    nameLabel: 'Full name',
    namePlaceholder: 'Enter your name',
    ratingLabel: 'Your rating',
    starLabel: (rating) => `${rating} out of 5 stars`,
    reactionLabel: 'How do you feel?',
    optional: 'Optional',
    reactions: {
      like: 'Like',
      love: 'Love',
      happy: 'Happy',
      amazed: 'Amazed',
      dislike: 'Dislike',
    },
    messageLabel: 'Your feedback',
    messagePlaceholder: 'Write your feedback here...',
    publicNote:
      'Your name and feedback will be visible to everyone on this page.',
    submit: 'Send feedback',
    submitting: 'Sending...',
    success: 'Thank you. Your feedback is now published.',
    feedTitle: 'Latest feedback',
    averageLabel: (average) => `Average rating ${average} out of 5`,
    countLabel: (count) => (count === 1 ? '1 response' : `${count} responses`),
    loading: 'Loading feedback...',
    empty: 'No feedback yet. Be the first to share yours.',
    unavailable: 'Feedback cannot be shown right now. Please check back later.',
    retry: 'Try again',
    showMore: 'Show more',
    loadingMore: 'Loading...',
    justNow: 'Just now',
    minutesAgo: (count) =>
      count === 1 ? '1 minute ago' : `${count} minutes ago`,
    hoursAgo: (count) => (count === 1 ? '1 hour ago' : `${count} hours ago`),
    daysAgo: (count) => (count === 1 ? '1 day ago' : `${count} days ago`),
    errors: {
      INVALID_NAME: 'Please enter a valid name.',
      INVALID_MESSAGE: 'Please write your feedback.',
      INVALID_RATING: 'Please choose from 1 to 5 stars.',
      RATE_LIMITED:
        'A lot of feedback was just sent. Please try again a little later.',
    },
    genericError: 'Your feedback could not be sent. Please try again.',
  },
}

// Browsers lack Afaan Oromoo dates, so those use a neutral numeric format
const dateFormats: Record<Language, Intl.DateTimeFormat> = {
  am: new Intl.DateTimeFormat('am', { dateStyle: 'medium' }),
  om: new Intl.DateTimeFormat('en-GB'),
  en: new Intl.DateTimeFormat('en', { dateStyle: 'medium' }),
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

// Describes how long ago feedback arrived, switching to a date after a week
export function formatFeedbackTime(
  timestamp: number,
  now: number,
  language: Language,
) {
  const copy = feedbackCopy[language]
  // Clock differences can place fresh feedback slightly in the future
  const elapsed = Math.max(0, now - timestamp)
  if (elapsed < MINUTE) return copy.justNow
  if (elapsed < HOUR) return copy.minutesAgo(Math.floor(elapsed / MINUTE))
  if (elapsed < DAY) return copy.hoursAgo(Math.floor(elapsed / HOUR))
  if (elapsed < 7 * DAY) return copy.daysAgo(Math.floor(elapsed / DAY))
  return dateFormats[language].format(timestamp)
}

// Checks whether the backend sent an error code this page can translate
function isFeedbackErrorCode(value: unknown): value is FeedbackErrorCode {
  return typeof value === 'string' && value in feedbackCopy.en.errors
}

// Turns a failed submission into a message in the visitor's language
export function feedbackErrorMessage(error: unknown, language: Language) {
  const copy = feedbackCopy[language]
  return error instanceof ConvexError && isFeedbackErrorCode(error.data)
    ? copy.errors[error.data]
    : copy.genericError
}
