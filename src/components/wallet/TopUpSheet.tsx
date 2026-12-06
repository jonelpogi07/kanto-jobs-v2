import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, Copy, Download, Loader2, Paperclip, Smartphone } from 'lucide-react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api } from '@/services/api'
import { ME_KEY, useAuth } from '@/lib/auth'
import { tokenStorage } from '@/services/token'
import { useSWRConfig } from 'swr'
import { uploadTopupProof } from '@/lib/upload'
import { formatPeso } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { GigcoinTopupRequestDTO } from '@/types'
import { GigCoinBadge } from '@/components/GigCoinBadge'

const QUICK_AMOUNTS = [25, 50, 100, 200] as const

export function TopUpSheet() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)
  const requestsRef = useRef<HTMLElement>(null)
  const { mutate } = useSWRConfig()
  const [amount, setAmount] = useState('')
  const [referenceNumber, setReferenceNumber] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [proofUrl, setProofUrl] = useState<string | null>(null)
  const [proofFileName, setProofFileName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null)
  const [settings, setSettings] = useState<{ gcashQrUrl: string | null; displayQrUrl: string | null; gcashAccountName: string | null; gcashMobileNumber: string | null; gcashGigCoinsPerPhp: number } | null>(null)
  const [topups, setTopups] = useState<GigcoinTopupRequestDTO[]>([])
  const [copiedNumber, setCopiedNumber] = useState<string | null>(null)
  const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'downloaded'>('idle')
  const [qrFullscreen, setQrFullscreen] = useState(false)
  const [gcashHint, setGcashHint] = useState<string | null>(null)

  const gigCoins = user?.gigCoins ?? 0
  const parsedAmount = Number.parseInt(amount, 10)
  // Server-priced: the admin decides how many GigCoins ₱1 buys. 1 is the floor.
  const rate = Math.max(1, settings?.gcashGigCoinsPerPhp ?? 1)
  const creditedCoins = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount * rate : 0
  const qrSrc = settings?.displayQrUrl || settings?.gcashQrUrl || null
  const downloadQrUrl = settings?.gcashQrUrl || settings?.displayQrUrl || null

  useEffect(() => {
    let active = true
    api.settings.get().then((s) => { if (active) setSettings({ gcashQrUrl: s.gcashQrUrl ?? null, displayQrUrl: s.displayQrUrl ?? null, gcashAccountName: s.gcashAccountName ?? null, gcashMobileNumber: s.gcashMobileNumber ?? null, gcashGigCoinsPerPhp: Math.max(1, s.gcashGigCoinsPerPhp ?? 1) }) }).catch(() => {})
    api.topups.mine().then((list) => { if (active) setTopups(list) }).catch(() => {})
    return () => { active = false }
  }, [])

  const isConfigured = Boolean(settings?.gcashQrUrl || settings?.gcashAccountName || settings?.gcashMobileNumber || settings?.displayQrUrl)
  function selectAmount(value: number) { setSelectedAmount(value); setAmount(String(value)) }
  function onAmountChange(value: string) { const digits = value.replace(/\D/g, ''); setAmount(digits === '' ? '' : digits); setSelectedAmount(null) }
  async function onPickProof(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return
    setSubmitting(true)
    try { const url = await uploadTopupProof(file); setProofUrl(url); setProofFileName(file.name); setProofFile(null); toast.success('Receipt uploaded') }
    catch (cause) { toast.error('Could not upload receipt', { description: cause instanceof Error ? cause.message : 'Please try again.' }) }
    finally { setSubmitting(false); event.target.value = '' }
  }
  async function submit() {
    const parsed = Number.parseInt(amount, 10)
    if (!Number.isFinite(parsed) || parsed < 1) { toast.error('Enter a valid amount of 1 or more'); return }
    const ref = referenceNumber.trim()
    if (!ref) { toast.error('GCash reference number is required'); return }
    let finalProofUrl = proofUrl
    if (proofFile) {
      setSubmitting(true)
      try { finalProofUrl = await uploadTopupProof(proofFile); setProofUrl(finalProofUrl); setProofFile(null) }
      catch (cause) { setSubmitting(false); toast.error('Could not upload receipt', { description: cause instanceof Error ? cause.message : 'Please try again.' }); return }
    }
    setSubmitting(true)
    try {
      await api.topups.create({ gigcoinsAmount: creditedCoins, amountPhp: parsed, referenceNumber: ref, proofUrl: finalProofUrl || undefined })
      await api.topups.mine().then((list) => setTopups(list))
      void mutate([ME_KEY, tokenStorage.get()])
      toast.success('Top-up request submitted', { description: `${creditedCoins} GigCoin${creditedCoins === 1 ? '' : 's'} (${formatPeso(parsed)}) is pending admin review.` })
      setAmount(''); setSelectedAmount(null); setReferenceNumber(''); setProofUrl(null); setProofFileName(''); setProofFile(null)
    } catch (cause: any) {
      toast.error('Could not submit top-up request', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally { setSubmitting(false) }
  }
  async function copyMobileNumber(number: string) {
    try {
      await navigator.clipboard.writeText(number)
      setCopiedNumber(number)
      toast.success('Copied')
      setTimeout(() => setCopiedNumber(null), 1500)
    } catch {}
  }

  async function downloadQrCode() {
    const qrUrl = downloadQrUrl
    if (!qrUrl) return
    setDownloadState('downloading')
    try {
      const response = await fetch(qrUrl)
      if (!response.ok) throw new Error('Failed to fetch QR code')
      const blob = await response.blob()
      const urlPath = new URL(qrUrl).pathname
      const ext = urlPath.split('.').pop()?.toLowerCase()
      const validExt = ['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(ext || '') ? ext : 'png'
      const filename = `kanto-jobs-gcash-qr.${validExt}`
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setDownloadState('downloaded')
      toast.success('QR code downloaded')
      setTimeout(() => setDownloadState('idle'), 2000)
    } catch (error) {
      try {
        window.open(qrUrl, '_blank', 'noopener,noreferrer')
        toast.info('Opened QR code in new tab (download blocked by browser)')
      } catch {
        toast.error('Could not download QR code')
      }
      setDownloadState('idle')
    }
  }

  function openGCash() {
    setGcashHint(null)

    const isAndroid = /android/i.test(navigator.userAgent)
    const gcashUrl = isAndroid
      ? 'intent://gcash#Intent;package=com.globe.gcash.android;scheme=gcash;end'
      : 'gcash://'

    const link = document.createElement('a')
    link.href = gcashUrl
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    setTimeout(() => {
      setGcashHint('If GCash didn\'t open, switch to the GCash app and scan or upload your QR.')
    }, 1500)
  }

  function statusPill(status: GigcoinTopupRequestDTO['status']) {
    return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold leading-4 whitespace-nowrap ${status === 'APPROVED' ? 'bg-success-soft text-success-ink' : status === 'REJECTED' ? 'bg-destructive/10 text-destructive' : 'bg-warning-soft text-warning-ink'}`}>{status}</span>
  }

  function scrollToRequests() { requestsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border bg-background/95 px-4 backdrop-blur">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} aria-label="Back">
            <ArrowLeft className="size-4" />
          </Button>
          <h1 className="truncate text-lg font-extrabold text-foreground">Top Up GigCoins</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" size="sm" onClick={scrollToRequests}>My requests</Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl p-4 space-y-4 pb-8">
        {settings == null ? (
          <div className="flex justify-center py-8"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
        ) : (
          <>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">GIG COIN WALLET</p>
              <h2 className="text-xl font-bold mt-1">Top up your GigCoins</h2>
              <p className="text-xs text-muted-foreground mt-1">
                {formatPeso(1)} = {rate} GigCoin{rate === 1 ? '' : 's'}. GCash top-ups are credited at this rate.
              </p>
              <GigCoinBadge disabled={true} ariaLabel={`Current balance: ${gigCoins} GigCoins`} className="mt-3" />
            </div>

            <section className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center size-7 rounded-full bg-primary text-primary-foreground text-xs font-bold">01</span>
                <div>
                  <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">TOP UP</p>
                  <h3 className="font-semibold">Choose an amount</h3>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {QUICK_AMOUNTS.map((value) => {
                  const active = selectedAmount === value || amount === String(value)
                  return (
                    <Button key={value} type="button" variant={active ? 'default' : 'outline'} size="sm" className={cn('relative justify-center text-xs font-semibold', active ? 'bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 hover:bg-primary/90' : 'border-border text-foreground hover:bg-muted hover:text-foreground')} onClick={() => selectAmount(value)}>
                      {value === 100 && <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-amber-500 px-1.5 py-0.5 text-[9px] font-bold text-white">POPULAR</span>}
                      {formatPeso(value)}
                      <span className="block text-[9px] opacity-80">{value * rate} GigCoins</span>
                    </Button>
                  )
                })}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="topup-amount">Custom amount (pesos)</Label>
                <Input id="topup-amount" type="text" inputMode="numeric" min="1" value={amount} onChange={(event) => { setSelectedAmount(null); onAmountChange(event.target.value) }} placeholder="e.g. 100" />
              </div>
              {Number.isFinite(parsedAmount) && parsedAmount > 0 && (
                <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-xs font-medium">
                  <span>You'll receive</span>
                  <span className="text-[var(--accent-ink)] font-bold">{creditedCoins} GigCoin{creditedCoins === 1 ? '' : 's'} ({formatPeso(1)} = {rate})</span>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center size-7 rounded-full bg-primary text-primary-foreground text-xs font-bold">02</span>
                <div>
                  <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">PAYMENT</p>
                  <h3 className="font-semibold">Pay with GCash</h3>
                </div>
              </div>
              <div className="flex flex-col items-center gap-3">
                {qrSrc ? (
                  <>
                    <button type="button" onClick={() => setQrFullscreen(true)} className="rounded-lg border border-border p-2 bg-white">
                      <img src={qrSrc} alt="GCash QR code" className="size-44 object-contain" />
                    </button>
                    <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                      <Button variant="outline" size="sm" onClick={downloadQrCode} disabled={downloadState === 'downloading'} className="w-full sm:w-auto gap-1.5">
                        {downloadState === 'downloading' && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
                        {downloadState === 'downloaded' ? <Check className="size-3.5" aria-hidden="true" /> : <Download className="size-3.5" aria-hidden="true" />}
                        {downloadState === 'downloading' ? 'Downloading...' : downloadState === 'downloaded' ? 'Downloaded' : 'Download QR'}
                      </Button>
                      <Button variant="outline" size="sm" onClick={openGCash} className="w-full sm:w-auto gap-1.5">
                        <Smartphone className="size-3.5" aria-hidden="true" />
                        Open GCash
                      </Button>
                    </div>
                    {gcashHint && (
                      <p className="text-xs text-muted-foreground text-center">
                        {gcashHint}
                      </p>
                    )}
                    {settings.gcashAccountName && <p className="text-sm font-medium text-center">GCash: {settings.gcashAccountName}</p>}
                    {settings.gcashMobileNumber && (
                      <div className="flex items-center justify-center gap-2">
                        <span className="text-xs text-muted-foreground break-all">{settings.gcashMobileNumber}</span>
                        <button type="button" onClick={() => copyMobileNumber(settings.gcashMobileNumber!)} disabled={copiedNumber === settings.gcashMobileNumber} className={cn('flex items-center justify-center size-7 rounded border border-input text-[var(--accent-ink)] hover:bg-secondary disabled:opacity-60', copiedNumber === settings.gcashMobileNumber ? 'bg-[var(--accent-soft)]' : 'bg-background')} aria-label={copiedNumber === settings.gcashMobileNumber ? 'Copied' : 'Copy GCash number'}>
                          {copiedNumber === settings.gcashMobileNumber ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
                        </button>
                        {copiedNumber === settings.gcashMobileNumber && <span className="text-xs text-emerald-600">Copied</span>}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-2 py-6 text-center w-full max-w-[260px]">
                    <p className="text-xs text-muted-foreground">No QR code configured</p>
                    <p className="text-xs text-muted-foreground">Contact admin to set up GCash QR code</p>
                  </div>
                )}
                {!isConfigured && <p className="mt-1 text-xs text-destructive text-center">GCash top-up details are not configured yet. Please contact an admin.</p>}
              </div>
            </section>

            <section className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center size-7 rounded-full bg-primary text-primary-foreground text-xs font-bold">03</span>
                <div>
                  <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">CONFIRMATION</p>
                  <h3 className="font-semibold">Submit your reference</h3>
                </div>
              </div>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="topup-reference">GCash Reference Number <span className="text-destructive" aria-hidden="true">*</span></Label>
                  <Input id="topup-reference" value={referenceNumber} onChange={(event) => setReferenceNumber(event.target.value)} placeholder="Reference number from your GCash receipt" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="topup-proof">Receipt Proof (optional)</Label>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => fileRef.current?.click()} disabled={submitting} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-secondary disabled:opacity-50">
                      {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Paperclip className="size-4" aria-hidden="true" />}
                      {proofFileName || 'Attach proof'}
                    </button>
                    <input ref={fileRef} id="topup-proof" type="file" accept="image/*" className="hidden" onChange={onPickProof} />
                    {proofUrl && <Button variant="destructive" size="sm" onClick={() => { setProofUrl(null); setProofFileName('') }}>Remove</Button>}
                  </div>
                </div>
              </div>
              <Button disabled={submitting || !qrSrc || !amount || Number.parseInt(amount, 10) < 1 || !referenceNumber.trim()} onClick={() => void submit()} className="w-full font-bold">
                {submitting ? <Loader2 className="animate-spin mr-2 size-4" aria-hidden="true" /> : null}
                Submit top-up request{Number.isFinite(parsedAmount) && parsedAmount >= 1 ? ` · ${formatPeso(parsedAmount)}` : ''}
              </Button>
              <p className="text-xs text-muted-foreground">Your request will be pending admin review.</p>
            </section>

            <section ref={requestsRef} className="rounded-xl border border-border bg-card p-4 pb-6">
              <h3 className="text-sm font-semibold">My requests ({topups.length})</h3>
              <div className="mt-3 space-y-1">
                {topups.length === 0 ? <p className="text-xs text-muted-foreground">No top-up requests yet.</p> : (
                  <div className="flex flex-col gap-1.5">
                    {topups.slice(0, 8).map((t) => (
                      <div key={t.id} className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border border-border/50 text-sm">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <span className="font-medium truncate">#{t.id} · {t.referenceNumber}</span>
                            {statusPill(t.status)}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {t.gigcoinsAmount} GigCoin{t.gigcoinsAmount === 1 ? '' : 's'} · {formatPeso(t.amountPhp)}
                            {t.createdAt ? ` · ${new Date(t.createdAt).toLocaleString()}` : ''}
                          </div>
                        </div>
                        {t.adminNote && <span className="text-xs text-muted-foreground truncate max-w-[140px]" title={t.adminNote}>{t.adminNote}</span>}
                      </div>
                    ))}
                    {topups.length > 8 && <p className="text-xs text-muted-foreground">Showing the 8 most recent requests.</p>}
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-border bg-card p-4">
              <h3 className="text-sm font-semibold">How it works</h3>
              <ol className="mt-2 space-y-1 text-xs text-muted-foreground list-decimal pl-4">
                <li>Choose how many GIG coins to top up</li>
                <li>Send the matching amount through GCash</li>
                <li>Submit your receipt reference for review</li>
              </ol>
              <p className="mt-2 text-xs text-muted-foreground">Verification note: requests are reviewed by admin before GigCoins are credited.</p>
            </section>
          </>
        )}
      </main>
      {qrFullscreen && qrSrc && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={() => setQrFullscreen(false)}>
          <img src={qrSrc} alt="GCash QR code fullscreen" className="max-w-full max-h-full object-contain" />
        </div>
      )}
    </div>
  )
}
