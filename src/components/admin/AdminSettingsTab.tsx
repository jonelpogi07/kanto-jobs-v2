import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { api } from '@/services/api'
import { uploadTopupProof } from '@/lib/upload'
import type { SystemSettingsDTO, UpdateSystemSettingsRequest } from '@/types'

type NumericSettingField =
  | 'newAccountFreeGigCoins'
  | 'standardGigPostCost'
  | 'standardScreeningUnlockCost'
  | 'minGigRate'
  | 'gcashGigCoinsPerPhp'

const sanitizeNumber = (value: string | number | undefined) =>
  Math.max(0, Math.floor(Number(value) || 0))

type RiderNumberField =
  | 'riderBaseFee'
  | 'riderBaseKm'
  | 'riderFeePerTenthKm'
  | 'riderMaxKm'
  | 'codUnlockOrders'
  | 'codMaxOrderTotal'
  | 'merchantResponseMinutes'
  | 'paymentWindowMinutes'
  | 'riderSearchMinutes'
  | 'riderDispatchRadiusKm'
  | 'riderDispatchExclusiveMinutes'
  | 'riderMaxActiveOrders'
  | 'riderConfirmMinutes'
  | 'riderStaleHours'

const RIDER_FIELDS: { key: RiderNumberField; label: string; hint: string; decimal?: boolean }[] = [
  { key: 'riderBaseFee', label: 'Base fee (₱)', hint: 'Charged for the first 2 km.' },
  { key: 'riderBaseKm', label: 'Base distance (km)', hint: 'Distance the base fee covers.', decimal: true },
  { key: 'riderFeePerTenthKm', label: 'Fee per extra 0.1 km (₱)', hint: 'Added after the base distance.' },
  { key: 'riderMaxKm', label: 'Max delivery distance (km)', hint: 'Farther orders are refused.', decimal: true },
  { key: 'codUnlockOrders', label: 'COD unlock after (orders)', hint: 'Delivered orders needed for COD.' },
  { key: 'codMaxOrderTotal', label: 'COD cap (₱)', hint: 'Largest order a rider fronts.' },
  { key: 'merchantResponseMinutes', label: 'Store reply window (min)', hint: 'Before the order expires.' },
  { key: 'paymentWindowMinutes', label: 'Payment window (min)', hint: 'Before the rider is released.' },
  { key: 'riderSearchMinutes', label: 'Rider search window (min)', hint: 'Before the order expires.' },
  { key: 'riderDispatchRadiusKm', label: 'Dispatch radius (km)', hint: 'Riders this close see the order.', decimal: true },
  { key: 'riderDispatchExclusiveMinutes', label: 'Exclusive ring (min)', hint: 'Only riders within 2 km see it first.' },
  { key: 'riderMaxActiveOrders', label: 'Max active orders per rider', hint: 'Default 1.' },
  { key: 'riderConfirmMinutes', label: 'Payment confirm window (min)', hint: 'Before the order is flagged.' },
  { key: 'riderStaleHours', label: 'Stale order flag (hours)', hint: 'No status change for this long.' },
]

const riderInputsFrom = (value: SystemSettingsDTO): Record<RiderNumberField, string> =>
  Object.fromEntries(RIDER_FIELDS.map((field) => [field.key, String(value[field.key])])) as Record<RiderNumberField, string>

const EMPTY_RIDER_INPUTS = Object.fromEntries(RIDER_FIELDS.map((field) => [field.key, ''])) as Record<RiderNumberField, string>

