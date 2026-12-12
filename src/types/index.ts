/**
 * DTOs mirroring the Spring Boot REST API. Enum values use the
 * UPPER_SNAKE_CASE that Jackson serializes Java enums to by default.
 * Dates are ISO-8601 strings (LocalDateTime / Instant).
 */

/** Canonical category/skill set for gigs, gigsters and gigster services. */
export type JobCategory =
  | 'ERRANDS_DELIVERY'
  | 'HOME_REPAIR'
  | 'CLEANING'
  | 'EVENTS'
  | 'DIGITAL_ADMIN'
  | 'BEAUTY_GROOMING'
  | 'APPLIANCE_AIRCON'
  | 'MOVING_HAULING'
  | 'CAREGIVING_PET'
  | 'TUTORING_LESSONS'
  | 'PHOTOGRAPHY_MEDIA'
  | 'OTHER'

export type CompensationType = 'FIXED' | 'HOURLY'

/** Rate type preference for gigsters — displayed without any currency/peso amounts. */
export type GigsterRateType = 'hourly' | 'per_gig' | 'both'

export type PaymentMethod = 'CASH' | 'GCASH' | 'MAYA'

export type JobTiming = 'URGENT' | 'SCHEDULED' | 'FLEXIBLE'

export type JobStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export type ApplicationStatus = 'INVITED' | 'PENDING' | 'SCREENING' | 'OFFERED' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED'

export type ReportStatus = 'PENDING' | 'APPEALED' | 'REFUNDED' | 'RESOLVED' | 'REJECTED'

export type ReportType = 'GIG_REPORT' | 'CHAT_REPORT' | 'USER_REPORT' | 'LISTING_REPORT'

export type AppealStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export type Role = 'USER' | 'ADMIN'
export type GigSourceType = 'STANDARD' | 'MERCHANT' | 'SERVICE'
export type GigVisibility = 'PUBLIC' | 'DIRECT'
export type MerchantCategory = 'FOOD' | 'DRINKS' | 'RETAIL' | 'BAKERY' | 'OTHER'
export type ServiceCategory = 'PLUMBING' | 'AIRCON' | 'ELECTRICAL' | 'CLEANING' | 'CARPENTRY' | 'PAINTING' | 'APPLIANCE_REPAIR' | 'OTHER'

export type ChatMessageType = 'text' | 'system' | 'marker' | 'report' | 'appeal'

// ---------- Tricycle ----------

export type TricycleMode = 'PASAKAY' | 'PADELIVER' | 'PABILI'
export type DispatchStage = 'SEQUENTIAL' | 'BROADCAST' | 'LOCKED' | 'EXHAUSTED'
export type TodaStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'
export type TricycleDriverStatus = 'PENDING_TODA' | 'PENDING_ADMIN' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'
export type RejectedBy = 'TODA' | 'ADMIN'

export interface Pin {
  lat: number
  lng: number
  label?: string | null
  barangay?: string | null
  city?: string | null
}

export interface TodaOption {
  id: number
  name: string
  barangay: string
  city: string
}

export interface TricycleDriverDTO {
  id: number
  userId: number
  userName: string
  avatarUrl: string | null
  todaId: number
  todaName: string
  todaStatus: TodaStatus
  licenseNumber: string
  licenseUrl: string
  plateNumber: string
  bodyNumber: string
  status: TricycleDriverStatus
  rejectedBy: RejectedBy | null
  rejectionReason: string | null
  createdAt: string | null
}

export interface TodaDTO {
  id: number
  name: string
  barangay: string
  city: string
  lat: number
  lng: number
  ltfrbPermitNumber: string
  ltfrbPermitUrl: string
  status: TodaStatus
  rejectionReason: string | null
  presidentName: string | null
  presidentDriver: TricycleDriverDTO | null
}

/** A report filed against the other party of a gig or chat thread. */
export interface ReportDTO {
  id: number
  reporterId: number
  targetUserId: number
  jobId: number
  applicationId: number | null
  type?: ReportType
  /** USER_REPORT / LISTING_REPORT only. */
  targetKind?: 'GIG' | 'MERCHANT' | 'SERVICE' | 'PROPERTY' | null
  targetId?: number | null
  reason: string
  note?: string
  status: ReportStatus
  /** When the report was filed. */
  reportedAt: string | null
  /** reportedAt + 24 hours for client-reported gigster cancellations / no-shows. */
  appealDeadline: string | null
  appealReason?: string
  appealedAt: string | null
  refunded: boolean
  refundedAt: string | null
}

/** Evidence attached to an appeal (stored as data URLs in the mock layer). */
export interface AppealEvidence {
  id: string
  name: string
  type: string
  size: number
  url: string
}

export interface AppealDTO {
  id: number
  reportId: number
  appellantId: number
  reason: string
  evidence: AppealEvidence[]
  status: AppealStatus
  createdAt: string
  reviewedAt: string | null
}

/** Lightweight user projection embedded in jobs, applications and reviews. */
export interface UserSummaryDTO {
  id: number
  fullName: string
  firstName: string
  lastName: string
  avatarUrl: string | null
  barangay: string
  city: string
  phoneVerified: boolean
  ratingAverage: number
  ratingCount: number
  completedGigs?: number
  isNegotiable?: boolean
  availableDays?: string[]
  rateType?: GigsterRateType
}

export interface UserDTO extends UserSummaryDTO {
  email: string | null
  phone?: string | null
  /** Raw backend avatar field. `avatarUrl` is derived from this in the mapper. */
  profileImage?: string | null
  bio: string
  role: Role
  enabled: boolean
  skills: string[]
  viberNumber?: string | null
  messengerUsername?: string | null
  gigCoins: number
  createdAt: string
  /** Home pin — only populated on /users/me; never on public user DTOs. */
  homeLat?: number | null
  homeLng?: number | null
  /** Legal version the user accepted; compared with LEGAL_VERSION by the terms gate. */
  acceptedTermsVersion?: string | null
}

