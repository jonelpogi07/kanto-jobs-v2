import { useEffect } from 'react'

const DEFAULT_TITLE = 'Kanto-Jobs | Hyperlocal Gigs in Your Barangay'

export function useDocumentTitle(title: string | null | undefined) {
  useEffect(() => {
    const previousTitle = document.title
    const newTitle = title ? `${title} | Kanto-Jobs` : DEFAULT_TITLE
    document.title = newTitle
    return () => {
      document.title = previousTitle
    }
  }, [title])
}

export function useJobDocumentTitle(jobTitle: string | null | undefined, isLoading: boolean) {
  useEffect(() => {
    if (isLoading) return
    const previousTitle = document.title
    const newTitle = jobTitle ? `${jobTitle} | Kanto-Jobs` : DEFAULT_TITLE
    document.title = newTitle
    return () => {
      document.title = previousTitle
    }
  }, [jobTitle, isLoading])
}