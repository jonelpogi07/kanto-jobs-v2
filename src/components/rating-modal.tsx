import { useState } from 'react'
import { toast } from 'sonner'
import { Loader2, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { StarInput, Stars } from '@/components/rating'
import { UserAvatar } from '@/components/user-avatar'
import { useRefreshAll } from '@/hooks/use-api'
import { api } from '@/services/api'
import type { JobPostDTO, UserSummaryDTO, ReviewDTO } from '@/types'

export function RatingModal({
  job,
  counterparty,        // the person being rated (gigster for client, client for gigster)
  open,
  onOpenChange,
  myReview,            // the review the current user already wrote for this job (if any)
  hasRatedByMe,        // whether current user has already rated the counterparty
}: {
  job: JobPostDTO
  counterparty: UserSummaryDTO
  open: boolean
  onOpenChange: (open: boolean) => void
  myReview?: ReviewDTO | null
  hasRatedByMe: boolean
}) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const refreshAll = useRefreshAll()

  // If already rated, pre-fill the rating
  if (hasRatedByMe && rating === 0 && myReview) {
    setRating(myReview.rating)
    setComment(myReview.comment || '')
  }

  async function submit() {
    if (rating === 0) return
    setSubmitting(true)
    try {
      // Complete the job if not already completed
      let completed = job.status === 'COMPLETED'
      try {
        await api.jobs.complete(job.id)
        completed = true
      } catch {
        // Ignore - the rate endpoint will validate completion status
      }

      // The backend works out who gets rated from the job itself.
      try {
        await api.jobs.review(job.id, { rating, comment })
      } catch (e) {
        toast.error(completed ? "Gig completed, but your rating didn't save" : 'Could not submit rating', {
          description: e instanceof Error ? e.message : 'Please try again in a moment.',
        })
        await refreshAll()
        return
      }
      setSubmitted(true)
      toast.success('Gig completed', {
        description: `Thanks for rating ${counterparty.fullName.split(' ')[0]}.`,
      })
      onOpenChange(false)
      await refreshAll()
    } finally {
      setSubmitting(false)
    }
  }

  const ratingLabel = hasRatedByMe
    ? `You rated ${counterparty.fullName.split(' ')[0]}`
    : `How was ${counterparty.fullName}?`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{hasRatedByMe ? 'Edit Rating' : 'Mark Completed & Rate'}</DialogTitle>
          <DialogDescription className="text-pretty">{job.title}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-2 py-2">
          <UserAvatar user={counterparty} className="size-14 text-lg" />
          <p className="font-semibold">{ratingLabel}</p>
          {hasRatedByMe && submitted ? (
            <div className="flex items-center gap-2 text-sm text-success-ink">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              Rated <Stars value={rating} />
            </div>
          ) : (
            <StarInput value={rating} onChange={setRating} />
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="rating-comment">Review (optional)</Label>
          <Textarea
            id="rating-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="On time, maayos ang trabaho, would hire again..."
            rows={3}
          />
        </div>

        {hasRatedByMe && myReview && (
          <div className="rounded-lg bg-muted/50 p-3 text-sm">
            <p className="font-medium text-muted-foreground">Your previous rating:</p>
            <div className="flex items-center gap-2 mt-1">
              <Stars value={myReview.rating} />
              <span className="font-semibold">{myReview.rating} / 5</span>
              {myReview.comment && (
                <span className="text-muted-foreground">&mdash; {myReview.comment}</span>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            className="h-11 min-h-[44px] w-full bg-success text-success-foreground hover:bg-success/90"
            disabled={rating === 0 || submitting}
            onClick={submit}
          >
            {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {hasRatedByMe ? 'Update Rating' : 'Complete & Rate'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