/** Only returned by the API once an application has been SCREENING or ACCEPTED. */
export interface ContactInfoDTO {
  phoneNumber: string
  viberNumber: string | null
  messengerUsername: string | null
}

export interface JobPostDTO {
  id: number
  title: string
  description: string
  category: JobCategory
  compensationType: CompensationType
  /** Pesos. Fixed total or hourly rate depending on compensationType. */
  amount: number
  paymentMethods: PaymentMethod[]
  barangay: string
  city: string
  landmark: string
  timing: JobTiming
  scheduledAt: string | null
  estimatedDuration: string | null
  status: JobStatus
  poster: UserSummaryDTO
  applicantCount: number
  acceptedApplicationId: number | null
  images: string[]
  createdAt: string
  updatedAt: string
  isNegotiable?: boolean
  /** Set when a cancellation/no-show report has been filed on this gig. */
  reportId?: number
  /** When the report was filed (client-reported gigster cancellations / no-shows). */
  reportedAt?: string | null
  /** reportedAt + 24 hours; the appeal window for the reported party. */
  appealDeadline?: string | null
  /** Whether 1 GigCoin was already refunded for this cancellation. */
  gigCoinRefunded?: boolean
  refundedAt?: string | null
  /** Whether the current viewer (poster) already submitted a no-show report for this gig. */
  reportedByMe?: boolean
  sourceType?: GigSourceType
  visibility?: GigVisibility
  targetProviderId?: number | null
  /** Set on a direct booking made from a gigster's service list. */
  targetGigsterId?: number | null
  orderItems?: OrderItemDTO[]
  itemSubtotal?: number
  serviceFee?: number
  isScreened?: boolean
  screeningUnlockCost?: number | null
  screeningFeePaid?: number | null
  screeningUnlockedAt?: string | null
  tricycleMode?: TricycleMode | null
  /** Venue pin for a service, gigster or open gig. Poster, admin, booked worker and accepted applicant only. */
  location?: Pin | null
  pickup?: Pin | null
  dropoff?: Pin | null
  dispatchStage?: DispatchStage | null
  dispatchTodaName?: string | null
  dispatchExpiresAt?: string | null
  /** Tricycle driver feed only: straight-line km from the TODA terminal to the pickup. */
  distanceKm?: number | null
  /** Set when this Padeliver gig was created from a paid merchant order. */
  merchantOrderId?: number | null
  merchantPrepTimeMin?: number | null
  merchantPrepTimeMax?: number | null
}

export interface ScreeningUnlockResponse {
  job: JobPostDTO
  currentBalance: number
  screeningFee: number
}

export interface OrderItemDTO {
  productId: number
  productName: string
  quantity: number
  unitPrice: number
  notes?: string | null
}

export interface MerchantProductDTO {
  id: number
  merchantId: number
  name: string
  description: string | null
  image: string | null
  price: number
  inStock: boolean
  sortOrder: number
}

export interface MerchantDTO {
  id: number
  ownerId: number
  name: string
  tagline: string | null
  bannerImage: string | null
  categories: MerchantCategory[]
  barangay: string
  city: string
  isOpen: boolean
  isVerified: boolean
  isActive: boolean
  ratingAverage: number
  ratingCount: number
  prepTimeMin: number
  prepTimeMax: number
  /** Per-merchant gig post cost override; null falls back to the standard gig post cost. */
  gigPostCost: number | null
  screeningUnlockCost: number | null
  /** Store pin; null until the owner sets it, and ordering is hidden until then. */
  lat: number | null
  lng: number | null
  /** Where admin pays the store its item money. Needed before the store can take orders. */
  gcashAccountName: string | null
  gcashMobileNumber: string | null
  gcashQrUrl: string | null
  /** Percent of the item total charged in GigCoins when an order is delivered. */
  completionFeePercent: number
  createdAt: string
  updatedAt: string
  products: MerchantProductDTO[]
}

export interface ServicePackageDTO {
  id: number
  providerId: number
  name: string
  description: string | null
  image: string | null
  rate: number
  estimatedDuration: string | null
  isActive: boolean
  sortOrder: number
}

/** A gigster's own priced service item shown on the Gigsters tab. */
export interface GigsterServiceDTO {
  id: number
  gigsterId: number
  name: string
  /** Skill this service belongs to; null on services created before skills were linked. */
  skill: JobCategory | null
  description: string | null
  image: string | null
  rate: number
  estimatedDuration: string | null
  isActive: boolean
  sortOrder: number
}

export interface GigsterServiceRequest {
  name: string
  skill: JobCategory
  description?: string | null
  image?: string | null
  rate: number
  estimatedDuration?: string | null
  isActive?: boolean
  sortOrder?: number
}

export interface ServiceProviderDTO {
  /** Straight-line km from the caller's home pin; the provider's own pin is never sent. */
  distanceKm?: number | null
  id: number
  ownerId: number
  name: string
  bio: string | null
  thumbnailImage: string | null
  category: ServiceCategory
  barangay: string
  city: string
  lat?: number | null
  lng?: number | null
  isAvailable: boolean
  isVerified: boolean
  isActive: boolean
  ratingAverage: number
  ratingCount: number
  responseTimeEstimate: string | null
  startingRate: number
  /** Per-service gig post cost override; null falls back to the standard gig post cost. */
  gigPostCost: number | null
  createdAt: string
  updatedAt: string
  packages: ServicePackageDTO[]
}

