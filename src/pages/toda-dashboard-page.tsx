import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useSWRConfig } from 'swr'
import { PageHeader } from '@/components/layout/app-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { LocationSelect } from '@/components/ui/location-select'
import { DocumentUpload } from '@/components/tricycle/document-upload'
import { LocationPinPicker } from '@/components/tricycle/location-pin-picker'
import { useMyToda, useTodaDrivers } from '@/hooks/use-api'
import { useAuth } from '@/lib/auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { LOCATIONS } from '@/lib/locations'
import { api } from '@/services/api'
import type { DriverReviewRequest, Pin, TricycleDriverDTO } from '@/types'

const STATUS_COPY = {
  PENDING: 'Waiting for Admin approval.',
  APPROVED: 'Approved — your drivers can now receive gigs.',
  REJECTED: 'Rejected by Admin.',
  SUSPENDED: 'Suspended by Admin.',
} as const

export function TodaDashboardPage() {
  const { data: toda, isLoading } = useMyToda()
  const { user } = useAuth()
  const { mutate } = useSWRConfig()
  useDocumentTitle('My TODA')

  const [name, setName] = useState('')
  const [locationKey, setLocationKey] = useState(`${LOCATIONS[0].barangay}|${LOCATIONS[0].city}`)
  const [terminal, setTerminal] = useState<Pin | null>(null)
  const [permitNumber, setPermitNumber] = useState('')
  const [permitUrl, setPermitUrl] = useState('')
  const [licenseNumber, setLicenseNumber] = useState('')
  const [licenseUrl, setLicenseUrl] = useState('')
  const [plateNumber, setPlateNumber] = useState('')
  const [bodyNumber, setBodyNumber] = useState('')
  const [saving, setSaving] = useState(false)
  const [tab, setTab] = useState<'pending' | 'members'>('pending')

  useEffect(() => {
    if (!toda) return
    setName(toda.name)
    setLocationKey(`${toda.barangay}|${toda.city}`)
    setTerminal({ lat: toda.lat, lng: toda.lng, label: null })
    setPermitNumber(toda.ltfrbPermitNumber)
    setPermitUrl(toda.ltfrbPermitUrl)
    if (toda.presidentDriver) {
      setLicenseNumber(toda.presidentDriver.licenseNumber)
      setLicenseUrl(toda.presidentDriver.licenseUrl)
      setPlateNumber(toda.presidentDriver.plateNumber)
      setBodyNumber(toda.presidentDriver.bodyNumber)
    }
  }, [toda])

  const approved = toda?.status === 'APPROVED'
  const pending = useTodaDrivers(approved ? { status: 'PENDING_TODA' } : null)
  const members = useTodaDrivers(approved ? { status: 'APPROVED' } : null)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!terminal) {
      toast.error('Drop your terminal pin on the map.')
      return
    }
    const [barangay, city] = locationKey.split('|')
    const request = {
      name: name.trim(),
      barangay,
      city,
      lat: terminal.lat,
      lng: terminal.lng,
      ltfrbPermitNumber: permitNumber.trim(),
      ltfrbPermitUrl: permitUrl,
      licenseNumber: licenseNumber.trim(),
      licenseUrl,
      plateNumber: plateNumber.trim(),
      bodyNumber: bodyNumber.trim(),
    }
    setSaving(true)
    try {
      if (toda) await api.todas.update(request)
      else await api.todas.register(request)
      await mutate('/todas/me')
      toast.success(toda ? 'TODA updated' : 'TODA registered')
    } catch (error) {
      toast.error('Could not save your TODA', {
        description: error instanceof Error ? error.message : 'Please review your details and try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  async function review(driver: TricycleDriverDTO, request: DriverReviewRequest) {
    try {
      await api.todas.reviewDriver(driver.id, request)
      await Promise.all([pending.mutate(), members.mutate()])
      toast.success('Driver updated')
    } catch (error) {
      toast.error('Could not update the driver', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center" role="status">
        <Loader2 className="size-6 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
        <span className="sr-only">Loading TODA</span>
      </div>
    )
  }

  return (
    <>
      <PageHeader title="My TODA" />
      <div className="flex flex-col gap-4 px-4 pb-8 pt-4">
        {toda ? (
          <section className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold">{toda.name}</h2>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
                {toda.status}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">{toda.barangay}, {toda.city}</p>
            <p className="text-sm">{STATUS_COPY[toda.status]}</p>
            {toda.rejectionReason ? (
              <p className="rounded-xl bg-destructive/10 p-3 text-xs text-destructive">{toda.rejectionReason}</p>
            ) : null}
          </section>
        ) : null}

        {!toda || toda.status === 'PENDING' || toda.status === 'REJECTED' ? (
          <form onSubmit={submit} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
            <h2 className="text-lg font-extrabold">{toda ? 'Edit and resubmit' : 'Register a TODA'}</h2>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="toda-name">TODA name</Label>
              <Input id="toda-name" value={name} onChange={(event) => setName(event.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="toda-location">Barangay / City</Label>
              <LocationSelect id="toda-location" value={locationKey} onValueChange={setLocationKey} required />
            </div>
            <LocationPinPicker label="Terminal location" value={terminal} onChange={setTerminal} height={200} />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="toda-permit">LTFRB permit number</Label>
              <Input id="toda-permit" value={permitNumber} onChange={(event) => setPermitNumber(event.target.value)} required />
            </div>
            <DocumentUpload id="toda-permit-photo" label="LTFRB permit photo" value={permitUrl} onChange={setPermitUrl} />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="toda-license">Your license number</Label>
              <Input
                id="toda-license"
                value={licenseNumber}
                onChange={(event) => setLicenseNumber(event.target.value.toUpperCase())}
                required
              />
            </div>
            <DocumentUpload id="toda-license-photo" label="License photo" value={licenseUrl} onChange={setLicenseUrl} />
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="toda-plate">Plate number</Label>
                <Input
                  id="toda-plate"
                  value={plateNumber}
                  onChange={(event) => setPlateNumber(event.target.value.toUpperCase())}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="toda-body">Body number</Label>
                <Input
                  id="toda-body"
                  value={bodyNumber}
                  onChange={(event) => setBodyNumber(event.target.value.toUpperCase())}
                  required
                />
              </div>
            </div>
            <Button
              type="submit"
              className="h-12 w-full font-bold"
              disabled={saving || !permitUrl || !licenseUrl || !terminal}
            >
              {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {toda ? 'Resubmit TODA' : 'Register TODA'}
            </Button>
          </form>
        ) : (
          <section className="flex flex-col gap-3">
            <div className="grid grid-cols-2 rounded-full bg-muted p-1" role="tablist" aria-label="TODA drivers">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'pending'}
                onClick={() => setTab('pending')}
                className={`rounded-full py-2 text-xs font-bold ${tab === 'pending' ? 'bg-background shadow' : 'text-muted-foreground'}`}
              >
                Pending drivers {pending.data ? `(${pending.data.totalElements})` : ''}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'members'}
                onClick={() => setTab('members')}
                className={`rounded-full py-2 text-xs font-bold ${tab === 'members' ? 'bg-background shadow' : 'text-muted-foreground'}`}
              >
                Members {members.data ? `(${members.data.totalElements})` : ''}
              </button>
            </div>

            <DriverList
              drivers={tab === 'pending' ? pending.data?.content : members.data?.content}
              isLoading={tab === 'pending' ? pending.isLoading : members.isLoading}
              members={tab === 'members'}
              currentUserId={user?.id ?? null}
              onReview={review}
            />
          </section>
        )}
      </div>
    </>
  )
}

function DriverList({
  drivers,
  isLoading,
  members,
  currentUserId,
  onReview,
}: {
  drivers: TricycleDriverDTO[] | undefined
  isLoading: boolean
  members: boolean
  currentUserId: number | null
  onReview: (driver: TricycleDriverDTO, request: DriverReviewRequest) => Promise<void>
}) {
  const [selected, setSelected] = useState<TricycleDriverDTO | null>(null)
  const [reason, setReason] = useState('')

  if (isLoading) {
    return (
      <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading drivers…
      </p>
    )
  }
  if (!drivers?.length) {
    return (
      <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        {members ? 'No approved members yet.' : 'No drivers waiting for review.'}
      </p>
    )
  }

  return (
    <ul className="flex flex-col gap-3">
      {drivers.map((driver) => (
        <li key={driver.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 truncate text-sm font-bold">{driver.userName}</p>
            <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
              #{driver.bodyNumber}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {driver.plateNumber} · License {driver.licenseNumber}
          </p>
          <a
            href={driver.licenseUrl}
            target="_blank"
            rel="noreferrer"
            className="w-fit text-xs font-semibold text-[var(--accent-ink)] underline"
          >
            View license
          </a>
          <div className="flex flex-wrap gap-2">
            {!members ? (
              <Button size="sm" onClick={() => void onReview(driver, { action: 'APPROVE' })}>
                Approve
              </Button>
            ) : null}
            {!(members && driver.userId === currentUserId) ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSelected(driver)
                  setReason('')
                }}
              >
                {members ? 'Suspend' : 'Reject'}
              </Button>
            ) : null}
          </div>

          {selected?.id === driver.id ? (
            <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
              <Label htmlFor={`reason-${driver.id}`}>Reason (required)</Label>
              <Textarea
                id={`reason-${driver.id}`}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={2}
              />
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setSelected(null)}>Cancel</Button>
                <Button
                  size="sm"
                  disabled={!reason.trim()}
                  onClick={() => {
                    void onReview(driver, { action: members ? 'SUSPEND' : 'REJECT', reason: reason.trim() })
                    setSelected(null)
                  }}
                >
                  Confirm {members ? 'suspend' : 'reject'}
                </Button>
              </div>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
