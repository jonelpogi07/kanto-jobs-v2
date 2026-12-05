import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { api } from '@/services/api'
import type { SystemSettingsDTO, UpdateSystemSettingsRequest } from '@/types'

type NumericSettingField =
  | 'newAccountFreeGigCoins'
  | 'standardGigPostCost'
  | 'standardScreeningUnlockCost'

const sanitizeNumber = (value: string | number | undefined) =>
  Math.max(0, Math.floor(Number(value) || 0))

export function AdminSettingsTab() {
  const [settings, setSettings] = useState<SystemSettingsDTO | null>(null)
  const [form, setForm] = useState<UpdateSystemSettingsRequest>({})
  const [numberInputs, setNumberInputs] = useState<Record<NumericSettingField, string>>({
    newAccountFreeGigCoins: '',
    standardGigPostCost: '',
    standardScreeningUnlockCost: '',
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
          standardScreeningUnlockCost: value.standardScreeningUnlockCost,
          merchantsEnabled: value.merchantsEnabled,
          servicesEnabled: value.servicesEnabled,
        })
        setNumberInputs({
          newAccountFreeGigCoins: String(value.newAccountFreeGigCoins),
          standardGigPostCost: String(value.standardGigPostCost),
          standardScreeningUnlockCost: String(value.standardScreeningUnlockCost),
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
        standardScreeningUnlockCost: sanitizeNumber(numberInputs.standardScreeningUnlockCost),
      }
      const updated = await api.admin.updateSettings(sanitizedForm)
      setSettings(updated)
      setForm({
        newAccountFreeGigCoins: updated.newAccountFreeGigCoins,
        standardGigPostCost: updated.standardGigPostCost,
        standardScreeningUnlockCost: updated.standardScreeningUnlockCost,
        merchantsEnabled: updated.merchantsEnabled,
        servicesEnabled: updated.servicesEnabled,
      })
      setNumberInputs({
        newAccountFreeGigCoins: String(updated.newAccountFreeGigCoins),
        standardGigPostCost: String(updated.standardGigPostCost),
        standardScreeningUnlockCost: String(updated.standardScreeningUnlockCost),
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
      <section className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <h3 className="text-sm font-semibold">Feature Flags</h3>
        {([
          ['merchantsEnabled', 'Merchants'],
          ['servicesEnabled', 'Services'],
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