export type PropertyType = 'APARTMENT' | 'HOTEL' | 'RESORT'
export type StayStatus = 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'

export interface PropertySearchParams {
  q?: string
  type?: PropertyType
  city?: string
  barangay?: string
  /** ISO dates; both are needed to filter by availability. checkOut is exclusive. */
  checkIn?: string
  checkOut?: string
  guests?: number
  page?: number
  size?: number
}

export interface RoomTypeDTO {
  id: number
  name: string
  description: string | null
  photos: string[]
  pricePerNight: number
  maxGuests: number
  unitCount: number
  isActive: boolean
  /** Free rooms for the requested dates; null when no dates were sent. */
  freeUnits: number | null
}

export interface PropertyDTO {
  id: number
  ownerId: number
  ownerName: string
  name: string
  type: PropertyType
  description: string | null
  thumbnailImage: string | null
  photos: string[]
  barangay: string
  city: string
  lat: number | null
  lng: number | null
  checkInTime: string | null
  checkOutTime: string | null
  isVerified: boolean
  isActive: boolean
  ratingAverage: number
  ratingCount: number
  /** Cheapest active room price per night; null when no active room. */
  fromPrice: number | null
  rooms: RoomTypeDTO[]
}

export interface CreatePropertyRequest {
  name: string
  type: PropertyType
  description?: string | null
  thumbnailImage?: string | null
  photos?: string[]
  barangay: string
  city: string
  lat?: number | null
  lng?: number | null
  checkInTime?: string | null
  checkOutTime?: string | null
}

export type UpdatePropertyRequest = CreatePropertyRequest & { isActive?: boolean }

export interface RoomTypeRequest {
  name: string
  description?: string | null
  photos?: string[]
  pricePerNight: number
  maxGuests: number
  unitCount: number
  isActive?: boolean
}

export interface RoomBlockDTO {
  id: number
  roomTypeId: number
  startDate: string
  endDate: string
  units: number
  note: string | null
}

export interface RoomBlockRequest {
  startDate: string
  endDate: string
  units: number
  note?: string | null
}

export interface CreateStayRequest {
  roomTypeId: number
  checkIn: string
  checkOut: string
  quantity: number
  guests: number
  paymentMethod: PaymentMethod
}

export interface StayBookingDTO {
  id: number
  status: StayStatus
  property: {
    id: number
    name: string
    type: PropertyType
    thumbnailImage: string | null
    city: string
    barangay: string
    checkInTime: string | null
    checkOutTime: string | null
  }
  roomType: { id: number; name: string }
  guest: { id: number; fullName: string; avatarUrl: string | null }
  ownerId: number
  quantity: number
  guests: number
  checkIn: string
  checkOut: string
  nights: number
  totalPrice: number
  paymentMethod: PaymentMethod
  cancelReason: string | null
  cancelledByOwner: boolean
  threadId: number | null
  createdAt: string
}

export interface CancelStayRequest {
  /** Required when the property owner cancels. */
  reason?: string
}

export interface PropertyBookingDTO {
  id: number
  roomTypeId: number
  roomTypeName: string
  guestId: number
  guestName: string
  quantity: number
  checkIn: string
  checkOut: string
  guests: number
  paymentMethod: PaymentMethod
  totalPrice: number
  status: StayStatus
}

export interface AdminStayDTO {
  id: number
  status: StayStatus
  propertyId: number
  propertyName: string
  ownerId: number
  ownerName: string
  guestId: number
  guestName: string
  roomTypeName: string
  quantity: number
  checkIn: string
  checkOut: string
  totalPrice: number
  paymentMethod: PaymentMethod
  cancelReason: string | null
  cancelledByOwner: boolean
  createdAt: string
}

export interface AdminStaySearchParams {
  status?: StayStatus
  propertyId?: number
  from?: string
  to?: string
  q?: string
  page?: number
  size?: number
}

export interface ApplicantDTO extends UserSummaryDTO {
  skills: string[]
  completedGigs?: number
}

export type OfferParty = 'POSTER' | 'APPLICANT'
export type OfferStatus = 'PENDING_POSTER' | 'PENDING_APPLICANT' | 'ACCEPTED' | 'REJECTED'

export interface OfferEntry {
  senderRole: OfferParty
  amount: number
  note: string | null
  createdAt: string
  status: 'PENDING' | 'SUPERSEDED' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN'
}

export interface ApplicationDTO {
  id: number
  jobId: number
  /** Embedded on "Applied by me" responses so the list can render without extra calls. */
  job: JobPostDTO | null
  applicant: ApplicantDTO
  applicantCompletedGigs?: number
  pitch: string
  /** Price currently on the table (the gigster's opening quote or the latest counteroffer); null = posted budget. */
  quoteAmount: number | null
  /** Who proposed quoteAmount. */
  offerBy?: OfferParty | null
  /** Whose turn it is in the price negotiation, or how it ended. Null when no price was ever quoted. */
  offerStatus?: OfferStatus | null
  /** Counteroffers made so far; capped at maxOfferRounds. */
  offerRound?: number
  maxOfferRounds?: number
  /** Send back with accept/counter/withdraw; the server rejects it if the price has changed since. */
  activeOfferId?: number | null
  offerHistory?: OfferEntry[]
  status: ApplicationStatus
  /** Applicant contact, visible to the poster when SCREENING or ACCEPTED. */
  applicantContact: ContactInfoDTO | null
  /** Poster contact, visible to the applicant when SCREENING or ACCEPTED. */
  posterContact: ContactInfoDTO | null
  createdAt: string
  /** True when the current viewer (applicant) already submitted a no-show report for this application. */
  reportedByMe?: boolean
}

