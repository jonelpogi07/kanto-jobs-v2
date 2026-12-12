import { useEffect, useId, useState } from 'react'
import { Camera, Loader2, MessageCircle, Pencil, Plus, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LocationSelect } from '@/components/ui/location-select'
import { LocationPinPicker } from '@/components/location/location-pin-picker'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { PageHeader } from '@/components/layout/app-shell'
import { useMyProperties, useMyStays, useRefreshAll } from '@/hooks/use-api'
import { GigCoinBadge } from '@/components/GigCoinBadge'
import { LOCATIONS } from '@/lib/locations'
import { api } from '@/services/api'
import { uploadPropertyImage } from '@/lib/upload'
import { PhotoLightbox, type LightboxItem } from '@/components/photo-lightbox'
import { PROPERTY_TYPE_LABELS, PROPERTY_TYPES, STAY_STATUS_LABELS, formatPeso } from '@/lib/format'
import { useDocumentTitle } from '@/hooks/use-document-title'
import type { Pin, PropertyDTO, PropertyType, RoomBlockDTO, RoomTypeDTO, RoomTypeRequest } from '@/types'

export function PropertyDashboardPage() {
  const { data: properties, isLoading, error } = useMyProperties()
  const refreshAll = useRefreshAll()
  const [editing, setEditing] = useState<PropertyDTO | null | undefined>(undefined)
  useDocumentTitle('Property Dashboard')

  async function remove(property: PropertyDTO) {
    if (!window.confirm(`Delete "${property.name}"? Upcoming bookings block this.`)) return
    try {
      await api.properties.remove(property.id)
      await refreshAll()
      toast.success('Property removed')
    } catch (e) {
      toast.error('Could not remove the property', { description: e instanceof Error ? e.message : 'Please try again.' })
    }
  }

  if (isLoading) return <div className="flex flex-1 items-center justify-center" role="status"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div>

  const list = properties ?? []

  return (
    <>
      <PageHeader
        title="Property Dashboard"
        action={
          <>
            <GigCoinBadge />
            <Button size="sm" className="ml-2 font-bold" onClick={() => setEditing(null)}>
              <Plus aria-hidden="true" />Add
            </Button>
          </>
        }
      />
      <main className="flex-1 space-y-4 px-4 py-4">
        {error ? <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error.message}</p> : null}

        {editing !== undefined ? (
          <PropertyEditor
            key={editing?.id ?? 'new'}
            property={editing ?? undefined}
            onDone={async () => { setEditing(undefined); await refreshAll() }}
            onCancel={() => setEditing(undefined)}
          />
        ) : list.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
            List your first apartment, hotel or resort so guests can book a stay.
          </p>
        ) : (
          <>
          <UpcomingBookings />
          <ul className="space-y-3">
            {list.map((property) => (
              <li key={property.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex items-start gap-3">
                  {property.thumbnailImage ? <img src={property.thumbnailImage} alt="" className="size-16 rounded-xl object-cover" /> : <div className="size-16 rounded-xl bg-secondary" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[9px] font-bold uppercase text-[var(--accent-ink)]">{PROPERTY_TYPE_LABELS[property.type]}</span>
                      {property.isVerified ? (
                        <span className="rounded-full bg-success-soft px-2 py-0.5 text-[9px] font-bold uppercase text-success-ink">Verified</span>
                      ) : (
                        <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[9px] font-bold uppercase text-warning-ink">Pending verification</span>
                      )}
                    </div>
                    <p className="mt-1 truncate font-extrabold">{property.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{[property.barangay, property.city].filter(Boolean).join(', ')}</p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <Button size="icon-sm" variant="outline" aria-label={`Edit ${property.name}`} onClick={() => setEditing(property)}><Pencil aria-hidden="true" /></Button>
                    <Button size="icon-sm" variant="outline" aria-label={`Delete ${property.name}`} onClick={() => void remove(property)}><Trash2 aria-hidden="true" /></Button>
                  </div>
                </div>
                <RoomsSection property={property} onChange={refreshAll} />
              </li>
            ))}
          </ul>
          </>
        )}
      </main>
    </>
  )
}

/** Compact read-only list of the owner's pending / confirmed / checked-in stays; actions live in Explore > Properties > Guests. */
function UpcomingBookings() {
  const { data } = useMyStays({ role: 'owner' })
  const stays = (data ?? [])
    .filter((s) => s.status === 'PENDING' || s.status === 'CONFIRMED' || s.status === 'CHECKED_IN')
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn))
  return (
    <section aria-label="Upcoming bookings" className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{`Upcoming bookings (${stays.length})`}</h2>
        <Link to="/explore?tab=properties&pill=incoming" className="text-xs font-semibold text-[var(--accent-ink)] underline">Manage stays</Link>
      </div>
      {stays.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-4 text-center text-sm text-muted-foreground">No upcoming bookings.</p>
      ) : (
        <ul className="space-y-2">
          {stays.map((stay) => (
            <li key={stay.id} className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-card p-3">
              <div className="min-w-0 text-xs">
                <p className="truncate text-sm font-bold">{stay.guest.fullName} · {stay.property.name}</p>
                <p className="text-muted-foreground">{stay.roomType.name} × {stay.quantity} · {stay.checkIn} to {stay.checkOut}</p>
                <span className="mt-1 inline-block rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--accent-ink)]">{STAY_STATUS_LABELS[stay.status]}</span>
              </div>
              {stay.threadId != null ? (
                <Link to={`/messages/${stay.threadId}`} aria-label={`Chat with ${stay.guest.fullName}`} className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border">
                  <MessageCircle className="size-4" aria-hidden="true" />
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function RoomsSection({ property, onChange }: { property: PropertyDTO; onChange: () => Promise<unknown> }) {
  const [editingRoom, setEditingRoom] = useState<RoomTypeDTO | null | undefined>(undefined)
  const [blocksFor, setBlocksFor] = useState<RoomTypeDTO | null>(null)

  async function saveRoom(request: RoomTypeRequest) {
    if (!editingRoom) await api.properties.addRoom(property.id, request)
    else await api.properties.updateRoom(property.id, editingRoom.id, request)
    await onChange()
    setEditingRoom(undefined)
    toast.success(editingRoom ? 'Room updated' : 'Room added')
  }

  async function removeRoom(room: RoomTypeDTO) {
    if (!window.confirm(`Delete "${room.name}"? Upcoming bookings block this.`)) return
    try {
      await api.properties.removeRoom(property.id, room.id)
      await onChange()
      toast.success('Room removed')
    } catch (e) {
      toast.error('Could not remove the room', { description: e instanceof Error ? e.message : 'Please try again.' })
    }
  }

  return (
    <div className="space-y-2 border-t border-border pt-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold">Room types</h3>
        {editingRoom === undefined ? (
          <Button size="sm" variant="outline" onClick={() => setEditingRoom(null)}><Plus aria-hidden="true" />Add room</Button>
        ) : null}
      </div>
      {editingRoom !== undefined ? (
        <RoomEditor
          key={editingRoom?.id ?? 'new'}
          room={editingRoom ?? undefined}
          onSave={saveRoom}
          onCancel={() => setEditingRoom(undefined)}
        />
      ) : null}
      {property.rooms.length === 0 ? (
        <p className="text-xs text-muted-foreground">Add a room type so guests can book.</p>
      ) : (
        <ul className="space-y-2">
          {property.rooms.map((room) => (
            <li key={room.id} className="rounded-xl border border-border p-2.5">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{room.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatPeso(room.pricePerNight)} / night · {room.unitCount} unit{room.unitCount === 1 ? '' : 's'} · max {room.maxGuests} guests · {room.isActive ? 'Active' : 'Inactive'}
                  </p>
                </div>
                <Button size="icon-sm" variant="outline" aria-label={`Edit ${room.name}`} onClick={() => setEditingRoom(room)}><Pencil aria-hidden="true" /></Button>
                <Button size="icon-sm" variant="outline" aria-label={`Delete ${room.name}`} onClick={() => void removeRoom(room)}><Trash2 aria-hidden="true" /></Button>
              </div>
              <Button size="sm" variant="ghost" className="mt-1 h-8 px-2 text-xs" onClick={() => setBlocksFor(room)}>
                Block dates
              </Button>
            </li>
          ))}
        </ul>
      )}
      {blocksFor ? (
        <RoomBlocksSheet property={property} room={blocksFor} onClose={() => setBlocksFor(null)} />
      ) : null}
    </div>
  )
}

const MAX_PHOTOS = 20

/** Uploads on pick and lists the photos with a remove button each. The first photo is the cover. */
function PhotoField({ label, photos, onChange }: { label: string; photos: string[]; onChange: (photos: string[]) => void }) {
  const inputId = useId()
  const [uploading, setUploading] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  async function pick(files: FileList | null) {
    const picked = Array.from(files ?? []).slice(0, MAX_PHOTOS - photos.length)
    if (picked.length === 0) return
    setUploading(true)
    const added: string[] = []
    try {
      for (const file of picked) added.push(await uploadPropertyImage(file))
    } catch (e) {
      toast.error('Could not upload the photo', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      if (added.length) onChange([...photos, ...added])
      setUploading(false)
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={inputId}>{label}</Label>
      {photos.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {photos.map((url, index) => (
            <li key={url} className="relative">
              <button type="button" aria-label={`View ${label} ${index + 1}`} onClick={() => setLightboxIndex(index)}
                className="block cursor-zoom-in rounded-xl">
                <img src={url} alt="" className="size-20 rounded-xl object-cover" />
              </button>
              <button type="button" aria-label={`Remove photo ${index + 1}`}
                onClick={() => onChange(photos.filter((u) => u !== url))}
                className="absolute -top-1.5 -right-1.5 flex size-6 items-center justify-center rounded-full bg-foreground text-background">
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <input id={inputId} type="file" accept="image/*" multiple className="hidden"
        onChange={(e) => { void pick(e.target.files); e.target.value = '' }} />
      <Button type="button" variant="outline" disabled={uploading || photos.length >= MAX_PHOTOS}
        onClick={() => document.getElementById(inputId)?.click()}>
        {uploading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Camera aria-hidden="true" />}
        {uploading ? 'Uploading…' : 'Add photos'}
      </Button>
      <PhotoLightbox
        immersive
        items={photos.map<LightboxItem>((src, i) => ({ src, name: `${label} ${i + 1}`, isImage: true }))}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onIndexChange={setLightboxIndex}
      />
    </div>
  )
}

function PropertyEditor({
  property,
  onDone,
  onCancel,
}: {
  property?: PropertyDTO
  onDone: () => Promise<void>
  onCancel: () => void
}) {
  const [name, setName] = useState(property?.name ?? '')
  const [type, setType] = useState<PropertyType>(property?.type ?? 'APARTMENT')
  const [description, setDescription] = useState(property?.description ?? '')
  const [photos, setPhotos] = useState<string[]>(() => {
    const existing = property?.photos ?? []
    return property?.thumbnailImage && !existing.includes(property.thumbnailImage) ? [property.thumbnailImage, ...existing] : existing
  })
  const [locationKey, setLocationKey] = useState(`${property?.barangay ?? LOCATIONS[0].barangay}|${property?.city ?? LOCATIONS[0].city}`)
  const [pin, setPin] = useState<Pin | null>(property?.lat != null && property?.lng != null ? { lat: property.lat, lng: property.lng } : null)
  const [checkInTime, setCheckInTime] = useState(property?.checkInTime?.slice(0, 5) ?? '14:00')
  const [checkOutTime, setCheckOutTime] = useState(property?.checkOutTime?.slice(0, 5) ?? '12:00')
  const [isActive, setIsActive] = useState(property?.isActive ?? true)
  const [saving, setSaving] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const [barangay, city] = locationKey.split('|')
    setSaving(true)
    try {
      const request = {
        name: name.trim(),
        type,
        description: description.trim() || null,
        thumbnailImage: photos[0] ?? null,
        photos,
        barangay,
        city,
        checkInTime: checkInTime || null,
        checkOutTime: checkOutTime || null,
        ...(pin ? { lat: pin.lat, lng: pin.lng } : {}),
      }
      if (property) await api.properties.update(property.id, { ...request, isActive })
      else await api.properties.create(request)
      toast.success(property ? 'Property updated' : 'Property created. An admin will verify it.')
      await onDone()
    } catch (e) {
      toast.error('Could not save the property', { description: e instanceof Error ? e.message : 'Please review your details and try again.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-lg font-extrabold">{property ? 'Edit property' : 'List a property'}</h2>
      <div className="flex flex-col gap-1.5"><Label htmlFor="property-name">Name</Label><Input id="property-name" value={name} onChange={(e) => setName(e.target.value)} required /></div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="property-type">Type</Label>
        <Select value={type} onValueChange={(value) => setType(value as PropertyType)}>
          <SelectTrigger id="property-type" aria-label="Type" className="h-11 w-full rounded-xl bg-background"><SelectValue>{PROPERTY_TYPE_LABELS[type]}</SelectValue></SelectTrigger>
          <SelectContent>
            {PROPERTY_TYPES.map((item) => <SelectItem key={item} value={item}>{PROPERTY_TYPE_LABELS[item]}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5"><Label htmlFor="property-description">Description</Label><Textarea id="property-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} /></div>
      <PhotoField label="Photos (first is the cover)" photos={photos} onChange={setPhotos} />
      <div className="flex flex-col gap-1.5"><Label htmlFor="property-location">Barangay / City</Label><LocationSelect id="property-location" value={locationKey} onValueChange={setLocationKey} required /></div>
      <LocationPinPicker label="Property pin" value={pin} onChange={setPin} height={200} />
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5"><Label htmlFor="property-check-in">Check-in time</Label><Input id="property-check-in" type="time" value={checkInTime} onChange={(e) => setCheckInTime(e.target.value)} /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="property-check-out">Check-out time</Label><Input id="property-check-out" type="time" value={checkOutTime} onChange={(e) => setCheckOutTime(e.target.value)} /></div>
      </div>
      {property ? (
        <div className="flex items-center justify-between gap-3 text-sm font-semibold">
          <span id="property-active-label">Accepting bookings</span>
          <ToggleSwitch aria-labelledby="property-active-label" checked={isActive} onChange={setIsActive} />
        </div>
      ) : null}
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="flex-1" onClick={onCancel}>Cancel</Button>
        <Button type="submit" className="flex-1" disabled={saving}>{saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}Save</Button>
      </div>
    </form>
  )
}

function RoomEditor({ room, onSave, onCancel }: { room?: RoomTypeDTO; onSave: (request: RoomTypeRequest) => Promise<void>; onCancel: () => void }) {
  const [name, setName] = useState(room?.name ?? '')
  const [description, setDescription] = useState(room?.description ?? '')
  const [price, setPrice] = useState(String(room?.pricePerNight ?? ''))
  const [maxGuests, setMaxGuests] = useState(String(room?.maxGuests ?? 2))
  const [unitCount, setUnitCount] = useState(String(room?.unitCount ?? 1))
  const [photos, setPhotos] = useState<string[]>(room?.photos ?? [])
  const [isActive, setIsActive] = useState(room?.isActive ?? true)
  const [saving, setSaving] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      await onSave({
        name: name.trim(),
        description: description.trim() || null,
        photos,
        pricePerNight: Number(price),
        maxGuests: Number(maxGuests),
        unitCount: Number(unitCount),
        isActive,
      })
    } catch (e) {
      toast.error('Could not save the room', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2.5 rounded-xl border border-border bg-card p-3">
      <h4 className="font-bold">{room ? 'Edit room' : 'Add room'}</h4>
      <div className="flex flex-col gap-1.5"><Label htmlFor="room-name">Room name</Label><Input id="room-name" value={name} onChange={(e) => setName(e.target.value)} required /></div>
      <div className="flex flex-col gap-1.5"><Label htmlFor="room-description">Description</Label><Textarea id="room-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} /></div>
      <div className="grid grid-cols-3 gap-2">
        <div className="flex flex-col gap-1.5"><Label htmlFor="room-price">₱ / night</Label><Input id="room-price" type="number" min={1} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="room-guests">Max guests</Label><Input id="room-guests" type="number" min={1} value={maxGuests} onChange={(e) => setMaxGuests(e.target.value)} required /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="room-units">Units</Label><Input id="room-units" type="number" min={1} value={unitCount} onChange={(e) => setUnitCount(e.target.value)} required /></div>
      </div>
      <PhotoField label="Room photos" photos={photos} onChange={setPhotos} />
      <div className="flex items-center justify-between gap-3 text-sm">
        <span id="room-active-label">Active</span>
        <ToggleSwitch aria-labelledby="room-active-label" checked={isActive} onChange={setIsActive} />
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="flex-1" onClick={onCancel}>Cancel</Button>
        <Button type="submit" className="flex-1" disabled={saving}>{saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}Save</Button>
      </div>
    </form>
  )
}

function RoomBlocksSheet({ property, room, onClose }: { property: PropertyDTO; room: RoomTypeDTO; onClose: () => void }) {
  const [blocks, setBlocks] = useState<RoomBlockDTO[] | null>(null)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [units, setUnits] = useState('1')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Load once on open; a failure shows an error instead of retrying.
  useEffect(() => {
    let cancelled = false
    api.properties.blocks(property.id, room.id)
      .then((result) => { if (!cancelled) setBlocks(result) })
      .catch((e: unknown) => { if (!cancelled) setLoadError(e instanceof Error ? e.message : 'Please try again.') })
    return () => { cancelled = true }
  }, [property.id, room.id])

  async function add() {
    if (!startDate || !endDate || endDate <= startDate) {
      toast.error('Pick a check-out date after the check-in date')
      return
    }
    const unitCount = Number(units)
    if (!Number.isInteger(unitCount) || unitCount < 1) {
      toast.error('Units must be a whole number of at least 1')
      return
    }
    setBusy(true)
    try {
      await api.properties.addBlock(property.id, room.id, { startDate, endDate, units: unitCount, note: note.trim() || null })
      setStartDate('')
      setEndDate('')
      setNote('')
      setBlocks(await api.properties.blocks(property.id, room.id))
      toast.success('Dates blocked')
    } catch (e) {
      toast.error('Could not block those dates', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  async function removeBlock(block: RoomBlockDTO) {
    setBusy(true)
    try {
      await api.properties.removeBlock(property.id, room.id, block.id)
      setBlocks(await api.properties.blocks(property.id, room.id))
    } catch (e) {
      toast.error('Could not remove the block', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-border bg-secondary/40 p-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-bold">Blocked dates · {room.name}</h4>
        <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1"><Label htmlFor="block-start">From</Label><DatePicker id="block-start" aria-label="Block from date" value={startDate} onChange={setStartDate} /></div>
        <div className="flex flex-col gap-1"><Label htmlFor="block-end">To (exclusive)</Label><DatePicker id="block-end" aria-label="Block to date (exclusive)" value={endDate} min={startDate || undefined} onChange={setEndDate} /></div>
        <div className="flex flex-col gap-1"><Label htmlFor="block-units">Units</Label><Input id="block-units" type="number" min={1} value={units} onChange={(e) => setUnits(e.target.value)} /></div>
        <div className="flex flex-col gap-1"><Label htmlFor="block-note">Note</Label><Input id="block-note" value={note} onChange={(e) => setNote(e.target.value)} /></div>
      </div>
      <Button size="sm" disabled={busy} onClick={() => void add()}>Block dates</Button>
      {loadError ? (
        <p role="alert" className="text-xs text-destructive">Could not load blocked dates: {loadError}</p>
      ) : blocks === null ? (
        <p className="text-xs text-muted-foreground">Loading…</p>
      ) : blocks.length === 0 ? (
        <p className="text-xs text-muted-foreground">No blocked dates.</p>
      ) : (
        <ul className="space-y-1">
          {blocks.map((block) => (
            <li key={block.id} className="flex items-center justify-between gap-2 text-xs">
              <span>{block.startDate} to {block.endDate} · {block.units} unit{block.units === 1 ? '' : 's'}{block.note ? ` · ${block.note}` : ''}</span>
              <Button size="icon-sm" variant="outline" aria-label="Remove block" disabled={busy} onClick={() => void removeBlock(block)}><Trash2 aria-hidden="true" /></Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
