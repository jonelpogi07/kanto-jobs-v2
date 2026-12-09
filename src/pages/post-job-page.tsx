import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import {
  Loader2,
  Plus,
  RefreshCw,
  Search,
  AlertCircle,
  CheckCircle2,
  X,
  ChevronLeft,
  Check,
  MapPin,
  Clock,
  DollarSign,
  HelpCircle,
  Image,
  FileText,
  Mic,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { LocationSelect } from '@/components/ui/location-select'
import { LocationPinPicker } from '@/components/tricycle/location-pin-picker'
import { useRefreshAll } from '@/hooks/use-api'
import { useSystemSettings } from '@/hooks/use-system-settings'
import { useAuth } from '@/lib/auth'
import { RequireAuth } from '@/components/require-auth'
import { LOCATIONS } from '@/lib/locations'
import {
  GIG_CATEGORIES,
  CATEGORY_LABELS,
  COMPENSATION_TYPE_LABELS,
  PAYMENT_LABELS,
  PAYMENT_METHODS,
  TIMING_LABELS,
} from '@/lib/format'
import { cn } from '@/lib/utils'
import { api, polishGigText } from '@/services/api'
import { manilaDateTimeInputToApi, getManilaDateTimeParts } from '@/lib/date-time'
import { uploadGigImage } from '@/lib/upload'
import type { CompensationType, JobCategory, JobTiming, PaymentMethod, Pin } from '@/types'
import { DEFAULT_POST_RADIUS_KM, RADIUS_PRESETS, radiusLabel } from '@/lib/nearby'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { ScheduledDateTime } from '@/components/post-job/ScheduledDateTime'
import { usePostJobModal } from '@/context/PostJobModalContext'
import { isSpeechRecognitionSupported } from '@/components/explore/voice-to-gig-sheet'
import {
  FeatureTutorialModal,
  hasSeenTutorial,
  POST_GIG_TUTORIAL_STEPS,
  VOICE_TO_GIG_TUTORIAL_STEPS,
} from '@/components/feature-tutorial-modal'

const STEPS = [
  { id: 'details', label: 'Details', icon: FileText },
  { id: 'pay-location', label: 'Pay & location', icon: MapPin },
  { id: 'review', label: 'Review', icon: Check },
] as const

type StepId = (typeof STEPS)[number]['id']

const chip = 'h-10 rounded-xl border px-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
const chipOn = 'border-primary bg-primary-soft text-[var(--accent-ink)]'
const chipOff = 'border-border bg-card text-foreground hover:border-foreground/30'

const errorKeys = ['title', 'category', 'amount', 'schedule', 'payment', 'pastDate'] as const
type ErrorKey = typeof errorKeys[number]

type ConfirmationStep = 'idle' | 'searching' | 'confirm' | 'publishing'

type GigImage = { id: string; url: string; file?: File }

export function PostJobModalContent() {
  const { close: closeModal, draft, openVoiceToGig } = usePostJobModal()
  const navigate = useNavigate()
  const refreshAll = useRefreshAll()
  const { user } = useAuth()
  const { data: systemSettings } = useSystemSettings()

  const [currentStep, setCurrentStep] = useState<StepId>('details')
  const [title, setTitle] = useState(draft?.title ?? '')
  const [category, setCategory] = useState<JobCategory>(
    draft?.category && draft.category !== 'ERRANDS_DELIVERY' ? draft.category : 'OTHER',
  )
  const [description, setDescription] = useState(draft?.description ?? '')
  const [compensationType, setCompensationType] = useState<CompensationType>('FIXED')
  const [amount, setAmount] = useState(draft?.amount ?? '')
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(['CASH'])
  const [locationKey, setLocationKey] = useState(
    `${user?.barangay ?? LOCATIONS[0].barangay}|${user?.city ?? LOCATIONS[0].city}`,
  )
  const [landmark, setLandmark] = useState('')
  const [timing, setTiming] = useState<JobTiming>(draft?.timing ?? 'URGENT')
  const [scheduledAt, setScheduledAt] = useState(draft?.scheduledAt ?? '')
  const [duration, setDuration] = useState('')
  const [images, setImages] = useState<GigImage[]>([])
  const [isNegotiable, setIsNegotiable] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  // The gig pin: the poster's home pin by default, or a spot picked for this gig.
  const homePin: Pin | null = user?.homeLat != null && user?.homeLng != null
    ? { lat: user.homeLat, lng: user.homeLng }
    : null
  const [gigPinSource, setGigPinSource] = useState<'home' | 'custom'>(homePin ? 'home' : 'custom')
  const [customGigPin, setCustomGigPin] = useState<Pin | null>(null)
  const [searchRadiusKm, setSearchRadiusKm] = useState<number>(DEFAULT_POST_RADIUS_KM)
  const imagesScrollRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLFormElement | null>(null)
  const [showErrors, setShowErrors] = useState(false)
  const [rawVoiceDraft, setRawVoiceDraft] = useState<{ title: string; description: string } | null>(null)
  const [isPolishingVoiceText, setIsPolishingVoiceText] = useState(false)
  const [voicePolishUnavailable, setVoicePolishUnavailable] = useState(false)
  const voicePolishRequestRef = useRef(0)

  const titleRef = useRef<HTMLInputElement | null>(null)
  const categoryRef = useRef<HTMLFieldSetElement | null>(null)
  const amountRef = useRef<HTMLInputElement | null>(null)
  const paymentRef = useRef<HTMLFieldSetElement | null>(null)

  const [confirmationStep, setConfirmationStep] = useState<ConfirmationStep>('idle')
  const [nearbyGigstersCount, setNearbyGigstersCount] = useState(0)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [pendingJobData, setPendingJobData] = useState<{
    title: string
    category: JobCategory
    description: string
    compensationType: CompensationType
    amount: number
    paymentMethods: PaymentMethod[]
    barangay: string
    city: string
    landmark: string
    locationLat: number
    locationLng: number
    timing: JobTiming
    scheduledAt: string | null
    estimatedDuration: string | null
    images: GigImage[]
    isNegotiable: boolean
  } | null>(null)
  const speechRecognitionSupported = isSpeechRecognitionSupported()
  const autoShowVoiceTutorial = useMemo(() => hasSeenTutorial('post-gig'), [])

  const amountNum = amount.trim() === '' ? NaN : Number(amount)
  // Admin-configurable floor (System Settings → Gig Settings), default ₱20.
  const minGigAmount = systemSettings?.minGigRate ?? 20
  const amountRequiredMessage = `Please enter a rate or budget (minimum ₱${minGigAmount}) before continuing.`

  const nowManila = new Date()
  const manilaParts = getManilaDateTimeParts(nowManila)
  const pad = (n: number) => String(n).padStart(2, '0')
  const minDateTimeLocal = `${manilaParts.year}-${pad(manilaParts.month)}-${pad(manilaParts.day)}T${pad(manilaParts.hour)}:${pad(manilaParts.minute)}`

  const errors = {
    title: title.trim().length < 5 ? 'Give your gig a short, clear title.' : null,
    category: !category ? 'Pick a category.' : null,
    amount: Number.isNaN(amountNum) || amountNum < minGigAmount ? amountRequiredMessage : null,
    payment: paymentMethods.length === 0 ? 'Choose at least one payment method.' : null,
    schedule: timing === 'SCHEDULED' && !scheduledAt ? 'Pick a date and time.' : null,
    pastDate: timing === 'SCHEDULED' && scheduledAt && scheduledAt < minDateTimeLocal ? 'Cannot schedule a gig in the past.' : null,
  }
  const effectiveGigPin = gigPinSource === 'home' ? homePin : customGigPin
  const pinError = effectiveGigPin ? null : 'Set the gig location.'
  const hasErrors = Object.values(errors).some(Boolean) || Boolean(pinError)
  const currentStepIndex = STEPS.findIndex((s) => s.id === currentStep)

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0
    }
  }, [currentStep])

  useEffect(() => {
    if (!draft) return
    setTitle(draft.title)
    setDescription(draft.description)
    const isVoiceDraft = draft.rawVoiceTitle !== undefined || draft.rawVoiceDescription !== undefined
    const cleanTitle = draft.title
    const cleanDescription = draft.description
    setRawVoiceDraft(isVoiceDraft
      ? {
          title: draft.rawVoiceTitle ?? draft.title,
          description: draft.rawVoiceDescription ?? draft.description,
        }
      : null)
    setIsPolishingVoiceText(false)
    setVoicePolishUnavailable(false)
    if (draft.category) setCategory(draft.category)
    if (draft.amount) setAmount(draft.amount)
    if (draft.paymentMethods) setPaymentMethods(draft.paymentMethods)
    if (draft.timing) setTiming(draft.timing)
    if (draft.scheduledAt) setScheduledAt(draft.scheduledAt)
    else if (draft.timing === 'URGENT') setScheduledAt('')
    if (draft.isNegotiable !== undefined) setIsNegotiable(draft.isNegotiable)
    if (draft.locationKey) setLocationKey(draft.locationKey)
    if (draft.landmark) setLandmark(draft.landmark)
    setCurrentStep('details')
    setShowErrors(false)

    if (!isVoiceDraft) return
    const requestId = ++voicePolishRequestRef.current
    setIsPolishingVoiceText(true)
    void polishGigText({ title: cleanTitle, details: cleanDescription })
      .then((polished) => {
        if (voicePolishRequestRef.current !== requestId) return
        setTitle((current) => current === cleanTitle ? polished.title : current)
        setDescription((current) => current === cleanDescription ? polished.details : current)
      })
      .catch(() => {
        if (voicePolishRequestRef.current === requestId) setVoicePolishUnavailable(true)
      })
      .finally(() => {
        if (voicePolishRequestRef.current === requestId) setIsPolishingVoiceText(false)
      })

    return () => {
      voicePolishRequestRef.current += 1
    }
  }, [draft])

  useEffect(() => {
    return () => {
      images.forEach((img) => {
        if (img.file) URL.revokeObjectURL(img.url)
      })
    }
  }, [images])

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

  async function resolveImageUrls(): Promise<string[]> {
    const existing = images.filter((img) => !img.file).map((img) => img.url)
    const toUpload = images.filter((img): img is GigImage & { file: File } => Boolean(img.file))
    if (toUpload.length === 0) return existing
    const uploaded = await Promise.all(toUpload.map((img) => uploadGigImage(img.file)))
    return [...existing, ...uploaded]
  }

  const handleSearchNearbyGigsters = useCallback(async (
    jobData: typeof pendingJobData,
    radiusKm: number = DEFAULT_POST_RADIUS_KM,
  ) => {
    if (!jobData) return
    setConfirmationStep('searching')
    setSearchError(null)
    try {
      const response = await api.jobs.searchNearbyGigsters({
        category: jobData.category,
        barangay: jobData.barangay,
        city: jobData.city,
        lat: jobData.locationLat,
        lng: jobData.locationLng,
        radiusKm,
      })
      setNearbyGigstersCount(response.count)
      setConfirmationStep('confirm')
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Failed to search for nearby gigsters.')
      setConfirmationStep('confirm')
    }
  }, [])

  const handleConfirmPost = useCallback(async () => {
    if (!pendingJobData) return
    setConfirmationStep('publishing')
    setIsUploading(true)
    try {
      const imageUrls = await resolveImageUrls()
      const job = await api.jobs.create({ ...pendingJobData, images: imageUrls })
      const nearbyMessage = nearbyGigstersCount > 0
        ? 'Nearby part-timers have been notified.'
        : 'Your gig is live on Explore for part-timers to discover.'
      toast.success('Gig posted', { description: nearbyMessage })
      await refreshAll()
      closeModal()
      navigate(`/jobs/${job.id}`)
    } catch (err) {
      toast.error('Could not post gig', {
        description: err instanceof Error ? err.message : 'Please review your details and try again.',
      })
      setConfirmationStep('confirm')
    } finally {
      setIsUploading(false)
    }
  }, [pendingJobData, refreshAll, navigate, nearbyGigstersCount, closeModal, resolveImageUrls])

  const handleCancelConfirmation = useCallback(() => {
    images.forEach((img) => {
      if (img.file) URL.revokeObjectURL(img.url)
    })
    setConfirmationStep('idle')
    setPendingJobData(null)
    setNearbyGigstersCount(0)
    setSearchError(null)
  }, [images])
  const handlePublishGig = useCallback(() => {
    if (hasErrors) {
      setShowErrors(true)
      if (pinError) setCurrentStep('pay-location')
      return
    }
    const loc = LOCATIONS.find((o) => `${o.barangay}|${o.city}` === locationKey) ?? LOCATIONS[0]
    const jobData = {
      title: title.trim(),
      category: category!,
      description: description.trim(),
      compensationType,
      amount: amountNum,
      paymentMethods,
      barangay: loc.barangay,
      city: loc.city,
      landmark: landmark.trim(),
      locationLat: effectiveGigPin!.lat,
      locationLng: effectiveGigPin!.lng,
      timing,
      scheduledAt: timing === 'SCHEDULED' ? manilaDateTimeInputToApi(scheduledAt) : null,
      estimatedDuration: duration.trim() || null,
      images,
      isNegotiable,
    }
    setPendingJobData(jobData)
    void handleSearchNearbyGigsters(jobData)
  }, [hasErrors, locationKey, title, category, description, compensationType, amountNum, paymentMethods, timing, scheduledAt, duration, images, isNegotiable, effectiveGigPin, handleSearchNearbyGigsters])

  function validateCurrentStep(): boolean {
    if (currentStep === 'details') {
      const stepErrors = {
        title: title.trim().length < 5 ? 'Give your gig a short, clear title.' : null,
        category: !category ? 'Pick a category.' : null,
      }
      const stepHasErrors = Object.values(stepErrors).some(Boolean)
      if (stepHasErrors) {
        setShowErrors(true)
        if (stepErrors.title && titleRef.current) {
          titleRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
          titleRef.current.focus()
        } else if (stepErrors.category && categoryRef.current) {
          categoryRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
          categoryRef.current.focus()
        }
        return false
      }
    }
    if (currentStep === 'pay-location') {
      const stepErrors = {
        amount: Number.isNaN(amountNum) || amountNum < minGigAmount ? amountRequiredMessage : null,
        payment: paymentMethods.length === 0 ? 'Choose at least one payment method.' : null,
        schedule: timing === 'SCHEDULED' && !scheduledAt ? 'Pick a date and time.' : null,
        pastDate: timing === 'SCHEDULED' && scheduledAt && scheduledAt < minDateTimeLocal ? 'Cannot schedule a gig in the past.' : null,
      }
      const stepHasErrors = Object.values(stepErrors).some(Boolean)
      if (stepHasErrors) {
        setShowErrors(true)
        if (stepErrors.amount && amountRef.current) {
          amountRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
          amountRef.current.focus()
        } else if (stepErrors.payment && paymentRef.current) {
          paymentRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
          paymentRef.current.focus()
        }
        return false
      }
    }
    return true
  }

  function goToNextStep() {
    if (!validateCurrentStep()) return
    if (currentStepIndex < STEPS.length - 1) {
      const nextStep = STEPS[currentStepIndex + 1].id
      setCurrentStep(nextStep)
      // Warnings wait until a field is left or Continue is pressed.
      setShowErrors(false)
    }
  }

  function goToPrevStep() {
    if (currentStepIndex > 0) {
      setCurrentStep(STEPS[currentStepIndex - 1].id)
      setShowErrors(false)
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (hasErrors) {
      setShowErrors(true)
      const errorFields: Array<{ key: keyof typeof errors; ref: React.RefObject<HTMLElement | HTMLInputElement | HTMLSelectElement | HTMLFieldSetElement> }> = [
        { key: 'title', ref: titleRef as React.RefObject<HTMLElement | HTMLInputElement | HTMLSelectElement | HTMLFieldSetElement> },
        { key: 'category', ref: categoryRef as React.RefObject<HTMLElement | HTMLInputElement | HTMLSelectElement | HTMLFieldSetElement> },
        { key: 'amount', ref: amountRef as React.RefObject<HTMLElement | HTMLInputElement | HTMLSelectElement | HTMLFieldSetElement> },
        { key: 'payment', ref: paymentRef as React.RefObject<HTMLElement | HTMLInputElement | HTMLSelectElement | HTMLFieldSetElement> },
      ]
      for (const field of errorFields) {
        if (errors[field.key] && field.ref?.current) {
          field.ref.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
          if (field.ref.current instanceof HTMLElement) {
            const input = field.ref.current.querySelector('input, select, button') as HTMLElement | null
            if (input) input.focus()
            else field.ref.current.focus()
          }
          break
        }
      }
      return
    }
    const loc = LOCATIONS.find((o) => `${o.barangay}|${o.city}` === locationKey) ?? LOCATIONS[0]
    const jobData = {
      title: title.trim(),
      category: category!,
      description: description.trim(),
      compensationType,
      amount: amountNum,
      paymentMethods,
      barangay: loc.barangay,
      city: loc.city,
      landmark: landmark.trim(),
      locationLat: effectiveGigPin!.lat,
      locationLng: effectiveGigPin!.lng,
      timing,
      scheduledAt: timing === 'SCHEDULED' ? manilaDateTimeInputToApi(scheduledAt) : null,
      estimatedDuration: duration.trim() || null,
      images,
      isNegotiable,
    }
    setPendingJobData(jobData)
    await handleSearchNearbyGigsters(jobData)
  }

  function isStepValid(step: StepId): boolean {
    if (step === 'details') {
      return title.trim().length >= 5 && Boolean(category)
    }
    if (step === 'pay-location') {
      const amountValid = !Number.isNaN(amountNum) && amountNum >= minGigAmount
      const paymentValid = paymentMethods.length > 0
      const scheduleValid = timing !== 'SCHEDULED' || Boolean(scheduledAt && scheduledAt >= minDateTimeLocal)
      return amountValid && paymentValid && scheduleValid && Boolean(effectiveGigPin)
    }
    return true
  }

  const isFormDisabled = confirmationStep !== 'idle' || isUploading
  const canContinue = !isFormDisabled && isStepValid(currentStep)

  const err = (key: ErrorKey) =>
    showErrors && errors[key] ? (
      <p className="text-xs font-medium text-destructive" role="alert">
        {errors[key]}
      </p>
    ) : null

  function handleAmountBlur() {
    if (Number.isNaN(amountNum) || amountNum < minGigAmount) setShowErrors(true)
  }

  function revertToRawVoiceText() {
    if (!rawVoiceDraft) return
    voicePolishRequestRef.current += 1
    setIsPolishingVoiceText(false)
    setVoicePolishUnavailable(false)
    setTitle(rawVoiceDraft.title)
    setDescription(rawVoiceDraft.description)
  }

  return (
    <RequireAuth title="Log in to post a gig">
      <div className="flex flex-col min-h-0 flex-1">
      <ProgressStepper currentStep={currentStep} />

      <form id="post-gig-form" ref={scrollContainerRef} onSubmit={onSubmit} noValidate className="no-scrollbar flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-4">
        {currentStep === 'details' && (
          <StepDetails
            title={title}
            setTitle={setTitle}
            category={category}
            setCategory={setCategory}
            description={description}
            setDescription={setDescription}
            images={images}
            onPickImages={onPickImages}
            removeImage={removeImage}
            imagesScrollRef={imagesScrollRef}
            titleRef={titleRef}
            categoryRef={categoryRef}
            showErrors={showErrors}
            errors={errors}
            err={err}
            isFormDisabled={isFormDisabled}
            speechRecognitionSupported={speechRecognitionSupported}
            autoShowVoiceTutorial={autoShowVoiceTutorial}
            isPolishingVoiceText={isPolishingVoiceText}
            voicePolishUnavailable={voicePolishUnavailable}
            canRevertVoiceText={rawVoiceDraft !== null}
            onRevertVoiceText={revertToRawVoiceText}
            onVoiceInput={() => openVoiceToGig(true)}
          />
        )}

        {currentStep === 'pay-location' && (
          <StepPayLocation
            compensationType={compensationType}
            setCompensationType={setCompensationType}
            amount={amount}
            setAmount={setAmount}
            minGigAmount={minGigAmount}
            paymentMethods={paymentMethods}
            togglePayment={togglePayment}
            locationKey={locationKey}
            setLocationKey={setLocationKey}
            landmark={landmark}
            setLandmark={setLandmark}
            homePin={homePin}
            gigPinSource={gigPinSource}
            setGigPinSource={setGigPinSource}
            customPin={customGigPin}
            setCustomPin={setCustomGigPin}
            pinError={pinError}
            timing={timing}
            setTiming={setTiming}
            scheduledAt={scheduledAt}
            setScheduledAt={setScheduledAt}
            duration={duration}
            setDuration={setDuration}
            isNegotiable={isNegotiable}
            setIsNegotiable={setIsNegotiable}
            amountRef={amountRef}
            onAmountBlur={handleAmountBlur}
            paymentRef={paymentRef}
            showErrors={showErrors}
            errors={errors}
            err={err}
            isFormDisabled={isFormDisabled}
          />
        )}

        {currentStep === 'review' && (
          <StepReview
            title={title}
            category={category}
            description={description}
            compensationType={compensationType}
            amount={amountNum}
            paymentMethods={paymentMethods}
            locationKey={locationKey}
            landmark={landmark}
            timing={timing}
            scheduledAt={scheduledAt}
            duration={duration}
            images={images}
            isNegotiable={isNegotiable}
          />
        )}
      </form>

      <div className="shrink-0 border-t border-border px-4 py-3 bg-background/95 backdrop-blur">
        {currentStep !== 'review' ? (
          <div className="flex items-center justify-center gap-3">
            {currentStepIndex > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={goToPrevStep}
                disabled={isFormDisabled}
                className="flex-1"
              >
                <ChevronLeft className="size-3.5 mr-1.5" aria-hidden="true" />
                Back
              </Button>
            )}
            <Button
              type="button"
              onClick={() => {
                goToNextStep()
                if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0
              }}
              disabled={!canContinue}
              className="flex-1"
            >
              {currentStepIndex === STEPS.length - 2 ? 'Review' : 'Continue'}
              <ChevronLeft className="size-3.5 ml-1.5 -rotate-180" aria-hidden="true" />
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={goToPrevStep}
              disabled={isFormDisabled}
              className="flex-1"
            >
              <ChevronLeft className="size-3.5 mr-1.5" aria-hidden="true" />
              Back
            </Button>
            <Button
              type="button"
              onClick={handlePublishGig}
              className="flex-1"
              disabled={isFormDisabled}
            >
              <Check aria-hidden="true" />
              Publish gig
            </Button>
          </div>
        )}
      </div>

      <Dialog open={confirmationStep !== 'idle'} onOpenChange={(open) => !open && handleCancelConfirmation()}>
        <DialogContent showCloseButton={false} className="max-w-md">
          <DialogHeader>
            {confirmationStep === 'searching' && (
              <>
                <DialogTitle className="flex items-center gap-2">
                  <Search className="size-5 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
                  Searching for gigsters
                </DialogTitle>
                <DialogDescription>
                  Looking for active nearby gigsters in your area...
                </DialogDescription>
              </>
            )}
            {confirmationStep === 'confirm' && (
              <>
                <DialogTitle className="flex items-center gap-2">
                  {searchError ? (
                    <AlertCircle className="size-5 text-destructive" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="size-5 text-success" aria-hidden="true" />
                  )}
                  {searchError ? 'Search completed with issues' : nearbyGigstersCount > 0
                    ? `Found ${nearbyGigstersCount} gigster${nearbyGigstersCount !== 1 ? 's' : ''} within ${searchRadiusKm} km`
                    : `No gigsters within ${searchRadiusKm} km`}
                </DialogTitle>
                <DialogDescription className="space-y-2">
                  {searchError ? (
                    <>
                      <span className="text-destructive">{searchError}</span>
                      <br />
                      <span className="text-muted-foreground">You can still post your gig, but notifications may not reach nearby gigsters.</span>
                    </>
                  ) : nearbyGigstersCount > 0 ? (
                    <span className="block text-muted-foreground">We'll notify matching gigsters in your area once posted.</span>
                  ) : (
                    <span className="block text-muted-foreground">Widen the distance, or publish anyway so gigsters can discover and apply.</span>
                  )}
                  <span className="block rounded-xl border border-border bg-muted/50 p-3 text-sm font-medium">
                    Publishing is free (0 GigCoins). A one-time screening fee applies only after an applicant applies.
                  </span>
                </DialogDescription>
                <div className="mt-3 flex flex-wrap gap-2" aria-label="Search distance">
                  {RADIUS_PRESETS.map((km) => (
                    <button
                      key={km}
                      type="button"
                      aria-pressed={searchRadiusKm === km}
                      onClick={() => {
                        setSearchRadiusKm(km)
                        void handleSearchNearbyGigsters(pendingJobData, km)
                      }}
                      className={cn(chip, 'px-2 text-xs', searchRadiusKm === km ? chipOn : chipOff)}
                    >
                      {radiusLabel(km)}
                    </button>
                  ))}
                </div>
              </>
            )}
            {confirmationStep === 'publishing' && (
              <>
                <DialogTitle className="flex items-center gap-2">
                  <Loader2 className="size-5 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
                  Publishing your gig
                </DialogTitle>
                <DialogDescription>
                  Uploading photos and creating your gig...
                </DialogDescription>
              </>
            )}
          </DialogHeader>

          {confirmationStep === 'confirm' && (
            <DialogFooter className="flex flex-row items-center gap-3">
              <Button
                variant="outline"
                onClick={handleCancelConfirmation}
                disabled={isUploading}
                className="flex-1 whitespace-nowrap"
              >
                <X className="size-3.5 mr-1.5" aria-hidden="true" />
                Cancel Post
              </Button>
              <Button
                onClick={handleConfirmPost}
                disabled={isUploading}
                className="flex-1 whitespace-nowrap"
              >
                Post
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
      </div>
    </RequireAuth>
  )
}

function ProgressStepper({ currentStep }: { currentStep: StepId }) {
  const currentStepIndex = STEPS.findIndex((s) => s.id === currentStep)

  return (
    <div className="shrink-0 sticky top-0 z-20 bg-background/95 backdrop-blur border-b border-border px-4 py-3">
      <div className="relative max-w-md mx-auto">
        <div className="absolute top-1/2 left-0 right-0 h-1 bg-border -translate-y-1/2" />
        <div className="relative flex justify-between">
          {STEPS.map((step, index) => {
            const isCompleted = index < currentStepIndex
            const isActive = index === currentStepIndex
            const Icon = step.icon
            return (
              <div key={step.id} className="flex flex-col items-center gap-1.5 relative z-10">
                <div
                  className={cn(
                    'size-10 rounded-full flex items-center justify-center transition-all duration-200 border-2',
                    isCompleted
                      ? 'bg-primary border-primary text-primary-foreground'
                      : isActive
                      ? 'bg-primary border-primary text-primary-foreground ring-4 ring-primary/20'
                      : 'bg-background border-border text-muted-foreground',
                  )}
                >
                  {isCompleted ? (
                    <Check className="size-5" aria-hidden="true" />
                  ) : (
                    <Icon className={cn('size-5', isActive && 'stroke-2.5')} aria-hidden="true" />
                  )}
                </div>
                <span
                  className={cn(
                    'text-[11px] font-semibold text-center w-24',
                    isActive ? 'text-[var(--accent-ink)]' : 'text-muted-foreground',
                  )}
                >
                  {step.label}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function StepDetails({
  title,
  setTitle,
  category,
  setCategory,
  description,
  setDescription,
  images,
  onPickImages,
  removeImage,
  imagesScrollRef,
  titleRef,
  categoryRef,
  showErrors,
  errors,
  err,
  isFormDisabled,
  speechRecognitionSupported,
  autoShowVoiceTutorial,
  isPolishingVoiceText,
  voicePolishUnavailable,
  canRevertVoiceText,
  onRevertVoiceText,
  onVoiceInput,
}: {
  title: string
  setTitle: (v: string) => void
  category: JobCategory
  setCategory: (v: JobCategory) => void
  description: string
  setDescription: (v: string) => void
  images: GigImage[]
  onPickImages: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>
  removeImage: (index: number) => void
  imagesScrollRef: React.RefObject<HTMLDivElement | null>
  titleRef: React.RefObject<HTMLInputElement | null>
  categoryRef: React.RefObject<HTMLFieldSetElement | null>
  showErrors: boolean
  errors: Record<ErrorKey, string | null>
  err: (key: ErrorKey) => React.ReactNode
  isFormDisabled: boolean
  speechRecognitionSupported: boolean
  autoShowVoiceTutorial: boolean
  isPolishingVoiceText: boolean
  voicePolishUnavailable: boolean
  canRevertVoiceText: boolean
  onRevertVoiceText: () => void
  onVoiceInput: () => void
}) {
  const MAX_IMAGES = 4
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="title">What do you need done?</Label>
          <div className="flex items-center gap-2">
            {isPolishingVoiceText ? (
              <span role="status" className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                Polishing text…
              </span>
            ) : voicePolishUnavailable ? (
              <span role="status" className="text-[11px] text-muted-foreground">Using cleaned text</span>
            ) : null}
            {canRevertVoiceText ? (
              <button
                type="button"
                className="text-[11px] font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
                onClick={onRevertVoiceText}
              >
                Revert to raw voice text
              </button>
            ) : null}
            <FeatureTutorialModal
              tutorialId="post-gig"
              title="Posting a Gig"
              description="A quick guide to creating and publishing your gig."
              steps={POST_GIG_TUTORIAL_STEPS}
              autoShow
            />
          </div>
        </div>
        <div className="relative">
          <Input
            ref={titleRef}
            id="title"
            value={title}
            maxLength={500}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Pabili ng kape sa Upaya Cafe"
            className="h-11 bg-card pr-20"
            aria-invalid={showErrors && Boolean(errors.title)}
            disabled={isFormDisabled}
          />
          <FeatureTutorialModal
            tutorialId="voice-to-gig"
            title="Voice-to-Gig"
            description="Create a gig with your voice."
            steps={VOICE_TO_GIG_TUTORIAL_STEPS}
            autoShow={autoShowVoiceTutorial}
            triggerLabel=""
            triggerAriaLabel="How Voice-to-Gig works"
            triggerIcon={HelpCircle}
            triggerClassName="absolute top-1/2 right-11 z-10 h-9 w-9 min-h-[36px] min-w-[36px] -translate-y-1/2 rounded-lg border border-border bg-card p-0 text-muted-foreground hover:bg-muted hover:text-foreground"
          />
          {speechRecognitionSupported ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Speak your gig details"
              title="Speak your gig details"
              onClick={onVoiceInput}
              disabled={isFormDisabled}
              className="absolute top-1/2 right-1 size-10 min-h-[40px] min-w-[40px] -translate-y-1/2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Mic className="size-5" aria-hidden="true" />
            </Button>
          ) : (
            <p role="status" className="mt-1 text-xs text-muted-foreground">
              Voice input isn&apos;t available in this browser.
            </p>
          )}
        </div>
        {err('title')}
      </div>

      <fieldset ref={categoryRef} className="space-y-2">
        <legend className="text-sm font-medium">Category</legend>
        <div className="grid grid-cols-2 gap-2">
          {GIG_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => !isFormDisabled && setCategory(c)}
              className={cn(chip, 'text-left', category === c ? chipOn : chipOff)}
              disabled={isFormDisabled}
            >
              {CATEGORY_LABELS[c]}
            </button>
          ))}
        </div>
        {err('category')}
      </fieldset>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="description">Details</Label>
          {isPolishingVoiceText ? (
            <span role="status" className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <Loader2 className="size-3 animate-spin" aria-hidden="true" />
              Polishing text…
            </span>
          ) : voicePolishUnavailable ? (
            <span role="status" className="text-[11px] text-muted-foreground">Using cleaned text</span>
          ) : null}
        </div>
        <Textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Ano ang kailangan, gaano kalaki, may kailangan bang dalhin?"
          rows={4}
          className="bg-card"
          disabled={isFormDisabled}
        />
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Gig photos</legend>
        <p className="text-xs text-muted-foreground">
          Up to {MAX_IMAGES} photos. These help nearby helpers see what the gig involves.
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
                onClick={() => !isFormDisabled && removeImage(i)}
                aria-label={`Remove photo ${i + 1}`}
                className="absolute top-2 right-2 p-1.5 bg-black/60 rounded-full text-white hover:bg-black/80 transition-colors"
                disabled={isFormDisabled}
              >
                <span className="sr-only">Remove</span>
                <span aria-hidden="true">×</span>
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
                disabled={isFormDisabled}
              />
              <button
                type="button"
                onClick={() => !isFormDisabled && document.getElementById('images')?.click()}
                className="flex flex-col items-center justify-center w-full h-full"
                disabled={isFormDisabled}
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
    </div>
  )
}

function StepPayLocation({
  compensationType,
  setCompensationType,
  amount,
  setAmount,
  minGigAmount,
  paymentMethods,
  togglePayment,
  locationKey,
  setLocationKey,
  landmark,
  setLandmark,
  homePin,
  gigPinSource,
  setGigPinSource,
  customPin,
  setCustomPin,
  pinError,
  timing,
  setTiming,
  scheduledAt,
  setScheduledAt,
  duration,
  setDuration,
  isNegotiable,
  setIsNegotiable,
  amountRef,
  onAmountBlur,
  paymentRef,
  showErrors,
  errors,
  err,
  isFormDisabled,
}: {
  compensationType: CompensationType
  setCompensationType: (v: CompensationType) => void
  amount: string
  setAmount: (v: string) => void
  minGigAmount: number
  paymentMethods: PaymentMethod[]
  togglePayment: (m: PaymentMethod) => void
  locationKey: string
  setLocationKey: (v: string) => void
  landmark: string
  setLandmark: (v: string) => void
  homePin: Pin | null
  gigPinSource: 'home' | 'custom'
  setGigPinSource: (v: 'home' | 'custom') => void
  customPin: Pin | null
  setCustomPin: (v: Pin | null) => void
  pinError: string | null
  timing: JobTiming
  setTiming: (v: JobTiming) => void
  scheduledAt: string
  setScheduledAt: (v: string) => void
  duration: string
  setDuration: (v: string) => void
  isNegotiable: boolean
  setIsNegotiable: (v: boolean) => void
  amountRef: React.RefObject<HTMLInputElement | null>
  onAmountBlur: () => void
  paymentRef: React.RefObject<HTMLFieldSetElement | null>
  showErrors: boolean
  errors: Record<ErrorKey, string | null>
  err: (key: ErrorKey) => React.ReactNode
  isFormDisabled: boolean
}) {
  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Compensation</legend>
        <div className="grid grid-cols-2 gap-2">
          {(['FIXED', 'HOURLY'] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={compensationType === t}
              onClick={() => !isFormDisabled && setCompensationType(t)}
              className={cn(chip, compensationType === t ? chipOn : chipOff)}
              disabled={isFormDisabled}
            >
              {COMPENSATION_TYPE_LABELS[t]}
            </button>
          ))}
        </div>
        <Label htmlFor="amount" className="sr-only">
          Amount in pesos (required)
        </Label>
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-lg font-bold text-muted-foreground">
            ₱
          </span>
          <Input
            ref={amountRef}
            id="amount"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 6))}
            onBlur={onAmountBlur}
            placeholder={compensationType === 'HOURLY' ? '150' : '500'}
            className={cn(
              'h-12 bg-card pr-16 pl-8 text-lg font-bold',
              showErrors && errors.amount && 'border-destructive focus-visible:ring-destructive/40',
            )}
            aria-invalid={showErrors && Boolean(errors.amount)}
            disabled={isFormDisabled}
          />
          <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm text-muted-foreground">
            {compensationType === 'HOURLY' ? '/ hour' : 'total'}
          </span>
        </div>
        {err('amount') ??
          (amount === '' ? (
            <p className="text-xs text-muted-foreground">Required · minimum ₱{minGigAmount}</p>
          ) : null)}
        <div className="flex items-center justify-between gap-3 pt-1">
          <span id="post-negotiable-label" className="text-sm font-medium">Negotiable rate</span>
          <ToggleSwitch
            aria-labelledby="post-negotiable-label"
            checked={isNegotiable}
            onChange={setIsNegotiable}
            disabled={isFormDisabled}
          />
        </div>
        <div className="text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1"><RefreshCw className="size-3.5" aria-hidden="true" />Open to counter-offers from Gigsters</span>
        </div>
      </fieldset>

      <fieldset ref={paymentRef} className="space-y-2">
        <legend className="text-sm font-medium">Payment method</legend>
        <div className="grid grid-cols-3 gap-2">
          {PAYMENT_METHODS.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={paymentMethods.includes(m)}
              onClick={() => !isFormDisabled && togglePayment(m)}
              className={cn(chip, paymentMethods.includes(m) ? chipOn : chipOff)}
              disabled={isFormDisabled}
            >
              {PAYMENT_LABELS[m]}
            </button>
          ))}
        </div>
        {err('payment')}
      </fieldset>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="location">Barangay / City</Label>
          <LocationSelect
            id="location"
            value={locationKey}
            onValueChange={(value) => !isFormDisabled && setLocationKey(value)}
            className="h-11"
            disabled={isFormDisabled}
            ariaLabel="Barangay / City"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="landmark">Landmark (optional)</Label>
          <Input
            id="landmark"
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
            placeholder="e.g. Tapat ng sari-sari store, green gate"
            className="h-11 bg-card"
            disabled={isFormDisabled}
          />
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Gig location</legend>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={gigPinSource === 'home'}
              disabled={isFormDisabled || !homePin}
              onClick={() => setGigPinSource('home')}
              className={cn(chip, 'px-2 text-xs', gigPinSource === 'home' ? chipOn : chipOff)}
            >
              Use my home pin
            </button>
            <button
              type="button"
              aria-pressed={gigPinSource === 'custom'}
              disabled={isFormDisabled}
              onClick={() => setGigPinSource('custom')}
              className={cn(chip, 'px-2 text-xs', gigPinSource === 'custom' ? chipOn : chipOff)}
            >
              Set a different spot
            </button>
          </div>
          {gigPinSource === 'home' && homePin ? (
            <p className="text-xs text-muted-foreground">
              Your home pin is the centre of the nearby search.
            </p>
          ) : (
            <>
              <LocationPinPicker
                value={customPin}
                onChange={setCustomPin}
                height={180}
              />
              {!homePin ? (
                <p className="text-xs text-muted-foreground">
                  Set your home location in Profile to reuse it for future gigs.
                </p>
              ) : null}
            </>
          )}
          {pinError ? (
            <p className={cn('text-xs', showErrors ? 'text-destructive' : 'text-muted-foreground')}>{pinError}</p>
          ) : null}
        </fieldset>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">When?</legend>
        <div className="grid grid-cols-3 gap-2">
          {(['URGENT', 'SCHEDULED', 'FLEXIBLE'] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={timing === t}
              onClick={() => !isFormDisabled && setTiming(t)}
              className={cn(chip, 'px-2 text-xs', timing === t ? chipOn : chipOff)}
              disabled={isFormDisabled}
            >
              {TIMING_LABELS[t]}
            </button>
          ))}
        </div>
        {timing === 'SCHEDULED' ? (
          <ScheduledDateTime
            value={scheduledAt}
            onChange={setScheduledAt}
            disabled={isFormDisabled}
            // Review stays disabled until a date is set, so say why right away.
            aria-invalid={Boolean(errors.schedule) || Boolean(errors.pastDate)}
            error={errors.schedule || errors.pastDate || undefined}
          />
        ) : null}
        <Label htmlFor="duration" className="mt-2">
          Estimated duration (optional)
        </Label>
        <Input
          id="duration"
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          placeholder="e.g. 2-3 hours"
          className="h-11 bg-card"
          disabled={isFormDisabled}
        />
      </fieldset>
    </div>
  )
}

