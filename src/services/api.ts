import axios, { AxiosError } from 'axios'
import type {
  AdjustGigCoinsRequest,
  AdminApplicationDTO,
  AdminApplicationSearchParams,
  AdminCatalogPartnerDTO,
  AdminCatalogPartnerSearchParams,
  AdminStayDTO,
  AdminStaySearchParams,
  CancelStayRequest,
  CreatePropertyRequest,
  CreateReviewRequest,
  CreateStayRequest,
  PropertyBookingDTO,
  PropertyDTO,
  PropertySearchParams,
  RoomBlockDTO,
  RoomBlockRequest,
  RoomTypeDTO,
  RoomTypeRequest,
  StayBookingDTO,
  StayStatus,
  UpdatePropertyRequest,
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
  NotificationDTO,
  CatalogSearchParams,
  CreateGigcoinTopupRequest,
  CreateTargetReportRequest,
  CreateGigsterBookingRequest,
  MerchantOrderDTO,
  PabiliOrderDTO,
  PartnerRiderDTO,
  RiderJobDTO,
  CodStatusDTO,
  DeliveryQuoteDTO,
  FlaggedRiderOrdersDTO,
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
  UserSummaryDTO,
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
  // A caller-set Authorization wins (push cleanup after sign-out sends the old user's token).
  if (token && !config.headers.Authorization) config.headers.Authorization = `Bearer ${token}`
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
  acceptedTermsVersion?: string
} {
  return {
    email: req.email,
    password: req.password,
    firstName: req.firstName,
    lastName: req.lastName,
    barangay: req.barangay,
    city: req.city,
    phone: req.phoneNumber,
    acceptedTermsVersion: req.acceptedTermsVersion,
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
    acceptTerms: (version: string) =>
      data(http.post<UserDTO>('/users/me/accept-terms', { version })).then(mapUserDTO),
    exportMyData: () =>
      http
        .get<Blob>('/users/me/export', { responseType: 'blob' })
        .then((response) => response.data),
    deleteAccount: (password: string, forfeitGigCoins = false) =>
      data(http.delete<void>('/users/me', { data: { password, forfeitGigCoins } })),
  },
  reports: {
    createTarget: (req: CreateTargetReportRequest) =>
      data(http.post<ReportDTO>('/reports/target', req)),
  },
  blocks: {
    list: () => data(http.get<UserSummaryDTO[]>('/blocks')),
    block: (userId: number) => data(http.post<void>(`/blocks/${userId}`)),
    unblock: (userId: number) => data(http.delete<void>(`/blocks/${userId}`)),
  },
  jobs: {
    // Repeat list params (timing=A&timing=B) so Spring binds them as lists.
    search: (params) => data(http.get<Page<JobPostDTO>>('/jobs', { params, paramsSerializer: { indexes: null } })),
    getById: (id) => data(http.get<JobPostDTO>(`/jobs/${id}`)),
    create: (req) => data(http.post<JobPostDTO>('/jobs', req)),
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
    // The backend sends an empty body when you have not rated this job yet.
    myReview: (jobId) => data(http.get<ReviewDTO | ''>(`/jobs/${jobId}/reviews/mine`)).then((r) => r || null),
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
  properties: {
    search: (params: PropertySearchParams) => data(http.get<Page<PropertyDTO>>('/properties', { params })),
    getById: (id: number, dates?: { checkIn?: string; checkOut?: string }) =>
      data(http.get<PropertyDTO>(`/properties/${id}`, { params: dates })),
    mine: () => data(http.get<PropertyDTO[]>('/properties/mine')),
    create: (req: CreatePropertyRequest) => data(http.post<PropertyDTO>('/properties', req)),
    update: (id: number, req: UpdatePropertyRequest) => data(http.put<PropertyDTO>(`/properties/${id}`, req)),
    remove: (id: number) => data(http.delete<void>(`/properties/${id}`)),
    addRoom: (id: number, req: RoomTypeRequest) => data(http.post<RoomTypeDTO>(`/properties/${id}/rooms`, req)),
    updateRoom: (id: number, roomId: number, req: RoomTypeRequest) =>
      data(http.put<RoomTypeDTO>(`/properties/${id}/rooms/${roomId}`, req)),
    removeRoom: (id: number, roomId: number) => data(http.delete<void>(`/properties/${id}/rooms/${roomId}`)),
    blocks: (id: number, roomId: number) =>
      data(http.get<RoomBlockDTO[]>(`/properties/${id}/rooms/${roomId}/blocks`)),
    addBlock: (id: number, roomId: number, req: RoomBlockRequest) =>
      data(http.post<RoomBlockDTO>(`/properties/${id}/rooms/${roomId}/blocks`, req)),
    removeBlock: (id: number, roomId: number, blockId: number) =>
      data(http.delete<void>(`/properties/${id}/rooms/${roomId}/blocks/${blockId}`)),
    bookings: (id: number, status?: StayStatus) =>
      data(http.get<PropertyBookingDTO[]>(`/properties/${id}/bookings`, { params: { status } })),
  },
  stays: {
    book: (req: CreateStayRequest) => data(http.post<StayBookingDTO>('/stays', req)),
    mine: (params?: { role?: 'guest' | 'owner'; status?: StayStatus }) =>
      data(http.get<StayBookingDTO[]>('/stays/mine', { params })),
    getById: (id: number) => data(http.get<StayBookingDTO>(`/stays/${id}`)),
    cancel: (id: number, req?: CancelStayRequest) => data(http.post<StayBookingDTO>(`/stays/${id}/cancel`, req ?? {})),
    checkIn: (id: number) => data(http.post<StayBookingDTO>(`/stays/${id}/check-in`)),
    complete: (id: number) => data(http.post<StayBookingDTO>(`/stays/${id}/complete`)),
    noShow: (id: number) => data(http.post<StayBookingDTO>(`/stays/${id}/no-show`)),
    review: (id: number, req: CreateReviewRequest) => data(http.post<ReviewDTO>(`/stays/${id}/reviews`, req)),
  },
  topups: {
    create: (req: CreateGigcoinTopupRequest) =>
      data(http.post<GigcoinTopupRequestDTO>('/topups', req)),
    mine: () => data(http.get<GigcoinTopupRequestDTO[]>('/topups/mine')),
  },
  merchantOrders: {
    place: (req) => data(http.post<MerchantOrderDTO>('/merchant-orders', req)),
    mine: (page = 0, size = 20) =>
      data(http.get<Page<MerchantOrderDTO>>('/merchant-orders/mine', { params: { page, size } })),
    store: (page = 0, size = 20) =>
      data(http.get<Page<MerchantOrderDTO>>('/merchant-orders/store', { params: { page, size } })),
    confirm: (id) => data(http.post<MerchantOrderDTO>(`/merchant-orders/${id}/confirm`)),
    reject: (id, reason) => data(http.post<MerchantOrderDTO>(`/merchant-orders/${id}/reject`, { reason })),
    ready: (id) => data(http.post<MerchantOrderDTO>(`/merchant-orders/${id}/ready`)),
    pickedUp: (id) => data(http.post<MerchantOrderDTO>(`/merchant-orders/${id}/picked-up`)),
    get: (id) => data(http.get<MerchantOrderDTO>(`/merchant-orders/${id}`)),
    cancel: (id) => data(http.post<MerchantOrderDTO>(`/merchant-orders/${id}/cancel`)),
    accept: (id) => data(http.post<MerchantOrderDTO>(`/merchant-orders/${id}/accept`)),
    drop: (id) => data(http.post<MerchantOrderDTO>(`/merchant-orders/${id}/drop`)),
    payment: (id, req) => data(http.post<MerchantOrderDTO>(`/merchant-orders/${id}/payment`, req)),
    confirmPayment: (id) => data(http.post<MerchantOrderDTO>(`/merchant-orders/${id}/confirm-payment`)),
    notReceived: (id) => data(http.post<MerchantOrderDTO>(`/merchant-orders/${id}/not-received`)),
    delivered: (id) => data(http.post<MerchantOrderDTO>(`/merchant-orders/${id}/delivered`)),
    rate: (id, req) => data(http.post<ReviewDTO>(`/merchant-orders/${id}/rating`, req)),
    report: (id, reason) => data(http.post<ReportDTO>(`/merchant-orders/${id}/report`, { reason })),
  },
  pabiliOrders: {
    place: (req) => data(http.post<PabiliOrderDTO>('/pabili-orders', req)),
    mine: (page = 0, size = 20) =>
      data(http.get<Page<PabiliOrderDTO>>('/pabili-orders/mine', { params: { page, size } })),
    receipt: (id, req) => data(http.post<PabiliOrderDTO>(`/pabili-orders/${id}/receipt`, req)),
    get: (id) => data(http.get<PabiliOrderDTO>(`/pabili-orders/${id}`)),
    cancel: (id) => data(http.post<PabiliOrderDTO>(`/pabili-orders/${id}/cancel`)),
    accept: (id) => data(http.post<PabiliOrderDTO>(`/pabili-orders/${id}/accept`)),
    drop: (id) => data(http.post<PabiliOrderDTO>(`/pabili-orders/${id}/drop`)),
    payment: (id, req) => data(http.post<PabiliOrderDTO>(`/pabili-orders/${id}/payment`, req)),
    confirmPayment: (id) => data(http.post<PabiliOrderDTO>(`/pabili-orders/${id}/confirm-payment`)),
    notReceived: (id) => data(http.post<PabiliOrderDTO>(`/pabili-orders/${id}/not-received`)),
    delivered: (id) => data(http.post<PabiliOrderDTO>(`/pabili-orders/${id}/delivered`)),
    rate: (id, req) => data(http.post<ReviewDTO>(`/pabili-orders/${id}/rating`, req)),
    report: (id, reason) => data(http.post<ReportDTO>(`/pabili-orders/${id}/report`, { reason })),
  },
  riderOrders: {
    quote: (from, to) =>
      data(
        http.get<DeliveryQuoteDTO>('/rider-orders/quote', {
          params: { fromLat: from.lat, fromLng: from.lng, toLat: to.lat, toLng: to.lng },
        }),
      ),
    codStatus: (total) => data(http.get<CodStatusDTO>('/rider-orders/cod-status', { params: { total } })),
  },
  riderJobs: {
    available: (lat, lng) => data(http.get<RiderJobDTO[]>('/rider/jobs/available', { params: { lat, lng } })),
    active: () => data(http.get<RiderJobDTO[]>('/rider/jobs/active')),
  },
  partnerRiders: {
    apply: (req) => data(http.post<PartnerRiderDTO>('/partner-riders', req)),
    resubmit: (req) => data(http.put<PartnerRiderDTO>('/partner-riders/me', req)),
    mine: () => data(http.get<PartnerRiderDTO>('/partner-riders/me')),
    setAvailable: (available) => data(http.put<PartnerRiderDTO>('/partner-riders/me/availability', { available })),
    updateLocation: (lat, lng) => data(http.post<void>('/rider/location', { lat, lng })),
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
  notifications: {
    list: (page) => data(http.get<Page<NotificationDTO>>('/notifications', { params: { page, size: 20 } })),
    unreadCount: () => data(http.get<{ count: number }>('/notifications/unread-count')),
    markRead: (id) => data(http.post<void>(`/notifications/${id}/read`)),
    markAllRead: () => data(http.post<void>('/notifications/read-all')),
  },
  push: {
    publicKey: () => data(http.get<{ publicKey: string }>('/push/public-key')),
    subscribe: (sub) => data(http.post<void>('/push/subscribe', sub)),
    unsubscribe: (endpoint, token) =>
      data(
        http.delete<void>('/push/subscribe', {
          data: { endpoint },
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        }),
      ),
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
    properties: (params: AdminCatalogPartnerSearchParams) =>
      data(http.get<Page<AdminCatalogPartnerDTO>>('/admin/properties', { params })),
    property: (id: number) => data(http.get<AdminCatalogPartnerDTO>(`/admin/properties/${id}`)),
    moderateProperty: (id: number, req: UpdateAdminCatalogModerationRequest) =>
      data(http.patch<AdminCatalogPartnerDTO>(`/admin/properties/${id}/moderation`, req)),
    updatePropertyCompletionDeduction: (id: number, req: UpdateCompletionDeductionRequest) =>
      data(http.patch<AdminCatalogPartnerDTO>(`/admin/properties/${id}/completion-deduction`, req)),
    stays: (params: AdminStaySearchParams) =>
      data(http.get<Page<AdminStayDTO>>('/admin/stays', { params })),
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
    partnerRiders: (status, page = 0) =>
      data(http.get<Page<PartnerRiderDTO>>('/admin/partner-riders', { params: { status, page } })),
    moderatePartnerRider: (id, req) =>
      data(http.post<PartnerRiderDTO>(`/admin/partner-riders/${id}/moderate`, req)),
    flaggedRiderOrders: () => data(http.get<FlaggedRiderOrdersDTO>('/admin/rider-orders/flagged')),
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