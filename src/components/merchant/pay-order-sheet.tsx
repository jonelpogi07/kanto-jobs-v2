import { useRef, useState } from 'react'
import { Check, Copy, Download, Loader2, Paperclip } from 'lucide-react'
import { toast } from 'sonner'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useSystemSettings } from '@/hooks/use-system-settings'
import { useAuth } from '@/lib/auth'
import { uploadTopupProof } from '@/lib/upload'

/** Pay the item total to the app's GCash. The amount is fixed; no amount input. */
export function PayOrderSheet({
  open,
  onClose,
  amount,
  onSubmit,
}: {
  open: boolean
  onClose: () => void
  amount: number
  onSubmit: (ref: string, proofUrl: string, gcashNumber: string) => Promise<void>
}) {
  const { user } = useAuth()
  const { data: settings } = useSystemSettings()
  const fileRef = useRef<HTMLInputElement>(null)
  const [reference, setReference] = useState('')
  const [proofUrl, setProofUrl] = useState('')
  const [gcashNumber, setGcashNumber] = useState(user?.phone ?? '')
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [copied, setCopied] = useState(false)
  const qrSrc = settings?.displayQrUrl || settings?.gcashQrUrl || null
  const downloadUrl = settings?.gcashQrUrl || settings?.displayQrUrl || null
  const ready = reference.trim() && proofUrl && gcashNumber.trim() && !uploading && !submitting

  async function copyNumber() {
    if (!settings?.gcashMobileNumber) return
    try {
      await navigator.clipboard.writeText(settings.gcashMobileNumber)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* clipboard blocked: the number is shown on screen */ }
  }

  async function downloadQr() {
    if (!downloadUrl) return
    try {
      const blob = await (await fetch(downloadUrl)).blob()
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'kanto-jobs-gcash-qr.png'
      link.click()
      URL.revokeObjectURL(link.href)
    } catch {
      window.open(downloadUrl, '_blank', 'noopener,noreferrer')
    }
  }

  async function pickProof(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploading(true)
    try {
      setProofUrl(await uploadTopupProof(file))
      toast.success('Receipt uploaded')
    } catch (error) {
      toast.error('Could not upload receipt', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setUploading(false)
    }
  }

  async function submit() {
    if (!ready) return
    setSubmitting(true)
    try {
      await onSubmit(reference.trim(), proofUrl, gcashNumber.trim())
    } catch (error) {
      toast.error('Could not place order', { description: error instanceof Error ? error.message : 'Please review your details and try again.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <BottomSheetModal isOpen={open} onClose={onClose} title="Pay for your order">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
        <div className="rounded-2xl bg-secondary p-3 text-center">
          <p className="text-xs text-muted-foreground">Send exactly</p>
          <p className="text-2xl font-extrabold">₱{amount.toFixed(2)}</p>
          <p className="text-xs text-muted-foreground">The item total only. The runner fee is arranged with your rider.</p>
        </div>
        <div className="flex flex-col items-center gap-2">
          {qrSrc ? <img src={qrSrc} alt="GCash QR code" className="size-44 rounded-lg border border-border bg-white object-contain p-2" /> : null}
          {settings?.gcashAccountName ? <p className="text-sm font-medium">GCash: {settings.gcashAccountName}</p> : null}
          {settings?.gcashMobileNumber ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">{settings.gcashMobileNumber}</span>
              <button type="button" onClick={() => void copyNumber()} aria-label="Copy GCash number" className="flex size-7 items-center justify-center rounded border border-input hover:bg-secondary">
                {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
              </button>
            </div>
          ) : null}
          {downloadUrl ? (
            <Button type="button" variant="outline" size="sm" onClick={() => void downloadQr()} className="gap-1.5">
              <Download className="size-3.5" aria-hidden="true" /> Download QR
            </Button>
          ) : null}
          {!qrSrc && !settings?.gcashMobileNumber ? <p className="text-xs text-destructive">GCash details are not set up yet. Please contact admin.</p> : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="order-ref">GCash reference number</Label>
          <Input id="order-ref" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="From your GCash receipt" maxLength={100} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="order-gcash">Your GCash number (for refunds)</Label>
          <Input id="order-gcash" inputMode="tel" value={gcashNumber} onChange={(event) => setGcashNumber(event.target.value)} maxLength={30} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Payment proof</Label>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="flex w-fit items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-secondary disabled:opacity-50">
            {uploading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Paperclip className="size-4" aria-hidden="true" />}
            {proofUrl ? 'Receipt attached · change' : 'Attach screenshot'}
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => void pickProof(event)} />
        </div>
      </div>
      <div className="shrink-0 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button className="h-12 w-full font-bold" disabled={!ready} onClick={() => void submit()}>
          {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          I've paid · Place order
        </Button>
        <p className="mt-2 text-center text-xs text-muted-foreground">Admin checks your payment first. If the store can't take it, you're refunded.</p>
      </div>
    </BottomSheetModal>
  )
}
