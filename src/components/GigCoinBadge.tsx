import { useNavigate, useLocation } from 'react-router'
import { Coins } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'

interface GigCoinBadgeProps {
  className?: string
  showLabel?: boolean
  disabled?: boolean
  ariaLabel?: string
}

export function GigCoinBadge({
  className,
  showLabel = true,
  disabled: disabledProp,
  ariaLabel,
}: GigCoinBadgeProps) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const isOnTopUpPage = location.pathname === '/top-up'
  const gigCoins = user?.gigCoins ?? 0
  const disabled = disabledProp ?? isOnTopUpPage

  function handleClick() {
    if (!disabled) {
      navigate('/top-up')
    }
  }

  if (!user) return null

  const balanceText = showLabel
    ? `${gigCoins} GigCoin${gigCoins !== 1 ? 's' : ''}`
    : ''

  const compactText = showLabel
    ? `${gigCoins} GC`
    : ''

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className={cn(
        'flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold text-sm transition-colors',
        'touch-manipulation min-h-[44px]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        'whitespace-nowrap shrink-0',
        disabled
          ? 'cursor-default opacity-70'
          : 'hover:bg-[var(--accent-soft)] hover:border-[var(--accent-border)] active:bg-[var(--accent-border)]',
        'bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-ink)]',
        'focus-visible:ring-[var(--accent-ring)]',
        className
      )}
      aria-label={ariaLabel ?? (disabled ? `Current balance: ${gigCoins} GigCoins` : `Top up GigCoins. Current balance: ${gigCoins} GigCoins`)}
      aria-disabled={disabled}
    >
      <Coins className="size-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
      {showLabel && (
        <>
          <span className="whitespace-nowrap hidden max-[379px]:inline">{balanceText}</span>
          <span className="whitespace-nowrap inline max-[379px]:hidden">{compactText}</span>
        </>
      )}
    </button>
  )
}