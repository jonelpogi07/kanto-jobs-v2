import axios, { AxiosError } from 'axios'
import type {
  AdjustGigCoinsRequest,
  AdminApplicationDTO,
  AdminApplicationSearchParams,
  AdminCatalogPartnerDTO,
  AdminCatalogPartnerSearchParams,
  AdminGigDTO,
  AdminGigSearchParams,
  AdminOverviewDTO,
  AdminReportDTO,
  AdminReportSearchParams,
  AdminTopupRequestDTO,
  AdminUserDTO,
  AdminUserSearchParams,
  ApiErrorDTO,
  ApplicationDTO,
  AppealDTO,
  AuthResponse,
  ChatMessageDTO,
  ChatThreadDTO,
  CatalogSearchParams,
  CreateGigcoinTopupRequest,
  CreateGigsterBookingRequest,
  CreateMerchantGigRequest,
  CreateServiceGigRequest,
  GigsterServiceDTO,
  GigsterServiceRequest,
  GigcoinTopupRequestDTO,
  JobPostDTO,
  LoginRequest,
  MerchantDTO,
  MerchantProductDTO,
  MerchantProductRequest,
  MerchantProfileRequest,
  Page,
  RegisterRequest,
  ReportDTO,
  ResolveReportRequest,
  ReviewDTO,
  ReviewGigcoinTopupRequest,
  SearchNearbyGigstersRequest,
  ServicePackageDTO,
  ServicePackageRequest,
  ServiceProviderDTO,
  ServiceProviderProfileRequest,
  TopupStatus,
  UpdateAdminCatalogModerationRequest,
  UserDTO,
  SystemSettingsDTO,
  UpdateSystemSettingsRequest,
  UpdateCompletionDeductionRequest,
  UpdateGigPostCostRequest,
  UpdateScreeningUnlockCostRequest,
  ScreeningUnlockResponse,
  CreateTricycleGigRequest,
  DriverReviewRequest,
  RegisterTodaRequest,
  TodaDTO,
  TodaOption,
  TodaSearchParams,
  TricycleDriverDTO,
  TricycleDriverRequest,
  TricycleDriverSearchParams,
  TricycleFeedParams,
  TricycleModerationRequest,
  UpdateLocationRequest,
} from '@/types'
import type { KantoApi } from './contract'
import { ApiError, tokenStorage } from './token'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'https://kanto-jobs-backend.onrender.com/api/v1'

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
})

http.interceptors.request.use((config) => {
  const token = tokenStorage.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

http.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorDTO>) => {
    const status = error.response?.status ?? 0
    if (status === 401) tokenStorage.clear()
    const message =
      error.response?.data?.message || (status === 0 ? 'Cannot reach the server. Check your connection.' : error.message)
    return Promise.reject(new ApiError(status, message))
  },
)

const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data)

export interface PolishGigText {
  title: string
  details: string
}

export function polishGigText(text: PolishGigText): Promise<PolishGigText> {
  return data(http.post<PolishGigText>('/ai/polish-gig', text))
}

function mapUserDTO(backendUser: UserDTO): UserDTO {
  const avatarUrl = backendUser.avatarUrl ?? backendUser.profileImage ?? null
  return {
    ...backendUser,
    avatarUrl,
    fullName: `${backendUser.firstName ?? ''} ${backendUser.lastName ?? ''}`.trim(),
    barangay: backendUser.barangay ?? '',
    city: backendUser.city ?? '',
    bio: backendUser.bio ?? '',
    skills: backendUser.skills ?? [],
    availableDays: backendUser.availableDays ?? [],
    completedGigs: backendUser.completedGigs ?? 0,
    gigCoins: backendUser.gigCoins ?? 0,
    ratingAverage: backendUser.ratingAverage ?? 0,
    ratingCount: backendUser.ratingCount ?? 0,
    phoneVerified: backendUser.phoneVerified ?? false,
    role: backendUser.role ?? 'USER',
    enabled: backendUser.enabled ?? true,
  }
}

function mapAuthResponse(response: AuthResponse): AuthResponse {
  return {
    ...response,
    user: mapUserDTO(response.user),
  }
}

