import { useCallback } from 'react'
import { useNavigate } from 'react-router'

/** Steps back through in-app history; with none (fresh or external landing) goes to `fallback` instead of leaving the app. */
export function useGoBack(fallback: string) {
  const navigate = useNavigate()
  return useCallback(() => {
    // React Router's own entry index: 0 means no earlier in-app page (history.length counts other sites too).
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1)
    else navigate(fallback, { replace: true })
  }, [navigate, fallback])
}
