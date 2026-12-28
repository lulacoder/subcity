import { createFileRoute, Navigate } from '@tanstack/react-router'
import { useConvexAuth, useMutation, usePaginatedQuery } from 'convex/react'
import { useState } from 'react'

import { api } from '../../convex/_generated/api'
import type { Doc } from '../../convex/_generated/dataModel'
import { feedbackReactions } from '../../convex/lib/feedback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { authClient } from '@/lib/auth-client'
import '@/admin-feedback.css'

export const Route = createFileRoute('/admin/feedback')({
  component: FeedbackModerationPage,
  errorComponent: FeedbackModerationError,
})

const dateFormat = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

// Lets only signed-in admins reach the moderation list
function FeedbackModerationPage() {
  const session = authClient.useSession()
  const { isLoading, isAuthenticated } = useConvexAuth()

  if (session.isPending) return <FeedbackSkeleton />
  if (!session.data?.user) return <Navigate to="/admin/login" />
  const role = 'role' in session.data.user ? session.data.user.role : undefined
  if (role !== 'admin') {
    return (
      <main className="admin-feedback-page">
        <h1 className="text-xl font-semibold">Admin access required</h1>
        <p className="mt-2 text-muted-foreground">
          This account cannot manage feedback.
        </p>
      </main>
    )
  }
  if (isLoading) return <FeedbackSkeleton />
  if (!isAuthenticated) {
    return (
      <main className="admin-feedback-page">
        <p role="alert">
          Your session could not be verified. Please sign in again.
        </p>
      </main>
    )
  }
  // Remount after an account change so one admin's list never outlives them
  return <FeedbackModeration key={session.data.user.id} />
}

// Lists all feedback and lets admins hide, show or delete each entry
function FeedbackModeration() {
  const { results, status, loadMore } = usePaginatedQuery(
    api.feedback.listAdmin,
    {},
    { initialNumItems: 20 },
  )
  const setHidden = useMutation(api.feedback.setHidden)
  const removeFeedback = useMutation(api.feedback.remove)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<Doc<'feedback'> | null>(null)

  // Runs one moderation change at a time and reports whether it worked
  async function run(action: () => Promise<unknown>) {
    if (busy) return false
    setBusy(true)
    setError('')
    try {
      await action()
      return true
    } catch {
      setError('Could not complete this action. Please retry.')
      return false
    } finally {
      setBusy(false)
    }
  }

  // Permanently deletes the entry the admin confirmed in the dialog
  async function confirmDelete() {
    if (!deleting) return
    const feedbackId = deleting._id
    if (await run(() => removeFeedback({ feedbackId }))) setDeleting(null)
  }

  return (
    <main className="admin-feedback-page">
      <header className="admin-feedback-header">
        <h1>Feedback</h1>
        <p>
          Visitor feedback appears on the landing page right away. Hide or
          delete anything that should not be public.
        </p>
      </header>

      {error && !deleting && (
        <div className="admin-feedback-error" role="alert">
          {error}
        </div>
      )}

      {status === 'LoadingFirstPage' ? (
        <div className="grid gap-3" aria-label="Loading feedback" aria-busy>
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
      ) : results.length === 0 ? (
        <div className="admin-feedback-empty">
          <h2>No feedback yet</h2>
          <p>Entries appear here as soon as visitors send them.</p>
        </div>
      ) : (
        <ul className="admin-feedback-list">
          {results.map((item) => (
            <FeedbackRow
              key={item._id}
              item={item}
              busy={busy}
              onToggle={() =>
                void run(() =>
                  setHidden({ feedbackId: item._id, hidden: !item.hidden }),
                )
              }
              onDelete={() => {
                setError('')
                setDeleting(item)
              }}
            />
          ))}
        </ul>
      )}

      {(status === 'CanLoadMore' || status === 'LoadingMore') && (
        <div className="admin-feedback-more">
          <Button
            variant="outline"
            disabled={status === 'LoadingMore'}
            onClick={() => loadMore(20)}
          >
            {status === 'LoadingMore' ? 'Loading...' : 'Load more feedback'}
          </Button>
        </div>
      )}

      {/* The dialog stays open while a delete is running */}
      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setDeleting(null)
        }}
      >
        <DialogContent showCloseButton={!busy}>
          <DialogHeader>
            <DialogTitle>Delete feedback?</DialogTitle>
            <DialogDescription className="break-words">
              The feedback from "{deleting?.name ?? ''}" will be permanently
              deleted. Hide it instead if you may need it later.
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setDeleting(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => void confirmDelete()}
            >
              {busy ? 'Deleting...' : 'Delete feedback'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}

// Shows one feedback entry with its moderation actions
function FeedbackRow({
  item,
  busy,
  onToggle,
  onDelete,
}: {
  item: Doc<'feedback'>
  busy: boolean
  onToggle: () => void
  onDelete: () => void
}) {
  const reaction = feedbackReactions.find(
    ({ value }) => value === item.reaction,
  )

  return (
    <li className="admin-feedback-row" data-hidden={item.hidden}>
      <div>
        <div className="admin-feedback-meta">
          <strong>{item.name}</strong>
          <span>{item.rating} out of 5</span>
          {reaction && (
            <span role="img" aria-label={reaction.value}>
              {reaction.emoji}
            </span>
          )}
          <time dateTime={new Date(item._creationTime).toISOString()}>
            {dateFormat.format(item._creationTime)}
          </time>
          {item.hidden && <Badge variant="secondary">Hidden</Badge>}
        </div>
        <p>{item.message}</p>
      </div>
      <div className="admin-feedback-actions">
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          aria-label={`${item.hidden ? 'Show' : 'Hide'} feedback from ${item.name}`}
          onClick={onToggle}
        >
          {item.hidden ? 'Show' : 'Hide'}
        </Button>
        <Button
          variant="destructive"
          size="sm"
          disabled={busy}
          aria-label={`Delete feedback from ${item.name}`}
          onClick={onDelete}
        >
          Delete
        </Button>
      </div>
    </li>
  )
}

// Replaces the page when the feedback list itself cannot load
function FeedbackModerationError({ reset }: { reset: () => void }) {
  return (
    <main className="admin-feedback-page">
      <div className="admin-feedback-error" role="alert">
        Feedback could not be loaded. Please try again.
      </div>
      <Button variant="outline" onClick={reset}>
        Try again
      </Button>
    </main>
  )
}

// Holds the page layout while the session is being checked
function FeedbackSkeleton() {
  return (
    <main
      className="admin-feedback-page"
      aria-label="Loading feedback"
      aria-busy="true"
    >
      <Skeleton className="mb-8 h-12 w-48" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </main>
  )
}
