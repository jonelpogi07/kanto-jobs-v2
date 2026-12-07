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

type WorkType = 'STANDARD' | 'INVITE' | 'DIRECT_BOOKING'

export function RatingModal({
  job,
  counterparty,        // the person being rated (gigster for client, client for gigster)
  workType,
  workId,
  open,
  onOpenChange,
  counterpartyRating, // the rating the counterparty gave the current user (if any)
  hasRatedByMe,        // whether current user has already rated the counterparty
}: {
  job: JobPostDTO
  counterparty: UserSummaryDTO
  workType: WorkType
  workId: number
  open: boolean
  onOpenChange: (open: boolean) => void
  counterpartyRating?: ReviewDTO | null
  hasRatedByMe: boolean
}) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const refreshAll = useRefreshAll()

  // If already rated, pre-fill the rating
  if (hasRatedByMe && rating === 0 && counterpartyRating) {
    setRating(counterpartyRating.rating)
    setComment(counterpartyRating.comment || '')
  }

  async function submit() {
    if (rating === 0) return
    setSubmitting(true)
    try {
      // Complete the job if not already completed
      try {
        await api.jobs.complete(job.id)
      } catch {
        // Ignore - the rate endpoint will validate completion status
      }

      // Use the unified rating endpoint
      await api.jobs.rate(workType, workId, { rating, comment })
      setSubmitted(true)
      toast.success('Gig completed', {
        description: `Thanks for rating ${counterparty.fullName.split(' ')[0]}.`,
      })
      onOpenChange(false)
      await refreshAll()
    } catch (e) {
      toast.error('Could not submit rating', {
        description: e instanceof Error ? e.message : 'Please try again in a moment.',
      })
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

        {hasRatedByMe && counterpartyRating && (
          <div className="rounded-lg bg-muted/50 p-3 text-sm">
            <p className="font-medium text-muted-foreground">Your previous rating:</p>
            <div className="flex items-center gap-2 mt-1">
              <Stars value={counterpartyRating.rating} />
              <span className="font-semibold">{counterpartyRating.rating} / 5</span>
              {counterpartyRating.comment && (
                <span className="text-muted-foreground">&mdash; {counterpartyRating.comment}</span>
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

/**
 * Helper to determine workType and workId based on job source.
 * - STANDARD (regular posted gig): workId = job.id
 * - DIRECT_BOOKING (from-gigster/from-service): workId = job.id
 * - INVITE: workId = application id (passed separately)
 */
export function getWorkTypeForJob(job: JobPostDTO): WorkType {
  if (job.sourceType === 'SERVICE' || job.targetGigsterId !== null || job.targetProviderId !== null) {
    return 'DIRECT_BOOKING'
  }
  return 'STANDARD'
}
