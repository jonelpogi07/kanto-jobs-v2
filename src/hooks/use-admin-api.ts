import useSWR from 'swr'
import { useAuth } from '@/lib/auth'
import { api } from '@/services/api'
import type {
  AdminApplicationSearchParams,
  AdminCatalogPartnerSearchParams,
  AdminGigSearchParams,
  AdminReportSearchParams,
  AdminStaySearchParams,
  AdminUserSearchParams,
  PartnerRiderStatus,
  TodaSearchParams,
  TricycleDriverSearchParams,
} from '@/types'

/** Background polling cadence for admin views (slower while the tab is hidden). */
const ADMIN_REFRESH_INTERVAL = 10_000
const adminRefreshInterval = () => (document.hidden ? 0 : ADMIN_REFRESH_INTERVAL)

/** Admin data is only fetched for authenticated ADMIN users; everyone else gets a null key. */
function useAdminEnabled() {
  const { isAuthenticated, user } = useAuth()
  return isAuthenticated && user?.role === 'ADMIN'
}

export function useAdminOverview() {
  const enabled = useAdminEnabled()
  return useSWR(enabled ? '/admin/overview' : null, () => api.admin.overview(), {
    refreshInterval: adminRefreshInterval,
    revalidateOnFocus: true,
  })
}

export function useAdminApplications(params: AdminApplicationSearchParams) {
  const enabled = useAdminEnabled()
  const key = enabled ? ['/admin/applications', params] : null
  return useSWR(key, () => api.admin.applications(params), {
    keepPreviousData: true,
    refreshInterval: adminRefreshInterval,
    revalidateOnFocus: true,
  })
}

export function useAdminGigs(params: AdminGigSearchParams) {
  const enabled = useAdminEnabled()
  const key = enabled ? ['/admin/gigs', params] : null
  return useSWR(key, () => api.admin.gigs(params), {
    keepPreviousData: true,
    refreshInterval: adminRefreshInterval,
    revalidateOnFocus: true,
  })
}

export function useAdminGigDetail(id: number | null) {
  const enabled = useAdminEnabled()
  const key = enabled && id !== null ? `/admin/gigs/${id}` : null
  return useSWR(
    key,
    () => {
      if (id === null) throw new Error('Cannot fetch gig details without a gig ID')
      return api.admin.gig(id)
    },
    { revalidateOnFocus: true },
  )
}

export function useAdminUsers(params: AdminUserSearchParams) {
  const enabled = useAdminEnabled()
  const key = enabled ? ['/admin/users', params] : null
  return useSWR(key, () => api.admin.users(params), {
    keepPreviousData: true,
    refreshInterval: adminRefreshInterval,
    revalidateOnFocus: true,
  })
}

export function useAdminUserGigsterServices(userId: number | null) {
  const enabled = useAdminEnabled()
  const key = enabled && userId !== null ? `/admin/users/${userId}/gigster-services` : null
  return useSWR(key, () => api.admin.userGigsterServices(userId!), {
    refreshInterval: adminRefreshInterval,
    revalidateOnFocus: true,
  })
}

export function useAdminProperties(params: AdminCatalogPartnerSearchParams) {
  const enabled = useAdminEnabled()
  const key = enabled ? ['/admin/properties', params] : null
  return useSWR(key, () => api.admin.properties(params), {
    keepPreviousData: true,
    refreshInterval: adminRefreshInterval,
    revalidateOnFocus: true,
  })
}

export function useAdminStays(params: AdminStaySearchParams) {
  const enabled = useAdminEnabled()
  const key = enabled ? ['/admin/stays', params] : null
  return useSWR(key, () => api.admin.stays(params), {
    keepPreviousData: true,
    refreshInterval: adminRefreshInterval,
    revalidateOnFocus: true,
  })
}

type CatalogKind = 'merchants' | 'service-providers' | 'properties'

export function useAdminCatalogPartners(
  kind: CatalogKind,
  params: AdminCatalogPartnerSearchParams,
) {
  const enabled = useAdminEnabled()
  const key = enabled ? [`/admin/${kind}`, params] : null
  return useSWR(key, () => kind === 'merchants'
    ? api.admin.merchants(params)
    : kind === 'properties'
      ? api.admin.properties(params)
      : api.admin.serviceProviders(params), {
    keepPreviousData: true,
    refreshInterval: adminRefreshInterval,
    revalidateOnFocus: true,
  })
}

export function useAdminCatalogPartner(
  kind: CatalogKind,
  id: number | null,
) {
  const enabled = useAdminEnabled()
  const key = enabled && id !== null ? `/admin/${kind}/${id}` : null
  return useSWR(
    key,
    () => {
      if (id === null) throw new Error('Cannot fetch catalog partner details without an ID')
      if (kind === 'merchants') return api.admin.merchant(id)
      if (kind === 'properties') return api.admin.property(id)
      return api.admin.serviceProvider(id)
    },
    { revalidateOnFocus: true },
  )
}

export function useAdminTodas(params: TodaSearchParams) {
  const enabled = useAdminEnabled()
  const key = enabled ? ['/admin/todas', params] : null
  return useSWR(key, () => api.admin.todas(params), {
    keepPreviousData: true,
    refreshInterval: adminRefreshInterval,
    revalidateOnFocus: true,
  })
}

export function useAdminTricycleDrivers(params: TricycleDriverSearchParams) {
  const enabled = useAdminEnabled()
  const key = enabled ? ['/admin/tricycle-drivers', params] : null
  return useSWR(key, () => api.admin.tricycleDrivers(params), {
    keepPreviousData: true,
    refreshInterval: adminRefreshInterval,
    revalidateOnFocus: true,
  })
}

export function useAdminReports(params: AdminReportSearchParams) {
  const enabled = useAdminEnabled()
  const key = enabled ? ['/admin/reports', params] : null
  return useSWR(key, () => api.admin.reports(params), {
    keepPreviousData: true,
    refreshInterval: adminRefreshInterval,
    revalidateOnFocus: true,
  })
}
export function usePartnerRiders(status?: PartnerRiderStatus, page = 0) {
  const enabled = useAdminEnabled()
  return useSWR(enabled ? ['/admin/partner-riders', status ?? 'ALL', page] : null, () => api.admin.partnerRiders(status, page), {
    keepPreviousData: true,
    refreshInterval: adminRefreshInterval,
    revalidateOnFocus: true,
  })
}

export function useFlaggedRiderOrders() {
  const enabled = useAdminEnabled()
  return useSWR(enabled ? '/admin/rider-orders/flagged' : null, () => api.admin.flaggedRiderOrders(), {
    refreshInterval: adminRefreshInterval,
    revalidateOnFocus: true,
  })
}
