import { useState } from 'react'
import { FileSpreadsheet, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function GenerateReportButton({
  onGenerate,
  className,
}: {
  onGenerate: () => Promise<boolean>
  className?: string
}) {
  const [generating, setGenerating] = useState(false)

  async function generate() {
    setGenerating(true)
    try {
      const downloaded = await onGenerate()
      if (downloaded) {
        toast.success('Report downloaded')
      } else {
        toast.info('No results to export', { description: 'No records match the current filters.' })
      }
    } catch (error) {
      toast.error('Could not generate report', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setGenerating(false)
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      className={cn(
        'h-10 min-h-[40px] w-full flex shrink justify-center items-center gap-2 whitespace-nowrap px-3.5',
        className,
      )}
      onClick={generate}
      disabled={generating}
    >
      {generating
        ? <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        : <FileSpreadsheet className="size-4" aria-hidden="true" />}
      {generating ? 'Generating…' : 'Generate Report'}
    </Button>
  )
}