function StepReview({
  title,
  category,
  description,
  compensationType,
  amount,
  paymentMethods,
  locationKey,
  landmark,
  timing,
  scheduledAt,
  duration,
  images,
  isNegotiable,
}: {
  title: string
  category: JobCategory
  description: string
  compensationType: CompensationType
  amount: number
  paymentMethods: PaymentMethod[]
  locationKey: string
  landmark: string
  timing: JobTiming
  scheduledAt: string
  duration: string
  images: GigImage[]
  isNegotiable: boolean
}) {
  const loc = LOCATIONS.find((o) => `${o.barangay}|${o.city}` === locationKey) ?? LOCATIONS[0]
  const compensationLabel = compensationType === 'HOURLY' ? `${formatPeso(amount)}/hr` : formatPeso(amount)
  const timingLabel = TIMING_LABELS[timing]
  const categoryLabel = CATEGORY_LABELS[category]
  const scheduleText = timing === 'URGENT'
    ? 'Today, as soon as possible'
    : timing === 'SCHEDULED' && scheduledAt
    ? formatSchedule({ timing, scheduledAt })
    : 'Flexible schedule'

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5 space-y-5">
        <div className="flex items-start gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-[var(--accent-ink)]">
            <DollarSign className="size-5" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-bold text-foreground">{title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1 font-semibold text-foreground">{compensationLabel}</span>
              <span className="flex items-center gap-1">
                <MapPin className="size-3.5" aria-hidden="true" />
                {loc.barangay}, {loc.city}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="size-3.5" aria-hidden="true" />
                {timingLabel}
              </span>
              <span className="flex items-center gap-1">{categoryLabel}</span>
            </div>
            {landmark && (
              <p className="mt-2 text-sm text-muted-foreground">
                <span className="font-medium">Landmark: </span>{landmark}
              </p>
            )}
            {timing === 'SCHEDULED' && scheduledAt && (
              <p className="mt-2 text-sm text-muted-foreground">
                <span className="font-medium">Scheduled: </span>{scheduleText}
              </p>
            )}
            {duration && (
              <p className="mt-2 text-sm text-muted-foreground">
                <span className="font-medium">Estimated duration: </span>{duration}
              </p>
            )}
            {paymentMethods.length > 0 && (
              <p className="mt-2 text-sm text-muted-foreground">
                <span className="font-medium">Payment: </span>{paymentMethods.map((m) => PAYMENT_LABELS[m]).join(', ')}
              </p>
            )}
            {isNegotiable && (
              <p className="mt-2 text-sm text-muted-foreground">
                <span className="font-medium flex items-center gap-1">
                  <RefreshCw className="size-3.5" aria-hidden="true" />
                  Negotiable rate
                </span>
              </p>
            )}
            {images.length > 0 && (
              <p className="mt-2 text-sm text-muted-foreground">
                <span className="font-medium flex items-center gap-1">
                  <Image className="size-3.5" aria-hidden="true" />
                  {images.length} photo{images.length !== 1 ? 's' : ''} attached
                </span>
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5">
        <h3 className="text-lg font-bold text-foreground">Posting cost</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Free to publish (0 GigCoins). The screening fee is charged once only when you unlock applicants after someone applies.
        </p>
      </div>
    </div>

  )
}

const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
})

