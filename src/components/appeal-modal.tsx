import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { api } from '@/services/api'
import type { AppealEvidence } from '@/types'
import { cn } from '@/lib/utils'
import { uploadAppealEvidence } from '@/lib/upload'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

const MAX_APPEAL_REASON_LENGTH = 500
const MAX_EVIDENCE_FILES = 5
const MAX_EVIDENCE_SIZE_MB = 8
const ACCEPTED_EVIDENCE_TYPES = 'image/*,.pdf'

function isImage(type: string) {
  return type.startsWith('image/')
}

type AppealEvidenceWithFile = AppealEvidence & { file?: File; previewUrl?: string }

export function AppealModal({
  open,
  onOpenChange,
  reportId,
  onSuccess,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  reportId: number
  onSuccess?: () => void
}) {
  const [reason, setReason] = useState('')
  const [evidence, setEvidence] = useState<AppealEvidenceWithFile[]>([])
  const [submitting, setSubmitting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const wasOpenRef = useRef(false)
  const previewUrlsRef = useRef<string[]>([])

  // Keep a ref in sync with evidence preview URLs (no state updates, no loop)
  useEffect(() => {
    previewUrlsRef.current = evidence
      .map((e) => e.previewUrl)
      .filter((u): u is string => Boolean(u))
  }, [evidence])

  // Reset form state only when the modal opens (false -> true transition).
  // Revoke all object URLs when the modal closes or the component unmounts.
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      wasOpenRef.current = true
      setReason('')
      setEvidence([])
    }
    if (!open) {
      wasOpenRef.current = false
    }
    return () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      previewUrlsRef.current = []
    }
  }, [open])

  function autoResize() {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }

  useEffect(() => {
    if (open) autoResize()
  }, [open, reason])

  const reasonError = reason.trim() === '' ? 'An appeal reason is required.' : null

  function addFiles(files: FileList | null) {
    if (!files) return
    const added: AppealEvidence[] = []
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      if (evidence.length + added.length >= MAX_EVIDENCE_FILES) break
      if (file.size > MAX_EVIDENCE_SIZE_MB * 1024 * 1024) {
        toast.error(`"${file.name}" exceeds the ${MAX_EVIDENCE_SIZE_MB} MB limit.`)
        continue
      }
      const duplicate =
        evidence.some((e) => e.name === file.name && e.size === file.size) ||
        added.some((e) => e.name === file.name && e.size === file.size)
      if (duplicate) continue
      const item: AppealEvidenceWithFile = {
        id: crypto.randomUUID(),
        name: file.name,
        type: file.type,
        size: file.size,
        url: '',
        file,
        previewUrl: URL.createObjectURL(file),
      }
      added.push(item)
      setEvidence((list) => [...list, item])
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function removeEvidence(id: string) {
    setEvidence((list) => {
      const removed = list.find((e) => e.id === id)
      if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl)
      return list.filter((e) => e.id !== id)
    })
  }

  async function submit() {
    if (reason.trim() === '' || submitting) return
    setSubmitting(true)
    try {
      const toUpload = evidence.filter((e): e is AppealEvidenceWithFile & { file: File } => Boolean(e.file))
      const uploaded = await Promise.all(
        toUpload.map((e) =>
          uploadAppealEvidence(e.file).then((url) => ({ ...e, url }))
        )
      )
      const finalEvidence: AppealEvidence[] = evidence.map((e) => {
        const u = uploaded.find((u) => u.id === e.id)
        if (u) return { id: e.id, name: e.name, type: e.type, size: e.size, url: u.url }
        return { id: e.id, name: e.name, type: e.type, size: e.size, url: e.url }
      })
      await api.appeals.submit(reportId, { reason, evidence: finalEvidence })
      toast.success('Appeal submitted', { description: 'Your appeal is now under review.' })
      onOpenChange(false)
      onSuccess?.()
    } catch (e) {
      toast.error('Could not submit appeal', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Appeal Report</DialogTitle>
          <DialogDescription>
            Share why the report should be reviewed. You may attach screenshots or PDFs as evidence.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => { e.preventDefault(); submit() }} className="flex flex-col gap-4 mt-4">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-foreground">
              Appeal reason <span className="text-destructive">*</span>
            </label>
            <textarea
              ref={textareaRef}
              className="w-full min-h-[120px] resize-none rounded-2xl border border-border bg-background p-3 text-sm"
              rows={5}
              placeholder="Explain why the report should be overturned..."
              value={reason}
              maxLength={MAX_APPEAL_REASON_LENGTH}
              onChange={(e) => setReason(e.target.value.slice(0, 500))}
              onInput={autoResize}
            />
            <div className="text-right text-xs text-muted-foreground">
              {reason.length}/{MAX_APPEAL_REASON_LENGTH}
            </div>
            {reasonError && <p className="mt-1 text-sm text-destructive">{reasonError}</p>}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label className="shrink-0 text-sm font-semibold text-foreground">Evidence (optional)</label>
              <span className="min-w-0 truncate text-right text-xs text-muted-foreground">
                {evidence.length}/{MAX_EVIDENCE_FILES} &mdash; image/*, .pdf &mdash; up to {MAX_EVIDENCE_SIZE_MB} MB each
              </span>
            </div>
            <button
              type="button"
              disabled={submitting || evidence.length >= MAX_EVIDENCE_FILES}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                'flex w-full min-w-0 max-w-full items-center gap-2 truncate rounded-xl border px-3 py-2 text-sm font-semibold transition',
                evidence.length >= MAX_EVIDENCE_FILES
                  ? 'border-border bg-muted text-muted-foreground cursor-not-allowed'
                  : 'border-border bg-card text-foreground hover:border-[var(--accent-primary)]',
              )}
            >
              <span className="flex min-w-0 items-center gap-1 truncate">
                <svg className="size-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4"></path></svg>
                {evidence.length === 0 ? 'Add evidence' : 'Add more evidence'}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_EVIDENCE_TYPES}
                multiple
                hidden
                onChange={(e) => addFiles(e.target.files)}
              />
            </button>
            {evidence.length > 0 && (
              <div className="flex flex-col gap-2">
                {evidence.map((file) => (
                  <div key={file.id} className="flex w-full max-w-full min-w-0 items-center gap-3 overflow-hidden rounded-xl border p-2">
                    <div className="shrink-0 rounded-lg border overflow-hidden" style={{ width: 32, height: 32 }}>
                      {isImage(file.type) && (file.previewUrl || file.url) ? (
                        <img src={file.previewUrl || file.url} alt={file.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-muted text-muted-foreground text-[10px]">
                          PDF
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 overflow-hidden">
                      <div className="truncate text-xs font-medium">{file.name}</div>
                      <div className="truncate text-[10px] text-muted-foreground">
                        {(file.size / 1024).toFixed(1)} KB &middot; {file.type || 'application/pdf'}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${file.name}`}
                      onClick={() => removeEvidence(file.id)}
                      className="shrink-0 rounded p-1 text-muted-foreground hover:text-destructive"
                    >
                      <svg className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter className="mt-2 flex-row gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={submitting || Boolean(reasonError)}>
              {submitting ? 'Submitting...' : 'Submit Appeal'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