/**
 * A 1:1 live chat between the client (job poster) and a jobseeker
 * (applicant). One thread per application, so `id === applicationId`.
 */
export interface ChatThreadDTO {
  id: number
  jobId: number
  jobTitle: string
  jobStatus: JobStatus
  applicationId: number
  applicationStatus: ApplicationStatus
  posterId: number
  otherUser: UserSummaryDTO
  lastMessage: string | null
  lastMessageAt: string | null
  unreadCount: number
  updatedAt: string
  /** True when the thread carries a cancellation/no-show report or appeal notice. */
  hasReportNotice?: boolean
  /** False until a human message or price marker exists; the Inbox hides such threads. Undefined counts as true. */
  hasConversation?: boolean
}

export interface ChatMessageDTO {
  id: number
  threadId: number
  senderId: number
  body: string
  createdAt: string
  /** ISO timestamp when the recipient read the message, or null if unread. */
  readAt: string | null
  /** `text` for ordinary chat messages; `system`/`report`/`appeal` for notification cards. */
  type?: ChatMessageType
  /** Structured payload for system/report/appeal messages (JSON string). */
  data?: string
}

export interface ReviewDTO {
  id: number
  workType: 'STANDARD' | 'INVITE' | 'DIRECT_BOOKING'
  workId: number
  reviewer: UserSummaryDTO
  revieweeId: number
  rating: number
  comment: string
  createdAt: string
}

/** GET /notifications row. `type` is APPLICATION, OFFER, GIG, NEARBY_GIG, NEARBY_DELIVERY, SERVICE, STAY, ORDER, WALLET, REPORT or ACCOUNT. */
export interface NotificationDTO {
  id: number
  type: string
  title: string
  body: string
  link: string | null
  readAt: string | null
  createdAt: string
}

/** POST /push/subscribe body (from PushSubscription.toJSON()). */
export interface PushSubscriptionRequest {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

/** Shape of org.springframework.data.domain.Page<T> serialized by Jackson. */
export interface Page<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
  first: boolean
  last: boolean
  numberOfElements: number
  empty: boolean
}

/** Default Spring Boot error body. */
export interface ApiErrorDTO {
  timestamp: string
  status: number
  error: string
  message: string
  path: string
}

// ---------- Requests ----------

export interface LoginRequest {
  /** Email address (backend expects email). */
  email: string
  password: string
}

export interface RegisterRequest {
  email: string
  password: string
  firstName: string
  lastName: string
  barangay?: string
  city?: string
  phoneNumber?: string
  /** Must equal LEGAL_VERSION; the backend rejects a missing or stale value with 400. */
  acceptedTermsVersion?: string
}

/** POST /reports/target — a user profile or listing report. */
export interface CreateTargetReportRequest {
  type?: 'USER_REPORT' | 'LISTING_REPORT'
  targetUserId?: number
  /** GIG, MERCHANT, SERVICE or PROPERTY. Listing reports only. */
  targetKind?: 'GIG' | 'MERCHANT' | 'SERVICE' | 'PROPERTY'
  targetId?: number
  reason: string
  note?: string
}

export interface ForgotPasswordRequest {
  email: string
}

export interface AuthResponse {
  accessToken: string
  tokenType: 'Bearer'
  expiresIn: number
  user: UserDTO
}

/**
 * Body for `PUT /users/me`. Mirrors the backend `UpdateUserRequest` exactly.
 * Every field is optional; the backend only overwrites non-null values.
 * NOTE: `email`, `contact`, `viberNumber` and `messengerUsername` are NOT
 * part of the contract and therefore cannot be changed here.
 */
export interface UpdateUserRequest {
  firstName?: string
  lastName?: string
  phone?: string
  barangay?: string
  city?: string
  profileImage?: string | null
  bio?: string
  availableDays?: string[]
  rateType?: GigsterRateType
  isNegotiable?: boolean
}

export interface CreateJobPostRequest {
  title: string
  description: string
  category: JobCategory
  compensationType: CompensationType
  amount: number
  paymentMethods: PaymentMethod[]
  barangay: string
  city: string
  landmark: string
  /** Venue pin: optional. Blank for a remote or flexible gig; defaults to the poster's home pin. */
  locationLat?: number
  locationLng?: number
  timing: JobTiming
  scheduledAt: string | null
  estimatedDuration: string | null
  images: string[]
  isNegotiable?: boolean
}

export interface CatalogSearchParams {
  q?: string
  category?: ServiceCategory
  categories?: (MerchantCategory | ServiceCategory)[]
  barangay?: string
  city?: string
  isOpen?: boolean
  isAvailable?: boolean
  page?: number
  size?: number
}

export interface MerchantProfileRequest {
  name: string
  tagline?: string | null
  bannerImage?: string | null
  categories: MerchantCategory[]
  barangay: string
  city: string
  isOpen?: boolean
  prepTimeMin?: number
  prepTimeMax?: number
  /** Store pin; required before customers can order. */
  lat?: number | null
  lng?: number | null
  gcashAccountName?: string | null
  gcashMobileNumber?: string | null
  gcashQrUrl?: string | null
}

export interface MerchantProductRequest {
  name: string
  description?: string | null
  image?: string | null
  price: number
  inStock?: boolean
  sortOrder?: number
}

export interface ServiceProviderProfileRequest {
  name: string
  bio?: string | null
  thumbnailImage?: string | null
  category: ServiceCategory
  barangay: string
  city: string
  isAvailable?: boolean
  responseTimeEstimate?: string | null
  startingRate?: number
  /** Base pin (stored only; not exposed on public DTOs yet). */
  lat?: number | null
  lng?: number | null
}

