import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from 'react'
import {
  Briefcase,
  CalendarDays,
  Camera,
  Check,
  Clock,
  Coins,
  CreditCard,
  FileText,
  MapPin,
  MessageCircle,
  Mic,
  Search,
  Send,
  Sparkles,
  Store,
  UserRound,
  Wallet,
  Wrench,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

export interface FeatureTutorialStep {
  title: string
  description: string
  icon?: LucideIcon
  badge?: string
  visual?: ReactNode
}

const HIDE_TUTORIAL_BUTTONS_KEY = 'kanto_hide_tutorial_buttons'
const TUTORIAL_BUTTONS_VISIBILITY_EVENT = 'kanto:tutorial-buttons-visibility-change'

function readHideTutorialButtons() {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(HIDE_TUTORIAL_BUTTONS_KEY) === 'true'
  } catch (error) {
    console.error('Unable to read tutorial button preference from localStorage.', error)
    return false
  }
}

export function useHideTutorialButtons(): readonly [boolean, (hidden: boolean) => void] {
  const [hidden, setHidden] = useState(readHideTutorialButtons)

  useEffect(() => {
    function syncPreference() {
      setHidden(readHideTutorialButtons())
    }

    window.addEventListener('storage', syncPreference)
    window.addEventListener(TUTORIAL_BUTTONS_VISIBILITY_EVENT, syncPreference)
    return () => {
      window.removeEventListener('storage', syncPreference)
      window.removeEventListener(TUTORIAL_BUTTONS_VISIBILITY_EVENT, syncPreference)
    }
  }, [])

  function updatePreference(nextHidden: boolean) {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(HIDE_TUTORIAL_BUTTONS_KEY, String(nextHidden))
      } catch (error) {
        console.error('Unable to save tutorial button preference to localStorage.', error)
      }
      window.dispatchEvent(new Event(TUTORIAL_BUTTONS_VISIBILITY_EVENT))
    }
    setHidden(nextHidden)
  }

  return [hidden, updatePreference]
}

interface FeatureTutorialModalProps {
  tutorialId: string
  title: string
  description: string
  steps: FeatureTutorialStep[]
  autoShow?: boolean
  triggerLabel?: string
  triggerAriaLabel?: string
  triggerClassName?: string
  triggerIcon?: LucideIcon
  onDismiss?: () => void
}

function getSeenKey(tutorialId: string) {
  return `kanto_tutorial_seen_${tutorialId.replace(/-/g, '_')}`
}

export function hasSeenTutorial(tutorialId: string) {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(getSeenKey(tutorialId)) === 'true'
  } catch (error) {
    console.error('Unable to read tutorial state from localStorage.', error)
    return false
  }
}

function markTutorialSeen(tutorialId: string) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(getSeenKey(tutorialId), 'true')
  } catch (error) {
    console.error('Unable to save tutorial state to localStorage.', error)
  }
}

