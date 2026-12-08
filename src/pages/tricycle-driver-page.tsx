import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { Check, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/app-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DocumentUpload } from '@/components/tricycle/document-upload'
import { useMyToda, useMyTricycleDriver, useTodaOptions } from '@/hooks/use-api'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useSWRConfig } from 'swr'
import { api } from '@/services/api'

const STEPS: { status: string; label: string }[] = [
  { status: 'PENDING_TODA', label: 'Waiting for TODA President' },
  { status: 'PENDING_ADMIN', label: 'Waiting for Admin' },
  { status: 'APPROVED', label: 'Approved' },
]

const STATUS_ORDER: Record<string, number> = {
  PENDING_TODA: 0,
  PENDING_ADMIN: 1,
  APPROVED: 2,
  REJECTED: -1,
  SUSPENDED: 3,
}

export function TricycleDriverPage() {
  const { data: toda } = useMyToda()
  const { data: driver, isLoading } = useMyTricycleDriver()
  const { data: todaOptions } = useTodaOptions()
  const { mutate } = useSWRConfig()
  useDocumentTitle('Partner Tricycle')

  const [todaId, setTodaId] = useState('')
  const [licenseNumber, setLicenseNumber] = useState('')
  const [licenseUrl, setLicenseUrl] = useState('')
  const [plateNumber, setPlateNumber] = useState('')
  const [bodyNumber, setBodyNumber] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!driver) return
    setTodaId(String(driver.todaId))
    setLicenseNumber(driver.licenseNumber)
    setLicenseUrl(driver.licenseUrl)
    setPlateNumber(driver.plateNumber)
    setBodyNumber(driver.bodyNumber)
  }, [driver])

  // A TODA President runs their own driver row through the TODA dashboard.
  if (toda) return <Navigate to="/toda-dashboard" replace />

  const stepIndex = driver ? STATUS_ORDER[driver.status] ?? 0 : -1

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const request = {
      todaId: Number(todaId),
      licenseNumber: licenseNumber.trim(),
      licenseUrl,
      plateNumber: plateNumber.trim(),
      bodyNumber: bodyNumber.trim(),
    }
    setSaving(true)
    try {
      if (driver) await api.tricycleDrivers.update(request)
      else await api.tricycleDrivers.apply(request)
      await mutate('/tricycle-drivers/me')
      toast.success(driver ? 'Application resubmitted' : 'Driver application sent')
    } catch (error) {
      toast.error('Could not save your application', {
        description: error instanceof Error ? error.message : 'Please review your details and try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader title="Partner Tricycle" action={<Link to="/explore?tab=tricycle" className="text-xs font-semibold text-[var(--accent-ink)]">Tricycle tab</Link>} />
      <div className="flex flex-col gap-4 px-4 pb-8 pt-4">
        {isLoading ? (
          <p className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading your driver profile…
          </p>
        ) : null}

        {driver ? (
          <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
            <h2 className="text-sm font-bold">{driver.todaName} · #{driver.bodyNumber}</h2>
            {driver.status === 'REJECTED' || driver.status === 'SUSPENDED' ? (
              <p role="status" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
                {driver.status === 'REJECTED' ? 'Application rejected' : 'Suspended'}
                {driver.rejectedBy ? ` by ${driver.rejectedBy === 'TODA' ? 'your TODA President' : 'Admin'}` : ''}
                {driver.rejectionReason ? `: ${driver.rejectionReason}` : '.'}
              </p>
            ) : (
              <ol className="flex flex-col gap-2">
                {STEPS.map((step, index) => (
                  <li key={step.status} className="flex items-center gap-2 text-sm">
                    <span
                      className={
                        index <= stepIndex
                          ? 'flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground'
                          : 'flex size-5 items-center justify-center rounded-full bg-secondary text-muted-foreground'
                      }
                      aria-hidden="true"
                    >
                      {index <= stepIndex ? <Check className="size-3" /> : index + 1}
                    </span>
                    <span className={index <= stepIndex ? 'font-semibold' : 'text-muted-foreground'}>{step.label}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        ) : null}

        {!isLoading && (!driver || driver.status === 'REJECTED') ? (
          <form onSubmit={submit} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
            <h2 className="text-lg font-extrabold">{driver ? 'Edit and resubmit' : 'Apply as a driver'}</h2>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="driver-toda">TODA</Label>
              <Select value={todaId} onValueChange={(value) => setTodaId(value ?? '')}>
                <SelectTrigger id="driver-toda" className="h-11 w-full rounded-xl">
                  <SelectValue>
                    {todaOptions?.find((option) => String(option.id) === todaId)
                      ? `${todaOptions.find((option) => String(option.id) === todaId)!.name}, ${todaOptions.find((option) => String(option.id) === todaId)!.barangay}`
                      : 'Choose an approved TODA'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(todaOptions ?? []).map((option) => (
                    <SelectItem key={option.id} value={String(option.id)}>
                      {option.name} · {option.barangay}, {option.city}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="driver-license">License number</Label>
              <Input
                id="driver-license"
                value={licenseNumber}
                onChange={(event) => setLicenseNumber(event.target.value.toUpperCase())}
                placeholder="N01-23-456789"
                required
              />
            </div>
            <DocumentUpload id="driver-license-photo" label="License photo" value={licenseUrl} onChange={setLicenseUrl} />
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="driver-plate">Plate number</Label>
                <Input
                  id="driver-plate"
                  value={plateNumber}
                  onChange={(event) => setPlateNumber(event.target.value.toUpperCase())}
                  placeholder="AB1234"
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="driver-body">Body number</Label>
                <Input
                  id="driver-body"
                  value={bodyNumber}
                  onChange={(event) => setBodyNumber(event.target.value.toUpperCase())}
                  placeholder="BT-0123"
                  required
                />
              </div>
            </div>
            <Button
              type="submit"
              className="h-12 w-full font-bold"
              disabled={saving || !todaId || !licenseUrl}
            >
              {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {driver ? 'Resubmit application' : 'Send application'}
            </Button>
            <p className="text-xs text-muted-foreground">
              Your TODA President reviews first, then Admin gives the final approval.
            </p>
          </form>
        ) : null}
      </div>
    </>
  )
}
