import { useRef, useState } from 'react'
import { Camera, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { uploadProfileImage, uploadRiderDocument } from '@/lib/upload'
import { api } from '@/services/api'
import type { PartnerRiderDTO, RiderVehicleType } from '@/types'

const VEHICLE_LABELS: Record<RiderVehicleType, string> = {
  MOTORCYCLE: 'Motorcycle',
  BICYCLE: 'Bicycle',
  E_BIKE: 'E-bike',
  OTHER: 'Other',
}

/** Apply to become a Partner Rider, or resubmit after a rejection. */
export function RiderApplyForm({ rider, onSaved }: { rider?: PartnerRiderDTO | null; onSaved: () => Promise<unknown> }) {
  const idInput = useRef<HTMLInputElement>(null)
  const qrInput = useRef<HTMLInputElement>(null)
  const [vehicleType, setVehicleType] = useState<RiderVehicleType>(rider?.vehicleType ?? 'MOTORCYCLE')
  const [plateNumber, setPlateNumber] = useState(rider?.plateNumber ?? '')
  const [validIdUrl, setValidIdUrl] = useState(rider?.validIdUrl ?? '')
  const [gcashAccountName, setGcashAccountName] = useState(rider?.gcashAccountName ?? '')
  const [gcashNumber, setGcashNumber] = useState(rider?.gcashNumber ?? '')
  const [gcashQrUrl, setGcashQrUrl] = useState(rider?.gcashQrUrl ?? '')
  const [uploading, setUploading] = useState<'id' | 'qr' | null>(null)
  const [saving, setSaving] = useState(false)

  async function upload(kind: 'id' | 'qr', file: File | undefined) {
    if (!file) return
    setUploading(kind)
    try {
      const url = kind === 'id' ? await uploadRiderDocument(file) : await uploadProfileImage(file)
      if (kind === 'id') setValidIdUrl(url)
      else setGcashQrUrl(url)
      toast.success(kind === 'id' ? 'Valid ID uploaded' : 'GCash QR uploaded')
    } catch (cause) {
      toast.error('Could not upload the image', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setUploading(null)
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validIdUrl) {
      toast.error('Upload a photo of a valid ID')
      return
    }
    if (vehicleType === 'MOTORCYCLE' && !plateNumber.trim()) {
      toast.error('A motorcycle needs a plate number')
      return
    }
    if (!gcashAccountName.trim() || !gcashNumber.trim() || !gcashQrUrl) {
      toast.error('Add your GCash name, number and QR')
      return
    }
    setSaving(true)
    try {
      const request = {
        validIdUrl,
        vehicleType,
        plateNumber: plateNumber.trim() || null,
        gcashAccountName: gcashAccountName.trim(),
        gcashNumber: gcashNumber.trim(),
        gcashQrUrl,
      }
      if (rider) await api.partnerRiders.resubmit(request)
      else await api.partnerRiders.apply(request)
      toast.success(rider ? 'Application sent again' : 'Application sent to admin')
      await onSaved()
    } catch (cause) {
      toast.error('Could not send your application', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label>Valid ID</Label>
        {validIdUrl ? <img src={validIdUrl} alt="Valid ID" className="w-full rounded-xl border border-border object-contain" /> : null}
        <input ref={idInput} type="file" accept="image/*" className="hidden" onChange={(event) => void upload('id', event.target.files?.[0])} />
        <Button type="button" variant="outline" className="w-fit" disabled={uploading === 'id'} onClick={() => idInput.current?.click()}>
          {uploading === 'id' ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Camera aria-hidden="true" />}
          {validIdUrl ? 'Change ID photo' : 'Upload ID photo'}
        </Button>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rider-vehicle">Vehicle</Label>
        <Select value={vehicleType} onValueChange={(value) => setVehicleType(value as RiderVehicleType)}>
          <SelectTrigger id="rider-vehicle" aria-label="Vehicle type" className="h-11 w-full rounded-xl">
            <SelectValue>{VEHICLE_LABELS[vehicleType]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(VEHICLE_LABELS) as RiderVehicleType[]).map((type) => (
              <SelectItem key={type} value={type}>{VEHICLE_LABELS[type]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {vehicleType === 'MOTORCYCLE' ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rider-plate">Plate number</Label>
          <Input id="rider-plate" value={plateNumber} onChange={(event) => setPlateNumber(event.target.value)} maxLength={20} required />
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rider-gcash-name">GCash account name</Label>
        <Input id="rider-gcash-name" value={gcashAccountName} onChange={(event) => setGcashAccountName(event.target.value)} maxLength={200} required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rider-gcash-number">GCash number</Label>
        <Input id="rider-gcash-number" inputMode="tel" value={gcashNumber} onChange={(event) => setGcashNumber(event.target.value)} maxLength={30} required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>GCash QR</Label>
        {gcashQrUrl ? <img src={gcashQrUrl} alt="GCash QR" className="size-40 rounded-xl border border-border object-contain" /> : null}
        <input ref={qrInput} type="file" accept="image/*" className="hidden" onChange={(event) => void upload('qr', event.target.files?.[0])} />
        <Button type="button" variant="outline" className="w-fit" disabled={uploading === 'qr'} onClick={() => qrInput.current?.click()}>
          {uploading === 'qr' ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Camera aria-hidden="true" />}
          {gcashQrUrl ? 'Change QR image' : 'Upload QR image'}
        </Button>
      </div>

      <Button type="submit" className="h-11 w-full font-bold" disabled={saving}>
        {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        {rider ? 'Send application again' : 'Apply as Partner Rider'}
      </Button>
    </form>
  )
}