export function FeatureTutorialModal({
  tutorialId,
  title,
  description,
  steps,
  autoShow = false,
  triggerLabel = 'How it works',
  triggerAriaLabel,
  triggerClassName,
  triggerIcon: TriggerIcon,
  onDismiss,
}: FeatureTutorialModalProps) {
  const [open, setOpen] = useState(false)
  const [activeStep, setActiveStep] = useState(0)
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward')
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const [tutorialButtonsHidden] = useHideTutorialButtons()

  useEffect(() => {
    if (autoShow && !hasSeenTutorial(tutorialId)) {
      setActiveStep(0)
      setOpen(true)
    }
  }, [autoShow, tutorialId])

  const step = steps[activeStep]
  if (!step || steps.length === 0) return null

  function dismiss() {
    handleOpenChange(false)
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && open) {
      markTutorialSeen(tutorialId)
      onDismiss?.()
    }
    if (nextOpen) setActiveStep(0)
    setOpen(nextOpen)
  }

  function moveToStep(nextIndex: number) {
    if (nextIndex < 0 || nextIndex >= steps.length) return
    setDirection(nextIndex > activeStep ? 'forward' : 'backward')
    setActiveStep(nextIndex)
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    const touch = event.changedTouches[0]
    touchStart.current = { x: touch.clientX, y: touch.clientY }
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStart.current
    touchStart.current = null
    if (!start) return
    const touch = event.changedTouches[0]
    const deltaX = touch.clientX - start.x
    const deltaY = touch.clientY - start.y
    if (Math.abs(deltaX) < 48 || Math.abs(deltaY) > 80) return
    if (deltaX < 0) moveToStep(activeStep + 1)
    else moveToStep(activeStep - 1)
  }

  const StepIcon = step.icon ?? Sparkles

  return (
    <>
      {!tutorialButtonsHidden ? (
        <Button
          type="button"
          variant="ghost"
          aria-label={triggerAriaLabel ?? `How ${title} works`}
          title={triggerAriaLabel ?? `How ${title} works`}
          className={cn(
            'h-8 shrink-0 gap-1 rounded-full px-2 text-xs font-semibold text-muted-foreground hover:text-foreground',
            triggerClassName,
          )}
          onClick={() => {
            setActiveStep(0)
            setOpen(true)
          }}
        >
          {TriggerIcon && <TriggerIcon className="size-4 shrink-0" aria-hidden="true" />}
          {triggerLabel && triggerLabel}
        </Button>
      ) : null}
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          showCloseButton={false}
          className="fixed top-auto bottom-0 left-1/2 flex max-h-[88dvh] w-full max-w-none -translate-x-1/2 translate-y-0 flex-col gap-0 overflow-hidden rounded-t-3xl border-border bg-card p-0 text-card-foreground shadow-2xl sm:top-1/2 sm:bottom-auto sm:max-w-md sm:-translate-y-1/2 sm:rounded-3xl"
        >
          <header className="relative flex shrink-0 items-center gap-3 border-b border-border px-5 pb-4 pt-5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-[var(--accent-ink)]">
              <StepIcon className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1 pr-10">
              <DialogTitle className="truncate text-base font-extrabold">{title}</DialogTitle>
              <DialogDescription className="mt-0.5 text-xs">{description}</DialogDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close tutorial"
              className="absolute right-4 top-4 size-9 rounded-xl text-muted-foreground"
              onClick={dismiss}
            >
              <X className="size-5" aria-hidden="true" />
            </Button>
          </header>

          <div
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div
              key={activeStep}
              className={cn(
                'space-y-4 animate-in fade-in duration-200',
                direction === 'forward' ? 'slide-in-from-right-3' : 'slide-in-from-left-3',
              )}
            >
              {step.badge && (
                <span className="inline-flex rounded-full border border-[var(--accent-border)] bg-primary-soft px-2.5 py-1 text-[11px] font-bold text-[var(--accent-ink)]">
                  {step.badge}
                </span>
              )}
              <div>
                <h3 className="text-xl font-extrabold tracking-tight text-foreground">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.description}</p>
              </div>
              {step.visual}
            </div>
          </div>

          <footer className="shrink-0 space-y-4 border-t border-border bg-muted/30 px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 sm:pb-5">
            <div className="flex items-center justify-center gap-2" aria-label={`Step ${activeStep + 1} of ${steps.length}`}>
              {steps.map((_item, index) => (
                <span
                  key={index}
                  aria-current={index === activeStep ? 'step' : undefined}
                  className={cn(
                    'h-1.5 rounded-full transition-all duration-200',
                    index === activeStep ? 'w-6 bg-primary' : 'w-1.5 bg-border',
                  )}
                />
              ))}
              <span className="ml-1 text-xs font-semibold tabular-nums text-muted-foreground">
                {activeStep + 1} of {steps.length}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <Button type="button" variant="outline" className="min-h-10 rounded-xl" disabled={activeStep === 0} onClick={() => moveToStep(activeStep - 1)}>
                Back
              </Button>
              <Button type="button" variant="ghost" className="min-h-10 rounded-xl text-muted-foreground" onClick={dismiss}>
                Skip
              </Button>
              <Button type="button" className="min-h-10 min-w-24 rounded-xl font-bold" onClick={() => activeStep === steps.length - 1 ? dismiss() : moveToStep(activeStep + 1)}>
                {activeStep === steps.length - 1 ? 'Got it' : 'Next'}
              </Button>
            </div>
          </footer>
        </DialogContent>
      </Dialog>
    </>
  )
}

export const VOICE_TO_GIG_TUTORIAL_STEPS: FeatureTutorialStep[] = [
  {
    title: 'Tap and speak naturally',
    description: 'Start voice entry with the mic beside “What do you need done?” on the Details step, or press and hold + Post Gig. Speak naturally in English, Tagalog, or a mix of both.',
    icon: Mic,
    badge: 'Voice-to-Gig',
    visual: (
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-muted/50 p-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Mic className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold text-foreground">Try saying</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">“Pabili ng groceries, please.”</p>
        </div>
      </div>
    ),
  },
  {
    title: 'Mention the details you know',
    description: 'Say the task, budget, barangay or landmark, day, and payment method. As you speak, the live detection blocks light up with details the app recognizes.',
    icon: Sparkles,
    visual: (
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: 'Task', value: 'Pick up groceries', icon: Briefcase },
          { label: 'Budget', value: '₱500', icon: Wallet },
          { label: 'Place', value: 'Near the palengke', icon: MapPin },
          { label: 'Day', value: 'Friday', icon: CalendarDays },
          { label: 'Payment', value: 'GCash', icon: Check },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-[var(--accent-border)] bg-primary-soft/60 p-3 last:col-span-2">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[var(--accent-ink)]">
              <Icon className="size-3.5" aria-hidden="true" />
              {label}
            </p>
            <p className="mt-1 truncate text-sm font-semibold text-foreground">{value}</p>
          </div>
        ))}
        <p className="col-span-2 text-xs text-muted-foreground">Spoken budgets like “isang libo” work too.</p>
      </div>
    ),
  },
  {
    title: 'Review before you post',
    description: 'Voice entry stops after 5 seconds of silence. You can also finish with “that’s all” or “yun lang.” Review the filled-in fields, make edits, then submit when everything looks right.',
    icon: Check,
    visual: (
      <div className="space-y-3 rounded-2xl border border-border bg-muted/50 p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-foreground">Listening</span>
          <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-bold text-[var(--accent-ink)]">Stops after 5 sec</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground">“that’s all”</span>
          <span className="rounded-full border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground">“yun lang”</span>
        </div>
      </div>
    ),
  },
]

