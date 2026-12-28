import {
  ConvexProvider,
  useMutation as useConvexMutation,
  useQueries,
} from 'convex/react'
import type { RequestForQueries } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useEffect, useMemo, useState } from 'react'

import { api } from '../../convex/_generated/api'
import {
  feedbackReactions,
  MAX_FEEDBACK_MESSAGE_LENGTH,
  MAX_FEEDBACK_NAME_LENGTH,
  MAX_PUBLIC_FEEDBACK,
} from '../../convex/lib/feedback'
import type { FeedbackReaction } from '../../convex/lib/feedback'
import {
  feedbackCopy,
  feedbackErrorMessage,
  formatFeedbackTime,
} from '@/lib/feedback-content'
import type { Language } from '@/lib/landing-content'
import { publicConvexClient } from '@/lib/public-convex'
import '@/feedback-section.css'

type PublicFeed = FunctionReturnType<typeof api.feedback.listPublic>

const FIRST_PAGE = 6
const NEXT_PAGE = 12
const RATINGS = [1, 2, 3, 4, 5]

// Draws one star that takes its colour from the surrounding text
function Star() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2.6l2.9 5.9 6.5.95-4.7 4.58 1.1 6.47L12 17.45 6.2 20.5l1.1-6.47L2.6 9.45l6.5-.95z"
        fill="currentColor"
      />
    </svg>
  )
}

// Shows a rating as five stars that screen readers announce as one image
function StarRow({ rating, label }: { rating: number; label: string }) {
  return (
    <span className="feedback-star-row" role="img" aria-label={label}>
      {RATINGS.map((value) => (
        <span key={value} data-filled={value <= Math.round(rating)}>
          <Star />
        </span>
      ))}
    </span>
  )
}

