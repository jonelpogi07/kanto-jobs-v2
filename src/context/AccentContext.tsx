import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'

export type AccentColor = 'orange' | 'coral' | 'mint' | 'sky' | 'lavender' | 'lemon'

export interface AccentTokens {
  primary: string
  foreground: string
  ink: string
  soft: string
  border: string
  ring: string
}

export interface AccentPreset {
  id: AccentColor
  label: string
  swatch: string
  light: AccentTokens
  dark: AccentTokens
}

export const ACCENT_PRESETS: AccentPreset[] = [
  {
    id: 'orange',
    label: 'Default Orange',
    swatch: '#f97316',
    light: {
      primary: '#f97316',
      foreground: '#ffffff',
      ink: '#9a3412',
      soft: '#fff1e6',
      border: 'rgba(249, 115, 22, 0.35)',
      ring: 'rgba(249, 115, 22, 0.5)',
    },
    dark: {
      primary: '#f97316',
      foreground: '#0f172a',
      ink: '#fdba74',
      soft: '#2d1a06',
      border: 'rgba(249, 115, 22, 0.35)',
      ring: 'rgba(249, 115, 22, 0.5)',
    },
  },
  {
    id: 'coral',
    label: 'Pastel Coral',
    swatch: '#fca5a5',
    light: {
      primary: '#f87171',
      foreground: '#ffffff',
      ink: '#7f1d1d',
      soft: '#fef2f2',
      border: 'rgba(252, 165, 165, 0.4)',
      ring: 'rgba(252, 165, 165, 0.55)',
    },
    dark: {
      primary: '#f87171',
      foreground: '#0f172a',
      ink: '#fca5a5',
      soft: 'rgba(127, 29, 29, 0.1)',
      border: 'rgba(248, 113, 113, 0.35)',
      ring: 'rgba(248, 113, 113, 0.55)',
    },
  },
  {
    id: 'mint',
    label: 'Pastel Mint',
    swatch: '#a7f3d0',
    light: {
      primary: '#34d399',
      foreground: '#ffffff',
      ink: '#064e3b',
      soft: '#ecfdf5',
      border: 'rgba(167, 243, 208, 0.4)',
      ring: 'rgba(167, 243, 208, 0.55)',
    },
    dark: {
      primary: '#34d399',
      foreground: '#0f172a',
      ink: '#a7f3d0',
      soft: 'rgba(6, 78, 59, 0.1)',
      border: 'rgba(52, 211, 153, 0.35)',
      ring: 'rgba(52, 211, 153, 0.55)',
    },
  },
  {
    id: 'sky',
    label: 'Pastel Sky',
    swatch: '#93c5fd',
    light: {
      primary: '#60a5fa',
      foreground: '#ffffff',
      ink: '#1e3a8a',
      soft: '#eff6ff',
      border: 'rgba(147, 197, 253, 0.4)',
      ring: 'rgba(147, 197, 253, 0.55)',
    },
    dark: {
      primary: '#60a5fa',
      foreground: '#0f172a',
      ink: '#93c5fd',
      soft: 'rgba(30, 58, 138, 0.1)',
      border: 'rgba(96, 165, 250, 0.35)',
      ring: 'rgba(96, 165, 250, 0.55)',
    },
  },
  {
    id: 'lavender',
    label: 'Pastel Lavender',
    swatch: '#c4b5fd',
    light: {
      primary: '#a78bfa',
      foreground: '#ffffff',
      ink: '#3b0764',
      soft: '#f5f3ff',
      border: 'rgba(196, 181, 253, 0.4)',
      ring: 'rgba(196, 181, 253, 0.55)',
    },
    dark: {
      primary: '#a78bfa',
      foreground: '#0f172a',
      ink: '#c4b5fd',
      soft: 'rgba(59, 7, 100, 0.1)',
      border: 'rgba(167, 139, 250, 0.35)',
      ring: 'rgba(167, 139, 250, 0.55)',
    },
  },
  {
    id: 'lemon',
    label: 'Pastel Butter',
    swatch: '#fef08a',
    light: {
      primary: '#fcd34d',
      foreground: '#ffffff',
      ink: '#713f12',
      soft: '#fefce8',
      border: 'rgba(254, 240, 138, 0.4)',
      ring: 'rgba(254, 240, 138, 0.55)',
    },
    dark: {
      primary: '#fcd34d',
      foreground: '#0f172a',
      ink: '#fef08a',
      soft: 'rgba(113, 63, 18, 0.1)',
      border: 'rgba(252, 211, 77, 0.35)',
      ring: 'rgba(252, 211, 77, 0.55)',
    },
  },
]

const STORAGE_KEY = 'kanto-accent-color'

function getStoredAccent(): AccentColor {
  if (typeof localStorage === 'undefined') return 'orange'
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw && ACCENT_PRESETS.some((p) => p.id === raw)) return raw as AccentColor
  } catch {
    // localStorage may be unavailable or blocked by the browser
  }
  return 'orange'
}

interface AccentContextValue {
  accent: AccentColor
  setAccent: (next: AccentColor) => void
  presets: AccentPreset[]
}

const AccentContext = createContext<AccentContextValue | null>(null)

export function AccentProvider({ children }: { children: ReactNode }) {
  const [accent, setAccentState] = useState<AccentColor>(getStoredAccent)

  useLayoutEffect(() => {
    if (typeof document === 'undefined') return
    document.documentElement.dataset.accent = accent
    try {
      localStorage.setItem(STORAGE_KEY, accent)
    } catch {
      // localStorage may be unavailable or blocked by the browser
    }
  }, [accent])

  const setAccent = useCallback((next: AccentColor) => {
    setAccentState(next)
  }, [])

  const value = useMemo<AccentContextValue>(
    () => ({ accent, setAccent, presets: ACCENT_PRESETS }),
    [accent],
  )

  return <AccentContext.Provider value={value}>{children}</AccentContext.Provider>
}

export function useAccent() {
  const ctx = useContext(AccentContext)
  if (!ctx) throw new Error('useAccent must be used within AccentProvider')
  return ctx
}