export const APPLY_TO_GIG_TUTORIAL_STEPS: FeatureTutorialStep[] = [
  {
    title: 'Check the gig details and pay',
    description: 'Review the runner fee or budget, payment method, schedule, barangay or location, and the task or order details before you apply.',
    icon: Wallet,
    badge: 'Apply to Gig',
    visual: (
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: 'Pay', value: 'Runner fee or budget', icon: Wallet },
          { label: 'Payment', value: 'Available methods', icon: Check },
          { label: 'Schedule', value: 'When it is needed', icon: CalendarDays },
          { label: 'Location', value: 'Barangay and landmark', icon: MapPin },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-border bg-muted/50 p-3">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[var(--accent-ink)]">
              <Icon className="size-3.5" aria-hidden="true" />
              {label}
            </p>
            <p className="mt-1 text-sm font-semibold text-foreground">{value}</p>
          </div>
        ))}
        <p className="col-span-2 text-xs text-muted-foreground">Read the description and order items too, so you know what the task involves.</p>
      </div>
    ),
  },
  {
    title: 'Send a clear, short pitch',
    description: 'Use Quick add chips like “May sariling motor ako.” or “Malapit lang ako, 5 mins away.”, then add a short message that explains why you are a good fit.',
    icon: Send,
    visual: (
      <div className="space-y-3 rounded-2xl border border-border bg-muted/50 p-4">
        <p className="text-xs font-bold text-muted-foreground">Quick add</p>
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full border border-[var(--accent-border)] bg-primary-soft px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)]">+ May sariling motor ako.</span>
          <span className="rounded-full border border-[var(--accent-border)] bg-primary-soft px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)]">+ Malapit lang ako, 5 mins away.</span>
        </div>
        <p className="rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground">Or type a short, clear message of your own.</p>
      </div>
    ),
  },
  {
    title: 'Track your application in My Gigs',
    description: 'Open My Gigs → Applied by Me to check your Pending status. You can cancel your application if needed. Messaging and contact details unlock once the client screens or accepts your application.',
    icon: Briefcase,
    visual: (
      <div className="space-y-2 rounded-2xl border border-border bg-muted/50 p-4">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2.5">
          <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Briefcase className="size-4 text-[var(--accent-ink)]" aria-hidden="true" />
            Applied by Me
          </span>
          <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-bold text-[var(--accent-ink)]">Pending</span>
        </div>
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Cancel if your plans change. Contact and messaging unlock when the client screens or accepts you.
        </p>
        <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <MessageCircle className="size-4 text-[var(--accent-ink)]" aria-hidden="true" />
          Wait for the client to review your pitch.
        </p>
      </div>
    ),
  },
]