function formatPeso(amount: number) {
  return peso.format(amount)
}

function formatSchedule(job: Pick<{ timing: JobTiming; scheduledAt: string | null }, 'timing' | 'scheduledAt'>) {
  if (job.timing === 'URGENT') return 'Today, as soon as possible'
  if (job.timing === 'FLEXIBLE' || !job.scheduledAt) return 'Flexible schedule'
  const date = parseManilaDateTime(job.scheduledAt)
  if (!date) return 'Flexible schedule'
  const scheduleFormat = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
  return scheduleFormat.format(date)
}

function parseManilaDateTime(value: string | Date | null | undefined): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : new Date(value.getTime())
  }
  if (!value) return null

  const LOCAL_DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?)?$/
  const MANILA_UTC_OFFSET_MS = 8 * 60 * 60 * 1000

  const local = LOCAL_DATE_TIME_PATTERN.exec(value)
  if (local) {
    const year = Number(local[1])
    const month = Number(local[2])
    const day = Number(local[3])
    const hour = Number(local[4] ?? 0)
    const minute = Number(local[5] ?? 0)
    const second = Number(local[6] ?? 0)
    const millisecond = Number((local[7] ?? '').slice(0, 3).padEnd(3, '0') || 0)
    const wallTime = new Date(Date.UTC(year, month - 1, day, hour, minute, second, millisecond))

    if (
      wallTime.getUTCFullYear() !== year
      || wallTime.getUTCMonth() !== month - 1
      || wallTime.getUTCDate() !== day
      || hour > 23
      || minute > 59
      || second > 59
    ) {
      return null
    }

    return new Date(wallTime.getTime() - MANILA_UTC_OFFSET_MS)
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}