export interface ServicePackageRequest {
  name: string
  description?: string | null
  image?: string | null
  rate: number
  estimatedDuration?: string | null
  isActive?: boolean
  sortOrder?: number
}

export interface RegisterTodaRequest {
  name: string
  barangay: string
  city: string
  lat: number
  lng: number
  ltfrbPermitNumber: string
  ltfrbPermitUrl: string
  licenseNumber: string
  licenseUrl: string
  plateNumber: string
  bodyNumber: string
}

export interface TricycleDriverRequest {
  todaId: number
  licenseNumber: string
  licenseUrl: string
  plateNumber: string
  bodyNumber: string
}

export interface DriverReviewRequest {
  action: 'APPROVE' | 'REJECT' | 'SUSPEND'
  reason?: string | null
}

export interface TricycleModerationRequest {
  action: 'APPROVE' | 'REJECT' | 'SUSPEND' | 'REINSTATE'
  reason?: string | null
}

export interface UpdateLocationRequest {
  lat: number
  lng: number
}

export interface CreateTricycleGigRequest {
  mode: 'PASAKAY' | 'PABILI'
  title?: string
  description: string
  pickup: Pin
  dropoff: Pin
  barangay?: string
  city?: string
  landmark?: string
  amount: number
  isNegotiable?: boolean
  timing?: JobTiming
  scheduledAt?: string | null
  paymentMethods?: PaymentMethod[]
  images?: string[]
  /** Keep the home-side pin as the home pin when the account has none. The server treats a missing value as yes. */
  saveAsHome?: boolean
}

export interface TricycleFeedParams {
  mode?: TricycleMode
  page?: number
  size?: number
}

export interface TodaSearchParams {
  status?: TodaStatus
  q?: string
  page?: number
}

export interface TricycleDriverSearchParams {
  status?: TricycleDriverStatus
  todaId?: number
  page?: number
}

export interface CreateGigsterBookingRequest {
  gigsterId: number
  serviceIds: number[]
  paymentMethods: PaymentMethod[]
  barangay: string
  city: string
  landmark?: string
  /** Optional. Defaults to the poster's home pin on the server. */
  locationLat?: number
  locationLng?: number
  timing: JobTiming
  scheduledAt?: string | null
  estimatedDuration?: string | null
  isNegotiable?: boolean
}

export interface CreateServiceGigRequest {
  providerId: number
  packageIds: number[]
  paymentMethods: PaymentMethod[]
  barangay: string
  city: string
  landmark?: string
  /** Venue pin: where the service happens. Defaults to the poster's home pin. */
  locationLat?: number
  locationLng?: number
  timing: JobTiming
  scheduledAt?: string | null
  estimatedDuration?: string | null
  isNegotiable?: boolean
}

export interface UpdateJobPostRequest {
  title: string
  description: string
  category: JobCategory
  compensationType: CompensationType
  amount: number
  paymentMethods: PaymentMethod[]
  barangay: string
  city: string
  landmark: string
  timing: JobTiming
  scheduledAt: string | null
  estimatedDuration: string | null
  images: string[]
  isNegotiable?: boolean
  /** Venue pin, both together. Omit all three to keep the stored place; noVenue clears it. */
  locationLat?: number
  locationLng?: number
  noVenue?: boolean
}

export interface CreateApplicationRequest {
  pitch: string
  /** Optional price the gigster asks for; omitted means "at the posted budget". */
  quoteAmount?: string
}

export interface CreateReviewRequest {
  rating: number
  comment: string
}

export interface CreateReportRequest {
  jobId: number
  applicationId?: number
  reason: string
  note?: string
}

export interface SendMessageRequest {
  body: string
}

export interface JobSearchParams {
  q?: string
  category?: JobCategory
  minPay?: number
  timing?: JobTiming[]
  compensationTypes?: CompensationType[]
  isNegotiable?: boolean
  page?: number
  size?: number
  sort?: string
  /** Barangay and city of the logged-in user; the only place filter. */
  barangay?: string
  city?: string
}

/** A selectable barangay/city with approximate coordinates. */
export interface LocationOption {
  barangay: string
  municipality: string
  city: string
}

export interface NearbyGigsterDTO {
  id: number
  fullName: string
  avatarUrl: string | null
  bio: string | null
  barangay: string
  city: string
  ratingAverage: number
  ratingCount: number
  completedGigs: number
  phoneVerified: boolean
  skills: string[]
  availableDays: string[]
  rateType: GigsterRateType | null
  isNegotiable: boolean
  /** Active service items with pictures and rates; empty when the gigster has not added any. */
  services: GigsterServiceDTO[]
}

export interface SearchNearbyGigstersRequest {
  category?: JobCategory
  /** Barangay and city of the logged-in user (defaults to the caller's profile on the server). */
  barangay?: string
  city?: string
  /** Search all locations instead of defaulting omitted location fields to the caller's profile. */
  anyLocation?: boolean
}

export interface SearchNearbyGigstersResponse {
  gigsters: NearbyGigsterDTO[]
  count: number
}

// ---------- Admin ----------

/** Per-barangay/city aggregation row on the admin overview. */
export interface BarangayStatsDTO {
  barangay: string
  city: string
  userCount: number
  gigCount: number
  completedGigCount: number
}