export const POST_GIG_TUTORIAL_STEPS: FeatureTutorialStep[] = [
  {
    title: 'Describe the task',
    description: 'On Details, say what you need done in the title or use the mic for voice input. Choose a category, add task details (up to 500 characters), and attach up to 4 photos.',
    icon: FileText,
    badge: 'Post a Gig',
    visual: (
      <div className="space-y-3 rounded-2xl border border-border bg-muted/50 p-4">
        <div className="rounded-xl border border-border bg-card p-3">
          <p className="flex items-center gap-2 text-xs font-bold text-foreground">
            <FileText className="size-4 text-[var(--accent-ink)]" aria-hidden="true" />
            What do you need done?
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Add a clear title and task details</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {['Errands & Delivery', 'Home Repair', 'Cleaning', 'Events', 'Digital/Admin'].map((category) => (
            <span key={category} className="rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground">
              {category}
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>Details up to 500 characters</span>
          <span className="inline-flex shrink-0 items-center gap-1">
            <Camera className="size-3.5" aria-hidden="true" />
            Up to 4 photos
          </span>
        </div>
      </div>
    ),
  },
  {
    title: 'Set pay, location, and schedule',
    description: 'Choose Per Gig or Per Hour, enter your rate, and optionally mark it Negotiable. Select Cash, GCash, or Maya, set the Barangay / City and an optional landmark, then choose Today / Urgent, Specific date, or Flexible.',
    icon: Wallet,
    visual: (
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: 'Rate', value: 'Per Gig or Per Hour', icon: Wallet },
          { label: 'Payment', value: 'Cash · GCash · Maya', icon: CreditCard },
          { label: 'Location', value: 'Barangay / City + landmark', icon: MapPin },
          { label: 'When?', value: 'Today · Date · Flexible', icon: CalendarDays },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-border bg-muted/50 p-3">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[var(--accent-ink)]">
              <Icon className="size-3.5" aria-hidden="true" />
              {label}
            </p>
            <p className="mt-1 text-sm font-semibold text-foreground">{value}</p>
          </div>
        ))}
        <p className="col-span-2 text-xs text-muted-foreground">You can also turn on Negotiable rate.</p>
      </div>
    ),
  },
  {
    title: 'Review your gig and GigCoins',
    description: 'Check the full gig summary and GigCoins summary, including the posting fee and your remaining balance. When everything looks right, tap Publish gig.',
    icon: Coins,
    visual: (
      <div className="space-y-2 rounded-2xl border border-border bg-muted/50 p-4">
        <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5">
          <Check className="size-4 text-[var(--accent-ink)]" aria-hidden="true" />
          <span className="text-sm font-semibold text-foreground">Gig details summary</span>
        </div>
        <div className="rounded-xl border border-[var(--accent-border)] bg-primary-soft p-3">
          <p className="flex items-center gap-2 text-sm font-bold text-[var(--accent-ink)]">
            <Coins className="size-4" aria-hidden="true" />
            GigCoins summary
          </p>
          <div className="mt-2 space-y-1 text-xs text-foreground">
            <p className="flex justify-between gap-3"><span>Posting fee</span><span>Shown before publish</span></p>
            <p className="flex justify-between gap-3"><span>Remaining balance</span><span>After the fee</span></p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Publish only after you have checked both summaries.</p>
      </div>
    ),
  },
]

export const VOICE_SEARCH_TUTORIAL_STEPS: FeatureTutorialStep[] = [
  {
    title: 'Tap the search-bar mic',
    description: 'Tap the microphone inside the Explore search bar and speak your search. The listening indicator shows while your speech is being captured.',
    icon: Mic,
    badge: 'Voice Search',
    visual: (
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-muted/50 p-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate text-sm text-muted-foreground">Listening...</span>
        </div>
        <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-destructive text-white">
          <Mic className="size-5" aria-hidden="true" />
          <span className="absolute right-1 top-1 size-2 animate-pulse rounded-full bg-white" />
        </span>
      </div>
    ),
  },
  {
    title: 'Jump to the right tab',
    description: 'Mention a merchant, gigster, service, or gig in your search. Explore automatically switches to the matching tab and filters its results.',
    icon: Sparkles,
    visual: (
      <div className="space-y-3 rounded-2xl border border-border bg-muted/50 p-4">
        <p className="text-xs font-bold text-muted-foreground">Say a category to switch tabs</p>
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: 'Gigs', icon: Briefcase },
            { label: 'Gigsters', icon: UserRound },
            { label: 'Merchant', icon: Store },
            { label: 'Services', icon: Wrench },
          ].map(({ label, icon: Icon }) => (
            <span key={label} className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5 text-sm font-semibold text-foreground">
              <Icon className="size-4 text-[var(--accent-ink)]" aria-hidden="true" />
              {label}
            </span>
          ))}
        </div>
      </div>
    ),
  },
  {
    title: 'Speak naturally—small slips are okay',
    description: 'Conversational lead-ins like “I’m looking for” are cleaned up automatically. Minor spelling or accent differences can still match relevant local results.',
    icon: Sparkles,
    visual: (
      <div className="space-y-2 rounded-2xl border border-border bg-muted/50 p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">You can say</p>
        <p className="rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground">“I’m looking for a plumber”</p>
        <div className="flex items-center justify-center text-[var(--accent-ink)]">
          <span className="h-px flex-1 bg-[var(--accent-border)]" />
          <span className="px-2 text-xs font-semibold">cleaned up</span>
          <span className="h-px flex-1 bg-[var(--accent-border)]" />
        </div>
        <p className="rounded-xl border border-[var(--accent-border)] bg-primary-soft px-3 py-2.5 text-sm font-semibold text-[var(--accent-ink)]">plumber</p>
      </div>
    ),
  },
]
