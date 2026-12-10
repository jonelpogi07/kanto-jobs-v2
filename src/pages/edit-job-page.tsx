import { useEffect, useState, useRef } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Loader2, Plus, Check, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { LocationSelect } from '@/components/ui/location-select'
import { ScheduledDateTime } from '@/components/post-job/ScheduledDateTime'
import { PageHeader } from '@/components/layout/app-shell'
import { RequireAuth } from '@/components/require-auth'
import { GigCoinBadge } from '@/components/GigCoinBadge'
import { useRefreshAll } from '@/hooks/use-api'
import { useSystemSettings } from '@/hooks/use-system-settings'
import { LOCATIONS } from '@/lib/locations'
import { GIG_CATEGORIES, CATEGORY_LABELS, COMPENSATION_TYPE_LABELS, PAYMENT_LABELS, PAYMENT_METHODS, TIMING_LABELS } from '@/lib/format'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import { manilaDateTimeInputToApi, toManilaDateTimeInput } from '@/lib/date-time'
import { uploadGigImage } from '@/lib/upload'
import { useAuth } from '@/lib/auth'
import { VenuePinField } from '@/components/location/venue-pin-field'
import type { CompensationType, JobCategory, JobPostDTO, JobTiming, PaymentMethod, Pin } from '@/types'
import { useDocumentTitle } from '@/hooks/use-document-title'

type GigImage = { id: string; url: string; file?: File }

