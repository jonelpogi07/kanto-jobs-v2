import { createContext, useContext, useState, useCallback, ReactNode } from 'react'
import type { JobCategory, JobTiming, PaymentMethod } from '@/types'

export interface PostJobModalDraft {
  title: string
  description: string
  category?: JobCategory
  amount?: string
  scheduledAt?: string
  paymentMethods?: PaymentMethod[]
  timing?: JobTiming
  isNegotiable?: boolean
  locationKey?: string
  landmark?: string
  rawVoiceTitle?: string
  rawVoiceDescription?: string
}

interface PostJobModalContextValue {
  isOpen: boolean
  draft: PostJobModalDraft | null
  voiceSheetOpen: boolean
  voiceAutoStart: boolean
  open: (draft?: PostJobModalDraft) => void
  close: () => void
  openVoiceToGig: (autoStart?: boolean) => void
  closeVoiceToGig: () => void
}

const PostJobModalContext = createContext<PostJobModalContextValue | null>(null)

export function PostJobModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [draft, setDraft] = useState<PostJobModalDraft | null>(null)
  const [voiceSheetOpen, setVoiceSheetOpen] = useState(false)
  const [voiceAutoStart, setVoiceAutoStart] = useState(false)

  const open = useCallback((initialDraft?: PostJobModalDraft) => {
    setDraft(initialDraft ?? null)
    setIsOpen(true)
  }, [])
  const close = useCallback(() => {
    setIsOpen(false)
    setDraft(null)
  }, [])
  const openVoiceToGig = useCallback((autoStart = false) => {
    setVoiceAutoStart(autoStart)
    setVoiceSheetOpen(true)
  }, [])
  const closeVoiceToGig = useCallback(() => {
    setVoiceSheetOpen(false)
    setVoiceAutoStart(false)
  }, [])

  return (
    <PostJobModalContext.Provider
      value={{ isOpen, draft, voiceSheetOpen, voiceAutoStart, open, close, openVoiceToGig, closeVoiceToGig }}
    >
      {children}
    </PostJobModalContext.Provider>
  )
}

export function usePostJobModal() {
  const ctx = useContext(PostJobModalContext)
  if (!ctx) throw new Error('usePostJobModal must be used within PostJobModalProvider')
  return ctx
}