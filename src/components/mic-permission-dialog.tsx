import { Mic } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

/** Browser-specific steps for re-allowing the microphone; voice input stays dead until one is done. */
function permissionSteps() {
  const ua = navigator.userAgent
  const steps: string[] = []
  if (/android/i.test(ua)) {
    steps.push('In Chrome, tap the ⋮ menu → Settings → Site settings → Microphone → allow this site.')
  } else if (/iphone|ipad|ipod/i.test(ua)) {
    steps.push('In Safari, tap "aA" in the address bar → Website Settings → Microphone → Allow.')
  } else {
    steps.push('Click the lock/tune icon left of the address bar → Site settings → Microphone → Allow.')
  }
  steps.push('Then allow the browser itself: phone Settings → Apps → Chrome/Safari → Permissions → Microphone.')
  steps.push('Opened this from Messenger, Facebook or another app? Open the site in Chrome/Safari instead — app browsers block the mic.')
  steps.push('Already allowed? Reload the page once; an older version of the site blocked the microphone.')
  return steps
}

export function MicPermissionDialog({
  open,
  onOpenChange,
  onRetry,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onRetry: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mic className="size-5" aria-hidden="true" />
            Allow the microphone
          </DialogTitle>
          <DialogDescription>
            Your browser is blocking voice input for this site. Allow the microphone once, then try again.
          </DialogDescription>
        </DialogHeader>
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm leading-snug text-foreground">
          {permissionSteps().map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <DialogFooter showCloseButton>
          <Button
            type="button"
            onClick={() => {
              onOpenChange(false)
              onRetry()
            }}
          >
            Try again
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