function mapLoginRequest(req: LoginRequest): { email: string; password: string } {
  return { email: req.email, password: req.password }
}

function mapRegisterRequest(req: RegisterRequest): {
  email: string
  password: string
  firstName: string
  lastName: string
  barangay?: string
  city?: string
  phone?: string
  homeLat?: number
  homeLng?: number
} {
  return {
    email: req.email,
    password: req.password,
    firstName: req.firstName,
    lastName: req.lastName,
    barangay: req.barangay,
    city: req.city,
    phone: req.phoneNumber,
    homeLat: req.homeLat,
    homeLng: req.homeLng,
  }
}

const springBootApi: KantoApi = {
  settings: {
    get: () => data(http.get<SystemSettingsDTO>('/settings')),
  },
  auth: {
    login: (req) => data(http.post<AuthResponse>('/auth/login', mapLoginRequest(req))).then(mapAuthResponse),
    register: (req) => data(http.post<AuthResponse>('/auth/register', mapRegisterRequest(req))).then(mapAuthResponse),
    forgotPassword: (req) => data(http.post<void>('/auth/forgot-password', req)),
  },
  users: {
    me: () => data(http.get<UserDTO>('/users/me')).then(mapUserDTO),
    updateMe: (req) => data(http.put<UserDTO>('/users/me', req)).then(mapUserDTO),
    updateMyLocation: (req: UpdateLocationRequest) =>
      data(http.put<UserDTO>('/users/me/location', req)).then(mapUserDTO),
    reviews: (id, page = 0, size = 20) =>
      data(http.get<Page<ReviewDTO>>(`/users/${id}/reviews`, { params: { page, size } })),
    myGigsterServices: () => data(http.get<GigsterServiceDTO[]>('/users/me/gigster-services')),
    addGigsterService: (req: GigsterServiceRequest) =>
      data(http.post<GigsterServiceDTO>('/users/me/gigster-services', req)),
    updateGigsterService: (id: number, req: GigsterServiceRequest) =>
      data(http.put<GigsterServiceDTO>(`/users/me/gigster-services/${id}`, req)),
    removeGigsterService: (id: number) => data(http.delete<void>(`/users/me/gigster-services/${id}`)),
  },
  jobs: {
    // Repeat list params (timing=A&timing=B) so Spring binds them as lists.
    search: (params) => data(http.get<Page<JobPostDTO>>('/jobs', { params, paramsSerializer: { indexes: null } })),
    getById: (id) => data(http.get<JobPostDTO>(`/jobs/${id}`)),
    create: (req) => data(http.post<JobPostDTO>('/jobs', req)),
    createFromMerchant: (req: CreateMerchantGigRequest) =>
      data(http.post<JobPostDTO>('/jobs/from-merchant', req)),
    createFromService: (req: CreateServiceGigRequest) =>
      data(http.post<JobPostDTO>('/jobs/from-service', req)),
    createFromGigster: (req: CreateGigsterBookingRequest) =>
      data(http.post<JobPostDTO>('/jobs/from-gigster', req)),
    update: (id, req) => data(http.put<JobPostDTO>(`/jobs/${id}`, req)),
    mine: (page = 0, size = 20, tricycle?: boolean) =>
      data(
        http.get<Page<JobPostDTO>>('/jobs/mine', {
          params: { page, size, ...(tricycle === undefined ? {} : { tricycle }) },
        }),
      ),
    complete: (id) => data(http.post<JobPostDTO>(`/jobs/${id}/complete`)),
    screen: (id) => data(http.post<ScreeningUnlockResponse>(`/jobs/${id}/screen`)),
    cancel: (id) => data(http.post<JobPostDTO>(`/jobs/${id}/cancel`)),
    reportNoShow: (id) => data(http.post<JobPostDTO>(`/jobs/${id}/report-no-show`)),
    applications: (jobId, page = 0, size = 20) =>
      data(http.get<Page<ApplicationDTO>>(`/applications/job/${jobId}`, { params: { page, size } })),
    apply: (jobId, req) => data(http.post<ApplicationDTO>(`/jobs/${jobId}/apply`, req)),
    inviteGigsterToGig: (gigId, gigster) => data(http.post<ApplicationDTO>(`/jobs/${gigId}/invite-gigster`, gigster)),
    review: (jobId, req) => data(http.post<ReviewDTO>(`/jobs/${jobId}/reviews`, req)),
    rate: (workType: string, workId: number, req: { rating: number; comment?: string }) => data(http.post<ReviewDTO>(`/work-items/${workType}/${workId}/rate`, req)),
    searchNearbyGigsters: (req: SearchNearbyGigstersRequest) =>
      data(http.post<{ gigsters: import('@/types').NearbyGigsterDTO[]; count: number }>('/jobs/search-nearby-gigsters', req)),
  },
  tricycle: {
    createGig: (req: CreateTricycleGigRequest) => data(http.post<JobPostDTO>('/tricycle/gigs', req)),
    feed: (params: TricycleFeedParams) => data(http.get<Page<JobPostDTO>>('/tricycle/feed', { params })),
  },
  todas: {
    register: (req: RegisterTodaRequest) => data(http.post<TodaDTO>('/todas', req)),
    mine: () => data(http.get<TodaDTO>('/todas/me')),
    update: (req: RegisterTodaRequest) => data(http.put<TodaDTO>('/todas/me', req)),
    options: (q?: string) => data(http.get<TodaOption[]>('/todas', { params: q ? { q } : undefined })),
    drivers: (params: { status?: TricycleDriverDTO['status']; page?: number }) =>
      data(http.get<Page<TricycleDriverDTO>>('/todas/me/drivers', { params })),
    reviewDriver: (id: number, req: DriverReviewRequest) =>
      data(http.post<TricycleDriverDTO>(`/todas/me/drivers/${id}/review`, req)),
  },
  tricycleDrivers: {
    apply: (req: TricycleDriverRequest) => data(http.post<TricycleDriverDTO>('/tricycle-drivers', req)),
    mine: () => data(http.get<TricycleDriverDTO>('/tricycle-drivers/me')),
    update: (req: TricycleDriverRequest) => data(http.put<TricycleDriverDTO>('/tricycle-drivers/me', req)),
  },
  merchants: {
    search: (params: CatalogSearchParams) =>
      data(http.get<Page<MerchantDTO>>('/merchants', { params, paramsSerializer: { indexes: null } })),
    getById: (id: number) => data(http.get<MerchantDTO>(`/merchants/${id}`)),
    mine: () => data(http.get<MerchantDTO | null>('/merchants/me')),
    create: (req: MerchantProfileRequest) => data(http.post<MerchantDTO>('/merchants', req)),
    update: (id: number, req: MerchantProfileRequest) => data(http.put<MerchantDTO>(`/merchants/${id}`, req)),
    remove: (id: number) => data(http.delete<void>(`/merchants/${id}`)),
    addProduct: (id: number, req: MerchantProductRequest) =>
      data(http.post<MerchantProductDTO>(`/merchants/${id}/products`, req)),
    updateProduct: (id: number, productId: number, req: MerchantProductRequest) =>
      data(http.put<MerchantProductDTO>(`/merchants/${id}/products/${productId}`, req)),
    removeProduct: (id: number, productId: number) =>
      data(http.delete<void>(`/merchants/${id}/products/${productId}`)),
    setProductStock: (id: number, productId: number, inStock: boolean) =>
      data(http.put<MerchantProductDTO>(`/merchants/${id}/products/${productId}/stock`, { inStock })),
  },
  serviceProviders: {
    search: (params: CatalogSearchParams) => data(http.get<Page<ServiceProviderDTO>>('/service-providers', { params })),
    getById: (id: number) => data(http.get<ServiceProviderDTO>(`/service-providers/${id}`)),
    mine: () => data(http.get<ServiceProviderDTO | null>('/service-providers/me')),
    create: (req: ServiceProviderProfileRequest) => data(http.post<ServiceProviderDTO>('/service-providers', req)),
    update: (id: number, req: ServiceProviderProfileRequest) =>
      data(http.put<ServiceProviderDTO>(`/service-providers/${id}`, req)),
    remove: (id: number) => data(http.delete<void>(`/service-providers/${id}`)),
    addPackage: (id: number, req: ServicePackageRequest) =>
      data(http.post<ServicePackageDTO>(`/service-providers/${id}/packages`, req)),
    updatePackage: (id: number, packageId: number, req: ServicePackageRequest) =>
      data(http.put<ServicePackageDTO>(`/service-providers/${id}/packages/${packageId}`, req)),
    removePackage: (id: number, packageId: number) =>
      data(http.delete<void>(`/service-providers/${id}/packages/${packageId}`)),
    setPackageActive: (id: number, packageId: number, isActive: boolean) =>
      data(http.put<ServicePackageDTO>(`/service-providers/${id}/packages/${packageId}/active`, { isActive })),
  },
  topups: {
    create: (req: CreateGigcoinTopupRequest) =>
      data(http.post<GigcoinTopupRequestDTO>('/topups', req)),
    mine: () => data(http.get<GigcoinTopupRequestDTO[]>('/topups/mine')),
  },
  appeals: {
    submit: (reportId, req) => data(http.post<AppealDTO>(`/reports/${reportId}/appeal`, req)),
  },
  applications: {
    mine: (page = 0, size = 20) =>
      data(http.get<Page<ApplicationDTO>>('/applications/mine', { params: { page, size } })),
    screen: (id) => data(http.post<ApplicationDTO>(`/applications/${id}/screen`)),
    accept: (id) => data(http.post<ApplicationDTO>(`/applications/${id}/accept`)),
    acceptOffer: (id, offerId) => data(http.post<ApplicationDTO>(`/applications/${id}/accept-offer`, { offerId })),
    counterOffer: (id, offerId, amount, note) =>
      data(http.post<ApplicationDTO>(`/applications/${id}/counter-offer`, { offerId, amount, note })),
    withdrawOffer: (id, offerId) => data(http.post<ApplicationDTO>(`/applications/${id}/withdraw-offer`, { offerId })),
    decline: (id) => data(http.post<ApplicationDTO>(`/applications/${id}/decline`)),
    cancel: (id) => data(http.post<ApplicationDTO>(`/applications/${id}/cancel`)),
    reportNoShow: (id) => data(http.post<ApplicationDTO>(`/applications/${id}/report-no-show`)),
    respondToInvitation: (id, accept) => data(http.post<ApplicationDTO>(`/applications/${id}/respond-invitation`, { response: accept ? 'accept' : 'decline' })),
  },
  chat: {
    threads: () => data(http.get<ChatThreadDTO[]>('/chat/threads')),
    messages: (threadId, afterId) =>
      data(http.get<ChatMessageDTO[]>(`/chat/threads/${threadId}/messages`, { params: { afterId } })),
    send: (threadId, req) => data(http.post<ChatMessageDTO>(`/chat/threads/${threadId}/messages`, req)),
    markAsRead: (threadId, lastReadId) => data(http.post<void>(`/chat/threads/${threadId}/read`, { lastReadId })),
    report: (threadId, req) => data(http.post<ReportDTO>(`/chat/threads/${threadId}/report`, req)),
  },
  admin: {
    overview: () => data(http.get<AdminOverviewDTO>('/admin/overview')),
    getSettings: () => data(http.get<SystemSettingsDTO>('/admin/settings')),
    updateSettings: (req: UpdateSystemSettingsRequest) =>
      data(http.patch<SystemSettingsDTO>('/admin/settings', req)),
    updateMerchantCompletionDeduction: (id: number, req: UpdateCompletionDeductionRequest) =>
      data(http.patch<AdminCatalogPartnerDTO>(`/admin/merchants/${id}/completion-deduction`, req)),
    updateServiceProviderCompletionDeduction: (id: number, req: UpdateCompletionDeductionRequest) =>
      data(http.patch<AdminCatalogPartnerDTO>(`/admin/service-providers/${id}/completion-deduction`, req)),
    updateMerchantGigPostCost: (id: number, req: UpdateGigPostCostRequest) =>
      data(http.patch<AdminCatalogPartnerDTO>(`/admin/merchants/${id}/gig-post-cost`, req)),
    updateMerchantScreeningUnlockCost: (id: number, req: UpdateScreeningUnlockCostRequest) =>
      data(http.patch<AdminCatalogPartnerDTO>(`/admin/merchants/${id}/screening-unlock-cost`, req)),
    updateServiceProviderGigPostCost: (id: number, req: UpdateGigPostCostRequest) =>
      data(http.patch<AdminCatalogPartnerDTO>(`/admin/service-providers/${id}/gig-post-cost`, req)),
    applications: (params: AdminApplicationSearchParams) =>
      data(http.get<Page<AdminApplicationDTO>>('/admin/applications', { params })),
    gigs: (params: AdminGigSearchParams) => data(http.get<Page<AdminGigDTO>>('/admin/gigs', { params })),
    gig: (id: number) => data(http.get<AdminGigDTO>(`/admin/gigs/${id}`)),
    cancelGig: (id) => data(http.patch<AdminGigDTO>(`/admin/gigs/${id}/cancel`)),
    users: (params: AdminUserSearchParams) => data(http.get<Page<AdminUserDTO>>('/admin/users', { params })),
    userGigsterServices: (id: number) => data(http.get<GigsterServiceDTO[]>(`/admin/users/${id}/gigster-services`)),
    merchants: (params: AdminCatalogPartnerSearchParams) =>
      data(http.get<Page<AdminCatalogPartnerDTO>>('/admin/merchants', { params })),
    merchant: (id: number) => data(http.get<AdminCatalogPartnerDTO>(`/admin/merchants/${id}`)),
    moderateMerchant: (id: number, req: UpdateAdminCatalogModerationRequest) =>
      data(http.patch<AdminCatalogPartnerDTO>(`/admin/merchants/${id}/moderation`, req)),
    serviceProviders: (params: AdminCatalogPartnerSearchParams) =>
      data(http.get<Page<AdminCatalogPartnerDTO>>('/admin/service-providers', { params })),
    serviceProvider: (id: number) => data(http.get<AdminCatalogPartnerDTO>(`/admin/service-providers/${id}`)),
    moderateServiceProvider: (id: number, req: UpdateAdminCatalogModerationRequest) =>
      data(http.patch<AdminCatalogPartnerDTO>(`/admin/service-providers/${id}/moderation`, req)),
    setUserStatus: (id, enabled) =>
      data(http.patch<AdminUserDTO>(`/admin/users/${id}/status`, { enabled })),
    adjustGigCoins: (id, req: AdjustGigCoinsRequest) =>
      data(http.post<AdminUserDTO>(`/admin/users/${id}/gigcoins`, req)),
    reports: (params: AdminReportSearchParams) => data(http.get<Page<AdminReportDTO>>('/admin/reports', { params })),
    report: (id) => data(http.get<AdminReportDTO>(`/admin/reports/${id}`)),
    resolveReport: (reportId, req: ResolveReportRequest) =>
      data(http.post<AdminReportDTO>(`/admin/reports/${reportId}/resolve`, req)),
    topups: (params?: { status?: TopupStatus | 'ALL'; page?: number; size?: number }) =>
      data(http.get<Page<AdminTopupRequestDTO>>('/admin/topups', { params })),
    approveTopup: (id: number) =>
      data(http.post<GigcoinTopupRequestDTO>(`/admin/topups/${id}/approve`)),
    rejectTopup: (id: number, req: ReviewGigcoinTopupRequest) =>
      data(http.post<GigcoinTopupRequestDTO>(`/admin/topups/${id}/reject`, req)),
    todas: (params: TodaSearchParams) => data(http.get<Page<TodaDTO>>('/admin/todas', { params })),
    toda: (id: number) => data(http.get<TodaDTO>(`/admin/todas/${id}`)),
    moderateToda: (id: number, req: TricycleModerationRequest) =>
      data(http.patch<TodaDTO>(`/admin/todas/${id}/moderation`, req)),
    tricycleDrivers: (params: TricycleDriverSearchParams) =>
      data(http.get<Page<TricycleDriverDTO>>('/admin/tricycle-drivers', { params })),
    moderateTricycleDriver: (id: number, req: TricycleModerationRequest) =>
      data(http.patch<TricycleDriverDTO>(`/admin/tricycle-drivers/${id}/moderation`, req)),
  },
}

export const api: KantoApi = springBootApi