// Collects a visitor's feedback and publishes it without a sign-in
function FeedbackForm({ language }: { language: Language }) {
  const copy = feedbackCopy[language]
  const submitFeedback = useConvexMutation(api.feedback.submit)
  const [name, setName] = useState('')
  const [rating, setRating] = useState<number | null>(null)
  const [reaction, setReaction] = useState<FeedbackReaction | null>(null)
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [failure, setFailure] = useState<unknown>(null)

  // Publishes the feedback, then clears the form for the next visitor
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting || rating === null) return
    setSubmitting(true)
    setSent(false)
    setFailure(null)
    try {
      await submitFeedback({
        name,
        rating,
        reaction: reaction ?? undefined,
        message,
      })
      setName('')
      setRating(null)
      setReaction(null)
      setMessage('')
      setSent(true)
    } catch (error) {
      setFailure(error)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="feedback-form" onSubmit={(event) => void submit(event)}>
      <h3>{copy.formTitle}</h3>

      {/* Fields lock while sending, so clearing them cannot lose newer text */}
      <label className="feedback-field">
        <span>{copy.nameLabel}</span>
        <input
          type="text"
          name="name"
          autoComplete="name"
          value={name}
          placeholder={copy.namePlaceholder}
          maxLength={MAX_FEEDBACK_NAME_LENGTH}
          required
          disabled={submitting}
          onChange={(event) => setName(event.target.value)}
        />
      </label>

      <fieldset className="feedback-field" disabled={submitting}>
        <legend>{copy.ratingLabel}</legend>
        <div className="feedback-stars">
          {RATINGS.map((value) => (
            <label
              key={value}
              data-filled={rating !== null && value <= rating}
              title={copy.starLabel(value)}
            >
              <input
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                required
                aria-label={copy.starLabel(value)}
                onChange={() => setRating(value)}
              />
              <Star />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="feedback-field" disabled={submitting}>
        <legend>
          {copy.reactionLabel} <small>({copy.optional})</small>
        </legend>
        <div className="feedback-reactions">
          {feedbackReactions.map((item) => (
            <label key={item.value} title={copy.reactions[item.value]}>
              {/* Picking the chosen reaction again clears it, since it is optional */}
              <input
                type="radio"
                name="reaction"
                value={item.value}
                checked={reaction === item.value}
                aria-label={copy.reactions[item.value]}
                onChange={() => setReaction(item.value)}
                onClick={() => {
                  if (reaction === item.value) setReaction(null)
                }}
              />
              <span aria-hidden="true">{item.emoji}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="feedback-field">
        <span>{copy.messageLabel}</span>
        <textarea
          name="message"
          value={message}
          placeholder={copy.messagePlaceholder}
          maxLength={MAX_FEEDBACK_MESSAGE_LENGTH}
          rows={4}
          required
          disabled={submitting}
          onChange={(event) => setMessage(event.target.value)}
        />
      </label>

      <p className="feedback-public-note">{copy.publicNote}</p>

      {failure !== null && (
        <p className="feedback-form-error" role="alert">
          {feedbackErrorMessage(failure, language)}
        </p>
      )}
      <p className="feedback-form-success" role="status">
        {sent ? copy.success : ''}
      </p>

      <button type="submit" className="feedback-submit" disabled={submitting}>
        {submitting ? copy.submitting : copy.submit}
      </button>
    </form>
  )
}

// Subscribes to the newest feedback and keeps the last page during loads
function useFeedbackFeed(limit: number) {
  const [paused, setPaused] = useState(false)
  const queries = useMemo(
    (): RequestForQueries =>
      paused
        ? {}
        : { feed: { query: api.feedback.listPublic, args: { limit } } },
    [limit, paused],
  )
  // Errors arrive as values here, so a failing backend cannot break the page
  const results: Record<string, PublicFeed | Error | undefined> =
    useQueries(queries)
  const result = results.feed
  const [lastFeed, setLastFeed] = useState<PublicFeed | null>(null)
  const [newestAtLoad, setNewestAtLoad] = useState<number | null>(null)

  // Remember the last good page, and which entries were there from the start
  useEffect(() => {
    if (!result || result instanceof Error) return
    setLastFeed(result)
    setNewestAtLoad(
      (current) => current ?? result.items.at(0)?._creationTime ?? 0,
    )
  }, [result])

  // Dropping the subscription for a moment makes Convex run the query again
  useEffect(() => {
    if (!paused) return
    const timer = window.setTimeout(() => setPaused(false), 300)
    return () => window.clearTimeout(timer)
  }, [paused])

  const failed = result instanceof Error
  return {
    feed: result && !failed ? result : lastFeed,
    failed,
    loading: result === undefined,
    newestAtLoad,
    retry: () => setPaused(true),
  }
}

// Returns the current time and refreshes it every minute for relative dates
function useNow() {
  const [now, setNow] = useState(() => Date.now())
  // Restart from a fresh clock whenever the section mounts
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  return now
}

// Shows the average rating and the newest feedback as it arrives
function FeedbackFeed({ language }: { language: Language }) {
  const copy = feedbackCopy[language]
  const [limit, setLimit] = useState(FIRST_PAGE)
  const { feed, failed, loading, newestAtLoad, retry } = useFeedbackFeed(limit)
  const now = useNow()

  // Replaces Show more after a failure, even while older entries stay visible
  const failureNotice = failed && (
    <div className="feedback-feed-failure">
      <p className="feedback-feed-note" role="alert">
        {copy.unavailable}
      </p>
      <button type="button" className="feedback-more" onClick={retry}>
        {copy.retry}
      </button>
    </div>
  )

  if (!feed) {
    return (
      <div className="feedback-feed">
        <h3>{copy.feedTitle}</h3>
        {failureNotice || (
          <p className="feedback-feed-note" role="status">
            {copy.loading}
          </p>
        )}
      </div>
    )
  }

  const average = feed.average?.toFixed(1)
  const hasMore = feed.count > feed.items.length && limit < MAX_PUBLIC_FEEDBACK

  return (
    <div className="feedback-feed">
      <div className="feedback-feed-heading">
        <h3>{copy.feedTitle}</h3>
        {average && (
          <div className="feedback-summary">
            <strong>{average}</strong>
            <span>
              <StarRow
                rating={feed.average ?? 0}
                label={copy.averageLabel(average)}
              />
              <small>{copy.countLabel(feed.count)}</small>
            </span>
          </div>
        )}
      </div>

      {feed.items.length === 0 ? (
        <p className="feedback-feed-note">{copy.empty}</p>
      ) : (
        <ul className="feedback-list" aria-busy={loading}>
          {/* Only entries that arrive after the first load animate in */}
          {feed.items.map((item) => {
            const reaction = feedbackReactions.find(
              ({ value }) => value === item.reaction,
            )
            return (
              <li
                key={item._id}
                className="feedback-card"
                data-new={
                  newestAtLoad !== null && item._creationTime > newestAtLoad
                }
              >
                <span className="feedback-avatar" aria-hidden="true">
                  {Array.from(item.name).at(0)?.toUpperCase()}
                </span>
                <div>
                  <div className="feedback-card-heading">
                    <strong>{item.name}</strong>
                    <time dateTime={new Date(item._creationTime).toISOString()}>
                      {formatFeedbackTime(item._creationTime, now, language)}
                    </time>
                  </div>
                  <div className="feedback-card-rating">
                    <StarRow
                      rating={item.rating}
                      label={copy.starLabel(item.rating)}
                    />
                    {reaction && (
                      <span
                        role="img"
                        aria-label={copy.reactions[reaction.value]}
                      >
                        {reaction.emoji}
                      </span>
                    )}
                  </div>
                  <p>{item.message}</p>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {failureNotice}
      {hasMore && !failed && (
        <button
          type="button"
          className="feedback-more"
          disabled={loading}
          onClick={() =>
            setLimit((current) =>
              Math.min(MAX_PUBLIC_FEEDBACK, current + NEXT_PAGE),
            )
          }
        >
          {loading ? copy.loadingMore : copy.showMore}
        </button>
      )}
    </div>
  )
}

// Lets every visitor leave feedback and watch new feedback arrive live
export function FeedbackSection({ language }: { language: Language }) {
  const copy = feedbackCopy[language]

  return (
    <section
      className="civic-section feedback-section"
      id="feedback"
      lang={language}
    >
      <div className="civic-shell">
        <header className="feedback-heading">
          <p className="civic-section-kicker">{copy.eyebrow}</p>
          <h2 className="civic-section-heading">{copy.title}</h2>
          <p>{copy.intro}</p>
        </header>
        <ConvexProvider client={publicConvexClient}>
          <div className="feedback-layout">
            <FeedbackForm language={language} />
            <FeedbackFeed language={language} />
          </div>
        </ConvexProvider>
      </div>
    </section>
  )
}