/** Aggregated KPI payload returned by `GET /admin/overview`. */
export interface AdminOverviewDTO {
  totalUsers: number
  activeUsers: number
  suspendedUsers: number
  totalClients: number
  totalGigsters: number
  totalGigs: number
  openGigs: number
  inProgressGigs: number
  completedGigs: number
  cancelledGigs: number
  merchantGigs: number
  serviceGigs: number
  totalMerchants: number
  activeMerchants: number
  openMerchants: number
  pendingMerchants: number
  totalServiceProviders: number
  activeServiceProviders: number
  verifiedServiceProviders: number
  pendingServiceProviders: number
  pendingTodas: number
  pendingTricycleDrivers: number
  urgentGigsToday: number
  totalApplications: number
  applicationsByStatus: Partial<Record<ApplicationStatus, number>>
  totalGigCoinsInCirculation: number
  totalCompletedGigValuePhp: number
  openReportsCount: number
  pendingAppealsCount: number
  topBarangays: BarangayStatsDTO[]
  totalProperties?: number
  activeProperties?: number
  pendingProperties?: number
  staysByStatus?: Partial<Record<StayStatus, number>>
  /** Gig Coins charged to owners when stays completed. */
  stayGigCoinsEarned?: number
}

/** Admin gigs list item: a gig plus the poster's name/email. */
export interface AdminGigDTO extends JobPostDTO {
  posterName: string | null
  posterEmail: string | null
  posterPhone?: string | null
  posterEnabled?: boolean | null
  assignedGigsterName?: string | null
  assignedGigsterEmail?: string | null
  assignedGigsterPhone?: string | null
  assignedApplicationStatus?: ApplicationStatus | null
}

export interface AdminApplicationDTO {
  id: number
  gigId: number | null
  gigTitle: string | null
  barangay: string | null
  city: string | null
  gigAmount: number | null
  compensationType: CompensationType | null
  gigStatus: JobStatus | null
  applicantId: number | null
  applicantName: string | null
  applicantEmail: string | null
  posterId: number | null
  posterName: string | null
  posterEmail: string | null
  status: ApplicationStatus
  createdAt: string | null
}

/** Admin users list item. */
export interface AdminUserDTO {
  id: number
  email: string | null
  firstName: string | null
  lastName: string | null
  fullName: string | null
  role: Role
  barangay: string | null
  city: string | null
  profileImage: string | null
  gigCoins: number
  completedGigs: number
  ratingAverage: number
  enabled: boolean
  isMerchant: boolean
  isServiceProvider: boolean
  createdAt: string
}

export type AdminUserActivity = 'CLIENTS' | 'GIGSTERS'
export type AdminGigCoinFilter = 'ALL' | 'POSITIVE' | 'ZERO'

export type AdminUsersShortcut = 'TOTAL' | 'ACTIVE' | 'SUSPENDED' | 'CLIENTS' | 'GIGSTERS' | 'GIGCOINS'

export type AdminGigsShortcut = 'TOTAL' | 'OPEN' | 'URGENT_TODAY' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

/** Admin reports/disputes list item (with reporter/target/job names). */
export interface AdminReportDTO {
  id: number
  reporterId: number | null
  reporterName: string | null
  targetUserId: number | null
  targetName: string | null
  jobId: number | null
  jobTitle: string | null
  applicationId: number | null
  type?: ReportType | null
  targetKind?: 'GIG' | 'MERCHANT' | 'SERVICE' | 'PROPERTY' | null
  targetId?: number | null
  chatThreadId?: number | null
  chatSnapshot?: string | null
  reason: string
  note?: string | null
  adminNote?: string | null
  status: ReportStatus
  reportedAt: string | null
  appealDeadline: string | null
  appealedAt: string | null
  /** Present on the detail endpoint. */
  appealReason?: string | null
  appealStatus?: AppealStatus | null
  /** Present on the detail endpoint when the appeal included evidence. */
  appealEvidences?: AppealEvidence[] | null
  refunded: boolean
  refundedAt: string | null
}

export interface ResolveReportRequest {
  action: 'REFUND' | 'REJECT' | 'RESOLVE' | 'DISMISS'
  note?: string
  /** User/listing reports: also suspend the reported user. */
  disableTarget?: boolean
}

export interface CreateChatReportRequest {
  reason: string
  note?: string
}

export interface AdjustGigCoinsRequest {
  amount: number
  reason?: string
}

export interface AdminGigSearchParams {
  status?: JobStatus
  urgentToday?: boolean
  scheduled?: boolean
  flexible?: boolean
  startDate?: string
  endDate?: string
  timeStartSeconds?: number
  timeEndSeconds?: number
  timeEndInclusive?: boolean
  q?: string
  barangay?: string
  city?: string
  page?: number
  size?: number
}

export interface AdminApplicationSearchParams {
  q?: string
  status?: ApplicationStatus | 'DECLINED'
  startDate?: string
  endDate?: string
  timeStartSeconds?: number
  timeEndSeconds?: number
  timeEndInclusive?: boolean
  page?: number
  size?: number
}

export interface AdminUserSearchParams {
  q?: string
  role?: Role
  enabled?: boolean
  activity?: AdminUserActivity
  hasGigCoins?: boolean
  zeroGigCoins?: boolean
  startDate?: string
  endDate?: string
  timeStartSeconds?: number
  timeEndSeconds?: number
  timeEndInclusive?: boolean
  page?: number
  size?: number
}

export interface AdminCatalogPartnerSearchParams {
  q?: string
  verified?: boolean
  active?: boolean
  page?: number
  size?: number
}

export interface AdminCatalogItemDTO {
  id: number
  name: string
  description: string | null
  image: string | null
  price: number
  available: boolean
  estimatedDuration?: string | null
}

export interface AdminCatalogPartnerDTO {
  id: number
  ownerId: number
  ownerName: string
  ownerEmail: string
  name: string
  categories: MerchantCategory[] | ServiceCategory[]
  barangay: string
  city: string
  isVerified: boolean
  isActive: boolean
  isAvailable: boolean
  catalogItemCount: number
  createdAt: string
  catalogItems: AdminCatalogItemDTO[]
  completionGigCoinsDeduction: number
  completionFeePercent?: number | null
  gigCoinsBalance: number
  gigPostCost: number | null
  screeningUnlockCost: number | null
  /** Properties only: how many upcoming stays the owner cancelled. */
  ownerCancellationCount?: number | null
}

