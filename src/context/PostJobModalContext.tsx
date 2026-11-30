import { createContext, useContext, useState, useCallback, ReactNode } from 'react'

interface PostJobModalContextValue {
  isOpen: boolean
  open: () => void
  close: () => void
}

const PostJobModalContext = createContext<PostJobModalContextValue | null>(null)

export function PostJobModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)

  const open = useCallback(() => setIsOpen(true), [])
  const close = useCallback(() => setIsOpen(false), [])

  return (
    <PostJobModalContext.Provider value={{ isOpen, open, close }}>
      {children}
    </PostJobModalContext.Provider>
  )
}

export function usePostJobModal() {
  const ctx = useContext(PostJobModalContext)
  if (!ctx) throw new Error('usePostJobModal must be used within PostJobModalProvider')
  return ctx
}