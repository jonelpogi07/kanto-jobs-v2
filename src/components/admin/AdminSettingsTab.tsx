import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api } from '@/services/api'
import type { SystemSettingsDTO, UpdateSystemSettingsRequest } from '@/types'

type NumericSettingField =
  | 'newAccountFreeGigCoins'
  | 'standardGigPostCost'
  | 'merchantServiceGigPostCost'

const sanitizeNumber = (value: string | number | undefined) =>
  Math.max(0, Math.floor(Number(value) || 0))

export function AdminSettingsTab() {
  const [settings, setSettings] = useState<SystemSettingsDTO | null>(null)
  const [form, setForm] = useState<UpdateSystemSettingsRequest>({})
  const [numberInputs, setNumberInputs] = useState<Record<NumericSettingField, string>>({
    newAccountFreeGigCoins: '',
    standardGigPostCost: '',
    merchantServiceGigPostCost: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    api.admin.getSettings()
      .then((value) => {
        if (!active) return
        setSettings(value)
        setForm({
          newAccountFreeGigCoins: value.newAccountFreeGigCoins,
          standardGigPostCost: value.standardGigPostCost,
          merchantServiceGigPostCost: value.merchantServiceGigPostCost,
          merchantsEnabled: value.merchantsEnabled,
          servicesEnabled: value.servicesEnabled,
        })
        setNumberInputs({
          newAccountFreeGigCoins: String(value.newAccountFreeGigCoins),
          standardGigPostCost: String(value.standardGigPostCost),
          merchantServiceGigPostCost: String(value.merchantServiceGigPostCost),
        })
      })
      .catch((cause) => toast.error('Could not load settings', {
        description: cause instanceof Error ? cause.message : 'Please try again.',
      }))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  async function handleSave() {
    setSaving(true)
    try {
      const sanitizedForm = {
        ...form,
        newAccountFreeGigCoins: sanitizeNumber(numberInputs.newAccountFreeGigCoins),
        standardGigPostCost: sanitizeNumber(numberInputs.standardGigPostCost),
        merchantServiceGigPostCost: sanitizeNumber(numberInputs.merchantServiceGigPostCost),
      }
      const updated = await api.admin.updateSettings(sanitizedForm)
      setSettings(updated)
      setForm({
        newAccountFreeGigCoins: updated.newAccountFreeGigCoins,
        standardGigPostCost: updated.standardGigPostCost,
        merchantServiceGigPostCost: updated.merchantServiceGigPostCost,
        merchantsEnabled: updated.merchantsEnabled,
        servicesEnabled: updated.servicesEnabled,
      })
      setNumberInputs({
        newAccountFreeGigCoins: String(updated.newAccountFreeGigCoins),
        standardGigPostCost: String(updated.standardGigPostCost),
        merchantServiceGigPostCost: String(updated.merchantServiceGigPostCost),
      })
      toast.success('Settings saved')
    } catch (cause) {
      toast.error('Failed to save settings', {
        description: cause instanceof Error ? cause.message : 'Please try again.',
      })
    } finally {
      setSaving(false)
    }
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
            <Label htmlFor="standard-cost">Standard Gig Post Cost</Label>
            <Input id="standard-cost" type="text" inputMode="numeric" min="0" max="100"
              value={numberInputs.standardGigPostCost}
              onChange={(event) => setNumber('standardGigPostCost', event.target.value)}
              onBlur={() => normalizeNumber('standardGigPostCost')} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="catalog-cost">Merchant/Service Gig Post Cost</Label>
            <Input id="catalog-cost" type="text" inputMode="numeric" min="0" max="100"
              value={numberInputs.merchantServiceGigPostCost}
              onChange={(event) => setNumber('merchantServiceGigPostCost', event.target.value)}
              onBlur={() => normalizeNumber('merchantServiceGigPostCost')} />
            <p className="text-xs text-muted-foreground">Must be no greater than the standard gig post cost.</p>
          </div>
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <h3 className="text-sm font-semibold">Feature Flags</h3>
        {([
          ['merchantsEnabled', 'Merchants'],
          ['servicesEnabled', 'Services'],
        ] as const).map(([field, label]) => (
          <label key={field} className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">{label}</span>
            <input type="checkbox" checked={Boolean(form[field])}
              onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.checked }))} />
          </label>
        ))}
      </section>
      <Button onClick={() => void handleSave()} disabled={saving} className="w-fit">
        {saving ? 'Saving...' : 'Save Settings'}
      </Button>
    </div>
  )
}