export interface UpdateAdminCatalogModerationRequest {
  isVerified: boolean
  isActive: boolean
}

export interface SystemSettingsDTO {
  newAccountFreeGigCoins: number
  standardGigPostCost: number
  standardScreeningUnlockCost: number
  /** Minimum peso amount a client may set when posting a gig. */
  minGigRate: number
  merchantsEnabled: boolean
  servicesEnabled: boolean
  propertiesEnabled: boolean
  tricycleEnabled: boolean
  tricycleScreeningUnlockCost: number
  tricycleDispatchMinutes: number
  tricycleMaxRadiusKm: number
  /** GCash QR code image URL configured by the admin (nullable). */
  gcashQrUrl: string | null
  /** Optional GCash account name shown on the top-up screen. */
  gcashAccountName: string | null
  /** Optional GCash mobile number shown on the top-up screen. */
  gcashMobileNumber: string | null
  /** GigCoins credited per ₱1 paid through GCash (server-priced, defaults to 1). */
  gcashGigCoinsPerPhp: number
  riderBaseFee: number
  riderBaseKm: number
  riderFeePerTenthKm: number
  riderMaxKm: number
  codUnlockOrders: number
  codMaxOrderTotal: number
  merchantResponseMinutes: number
  paymentWindowMinutes: number
  riderSearchMinutes: number
  riderDispatchRadiusKm: number
  riderDispatchExclusiveMinutes: number
  riderMaxActiveOrders: number
  riderConfirmMinutes: number
  riderStaleHours: number
  ridersEnabled: boolean
  /** Manually cropped Display QR image URL configured by the admin (nullable). */
  displayQrUrl: string | null
  updatedAt: string
  updatedBy: string | null
}

export interface UpdateSystemSettingsRequest {
  newAccountFreeGigCoins?: number
  standardGigPostCost?: number
  standardScreeningUnlockCost?: number
  minGigRate?: number
  merchantsEnabled?: boolean
  servicesEnabled?: boolean
  propertiesEnabled?: boolean
  tricycleEnabled?: boolean
  tricycleScreeningUnlockCost?: number
  tricycleDispatchMinutes?: number
  tricycleMaxRadiusKm?: number
  gcashQrUrl?: string | null
  gcashAccountName?: string | null
  gcashMobileNumber?: string | null
  gcashGigCoinsPerPhp?: number
  displayQrUrl?: string | null
  riderBaseFee?: number
  riderBaseKm?: number
  riderFeePerTenthKm?: number
  riderMaxKm?: number
  codUnlockOrders?: number
  codMaxOrderTotal?: number
  merchantResponseMinutes?: number
  paymentWindowMinutes?: number
  riderSearchMinutes?: number
  riderDispatchRadiusKm?: number
  riderDispatchExclusiveMinutes?: number
  riderMaxActiveOrders?: number
  riderConfirmMinutes?: number
  riderStaleHours?: number
  ridersEnabled?: boolean
}

export interface UpdateCompletionDeductionRequest {
  completionGigCoinsDeduction?: number
  /** Merchants only: percent of the item total charged on delivery. */
  completionFeePercent?: number
}

export interface UpdateGigPostCostRequest {
  /** Per-partner gig post cost; null clears the override and falls back to the standard gig post cost. */
  gigPostCost: number | null
}

export interface UpdateScreeningUnlockCostRequest {
  screeningUnlockCost: number | null
}

export interface AdminReportSearchParams {
  q?: string
  status?: ReportStatus
  /** TARGET = user and listing reports only (the Reports tab). */
  scope?: 'TARGET'
  /** Inclusive local start and exclusive local end date-time bounds. */
  startDate?: string
  endDate?: string
  timeStartSeconds?: number
  timeEndSeconds?: number
  timeEndInclusive?: boolean
  page?: number
  size?: number
}

// ---------- GCash GigCoin top-up ----------

export type TopupStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export const TOPUP_STATUS_LABELS: Record<TopupStatus, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
}

export const TOPUP_STATUS_TONES: Record<TopupStatus, 'gray' | 'green' | 'blue' | 'amber' | 'red'> = {
  PENDING: 'amber',
  APPROVED: 'green',
  REJECTED: 'red',
}

/** A manual GCash GigCoin top-up request (returned to the requesting user). */
export interface GigcoinTopupRequestDTO {
  id: number
  userId: number
  gigcoinsAmount: number
  amountPhp: number
  paymentMethod: string
  referenceNumber: string
  proofUrl: string | null
  status: TopupStatus
  adminNote: string | null
  createdAt: string | null
  reviewedAt: string | null
}

/** Admin projection of a top-up request with the requesting user's details. */
export interface AdminTopupRequestDTO extends GigcoinTopupRequestDTO {
  userName: string | null
  userEmail: string | null
  userPhone: string | null
  reviewedByName: string | null
}

/** POST /api/v1/topups body. */
export interface CreateGigcoinTopupRequest {
  gigcoinsAmount: number
  amountPhp: number
  referenceNumber: string
  proofUrl?: string | null
}

/** POST /api/v1/admin/topups/{id}/reject body. */
export interface ReviewGigcoinTopupRequest {
  note?: string
}

export type MerchantOrderStatus =
  | 'PENDING_MERCHANT'
  | 'SEARCHING_RIDER'
  | 'PENDING_PAYMENT'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'PICKED_UP'
  | 'DELIVERED'
  | 'REJECTED_BY_MERCHANT'
  | 'CANCELLED'
  | 'EXPIRED'
