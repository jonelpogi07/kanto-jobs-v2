import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'kanto-theme'
const DARK_CLASS = 'dark'
const THEME_COLOR_LIGHT = '#f7f8fb'
const THEME_COLOR_DARK = '#0a1020'

interface ThemeContextValue {
  theme: Theme
  resolvedTheme: 'light' | 'dark'
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function getStoredTheme(): Theme {
  if (typeof localStorage === 'undefined') return 'light'
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === 'light' || raw === 'dark') return raw
  } catch {
    // localStorage may be unavailable or blocked by the browser
  }
  return 'light'
}

function computeResolved(theme: Theme): 'light' | 'dark' {
  return theme
}

function syncThemeColor(resolved: 'light' | 'dark') {
  if (typeof document === 'undefined') return
  const color = resolved === 'dark' ? THEME_COLOR_DARK : THEME_COLOR_LIGHT
  let meta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null
  if (!meta) {
    meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.appendChild(meta)
  }
  meta.content = color
}

function applyTheme(theme: Theme): 'light' | 'dark' {
  const resolved = computeResolved(theme)
  if (typeof document !== 'undefined') {
    const root = document.documentElement
    if (resolved === 'dark') root.classList.add(DARK_CLASS)
    else root.classList.remove(DARK_CLASS)
    root.style.colorScheme = resolved
    syncThemeColor(resolved)
  }
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // localStorage may be unavailable or blocked by the browser
  }
  return resolved
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(getStoredTheme)
  const [resolved, setResolved] = useState<'light' | 'dark'>(() => computeResolved(getStoredTheme()))
  const resolvedRef = useRef(resolved)
  resolvedRef.current = resolved

  useLayoutEffect(() => {
    setResolved(applyTheme(theme))
  }, [theme])

  const setTheme = useCallback(
    (next: Theme) => {
      setThemeState(next)
    },
    [],
  )

  const toggleTheme = useCallback(() => {
    setThemeState(resolvedRef.current === 'dark' ? 'light' : 'dark')
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, resolvedTheme: resolved, setTheme, toggleTheme }),
    [theme, resolved, setTheme, toggleTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}