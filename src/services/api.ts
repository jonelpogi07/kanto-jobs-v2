import axios, { AxiosError } from 'axios'
import type {
  AdjustGigCoinsRequest,
  AdminApplicationDTO,
  AdminApplicationSearchParams,
  AdminGigDTO,
  AdminGigSearchParams,
  AdminOverviewDTO,
  AdminReportDTO,
  AdminReportSearchParams,
  AdminUserDTO,
  AdminUserSearchParams,
  ApiErrorDTO,
  ApplicationDTO,
  AppealDTO,
  AuthResponse,
  ChatMessageDTO,
  ChatThreadDTO,
  JobPostDTO,
  LoginRequest,
  Page,
  RegisterRequest,
  ReportDTO,
  ResolveReportRequest,
  ReviewDTO,
  SearchNearbyGigstersRequest,
  UserDTO,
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
} {
  return {
    email: req.email,
    password: req.password,
    firstName: req.firstName,
    lastName: req.lastName,
    barangay: req.barangay,
    city: req.city,
    phone: req.phoneNumber,
  }
}

const springBootApi: KantoApi = {
  auth: {
    login: (req) => data(http.post<AuthResponse>('/auth/login', mapLoginRequest(req))).then(mapAuthResponse),
    register: (req) => data(http.post<AuthResponse>('/auth/register', mapRegisterRequest(req))).then(mapAuthResponse),
    forgotPassword: (req) => data(http.post<void>('/auth/forgot-password', req)),
  },
  users: {
    me: () => data(http.get<UserDTO>('/users/me')).then(mapUserDTO),
    updateMe: (req) => data(http.put<UserDTO>('/users/me', req)).then(mapUserDTO),
    reviews: (id, page = 0, size = 20) =>
      data(http.get<Page<ReviewDTO>>(`/users/${id}/reviews`, { params: { page, size } })),
  },
  jobs: {
    search: (params) => data(http.get<Page<JobPostDTO>>('/jobs', { params })),
    getById: (id) => data(http.get<JobPostDTO>(`/jobs/${id}`)),
    create: (req) => data(http.post<JobPostDTO>('/jobs', req)),
    update: (id, req) => data(http.put<JobPostDTO>(`/jobs/${id}`, req)),
    mine: (page = 0, size = 20) =>
      data(http.get<Page<JobPostDTO>>('/jobs/mine', { params: { page, size } })),
    complete: (id) => data(http.post<JobPostDTO>(`/jobs/${id}/complete`)),
    cancel: (id) => data(http.post<JobPostDTO>(`/jobs/${id}/cancel`)),
    reportNoShow: (id) => data(http.post<JobPostDTO>(`/jobs/${id}/report-no-show`)),
    applications: (jobId, page = 0, size = 20) =>
      data(http.get<Page<ApplicationDTO>>(`/applications/job/${jobId}`, { params: { page, size } })),
    apply: (jobId, req) => data(http.post<ApplicationDTO>(`/jobs/${jobId}/apply`, req)),
    inviteGigsterToGig: (gigId, gigster) => data(http.post<ApplicationDTO>(`/jobs/${gigId}/invite-gigster`, gigster)),
    review: (jobId, req) => data(http.post<ReviewDTO>(`/jobs/${jobId}/reviews`, req)),
    searchNearbyGigsters: (req: SearchNearbyGigstersRequest) =>
      data(http.post<{ gigsters: import('@/types').NearbyGigsterDTO[]; count: number }>('/jobs/search-nearby-gigsters', req)),
  },
  appeals: {
    submit: (reportId, req) => data(http.post<AppealDTO>(`/reports/${reportId}/appeal`, req)),
  },
  applications: {
    mine: (page = 0, size = 20) =>
      data(http.get<Page<ApplicationDTO>>('/applications/mine', { params: { page, size } })),
    screen: (id) => data(http.post<ApplicationDTO>(`/applications/${id}/screen`)),
    accept: (id) => data(http.post<ApplicationDTO>(`/applications/${id}/accept`)),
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
    applications: (params: AdminApplicationSearchParams) =>
      data(http.get<Page<AdminApplicationDTO>>('/admin/applications', { params })),
    gigs: (params: AdminGigSearchParams) => data(http.get<Page<AdminGigDTO>>('/admin/gigs', { params })),
    gig: (id: number) => data(http.get<AdminGigDTO>(`/admin/gigs/${id}`)),
    cancelGig: (id) => data(http.patch<AdminGigDTO>(`/admin/gigs/${id}/cancel`)),
    users: (params: AdminUserSearchParams) => data(http.get<Page<AdminUserDTO>>('/admin/users', { params })),
    setUserStatus: (id, enabled) =>
      data(http.patch<AdminUserDTO>(`/admin/users/${id}/status`, { enabled })),
    adjustGigCoins: (id, req: AdjustGigCoinsRequest) =>
      data(http.post<AdminUserDTO>(`/admin/users/${id}/gigcoins`, req)),
    reports: (params: AdminReportSearchParams) => data(http.get<Page<AdminReportDTO>>('/admin/reports', { params })),
    report: (id) => data(http.get<AdminReportDTO>(`/admin/reports/${id}`)),
    resolveReport: (reportId, req: ResolveReportRequest) =>
      data(http.post<AdminReportDTO>(`/admin/reports/${reportId}/resolve`, req)),
  },
}

export const api: KantoApi = springBootApi