export function EditJobPage() {
  const { id } = useParams()
  const jobId = Number(id)
  const navigate = useNavigate()
  const refreshAll = useRefreshAll()
  const { data: systemSettings } = useSystemSettings()
  const { user, isLoading: authLoading } = useAuth()
  const homePin: Pin | null = user?.homeLat != null && user?.homeLng != null ? { lat: user.homeLat, lng: user.homeLng } : null

  const [job, setJob] = useState<JobPostDTO | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<JobCategory | null>(null)
  const [description, setDescription] = useState('')
  const [compensationType, setCompensationType] = useState<CompensationType>('FIXED')
  const [amount, setAmount] = useState('')
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(['CASH'])
  const [locationKey, setLocationKey] = useState(`${LOCATIONS[0].barangay}|${LOCATIONS[0].city}`)
  const [landmark, setLandmark] = useState('')
  const [venue, setVenue] = useState<Pin | null>(null)
  const [venueTouched, setVenueTouched] = useState(false)
  const [timing, setTiming] = useState<JobTiming>('URGENT')
  const [scheduledAt, setScheduledAt] = useState('')
  const [duration, setDuration] = useState('')
  const [images, setImages] = useState<GigImage[]>([])
  const [isNegotiable, setIsNegotiable] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const imagesScrollRef = useRef<HTMLDivElement>(null)
  const [showErrors, setShowErrors] = useState(false)

  useEffect(() => {
    if (!Number.isFinite(jobId)) {
      navigate('/explore')
      return
    }
    setIsLoading(true)
    api.jobs
      .getById(jobId)
      .then((j) => {
        setJob(j)
        setTitle(j.title)
        setCategory(j.category)
        setDescription(j.description)
        setCompensationType(j.compensationType)
        setAmount(String(j.amount))
        setPaymentMethods(j.paymentMethods)
        setLocationKey(`${j.barangay}|${j.city}`)
        setLandmark(j.landmark)
        setVenue(j.location ? { lat: j.location.lat, lng: j.location.lng, label: j.location.label ?? null } : null)
        setTiming(j.timing)
        setScheduledAt(toManilaDateTimeInput(j.scheduledAt))
        setDuration(j.estimatedDuration ?? '')
        setIsNegotiable(j.isNegotiable ?? false)
        setImages((j.images ?? []).map((url, i) => ({ id: `existing-${i}`, url })))
      })
      .catch(() => toast.error('Could not load gig'))
      .finally(() => setIsLoading(false))
  }, [jobId, navigate])

  useDocumentTitle(job?.title ? `Edit: ${job.title}` : 'Edit Gig')

  useEffect(() => {
    return () => {
      images.forEach((img) => {
        if (img.file) URL.revokeObjectURL(img.url)
      })
    }
  }, [images])

  useEffect(() => {
    if (!isLoading && !authLoading && job && user?.id !== job.poster.id) {
      navigate(`/jobs/${jobId}`, { replace: true })
    }
  }, [isLoading, authLoading, job, user, jobId, navigate])

  if (isLoading || authLoading) {
    return (
      <div className="flex flex-1 items-center justify-center" role="status">
        <Loader2 className="size-6 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
        <span className="sr-only">Loading gig</span>
      </div>
    )
  }

  if (!job) return null

  const isTricycle = job.tricycleMode != null
  const locked = isTricycle && job.applicantCount > 0
  const amountNum = Number(amount)
  const minGigAmount = systemSettings?.minGigRate ?? 20
  const errors = {
    title: !isTricycle && title.trim().length < 5 ? 'Give your gig a short, clear title.' : null,
    category: !isTricycle && !category ? 'Pick a category.' : null,
    amount: !amountNum || amountNum < minGigAmount ? `Enter an amount of at least ₱${minGigAmount}.` : null,
    payment: paymentMethods.length === 0 ? 'Choose at least one payment method.' : null,
    schedule: timing === 'SCHEDULED' && !scheduledAt ? 'Pick a date and time.' : null,
  }
  const hasErrors = Object.values(errors).some(Boolean)

  function togglePayment(m: PaymentMethod) {
    setPaymentMethods((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]))
  }

  const MAX_IMAGES = 4

  async function onPickImages(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget
    const files = Array.from(input.files ?? [])
    input.value = ''
    if (files.length === 0) return
    const remaining = MAX_IMAGES - images.length
    if (remaining <= 0) {
      toast.error(`Maximum ${MAX_IMAGES} photos allowed.`)
      return
    }
    if (files.length > remaining) {
      toast.error(`Only ${MAX_IMAGES} photos allowed. Extra files were skipped.`)
    }
    const selected = files.slice(0, remaining)
    const next = [...images]
    for (const file of selected) {
      const objectUrl = URL.createObjectURL(file)
      next.push({ id: crypto.randomUUID(), url: objectUrl, file })
    }
    setImages(next)
  }

  function removeImage(index: number) {
    const container = imagesScrollRef.current
    const scrollLeft = container?.scrollLeft ?? 0
    const removed = images[index]
    if (removed?.file) {
      URL.revokeObjectURL(removed.url)
    }
    setImages((prev) => prev.filter((_, i) => i !== index))
    requestAnimationFrame(() => {
      if (container) container.scrollLeft = scrollLeft
    })
  }

  async function resolveEditImageUrls(): Promise<string[]> {
    const existing = images.filter((img) => !img.file).map((img) => img.url)
    const toUpload = images.filter((img): img is GigImage & { file: File } => Boolean(img.file))
    if (toUpload.length === 0) return existing
    const uploaded = await Promise.all(toUpload.map((img) => uploadGigImage(img.file)))
    return [...existing, ...uploaded]
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (hasErrors) {
      setShowErrors(true)
      return
    }
    const loc = LOCATIONS.find((o) => `${o.barangay}|${o.city}` === locationKey) ?? LOCATIONS[0]
    setSubmitting(true)
    setIsUploading(true)
    try {
      const imageUrls = await resolveEditImageUrls()
      await api.jobs.update(jobId, {
        title: isTricycle ? job!.title : title.trim(),
        category: isTricycle ? job!.category : category!,
        description: description.trim(),
        compensationType,
        amount: amountNum,
        paymentMethods,
        barangay: isTricycle ? (job!.barangay ?? loc.barangay) : loc.barangay,
        city: isTricycle ? (job!.city ?? loc.city) : loc.city,
        landmark: isTricycle ? job!.landmark : landmark.trim(),
        timing,
        scheduledAt: timing === 'SCHEDULED' ? manilaDateTimeInputToApi(scheduledAt) : null,
        estimatedDuration: duration.trim() || null,
        images: imageUrls,
        isNegotiable,
        ...(!isTricycle && venueTouched
          ? venue
            ? { locationLat: venue.lat, locationLng: venue.lng }
            : { noVenue: true }
          : {}),
      })
      toast.success('Gig updated')
      await refreshAll()
      navigate(`/jobs/${jobId}`)
    } catch (err) {
      toast.error('Could not update gig', {
        description: err instanceof Error ? err.message : 'Please review your details and try again.',
      })
    } finally {
      setSubmitting(false)
      setIsUploading(false)
    }
  }

  const err = (key: keyof typeof errors) =>
    showErrors && errors[key] ? (
      <p className="text-xs font-medium text-destructive" role="alert">
        {errors[key]}
      </p>
    ) : null

  return (
    <>
      <PageHeader
        title="Edit gig"
        action={
          <>
            <GigCoinBadge />
            <span className="text-xs text-muted-foreground hidden sm:inline ml-2">Changes are saved to your posted gig</span>
          </>
        }
      />
      <RequireAuth title="Log in to edit this gig">
        <form onSubmit={onSubmit} noValidate className="flex min-w-0 flex-col gap-6 px-4 pt-4 pb-6">
          {locked ? (
            <p role="status" className="rounded-xl border border-warning-border bg-warning-soft p-3 text-sm font-semibold text-warning-ink">
              This gig already has applicants, so it can no longer be edited.
            </p>
          ) : null}
          <fieldset disabled={locked} className="contents">
          {!isTricycle ? <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">What do you need done?</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Pabili ng kape sa Upaya Cafe"
              className="h-11 bg-card"
              aria-invalid={showErrors && Boolean(errors.title)}
            />
            {err('title')}
          </div> : null}

          {!isTricycle ? <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Category</legend>
            <div className="grid grid-cols-2 gap-2">
              {GIG_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={category === c}
                  onClick={() => setCategory(c)}
                  className={cn('h-10 rounded-xl border px-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 text-left', category === c ? 'border-primary bg-primary-soft text-[var(--accent-ink)]' : 'border-border bg-card text-foreground hover:border-foreground/30')}
                >
                  {CATEGORY_LABELS[c]}
                </button>
              ))}
            </div>
            {err('category')}
          </fieldset> : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">Details</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ano ang kailangan, gaano kalaki, may kailangan bang dalhin?"
              rows={4}
              className="bg-card"
            />
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Compensation</legend>
            {!isTricycle ? <div className="grid grid-cols-2 gap-2">
              {(['FIXED', 'HOURLY'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={compensationType === t}
                  onClick={() => setCompensationType(t)}
                  className={cn('h-10 rounded-xl border px-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50', compensationType === t ? 'border-primary bg-primary-soft text-[var(--accent-ink)]' : 'border-border bg-card text-foreground hover:border-foreground/30')}
                >
                  {COMPENSATION_TYPE_LABELS[t]}
                </button>
              ))}
            </div> : null}
            <Label htmlFor="amount" className="sr-only">
              Amount in pesos
            </Label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-lg font-bold text-muted-foreground">
                ₱
              </span>
              <Input
                id="amount"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder={compensationType === 'HOURLY' ? '150' : '500'}
                className="h-12 bg-card pr-16 pl-8 text-lg font-bold"
                aria-invalid={showErrors && Boolean(errors.amount)}
              />
              <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm text-muted-foreground">
                {compensationType === 'HOURLY' ? '/ hour' : 'total'}
              </span>
            </div>
            {err('amount')}
            <div className="flex items-center gap-2 pt-1">
              <span id="edit-negotiable-label" className="text-sm font-medium">Negotiable rate</span>
              <ToggleSwitch aria-labelledby="edit-negotiable-label" checked={isNegotiable} onChange={setIsNegotiable} />
              <span className="text-[11px] text-muted-foreground">Open to counter-offers from Gigsters</span>
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Payment method</legend>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={paymentMethods.includes(m)}
                  onClick={() => togglePayment(m)}
                  className={cn('h-10 rounded-xl border px-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50', paymentMethods.includes(m) ? 'border-primary bg-primary-soft text-[var(--accent-ink)]' : 'border-border bg-card text-foreground hover:border-foreground/30')}
                >
                  {PAYMENT_LABELS[m]}
                </button>
              ))}
            </div>
            {err('payment')}
          </fieldset>

          {!isTricycle ? <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="location">Barangay / City</Label>
              <LocationSelect
                id="location"
                value={locationKey}
                onValueChange={setLocationKey}
                className="h-11"
                ariaLabel="Barangay / City"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="landmark">Landmark (optional)</Label>
              <Input
                id="landmark"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g. Tapat ng sari-sari store, green gate"
                className="h-11 bg-card"
              />
            </div>
            {job.applicantCount > 0 ? (
              <p className="text-xs text-muted-foreground">The exact place can't change once someone has applied.</p>
            ) : (
              <VenuePinField
                kind="gig"
                allowBlank
                hideSaveHome
                homePin={homePin}
                value={venue}
                onChange={(pin) => {
                  setVenue(pin)
                  setVenueTouched(true)
                }}
                saveAsHome={false}
                onSaveAsHomeChange={() => {}}
              />
            )}
          </div> : null}

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">When?</legend>
            <div className="grid grid-cols-3 gap-2">
              {(['URGENT', 'SCHEDULED', 'FLEXIBLE'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={timing === t}
                  onClick={() => setTiming(t)}
                  className={cn('h-10 rounded-xl border px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50', timing === t ? 'border-primary bg-primary-soft text-[var(--accent-ink)]' : 'border-border bg-card text-foreground hover:border-foreground/30')}
                >
                  {TIMING_LABELS[t]}
                </button>
              ))}
            </div>
            {timing === 'SCHEDULED' ? (
              <ScheduledDateTime
                  id="scheduledAt"
                  value={scheduledAt}
                  onChange={setScheduledAt}
                  restrictPastDates={false}
                  aria-invalid={showErrors && Boolean(errors.schedule)}
                  error={showErrors ? errors.schedule : null}
                />
            ) : null}
            {!isTricycle ? (
              <>
                <Label htmlFor="duration" className="mt-2">
                  Estimated duration (optional)
                </Label>
                <Input
                  id="duration"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="e.g. 2-3 hours"
                  className="h-11 bg-card"
                />
              </>
            ) : null}
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Gig photos</legend>
            <p className="text-xs text-muted-foreground">
              Up to {MAX_IMAGES} photos. Remove photos you no longer need or add new ones.
            </p>
            <div ref={imagesScrollRef} className="grid grid-cols-2 gap-3 w-full" role="region" aria-label="Gig photos">
              {images.map((img, i) => (
                <div key={i} className="relative group aspect-square w-full rounded-xl overflow-hidden border border-border bg-secondary">
                  <img
                    src={img.url}
                    alt={`Gig photo ${i + 1}`}
                    className="object-cover w-full h-full"
                  />
                  {i === 0 && (
                    <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">
                      Cover
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    aria-label={`Remove photo ${i + 1}`}
                    className="absolute top-2 right-2 p-1.5 bg-black/60 rounded-full text-white hover:bg-black/80 transition-colors"
                  >
                    <span className="sr-only">Remove</span>
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
              {images.length < MAX_IMAGES && (
                <div className="aspect-square w-full flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-secondary hover:border-primary/50 transition-colors cursor-pointer group">
                  <input
                    id="images"
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={onPickImages}
                  />
                  <button
                    type="button"
                    onClick={() => document.getElementById('images')?.click()}
                    className="flex flex-col items-center justify-center w-full h-full"
                  >
                    <Plus className="size-6 mb-1.5 text-muted-foreground group-hover:text-[var(--accent-ink)] transition-colors" aria-hidden="true" />
                    <span className="text-xs text-muted-foreground group-hover:text-[var(--accent-ink)] transition-colors">
                      Add photos
                    </span>
                  </button>
                </div>
              )}
            </div>
          </fieldset>
          </fieldset>

          <div className="flex gap-3">
            <Button type="button" variant="outline" onClick={() => navigate(`/jobs/${jobId}`)} className="h-12 text-base font-bold flex-1">
              Cancel
            </Button>
            <Button type="submit" className="h-12 text-base font-bold flex-1" disabled={submitting || isUploading || locked}>
              {submitting || isUploading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
              Save changes
            </Button>
          </div>
        </form>
      </RequireAuth>
    </>
  )
}




