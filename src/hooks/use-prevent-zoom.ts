import { useEffect } from 'react'

const editableTargetSelector =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

function isEditableTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(editableTargetSelector) !== null
}

export function usePreventZoom(): void {
  useEffect(() => {
    let lastTouchEnd: number | null = null
    let isPinching = false

    const preventGesture = (event: Event) => {
      if (event.cancelable) {
        event.preventDefault()
      }
    }

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length > 1) {
        isPinching = true
        lastTouchEnd = null
        preventGesture(event)
      }
    }

    const handleTouchEnd = (event: TouchEvent) => {
      if (isPinching) {
        if (event.touches.length === 0) {
          isPinching = false
        }
        lastTouchEnd = null
        return
      }

      if (isEditableTarget(event.target)) {
        lastTouchEnd = null
        return
      }

      const now = event.timeStamp
      if (lastTouchEnd !== null && now - lastTouchEnd < 300) {
        preventGesture(event)
        lastTouchEnd = null
        return
      }

      lastTouchEnd = now
    }

    const handleTouchCancel = () => {
      isPinching = false
      lastTouchEnd = null
    }

    const nonPassiveCapture = { capture: true, passive: false }
    document.addEventListener('touchstart', handleTouchStart, nonPassiveCapture)
    document.addEventListener('touchend', handleTouchEnd, nonPassiveCapture)
    document.addEventListener('touchcancel', handleTouchCancel, true)
    document.addEventListener('gesturestart', preventGesture, nonPassiveCapture)
    document.addEventListener('gesturechange', preventGesture, nonPassiveCapture)
    document.addEventListener('gestureend', preventGesture, nonPassiveCapture)

    return () => {
      document.removeEventListener('touchstart', handleTouchStart, true)
      document.removeEventListener('touchend', handleTouchEnd, true)
      document.removeEventListener('touchcancel', handleTouchCancel, true)
      document.removeEventListener('gesturestart', preventGesture, true)
      document.removeEventListener('gesturechange', preventGesture, true)
      document.removeEventListener('gestureend', preventGesture, true)
    }
  }, [])
}