export type PabiliOrderStatus =
  | 'SEARCHING_RIDER'
  | 'PENDING_PAYMENT'
  | 'BUYING'
  | 'DELIVERING'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'EXPIRED'
export type RiderPaymentMethod = 'ONLINE_PAYMENT' | 'COD'
export type RiderVehicleType = 'MOTORCYCLE' | 'BICYCLE' | 'E_BIKE' | 'OTHER'
export type PartnerRiderStatus = 'PENDING_ADMIN' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'

export interface RiderLocationDTO {
  lat: number
  lng: number
  updatedAt: string
}

/** Narrow rider view for order screens. GCash only goes to the client while paying. */
export interface RiderView {
  id: number
  name: string
  avatarUrl: string | null
  vehicleType: RiderVehicleType
  plateNumber: string | null
  gcashAccountName: string | null
  gcashNumber: string | null
  gcashQrUrl: string | null
}

/** Fields shared by Delivery and Pabili orders. */
interface RiderOrderBase {
  id: number
  clientId: number
  clientName: string
  paymentMethod: RiderPaymentMethod
  distanceKm: number
  distanceEstimated: boolean
  deliveryFee: number
  totalPayable: number
  rider: RiderView | null
  dropoffLat: number
  dropoffLng: number
  dropoffLabel: string | null
  barangay: string
  city: string
  landmark: string | null
  referenceNumber: string | null
  proofUrl: string | null
  searchStartedAt: string | null
  riderAcceptedAt: string | null
  paymentDeadline: string | null
  paymentSubmittedAt: string | null
  paymentConfirmedAt: string | null
  statusChangedAt: string | null
  deliveredAt: string | null
  flaggedAt: string | null
  flagReason: string | null
  notReceivedCount: number
  /** The client has paid (or it is COD), so they can report a rider who goes quiet. */
  canReportRider: boolean
  /** Chat between the client and the rider; null until a rider is attached. */
  chatThreadId: number | null
  /** Only for the order's client and the merchant owner while a rider is attached and the order is active. */
  riderLocation: RiderLocationDTO | null
  createdAt: string
  updatedAt: string
}

export interface MerchantOrderDTO extends RiderOrderBase {
  merchantId: number
  merchantName: string
  merchantPrepTimeMin: number | null
  merchantPrepTimeMax: number | null
  items: OrderItemDTO[]
  itemSubtotal: number
  feePercent: number
  feeGigCoins: number
  merchantLat: number
  merchantLng: number
  status: MerchantOrderStatus
  declineReason: string | null
  merchantDeadline: string | null
}

export interface PabiliOrderDTO extends RiderOrderBase {
  items: string[]
  estimatedBudget: number
  pickupLat: number
  pickupLng: number
  pickupLabel: string | null
  notes: string | null
  receiptUrl: string | null
  actualItemTotal: number | null
  changeDue: number | null
  extraDue: number | null
  status: PabiliOrderStatus
}

/** One job in a rider's feed. */
export interface RiderJobDTO {
  kind: 'DELIVERY' | 'PABILI'
  id: number
  pickupLabel: string | null
  pickupLat: number
  pickupLng: number
  dropoffLabel: string | null
  distanceToPickupKm: number
  tripKm: number
  deliveryFee: number
  orderTotal: number
  paymentMethod: RiderPaymentMethod
  searchStartedAt: string
}

export interface PartnerRiderDTO {
  id: number
  userId: number
  userName: string
  avatarUrl: string | null
  status: PartnerRiderStatus
  validIdUrl: string | null
  vehicleType: RiderVehicleType
  plateNumber: string | null
  gcashAccountName: string | null
  gcashNumber: string | null
  gcashQrUrl: string | null
  isAvailable: boolean
  lastLat: number | null
  lastLng: number | null
  locationUpdatedAt: string | null
  adminNote: string | null
  createdAt: string
}

export interface PartnerRiderRequest {
  validIdUrl?: string | null
  vehicleType: RiderVehicleType
  plateNumber?: string | null
  gcashAccountName?: string | null
  gcashNumber?: string | null
  gcashQrUrl?: string | null
}

export interface RiderModerationRequest {
  action: 'APPROVE' | 'REJECT' | 'SUSPEND' | 'REINSTATE'
  /** Required for REJECT and SUSPEND. */
  note?: string
}

export interface CodStatusDTO {
  deliveredCount: number
  unlockAt: number
  unlocked: boolean
  maxTotal: number
  withinCap: boolean
  /** Why COD is unavailable; null when it is allowed. */
  message: string | null
}

export interface DeliveryQuoteDTO {
  distanceKm: number
  distanceEstimated: boolean
  deliveryFee: number
}

export interface FlaggedRiderOrdersDTO {
  delivery: MerchantOrderDTO[]
  pabili: PabiliOrderDTO[]
}

/** Deliver-now only; the fee is computed server-side from road distance. */
export interface CreateMerchantOrderRequest {
  merchantId: number
  items: Array<{ productId: number; quantity: number; notes?: string }>
  paymentMethod: RiderPaymentMethod
  barangay: string
  city: string
  landmark?: string
  dropoff: Pin
}

export interface CreatePabiliOrderRequest {
  items: string[]
  estimatedBudget: number
  pickup: Pin
  dropoff: Pin
  barangay: string
  city: string
  landmark?: string
  notes?: string
  paymentMethod: RiderPaymentMethod
}

export interface SubmitPaymentRequest {
  referenceNumber: string
  proofUrl: string
}

export interface PabiliReceiptRequest {
  receiptUrl: string
  actualItemTotal: number
}
