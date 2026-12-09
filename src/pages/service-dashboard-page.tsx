import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ArrowDown, ArrowUp, Camera, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LocationSelect } from '@/components/ui/location-select'
import { LocationPinPicker } from '@/components/tricycle/location-pin-picker'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { PageHeader } from '@/components/layout/app-shell'
import { useMyServiceProvider, useRefreshAll } from '@/hooks/use-api'
import { GigCoinBadge } from '@/components/GigCoinBadge'
import { SERVICE_CATEGORIES, SERVICE_CATEGORY_LABELS } from '@/lib/format'
import { LOCATIONS } from '@/lib/locations'
import { api } from '@/services/api'
import { uploadServicePackageImage, uploadServiceProviderImage } from '@/lib/upload'
import type { ServiceCategory, ServicePackageDTO, ServicePackageRequest, Pin } from '@/types'
import { useDocumentTitle } from '@/hooks/use-document-title'

export function ServiceDashboardPage() {
  const { data: provider, isLoading, error } = useMyServiceProvider()
  const refreshAll = useRefreshAll()
  const [tab, setTab] = useState<'profile' | 'packages'>('profile')
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [bio, setBio] = useState('')
  const [thumbnailImage, setThumbnailImage] = useState('')
  const [category, setCategory] = useState<ServiceCategory>('OTHER')
  const [locationKey, setLocationKey] = useState(`${LOCATIONS[0].barangay}|${LOCATIONS[0].city}`)
  const [basePin, setBasePin] = useState<Pin | null>(null)
  const [isAvailable, setIsAvailable] = useState(true)
  const [responseTimeEstimate, setResponseTimeEstimate] = useState('')
  const [startingRate, setStartingRate] = useState('350')
  const [profileFile, setProfileFile] = useState<File | null>(null)
  const profileInput = useRef<HTMLInputElement>(null)
  const [editingPackage, setEditingPackage] = useState<ServicePackageDTO | null | undefined>(undefined)
  const [packageBusy, setPackageBusy] = useState(false)
  useDocumentTitle('Service Dashboard')

  useEffect(() => {
    if (!provider) return
    setName(provider.name)
    setBio(provider.bio ?? '')
    setThumbnailImage(provider.thumbnailImage ?? '')
    setCategory(provider.category)
    setLocationKey(`${provider.barangay}|${provider.city}`)
    setIsAvailable(provider.isAvailable)
    setResponseTimeEstimate(provider.responseTimeEstimate ?? '')
    setStartingRate(String(provider.startingRate))
    // Only /me carries the pin; never overwrite a pin the user already set this session.
    if (provider.lat != null && provider.lng != null) {
      setBasePin((current) => current ?? { lat: provider.lat!, lng: provider.lng! })
    }
  }, [provider])

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const [barangay, city] = locationKey.split('|')
    setSaving(true)
    try {
      const image = profileFile ? await uploadServiceProviderImage(profileFile) : thumbnailImage || null
      const request = {
        name: name.trim(),
        bio: bio.trim() || null,
        thumbnailImage: image,
        category,
        barangay,
        city,
        isAvailable,
        responseTimeEstimate: responseTimeEstimate.trim() || null,
        startingRate: Number(startingRate),
        ...(basePin ? { lat: basePin.lat, lng: basePin.lng } : {}),
      }
      if (provider) await api.serviceProviders.update(provider.id, request)
      else await api.serviceProviders.create(request)
      setThumbnailImage(image ?? '')
      setProfileFile(null)
      if (profileInput.current) profileInput.current.value = ''
      await refreshAll()
      toast.success(provider ? 'Service profile updated' : 'Service profile created')
    } catch (saveError) {
      toast.error('Could not save service profile', {
        description: saveError instanceof Error ? saveError.message : 'Please review your details and try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  async function removeProfile() {
    if (!provider || !window.confirm('Delete your provider profile and all service packages?')) return
    try {
      await api.serviceProviders.remove(provider.id)
      await refreshAll()
      setTab('profile')
      toast.success('Service profile deleted')
    } catch (deleteError) {
      toast.error('Could not delete service profile', {
        description: deleteError instanceof Error ? deleteError.message : 'Please try again.',
      })
    }
  }

  async function savePackage(request: ServicePackageRequest) {
    if (!provider) return
    if (editingPackage) await api.serviceProviders.updatePackage(provider.id, editingPackage.id, request)
    else await api.serviceProviders.addPackage(provider.id, request)
    await refreshAll()
    setEditingPackage(undefined)
    toast.success(editingPackage ? 'Package updated' : 'Package added')
  }

  async function toggleActive(item: ServicePackageDTO) {
    if (!provider) return
    setPackageBusy(true)
    try {
      await api.serviceProviders.setPackageActive(provider.id, item.id, !item.isActive)
      await refreshAll()
    } catch (activeError) {
      toast.error('Could not update package status', {
        description: activeError instanceof Error ? activeError.message : 'Please try again.',
      })
    } finally {
      setPackageBusy(false)
    }
  }

  async function deletePackage(item: ServicePackageDTO) {
    if (!provider || !window.confirm(`Delete "${item.name}"?`)) return
    try {
      await api.serviceProviders.removePackage(provider.id, item.id)
      await refreshAll()
      toast.success('Package deleted')
    } catch (deleteError) {
      toast.error('Could not delete package', {
        description: deleteError instanceof Error ? deleteError.message : 'Please try again.',
      })
    }
  }

  async function movePackage(item: ServicePackageDTO, direction: -1 | 1) {
    if (!provider) return
    const packages = [...provider.packages].sort((a, b) => a.sortOrder - b.sortOrder)
    const index = packages.findIndex((value) => value.id === item.id)
    const target = index + direction
    if (target < 0 || target >= packages.length) return
    ;[packages[index], packages[target]] = [packages[target], packages[index]]
    setPackageBusy(true)
    try {
      await Promise.all([index, target].map((position) => {
        const value = packages[position]
        return api.serviceProviders.updatePackage(provider.id, value.id, {
          name: value.name,
          description: value.description,
          image: value.image,
          rate: value.rate,
          estimatedDuration: value.estimatedDuration,
          isActive: value.isActive,
          sortOrder: position,
        })
      }))
      await refreshAll()
    } catch (moveError) {
      toast.error('Could not reorder packages', {
        description: moveError instanceof Error ? moveError.message : 'Please try again.',
      })
    } finally {
      setPackageBusy(false)
    }
  }

  if (isLoading) return <div className="flex flex-1 items-center justify-center" role="status"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div>

  return (
    <>
      <PageHeader
        title="Service Dashboard"
        action={
          <>
            <GigCoinBadge />
            {provider ? (
              <Link to={`/services/${provider.id}`} className="text-xs font-semibold text-[var(--accent-ink)] ml-2">
                View profile
              </Link>
            ) : null}
          </>
        }
      />
      <main className="flex-1 space-y-4 px-4 py-4">
        {error ? <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error.message}</p> : null}
        <div className="grid grid-cols-2 rounded-full bg-muted p-1" role="tablist" aria-label="Service dashboard">
          <button type="button" role="tab" aria-selected={tab === 'profile'} onClick={() => setTab('profile')} className={`rounded-full py-2 text-xs font-bold ${tab === 'profile' ? 'bg-background shadow' : 'text-muted-foreground'}`}>Profile</button>
          <button type="button" role="tab" aria-selected={tab === 'packages'} disabled={!provider} onClick={() => setTab('packages')} className={`rounded-full py-2 text-xs font-bold ${tab === 'packages' ? 'bg-background shadow' : 'text-muted-foreground'}`}>Packages</button>
        </div>

        {tab === 'profile' ? (
          <form onSubmit={saveProfile} className="space-y-4 rounded-2xl border border-border bg-card p-4">
            <h2 className="text-lg font-extrabold">{provider ? 'Professional profile' : 'Create your service profile'}</h2>
            <div className="flex flex-col gap-1.5"><Label htmlFor="service-name">Display name</Label><Input id="service-name" value={name} onChange={(event) => setName(event.target.value)} required /></div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="service-bio">About your services</Label><Textarea id="service-bio" value={bio} onChange={(event) => setBio(event.target.value)} rows={4} /></div>
            <div className="flex flex-col gap-1.5">
              <Label>Profile photo</Label>
              {thumbnailImage ? <img src={thumbnailImage} alt="Service profile preview" className="size-28 rounded-xl object-cover" /> : null}
              <input ref={profileInput} type="file" accept="image/*" className="hidden" onChange={(event) => setProfileFile(event.target.files?.[0] ?? null)} />
              <Button type="button" variant="outline" onClick={() => profileInput.current?.click()}><Camera aria-hidden="true" />{profileFile?.name ?? 'Choose image'}</Button>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="service-category">Category</Label>
              <Select value={category} onValueChange={(value) => setCategory(value as ServiceCategory)}>
                <SelectTrigger id="service-category" aria-label="Category" className="h-11 w-full rounded-xl bg-background">
                  <SelectValue>{SERVICE_CATEGORY_LABELS[category]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {SERVICE_CATEGORIES.map((item) => <SelectItem key={item} value={item}>{SERVICE_CATEGORY_LABELS[item]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="service-location">Barangay / City</Label><LocationSelect id="service-location" value={locationKey} onValueChange={setLocationKey} required /></div>
            <LocationPinPicker label="Base location" value={basePin} onChange={setBasePin} height={200} />
            <div className="flex flex-col gap-1.5"><Label htmlFor="service-starting-rate">Starting rate (₱)</Label><Input id="service-starting-rate" type="number" min={0.01} step="0.01" value={startingRate} onChange={(event) => setStartingRate(event.target.value)} required /></div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="service-response">Typical response time</Label><Input id="service-response" value={responseTimeEstimate} onChange={(event) => setResponseTimeEstimate(event.target.value)} placeholder="e.g. within 15 minutes" /></div>
            <div className="flex items-center justify-between gap-3 text-sm font-semibold">
              <span id="service-available-label">Available for new bookings</span>
              <ToggleSwitch aria-labelledby="service-available-label" checked={isAvailable} onChange={setIsAvailable} />
            </div>
            <Button className="w-full font-bold" type="submit" disabled={saving}>{saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}{provider ? 'Save profile' : 'Create provider profile'}</Button>
            {provider ? <Button type="button" variant="destructive" className="w-full" onClick={removeProfile}><Trash2 aria-hidden="true" />Delete profile</Button> : null}
          </form>
        ) : provider ? (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Service packages</h2>
              <Button size="sm" onClick={() => setEditingPackage(null)}><Plus aria-hidden="true" />Add package</Button>
            </div>
            {editingPackage !== undefined ? (
              <ServicePackageEditor key={editingPackage?.id ?? 'new'} item={editingPackage ?? undefined} onSave={savePackage} onCancel={() => setEditingPackage(undefined)} />
            ) : null}
            {provider.packages.length === 0 ? <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Add packages so clients can book your services.</p> : (
              <ul className="space-y-2">
                {[...provider.packages].sort((a, b) => a.sortOrder - b.sortOrder).map((item, index, list) => (
                  <li key={item.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                    {item.image ? <img src={item.image} alt="" className="size-14 rounded-lg object-cover" /> : <div className="size-14 rounded-lg bg-secondary" />}
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{item.name}</p><p className="text-xs text-muted-foreground">₱{item.rate} · {item.isActive ? 'Active' : 'Inactive'}</p></div>
                    <div className="flex flex-col gap-1">
                      <Button size="icon-sm" variant="outline" aria-label={`Move ${item.name} up`} disabled={index === 0 || packageBusy} onClick={() => void movePackage(item, -1)}><ArrowUp aria-hidden="true" /></Button>
                      <Button size="icon-sm" variant="outline" aria-label={`Move ${item.name} down`} disabled={index === list.length - 1 || packageBusy} onClick={() => void movePackage(item, 1)}><ArrowDown aria-hidden="true" /></Button>
                    </div>
                    <div className="flex flex-col gap-1">
                      <Button size="icon-sm" variant="outline" aria-label={`Edit ${item.name}`} onClick={() => setEditingPackage(item)}><Pencil aria-hidden="true" /></Button>
                      <Button size="icon-sm" variant="outline" aria-label={`${item.isActive ? 'Deactivate' : 'Activate'} ${item.name}`} disabled={packageBusy} onClick={() => void toggleActive(item)}><span className="text-[9px]">{item.isActive ? 'OFF' : 'ON'}</span></Button>
                      <Button size="icon-sm" variant="outline" aria-label={`Delete ${item.name}`} onClick={() => void deletePackage(item)}><Trash2 aria-hidden="true" /></Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
      </main>
    </>
  )
}

function ServicePackageEditor({
  item,
  onSave,
  onCancel,
}: {
  item?: ServicePackageDTO
  onSave: (request: ServicePackageRequest) => Promise<void>
  onCancel: () => void
}) {
  const [name, setName] = useState(item?.name ?? '')
  const [description, setDescription] = useState(item?.description ?? '')
  const [image] = useState(item?.image ?? '')
  const [rate, setRate] = useState(String(item?.rate ?? ''))
  const [estimatedDuration, setEstimatedDuration] = useState(item?.estimatedDuration ?? '')
  const [isActive, setIsActive] = useState(item?.isActive ?? true)
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const uploaded = file ? await uploadServicePackageImage(file) : image || null
      await onSave({
        name: name.trim(),
        description: description.trim() || null,
        image: uploaded,
        rate: Number(rate),
        estimatedDuration: estimatedDuration.trim() || null,
        isActive,
      })
    } catch (error) {
      toast.error('Could not save package', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h3 className="font-bold">{item ? 'Edit package' : 'Add package'}</h3>
      <div className="flex flex-col gap-1.5"><Label htmlFor="package-name">Package name</Label><Input id="package-name" value={name} onChange={(event) => setName(event.target.value)} required /></div>
      <div className="flex flex-col gap-1.5"><Label htmlFor="package-description">Description</Label><Textarea id="package-description" value={description} onChange={(event) => setDescription(event.target.value)} rows={3} /></div>
      <div className="flex flex-col gap-1.5"><Label htmlFor="package-rate">Rate (₱)</Label><Input id="package-rate" type="number" min={0.01} step="0.01" value={rate} onChange={(event) => setRate(event.target.value)} required /></div>
      <div className="flex flex-col gap-1.5"><Label htmlFor="package-duration">Estimated duration</Label><Input id="package-duration" value={estimatedDuration} onChange={(event) => setEstimatedDuration(event.target.value)} /></div>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
      <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}><Camera aria-hidden="true" />{file?.name ?? 'Choose package photo'}</Button>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span id="package-active-label">Active</span>
        <ToggleSwitch aria-labelledby="package-active-label" checked={isActive} onChange={setIsActive} />
      </div>
      <div className="flex gap-2"><Button type="button" variant="outline" className="flex-1" onClick={onCancel}>Cancel</Button><Button type="submit" className="flex-1" disabled={saving}>{saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}Save</Button></div>
    </form>
  )
}
