import { Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/context/ThemeContext'
import { cn } from '@/lib/utils'

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, toggleTheme } = useTheme()

  const TargetIcon = resolvedTheme === 'light' ? Moon : Sun
  const targetLabel = resolvedTheme === 'light' ? 'Dark mode' : 'Light mode'
  return (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      aria-label={`${targetLabel}. Switch theme`}
      onClick={toggleTheme}
      className={cn('data-[theme=dark]:bg-muted data-[theme=light]:bg-background', className)}
      data-theme={resolvedTheme}
    >
      <TargetIcon className="size-4" aria-hidden="true" />
      <span className="sr-only">{targetLabel}</span>
    </Button>
  )
}