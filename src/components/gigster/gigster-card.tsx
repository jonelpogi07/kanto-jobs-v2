import { Link } from 'react-router'
import { MapPin, UserRound } from 'lucide-react'
import { loginHref } from '@/components/require-auth'
import type { JobCategory, NearbyGigsterDTO } from '@/types'
import { CATEGORY_LABELS, RATE_TYPE_VIEW_LABELS, WEEKDAYS } from '@/lib/format'
import { plural } from '@/lib/plural'
import { RatingInline } from '@/components/rating'
import { VerifiedBadge } from '@/components/badges'
import { initials } from '@/lib/utils'
import { distanceLabel } from '@/lib/nearby'

export function GigsterCard({
  gigster,
  onOpen,
  onInvite,
}: {
  gigster: NearbyGigsterDTO
  onOpen: () => void
  /** Omitted when signed out: the invite action then links to login. */
  onInvite?: () => void
}) {
  const services = gigster.services ?? []
  const metaPills = [
    gigster.rateType ? RATE_TYPE_VIEW_LABELS[gigster.rateType] : null,
    gigster.isNegotiable ? 'Negotiable' : null,
    gigster.availableDays?.length
      ? gigster.availableDays.length >= WEEKDAYS.length ? 'Anytime' : gigster.availableDays.join(', ')
      : null,
  ].filter((label): label is string => Boolean(label))

  return (
    <article className="rounded-2xl border border-border bg-card p-4">
      <button type="button" onClick={onOpen} className="flex w-full items-start gap-3 text-left">
        <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-secondary">
          {gigster.avatarUrl ? (
            <img src={gigster.avatarUrl} alt="" className="size-full object-cover" />
          ) : (
            <span className="flex size-full items-center justify-center bg-primary/10 text-sm font-bold text-[var(--accent-ink)]">
              {initials(gigster.fullName)}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-base font-bold">{gigster.fullName}</span>
            {gigster.phoneVerified && <VerifiedBadge compact />}
          </div>
          {gigster.bio ? (
            <p className="mt-1 line-clamp-2 break-words text-xs text-foreground/80">{gigster.bio}</p>
          ) : null}
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <RatingInline average={gigster.ratingAverage} count={gigster.ratingCount} />
            <span>{plural(gigster.completedGigs, 'gig', 'gigs')} completed</span>
            <span className="flex items-center gap-1">
              <MapPin className="size-3 shrink-0" aria-hidden="true" />
              {gigster.barangay}, {gigster.city}
            </span>
            {gigster.distanceKm != null ? <span>{distanceLabel(gigster.distanceKm)}</span> : null}
          </div>
        </div>
      </button>

      {metaPills.length ? (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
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

      {services.length ? (
        <div className="no-scrollbar -mx-1 mt-3 flex snap-x snap-mandatory gap-2 overflow-x-auto px-1 pb-1">
          {services.slice(0, 4).map((service) => (
            <div key={service.id} className="w-28 shrink-0 snap-start overflow-hidden rounded-xl border border-border">
              {service.image ? (
                <img src={service.image} alt="" className="h-16 w-full object-cover" />
              ) : (
                <div className="flex h-16 w-full items-center justify-center bg-secondary text-muted-foreground">
                  <UserRound className="size-5" aria-hidden="true" />
                </div>
              )}
              <div className="p-1.5">
                <p className="truncate text-[11px] font-semibold">{service.name}</p>
                {service.skill ? (
                  <p className="truncate text-[10px] font-medium text-[var(--accent-ink)]">
                    {CATEGORY_LABELS[service.skill]}
                  </p>
                ) : null}
                <p className="text-xs font-extrabold">₱{service.rate}</p>
              </div>
            </div>
          ))}
          {services.length > 4 ? (
            <button
              type="button"
              onClick={onOpen}
              className="flex w-16 shrink-0 items-center justify-center rounded-xl border border-dashed border-border text-[11px] font-semibold text-muted-foreground"
            >
              +{services.length - 4}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="mt-3 space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Skills</p>
          {gigster.skills.length ? (
            <div className="flex flex-wrap gap-1.5">
              {gigster.skills.map((skill) => (
                <span key={skill} className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold">
                  {CATEGORY_LABELS[skill as JobCategory] ?? skill}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No services listed yet.</p>
          )}
        </div>
      )}

      <div className="mt-3 flex gap-2">
        {services.length > 0 ? (
          <button
            type="button"
            className="flex-1 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
            onClick={onOpen}
          >
            Book
          </button>
        ) : null}
        {onInvite ? (
          <button
            type="button"
            className="flex-1 rounded-xl border border-border px-4 py-2 text-sm font-bold"
            onClick={onInvite}
          >
            Invite to Gig
          </button>
        ) : (
          <Link
            to={loginHref('/explore?tab=gigsters')}
            className="flex-1 rounded-xl border border-border px-4 py-2 text-center text-sm font-bold"
          >
            Log in to Invite
          </Link>
        )}
      </div>
    </article>
  )
}