export function AdminSettingsTab() {
  const [settings, setSettings] = useState<SystemSettingsDTO | null>(null)
  const [form, setForm] = useState<UpdateSystemSettingsRequest>({})
  const [numberInputs, setNumberInputs] = useState<Record<NumericSettingField, string>>({
    newAccountFreeGigCoins: '',
    standardGigPostCost: '',
    standardScreeningUnlockCost: '',
    minGigRate: '',
    gcashGigCoinsPerPhp: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [tricycleFee, setTricycleFee] = useState('10')
  const [dispatchMinutes, setDispatchMinutes] = useState('2')
  const [maxRadiusKm, setMaxRadiusKm] = useState('10')
  const [riderInputs, setRiderInputs] = useState<Record<RiderNumberField, string>>(EMPTY_RIDER_INPUTS)
  const [qrFileInput, setQrFileInput] = useState<HTMLInputElement | null>(null)
  const [qrPending, setQrPending] = useState<string | null | undefined>(undefined)
  const [qrPreview, setQrPreview] = useState<string | null>(null)
  const [uploadingQr, setUploadingQr] = useState(false)
  const [displayQrFileInput, setDisplayQrFileInput] = useState<HTMLInputElement | null>(null)
  const [displayQrPending, setDisplayQrPending] = useState<string | null | undefined>(undefined)
  const [displayQrPreview, setDisplayQrPreview] = useState<string | null>(null)
  const [uploadingDisplayQr, setUploadingDisplayQr] = useState(false)

  useEffect(() => {
    let active = true
    api.admin.getSettings()
      .then((value) => {
        if (!active) return
        setSettings(value)
        setForm({
          newAccountFreeGigCoins: value.newAccountFreeGigCoins,
          standardGigPostCost: value.standardGigPostCost,
          standardScreeningUnlockCost: value.standardScreeningUnlockCost,
          minGigRate: value.minGigRate,
          gcashGigCoinsPerPhp: value.gcashGigCoinsPerPhp,
          merchantsEnabled: value.merchantsEnabled,
          servicesEnabled: value.servicesEnabled,
          propertiesEnabled: value.propertiesEnabled,
          tricycleEnabled: value.tricycleEnabled,
          gcashQrUrl: value.gcashQrUrl ?? undefined,
          gcashAccountName: value.gcashAccountName ?? undefined,
          gcashMobileNumber: value.gcashMobileNumber ?? undefined,
          displayQrUrl: value.displayQrUrl ?? undefined,
        })
        setNumberInputs({
          newAccountFreeGigCoins: String(value.newAccountFreeGigCoins),
          standardGigPostCost: String(value.standardGigPostCost),
          standardScreeningUnlockCost: String(value.standardScreeningUnlockCost),
          minGigRate: String(value.minGigRate),
          gcashGigCoinsPerPhp: String(value.gcashGigCoinsPerPhp),
        })
        setTricycleFee(String(value.tricycleScreeningUnlockCost))
        setDispatchMinutes(String(value.tricycleDispatchMinutes))
        setMaxRadiusKm(String(value.tricycleMaxRadiusKm))
        setRiderInputs(riderInputsFrom(value))
        setQrPreview(value.gcashQrUrl ?? null)
        setDisplayQrPreview(value.displayQrUrl ?? null)
      })
      .catch((cause) => toast.error('Could not load settings', {
        description: cause instanceof Error ? cause.message : 'Please try again.',
      }))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  async function handleSave() {
    const fee = Number(tricycleFee)
    if (!Number.isFinite(fee) || fee < 10) {
      toast.error('Tricycle screening fee must be at least 10 GigCoins')
      return
    }
    setSaving(true)
    try {
      const sanitizedForm: UpdateSystemSettingsRequest = {
        ...form,
        newAccountFreeGigCoins: sanitizeNumber(numberInputs.newAccountFreeGigCoins),
        standardGigPostCost: sanitizeNumber(numberInputs.standardGigPostCost),
        standardScreeningUnlockCost: sanitizeNumber(numberInputs.standardScreeningUnlockCost),
        minGigRate: sanitizeNumber(numberInputs.minGigRate),
        gcashGigCoinsPerPhp: Math.max(1, sanitizeNumber(numberInputs.gcashGigCoinsPerPhp)),
        tricycleScreeningUnlockCost: Math.min(1000, fee),
        tricycleDispatchMinutes: Math.min(30, Math.max(1, Number(dispatchMinutes) || 2)),
        tricycleMaxRadiusKm: Math.min(50, Math.max(1, Number(maxRadiusKm) || 10)),
        ...Object.fromEntries(RIDER_FIELDS.map((field) => {
          const raw = Number(riderInputs[field.key])
          const safe = Number.isFinite(raw) && raw >= 0 ? raw : 0
          return [field.key, field.decimal ? safe : Math.floor(safe)]
        })),
      }
      if (qrPending !== undefined) {
        sanitizedForm.gcashQrUrl = qrPending
      }
      if (displayQrPending !== undefined) {
        sanitizedForm.displayQrUrl = displayQrPending
      }
      const updated = await api.admin.updateSettings(sanitizedForm)
      setSettings(updated)
      setForm({
        newAccountFreeGigCoins: updated.newAccountFreeGigCoins,
        standardGigPostCost: updated.standardGigPostCost,
        standardScreeningUnlockCost: updated.standardScreeningUnlockCost,
        minGigRate: updated.minGigRate,
        gcashGigCoinsPerPhp: updated.gcashGigCoinsPerPhp,
        merchantsEnabled: updated.merchantsEnabled,
        servicesEnabled: updated.servicesEnabled,
        propertiesEnabled: updated.propertiesEnabled,
        tricycleEnabled: updated.tricycleEnabled,
        gcashQrUrl: updated.gcashQrUrl ?? undefined,
        gcashAccountName: updated.gcashAccountName ?? undefined,
        gcashMobileNumber: updated.gcashMobileNumber ?? undefined,
      })
      setNumberInputs({
        newAccountFreeGigCoins: String(updated.newAccountFreeGigCoins),
        standardGigPostCost: String(updated.standardGigPostCost),
        standardScreeningUnlockCost: String(updated.standardScreeningUnlockCost),
        minGigRate: String(updated.minGigRate),
        gcashGigCoinsPerPhp: String(updated.gcashGigCoinsPerPhp),
      })
      setTricycleFee(String(updated.tricycleScreeningUnlockCost))
      setDispatchMinutes(String(updated.tricycleDispatchMinutes))
      setMaxRadiusKm(String(updated.tricycleMaxRadiusKm))
      setRiderInputs(riderInputsFrom(updated))
      setQrPending(undefined)
      setQrPreview(updated.gcashQrUrl ?? null)
      setDisplayQrPending(undefined)
      setDisplayQrPreview(updated.displayQrUrl ?? null)
      toast.success('Settings saved')
    } catch (cause) {
      toast.error('Failed to save settings', {
        description: cause instanceof Error ? cause.message : 'Please try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  async function onPickQr(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setUploadingQr(true)
    try {
      const url = await uploadTopupProof(file)
      setQrPending(url)
      setQrPreview(url)
      toast.success('QR code uploaded')
    } catch (cause) {
      toast.error('Could not upload QR code', {
        description: cause instanceof Error ? cause.message : 'Please try again.',
      })
    } finally {
      setUploadingQr(false)
      event.target.value = ''
    }
  }

  function clearQr() {
    setQrPending('')
    setQrPreview(settings?.gcashQrUrl ?? null)
  }

  async function onPickDisplayQr(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setUploadingDisplayQr(true)
    try {
      const url = await uploadTopupProof(file)
      setDisplayQrPending(url)
      setDisplayQrPreview(url)
      toast.success('Display QR uploaded')
    } catch (cause) {
      toast.error('Could not upload Display QR', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setUploadingDisplayQr(false)
      event.target.value = ''
    }
  }

  function clearDisplayQr() {
    setDisplayQrPending('')
    setDisplayQrPreview(settings?.displayQrUrl ?? null)
  }

  function setNumber(field: NumericSettingField, value: string) {
    const digits = value.replace(/\D/g, '')
    const cleanInput = digits.replace(/^0+(?=\d)/, '')
    setNumberInputs((current) => ({ ...current, [field]: cleanInput }))
    setForm((current) => ({ ...current, [field]: sanitizeNumber(cleanInput) }))
  }

  function normalizeNumber(field: NumericSettingField) {
    const normalized = String(sanitizeNumber(numberInputs[field]))
    setNumberInputs((current) => ({ ...current, [field]: normalized }))
    setForm((current) => ({ ...current, [field]: sanitizeNumber(normalized) }))
  }

  const hasQr = Boolean(settings?.gcashQrUrl || qrPreview)

  if (loading) return <p className="px-4 py-6 text-sm text-muted-foreground">Loading settings...</p>
  if (!settings) return <p className="px-4 py-6 text-sm text-destructive">Could not load settings.</p>

  return (
    <div className="flex flex-col gap-4 p-4">
      <h2 className="text-lg font-bold">System Configuration</h2>
      <section className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <h3 className="text-sm font-semibold">GigCoins Settings</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="signup-coins">Free GigCoins for New Accounts</Label>
            <Input id="signup-coins" type="text" inputMode="numeric" min="0" max="1000"
              value={numberInputs.newAccountFreeGigCoins}
              onChange={(event) => setNumber('newAccountFreeGigCoins', event.target.value)}
              onBlur={() => normalizeNumber('newAccountFreeGigCoins')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="standard-cost">Standard Direct Service Posting Cost (GigCoins)</Label>
            <Input id="standard-cost" type="text" inputMode="numeric" min="0" max="100"
              value={numberInputs.standardGigPostCost}
              onChange={(event) => setNumber('standardGigPostCost', event.target.value)}
              onBlur={() => normalizeNumber('standardGigPostCost')} />
            <p className="text-xs text-muted-foreground">Charged when a client books a direct service. Regular and merchant gigs are free to post.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="standard-screening-cost">Standard Screening Unlock Cost (GigCoins)</Label>
            <Input id="standard-screening-cost" type="text" inputMode="numeric" min="0" max="1000"
              value={numberInputs.standardScreeningUnlockCost}
              onChange={(event) => setNumber('standardScreeningUnlockCost', event.target.value)}
              onBlur={() => normalizeNumber('standardScreeningUnlockCost')} />
            <p className="text-xs text-muted-foreground">Default GigCoins charged to unlock applicant screening for regular gigs, and fallback for merchants without a custom screening cost.</p>
          </div>
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <h3 className="text-sm font-semibold">Gig Settings</h3>
        <div className="max-w-xs space-y-1.5">
          <Label htmlFor="min-gig-rate">Minimum Gig Rate (₱)</Label>
          <Input id="min-gig-rate" type="text" inputMode="numeric" min="1" max="1000000"
            value={numberInputs.minGigRate}
            onChange={(event) => setNumber('minGigRate', event.target.value)}
            onBlur={() => normalizeNumber('minGigRate')} />
          <p className="text-xs text-muted-foreground">Lowest amount a client can set when posting a gig. The rate is required on the Pay &amp; location step.</p>
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <h3 className="text-sm font-semibold">Tricycle</h3>
        <div className="flex items-center justify-between gap-3">
          <span id="setting-tricycleEnabled" className="text-sm font-medium">Tricycle enabled</span>
          <ToggleSwitch
            aria-labelledby="setting-tricycleEnabled"
            checked={Boolean(form.tricycleEnabled)}
            onChange={(checked) => setForm((current) => ({ ...current, tricycleEnabled: checked }))}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="tricycle-fee">Screening fee (GigCoins)</Label>
            <Input
              id="tricycle-fee"
              type="text"
              inputMode="numeric"
              value={tricycleFee}
              onChange={(event) => setTricycleFee(event.target.value.replace(/\D/g, ''))}
              aria-invalid={Number(tricycleFee) < 10}
            />
            {Number(tricycleFee) < 10 ? (
              <p role="alert" className="text-xs text-destructive">Minimum 10 GigCoins.</p>
            ) : (
              <p className="text-xs text-muted-foreground">Charged only on screening unlock.</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tricycle-minutes">Dispatch window (minutes)</Label>
            <Input
              id="tricycle-minutes"
              type="text"
              inputMode="numeric"
              value={dispatchMinutes}
              onChange={(event) => setDispatchMinutes(event.target.value.replace(/\D/g, ''))}
            />
            <p className="text-xs text-muted-foreground">1–30 minutes per TODA.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tricycle-radius">Max radius (km)</Label>
            <Input
              id="tricycle-radius"
              type="text"
              inputMode="decimal"
              value={maxRadiusKm}
              onChange={(event) => setMaxRadiusKm(event.target.value.replace(/[^\d.]/g, ''))}
            />
            <p className="text-xs text-muted-foreground">1–50 km around the pickup.</p>
          </div>
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <h3 className="text-sm font-semibold">Partner Riders</h3>
        <div className="flex items-center justify-between gap-3">
          <span id="setting-ridersEnabled" className="text-sm font-medium">Partner Riders enabled</span>
          <ToggleSwitch
            aria-labelledby="setting-ridersEnabled"
            checked={Boolean(form.ridersEnabled)}
            onChange={(checked) => setForm((current) => ({ ...current, ridersEnabled: checked }))}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {RIDER_FIELDS.map((field) => (
            <div key={field.key} className="space-y-1.5">
              <Label htmlFor={`rider-${field.key}`}>{field.label}</Label>
              <Input
                id={`rider-${field.key}`}
                type="text"
                inputMode={field.decimal ? 'decimal' : 'numeric'}
                value={riderInputs[field.key]}
                onChange={(event) => {
                  const clean = event.target.value.replace(field.decimal ? /[^\d.]/g : /\D/g, '')
                  setRiderInputs((current) => ({ ...current, [field.key]: clean }))
                }}
              />
              <p className="text-xs text-muted-foreground">{field.hint}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <h3 className="text-sm font-semibold">GCash Top-Up Settings</h3>
        <p className="text-xs text-muted-foreground">
          GCash QR code and receiving details shown to users topping up GigCoins. Users pay the displayed GCash
          account and submit a reference number; an admin approves or rejects each request manually. Top-up credits
          are priced by the server at the rate below.
        </p>
        <div className="max-w-xs space-y-1.5">
          <Label htmlFor="gcash-rate">GCash GigCoins per ₱1</Label>
          <Input id="gcash-rate" type="text" inputMode="numeric" min="1" max="1000"
            value={numberInputs.gcashGigCoinsPerPhp}
            onChange={(event) => setNumber('gcashGigCoinsPerPhp', event.target.value)}
            onBlur={() => normalizeNumber('gcashGigCoinsPerPhp')} />
          <p className="text-xs text-muted-foreground">GigCoins credited for every ₱1 a user pays. Minimum 1.</p>
        </div>
        <div className="space-y-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="gcash-qr">GCash QR Code Image</Label>
            <div className="flex items-center gap-3">
              {qrPreview ? (
                <>
                  <img
                    id="gcash-qr-preview"
                    src={qrPreview}
                    alt="GCash QR code"
                    className="size-24 rounded border border-border object-contain bg-white"
                  />
                  <div className="flex flex-col gap-1.5">
                    <Button
                      id="gcash-qr-change"
                      variant="outline"
                      size="sm"
                      onClick={() => qrFileInput?.click()}
                      disabled={uploadingQr}
                    >
                      Change image
                    </Button>
                    <Button
                      id="gcash-qr-clear"
                      variant="destructive"
                      size="sm"
                      onClick={clearQr}
                      disabled={!hasQr || uploadingQr}
                    >
                      Clear image
                    </Button>
                  </div>
                </>
              ) : (
                <Button
                  id="gcash-qr-upload"
                  variant="outline"
                  size="sm"
                  onClick={() => qrFileInput?.click()}
                  disabled={uploadingQr}
                >
                  Upload QR code image
                </Button>
              )}
              <input
                ref={el => setQrFileInput(el)}
                id="gcash-qr-file"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={onPickQr}
              />
            </div>
            {uploadingQr && <p className="text-xs text-muted-foreground">Uploading QR image...</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="display-qr">Display QR (cropped)</Label>
            <div className="flex items-center gap-3">
              {displayQrPreview ? (
                <>
                  <img src={displayQrPreview} alt="Display QR" className="size-24 rounded border border-border object-contain bg-white" />
                  <div className="flex flex-col gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => displayQrFileInput?.click()} disabled={uploadingDisplayQr}>Change image</Button>
                    <Button variant="destructive" size="sm" onClick={clearDisplayQr} disabled={uploadingDisplayQr}>Clear image</Button>
                  </div>
                </>
              ) : (
                <Button variant="outline" size="sm" onClick={() => displayQrFileInput?.click()} disabled={uploadingDisplayQr}>Upload Display QR</Button>
              )}
              <input ref={el => setDisplayQrFileInput(el)} id="display-qr-file" type="file" accept="image/*" className="hidden" onChange={onPickDisplayQr} />
            </div>
            {uploadingDisplayQr && <p className="text-xs text-muted-foreground">Uploading Display QR...</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="gcash-account-name">GCash Account Name (optional)</Label>
              <Input
                id="gcash-account-name"
                value={form.gcashAccountName ?? ''}
                onChange={(event) => setForm((current) => ({ ...current, gcashAccountName: event.target.value }))}
                placeholder="e.g. Juan Dela Cruz"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gcash-mobile-number">GCash Mobile Number (optional)</Label>
              <Input
                id="gcash-mobile-number"
                type="tel"
                inputMode="tel"
                value={form.gcashMobileNumber ?? ''}
                onChange={(event) => setForm((current) => ({ ...current, gcashMobileNumber: event.target.value }))}
                placeholder="e.g. 0917 123 4567"
              />
            </div>
          </div>
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <h3 className="text-sm font-semibold">Feature Flags</h3>
        {([
          ['merchantsEnabled', 'Merchants'],
          ['servicesEnabled', 'Services'],
          ['propertiesEnabled', 'Properties'],
        ] as const).map(([field, label]) => (
          <div key={field} className="flex items-center justify-between gap-3">
            <span id={`setting-${field}`} className="text-sm font-medium">{label}</span>
            <ToggleSwitch
              aria-labelledby={`setting-${field}`}
              checked={Boolean(form[field])}
              onChange={(checked) => setForm((current) => ({ ...current, [field]: checked }))}
            />
          </div>
        ))}
      </section>
      <Button onClick={() => void handleSave()} disabled={saving} className="w-fit">
        {saving ? 'Saving...' : 'Save Settings'}
      </Button>
    </div>
  )
}
