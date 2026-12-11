import { useState } from 'react'
import { Link } from 'react-router'
import { loginHref } from '@/components/require-auth'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { Button, buttonVariants } from '@/components/ui/button'
import { PackagePicker } from '@/components/service/package-picker'
import { BookGigsterModal } from '@/components/gigster/book-gigster-modal'
import { RatingInline } from '@/components/rating'
import { VerifiedBadge } from '@/components/badges'
import { cn, initials } from '@/lib/utils'
import type { JobCategory, NearbyGigsterDTO } from '@/types'
import { CATEGORY_LABELS, RATE_TYPE_VIEW_LABELS, WEEKDAYS } from '@/lib/format'
import { plural } from '@/lib/plural'
import { toast } from 'sonner'
import { api } from '@/services/api'
import { useSWRConfig } from 'swr'
import { ReportTargetSheet } from '@/components/report-target-sheet'

export function GigsterDetailSheet({
  gigster,
  onClose,
  onInvite,
}: {
  gigster: NearbyGigsterDTO
  onClose: () => void
  /** Missing for guests: they get a login link instead. */
  onInvite?: (gigster: NearbyGigsterDTO) => void
}) {
  const [selected, setSelected] = useState<number[]>([])
  const [booking, setBooking] = useState(false)
  const [reporting, setReporting] = useState(false)
  const { mutate } = useSWRConfig()
  const [blocking, setBlocking] = useState(false)
  const services = (gigster.services ?? []).filter((service) => service.isActive)
  const chosen = services.find((service) => selected.includes(service.id))
  const metaPills = [
    gigster.rateType ? RATE_TYPE_VIEW_LABELS[gigster.rateType] : null,
    gigster.isNegotiable ? 'Negotiable' : null,
    gigster.availableDays?.length
      ? gigster.availableDays.length >= WEEKDAYS.length ? 'Anytime' : gigster.availableDays.join(', ')
      : null,
  ].filter((label): label is string => Boolean(label))

  return (
    <>
      <BottomSheetModal isOpen onClose={onClose} title={gigster.fullName}>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
          <section className="flex items-center gap-3">
            <div className="size-20 shrink-0 overflow-hidden rounded-2xl bg-secondary">
              {gigster.avatarUrl ? (
                <img src={gigster.avatarUrl} alt="" className="size-full object-cover" />
              ) : (
                <span className="flex size-full items-center justify-center bg-primary/10 text-lg font-bold text-[var(--accent-ink)]">
                  {initials(gigster.fullName)}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="truncate text-lg font-extrabold">{gigster.fullName}</h2>
                {gigster.phoneVerified && <VerifiedBadge compact />}
              </div>
              <RatingInline average={gigster.ratingAverage} count={gigster.ratingCount} />
              <p className="mt-1 text-xs text-muted-foreground">
                {plural(gigster.completedGigs, 'gig', 'gigs')} completed · {gigster.barangay}, {gigster.city}
              </p>
              {metaPills.length ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {metaPills.map((label) => (
                    <span
                      key={label}
                      className="rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[10px] font-semibold leading-tight text-foreground/80"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </section>

          {gigster.bio ? <p className="text-sm leading-relaxed text-muted-foreground">{gigster.bio}</p> : null}

          {services.length ? (
            <>
              <h3 className="text-base font-extrabold">Services</h3>
              <PackagePicker
                packages={services}
                selected={selected}
                onToggle={(serviceId) =>
                  setSelected((current) => (current.includes(serviceId) ? [] : [serviceId]))
                }
              />
            </>
          ) : (
            <div className="space-y-2">
              <h3 className="text-base font-extrabold">Services</h3>
              {gigster.skills.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {gigster.skills.map((skill) => (
                    <span key={skill} className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">
                      {CATEGORY_LABELS[skill as JobCategory] ?? skill}
                    </span>
                  ))}
                </div>
              ) : null}
              <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                No priced services yet. Invite this gigster to one of your gigs instead.
              </p>
            </div>
          )}
        </div>
        <div className="shrink-0 space-y-2 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button className="h-12 w-full font-bold" disabled={!chosen} onClick={() => setBooking(true)}>
            {chosen ? `Book · ₱${chosen.rate}` : 'Select a service to book'}
          </Button>
          {onInvite ? (
            <Button variant="outline" className="h-11 w-full font-bold" onClick={() => onInvite(gigster)}>
              Invite to Gig
            </Button>
          ) : (
            <Link to={loginHref('/explore?tab=gigsters')} className={cn(buttonVariants({ variant: 'outline' }), 'h-11 w-full font-bold')}>
              Log in to Invite
            </Link>
          )}
          {onInvite ? (
            <div className="flex gap-2">
              <Button variant="ghost" className="h-9 flex-1 text-xs" onClick={() => setReporting(true)}>
                Report user
              </Button>
              <Button
                variant="ghost"
                className="h-9 flex-1 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                disabled={blocking}
                onClick={async () => {
                  setBlocking(true)
                  try {
                    await api.blocks.block(gigster.id)
                    toast.success(`You blocked ${gigster.fullName}`)
                    // Refetch the gigster lists so the blocked person disappears now, not on the next visit.
                    void mutate((key) => Array.isArray(key) && key[0] === '/jobs/search-nearby-gigsters')
                    onClose()
                  } catch (e) {
                    toast.error('Could not block this user', {
                      description: e instanceof Error ? e.message : undefined,
                    })
                  } finally {
                    setBlocking(false)
                  }
                }}
              >
                Block user
              </Button>
            </div>
          ) : null}
        </div>
      </BottomSheetModal>
      <ReportTargetSheet
        open={reporting}
        onClose={() => setReporting(false)}
        target={{ type: 'USER_REPORT', targetUserId: gigster.id, title: gigster.fullName }}
      />
      {chosen ? (
        <BookGigsterModal
          open={booking}
          onClose={() => setBooking(false)}
          gigster={gigster}
          serviceIds={[chosen.id]}
        />
      ) : null}
    </>
  )
}
