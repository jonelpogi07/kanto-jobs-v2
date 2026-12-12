import type {
  ApplicationDTO,
  AppealDTO,
  AppealEvidence,
  AdjustGigCoinsRequest,
  AdminApplicationDTO,
  AdminApplicationSearchParams,
  AdminCatalogPartnerDTO,
  AdminCatalogPartnerSearchParams,
  AdminGigDTO,
  AdminGigSearchParams,
  AdminOverviewDTO,
  AdminStayDTO,
  AdminStaySearchParams,
  CancelStayRequest,
  CreatePropertyRequest,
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
  AdminReportDTO,
  AdminReportSearchParams,
  AdminTopupRequestDTO,
  AdminUserDTO,
  AdminUserSearchParams,
  AuthResponse,
  ChatMessageDTO,
  ChatThreadDTO,
  NotificationDTO,
  PushSubscriptionRequest,
  CreateApplicationRequest,
  CreateChatReportRequest,
  CreateTargetReportRequest,
  UserSummaryDTO,
  CreateGigcoinTopupRequest,
  CreateJobPostRequest,
  CreateGigsterBookingRequest,
  CreateMerchantOrderRequest,
  CreatePabiliOrderRequest,
  MerchantOrderDTO,
  PabiliOrderDTO,
  PabiliReceiptRequest,
  SubmitPaymentRequest,
  PartnerRiderDTO,
  PartnerRiderRequest,
  PartnerRiderStatus,
  RiderJobDTO,
  RiderModerationRequest,
  CodStatusDTO,
  DeliveryQuoteDTO,
  FlaggedRiderOrdersDTO,
  CreateServiceGigRequest,
  GigsterServiceDTO,
  GigsterServiceRequest,
  MerchantDTO,
  MerchantProductDTO,
  MerchantProductRequest,
  MerchantProfileRequest,
  CatalogSearchParams,
  ServiceProviderDTO,
  ServiceProviderProfileRequest,
  ServicePackageDTO,
  ServicePackageRequest,
  CreateReviewRequest,
  ForgotPasswordRequest,
  GigcoinTopupRequestDTO,
  JobPostDTO,
  JobSearchParams,
  LoginRequest,
  Page,
  RegisterRequest,
  ReportDTO,
  ResolveReportRequest,
  ReviewDTO,
  ReviewGigcoinTopupRequest,
  SearchNearbyGigstersRequest,
  SearchNearbyGigstersResponse,
  SendMessageRequest,
  TopupStatus,
  UpdateJobPostRequest,
  UpdateUserRequest,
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

/**
 * Every backend call the UI makes. Both the mock implementation and the
 * Axios (Spring Boot) implementation satisfy this interface, so swapping
 * them is a one-line change in `api.ts`.
 */
export interface KantoApi {
  settings: {
    get(): Promise<SystemSettingsDTO>
  }
  auth: {
    /** POST /auth/login */
    login(req: LoginRequest): Promise<AuthResponse>
    /** POST /auth/register */
    register(req: RegisterRequest): Promise<AuthResponse>
    /** POST /auth/forgot-password */
    forgotPassword(req: ForgotPasswordRequest): Promise<void>
  }
  users: {
    /** GET /users/me */
    me(): Promise<UserDTO>
    /** PUT /users/me */
    updateMe(req: UpdateUserRequest): Promise<UserDTO>
    /** PUT /users/me/location — saves the caller's home pin. */
    updateMyLocation(req: UpdateLocationRequest): Promise<UserDTO>
    /** GET /users/{id}/reviews */
    reviews(id: number, page?: number, size?: number): Promise<Page<ReviewDTO>>
    /** GET /users/me/gigster-services */
    myGigsterServices(): Promise<GigsterServiceDTO[]>
    /** POST /users/me/gigster-services */
    addGigsterService(req: GigsterServiceRequest): Promise<GigsterServiceDTO>
    /** PUT /users/me/gigster-services/{id} */
    updateGigsterService(id: number, req: GigsterServiceRequest): Promise<GigsterServiceDTO>
    /** DELETE /users/me/gigster-services/{id} */
    removeGigsterService(id: number): Promise<void>
    /** POST /users/me/accept-terms — records consent to the current legal version. */
    acceptTerms(version: string): Promise<UserDTO>
    /** GET /users/me/export — the account data as a JSON file. */
    exportMyData(): Promise<Blob>
    /** DELETE /users/me — anonymizes and disables the account. */
    deleteAccount(password: string, forfeitGigCoins?: boolean): Promise<void>
  }
  reports: {
    /** POST /reports/target — report a user profile or a listing. */
    createTarget(req: CreateTargetReportRequest): Promise<ReportDTO>
  }
  blocks: {
    /** GET /blocks */
    list(): Promise<UserSummaryDTO[]>
    /** POST /blocks/{userId} */
    block(userId: number): Promise<void>
    /** DELETE /blocks/{userId} */
    unblock(userId: number): Promise<void>
  }
  jobs: {
    /** GET /jobs?q=&category=&barangay=&city=&minPay=&page=&size=&sort= */
    search(params: JobSearchParams): Promise<Page<JobPostDTO>>
    /** GET /jobs/{id} */
    getById(id: number): Promise<JobPostDTO>
    /** POST /jobs */
    create(req: CreateJobPostRequest): Promise<JobPostDTO>
    createFromService(req: CreateServiceGigRequest): Promise<JobPostDTO>
    /** POST /jobs/from-gigster — direct booking of a gigster's service. */
    createFromGigster(req: CreateGigsterBookingRequest): Promise<JobPostDTO>
    /** PUT /jobs/{id}  (poster only) */
    update(id: number, req: UpdateJobPostRequest): Promise<JobPostDTO>
    /** GET /jobs/mine */
    mine(page?: number, size?: number, tricycle?: boolean): Promise<Page<JobPostDTO>>
    /** POST /jobs/{id}/complete */
    complete(id: number): Promise<JobPostDTO>
    /** POST /jobs/{id}/screen — charges once to unlock applicant screening. */
    screen(id: number): Promise<ScreeningUnlockResponse>
    /** GET /applications/job/{jobId}  (poster only) */
    applications(jobId: number, page?: number, size?: number): Promise<Page<ApplicationDTO>>
    /** POST /jobs/{id}/applications */
    apply(jobId: number, req: CreateApplicationRequest): Promise<ApplicationDTO>
    /** POST /jobs/{id}/invite-gigster */
    inviteGigsterToGig(gigId: number, gigster: { id: number; name: string; avatarInitials?: string; rating?: number; completedGigs?: number; barangay?: string; skills?: string[]; bio?: string; phone?: string }): Promise<ApplicationDTO>
    /** POST /jobs/{id}/reviews */
    review(jobId: number, req: CreateReviewRequest): Promise<ReviewDTO>
    /** GET /jobs/{id}/reviews/mine — the review the current user wrote for this job, or null */
    myReview(jobId: number): Promise<ReviewDTO | null>
    /** POST /jobs/{id}/cancel */
    cancel(id: number): Promise<JobPostDTO>
    /** POST /jobs/{id}/report-no-show (no body) */
    reportNoShow(id: number): Promise<JobPostDTO>
    /** POST /jobs/search-nearby-gigsters */
    searchNearbyGigsters(req: SearchNearbyGigstersRequest): Promise<SearchNearbyGigstersResponse>
  }
  /** Tricycle (Pasakay / Pabili / Padeliver). */
  tricycle: {
    /** POST /tricycle/gigs — Pasakay or Pabili. */
    createGig(req: CreateTricycleGigRequest): Promise<JobPostDTO>
    /** GET /tricycle/feed — gigs offered to the driver's TODA. */
    feed(params: TricycleFeedParams): Promise<Page<JobPostDTO>>
  }
  /** A TODA president's own organisation. */
  todas: {
    /** POST /todas */
    register(req: RegisterTodaRequest): Promise<TodaDTO>
    /** GET /todas/me */
    mine(): Promise<TodaDTO>
    /** PUT /todas/me */
    update(req: RegisterTodaRequest): Promise<TodaDTO>
    /** GET /todas?q= — approved TODAs only, for the driver dropdown. */
    options(q?: string): Promise<TodaOption[]>
    /** GET /todas/me/drivers */
    drivers(params: { status?: TricycleDriverDTO['status']; page?: number }): Promise<Page<TricycleDriverDTO>>
    /** POST /todas/me/drivers/{id}/review */
    reviewDriver(id: number, req: DriverReviewRequest): Promise<TricycleDriverDTO>
  }
  /** A user's tricycle driver profile. */
  tricycleDrivers: {
    /** POST /tricycle-drivers */
    apply(req: TricycleDriverRequest): Promise<TricycleDriverDTO>
    /** GET /tricycle-drivers/me */
    mine(): Promise<TricycleDriverDTO>
    /** PUT /tricycle-drivers/me */
    update(req: TricycleDriverRequest): Promise<TricycleDriverDTO>
  }
  merchants: {
    search(params: CatalogSearchParams): Promise<Page<MerchantDTO>>
    getById(id: number): Promise<MerchantDTO>
    mine(): Promise<MerchantDTO | null>
    create(req: MerchantProfileRequest): Promise<MerchantDTO>
    update(id: number, req: MerchantProfileRequest): Promise<MerchantDTO>
    remove(id: number): Promise<void>
    addProduct(id: number, req: MerchantProductRequest): Promise<MerchantProductDTO>
    updateProduct(id: number, productId: number, req: MerchantProductRequest): Promise<MerchantProductDTO>
    removeProduct(id: number, productId: number): Promise<void>
    setProductStock(id: number, productId: number, inStock: boolean): Promise<MerchantProductDTO>
  }
  serviceProviders: {
    search(params: CatalogSearchParams): Promise<Page<ServiceProviderDTO>>
    getById(id: number): Promise<ServiceProviderDTO>
    mine(): Promise<ServiceProviderDTO | null>
    create(req: ServiceProviderProfileRequest): Promise<ServiceProviderDTO>
    update(id: number, req: ServiceProviderProfileRequest): Promise<ServiceProviderDTO>
    remove(id: number): Promise<void>
    addPackage(id: number, req: ServicePackageRequest): Promise<ServicePackageDTO>
    updatePackage(id: number, packageId: number, req: ServicePackageRequest): Promise<ServicePackageDTO>
    removePackage(id: number, packageId: number): Promise<void>
    setPackageActive(id: number, packageId: number, isActive: boolean): Promise<ServicePackageDTO>
  }
  properties: {
    /** GET /properties?q=&type=&city=&barangay=&checkIn=&checkOut=&guests= */
    search(params: PropertySearchParams): Promise<Page<PropertyDTO>>
    /** GET /properties/{id}?checkIn=&checkOut= */
    getById(id: number, dates?: { checkIn?: string; checkOut?: string }): Promise<PropertyDTO>
    /** GET /properties/mine */
    mine(): Promise<PropertyDTO[]>
    /** POST /properties */
    create(req: CreatePropertyRequest): Promise<PropertyDTO>
    /** PUT /properties/{id} */
    update(id: number, req: UpdatePropertyRequest): Promise<PropertyDTO>
    /** DELETE /properties/{id} */
    remove(id: number): Promise<void>
    /** POST /properties/{id}/rooms */
    addRoom(id: number, req: RoomTypeRequest): Promise<RoomTypeDTO>
    /** PUT /properties/{id}/rooms/{roomId} */
    updateRoom(id: number, roomId: number, req: RoomTypeRequest): Promise<RoomTypeDTO>
    /** DELETE /properties/{id}/rooms/{roomId} */
    removeRoom(id: number, roomId: number): Promise<void>
    /** GET /properties/{id}/rooms/{roomId}/blocks */
    blocks(id: number, roomId: number): Promise<RoomBlockDTO[]>
    /** POST /properties/{id}/rooms/{roomId}/blocks */
    addBlock(id: number, roomId: number, req: RoomBlockRequest): Promise<RoomBlockDTO>
    /** DELETE /properties/{id}/rooms/{roomId}/blocks/{blockId} */
    removeBlock(id: number, roomId: number, blockId: number): Promise<void>
    /** GET /properties/{id}/bookings?status= */
    bookings(id: number, status?: StayStatus): Promise<PropertyBookingDTO[]>
  }
  /** Instant-confirm stay bookings, paid at the property. */
  stays: {
    /** POST /stays */
    book(req: CreateStayRequest): Promise<StayBookingDTO>
    /** GET /stays/mine?role=guest|owner&status= */
    mine(params?: { role?: 'guest' | 'owner'; status?: StayStatus }): Promise<StayBookingDTO[]>
    /** GET /stays/{id} */
    getById(id: number): Promise<StayBookingDTO>
    /** POST /stays/{id}/cancel */
    cancel(id: number, req?: CancelStayRequest): Promise<StayBookingDTO>
    /** POST /stays/{id}/check-in */
    checkIn(id: number): Promise<StayBookingDTO>
    /** POST /stays/{id}/complete */
    complete(id: number): Promise<StayBookingDTO>
    /** POST /stays/{id}/no-show */
    noShow(id: number): Promise<StayBookingDTO>
    /** POST /stays/{id}/reviews */
    review(id: number, req: CreateReviewRequest): Promise<ReviewDTO>
  }
  /** POST /api/v1/topups  (authenticated user) */
  topups: {
    /** POST /api/v1/topups — creates a PENDING GCash top-up request. */
    create(req: CreateGigcoinTopupRequest): Promise<GigcoinTopupRequestDTO>
    /** GET /api/v1/topups/mine — the caller's top-up requests, newest first. */
    mine(): Promise<GigcoinTopupRequestDTO[]>
  }
  /** /api/v1/merchant-orders: Delivery orders a Partner Rider accepts directly (no gig, no admin escrow). */
  merchantOrders: {
    place(req: CreateMerchantOrderRequest): Promise<MerchantOrderDTO>
    mine(page?: number, size?: number): Promise<Page<MerchantOrderDTO>>
    /** The caller's store: every order from PENDING_MERCHANT on. */
    store(page?: number, size?: number): Promise<Page<MerchantOrderDTO>>
    get(id: number): Promise<MerchantOrderDTO>
    /** Merchant: accept the order so riders can be searched. */
    confirm(id: number): Promise<MerchantOrderDTO>
    /** Merchant: reject the order. */
    reject(id: number, reason: string): Promise<MerchantOrderDTO>
    cancel(id: number): Promise<MerchantOrderDTO>
    /** Rider: claim the order (409 "Another rider took this" if someone else did). */
    accept(id: number): Promise<MerchantOrderDTO>
    /** Rider: give the order back. */
    drop(id: number): Promise<MerchantOrderDTO>
    /** Client: attach the GCash payment proof. */
    payment(id: number, req: SubmitPaymentRequest): Promise<MerchantOrderDTO>
    /** Rider: payment received. */
    confirmPayment(id: number): Promise<MerchantOrderDTO>
    /** Rider: client says the payment was not received. */
    notReceived(id: number): Promise<MerchantOrderDTO>
    /** Merchant: food is ready. */
    ready(id: number): Promise<MerchantOrderDTO>
    /** Rider. */
    pickedUp(id: number): Promise<MerchantOrderDTO>
    /** Rider. */
    delivered(id: number): Promise<MerchantOrderDTO>
    rate(id: number, req: CreateReviewRequest): Promise<ReviewDTO>
    report(id: number, req: Pick<CreateTargetReportRequest, 'reason' | 'note'>): Promise<ReportDTO>
  }
  /** /api/v1/pabili-orders */
  pabiliOrders: {
    place(req: CreatePabiliOrderRequest): Promise<PabiliOrderDTO>
    mine(page?: number, size?: number): Promise<Page<PabiliOrderDTO>>
    get(id: number): Promise<PabiliOrderDTO>
    cancel(id: number): Promise<PabiliOrderDTO>
    accept(id: number): Promise<PabiliOrderDTO>
    drop(id: number): Promise<PabiliOrderDTO>
    payment(id: number, req: SubmitPaymentRequest): Promise<PabiliOrderDTO>
    confirmPayment(id: number): Promise<PabiliOrderDTO>
    notReceived(id: number): Promise<PabiliOrderDTO>
    /** Rider: receipt photo and the actual item total. */
    receipt(id: number, req: PabiliReceiptRequest): Promise<PabiliOrderDTO>
    delivered(id: number): Promise<PabiliOrderDTO>
    rate(id: number, req: CreateReviewRequest): Promise<ReviewDTO>
    report(id: number, req: Pick<CreateTargetReportRequest, 'reason' | 'note'>): Promise<ReportDTO>
  }
  /** /api/v1/rider-orders: pricing helpers for the order forms. */
  riderOrders: {
    /** GET /rider-orders/quote */
    quote(from: { lat: number; lng: number }, to: { lat: number; lng: number }): Promise<DeliveryQuoteDTO>
    /** GET /rider-orders/cod-status?total= */
    codStatus(total: number): Promise<CodStatusDTO>
  }
  /** /api/v1/rider/jobs */
  riderJobs: {
    available(lat: number, lng: number): Promise<RiderJobDTO[]>
    active(): Promise<RiderJobDTO[]>
  }
  /** /api/v1/partner-riders */
  partnerRiders: {
    apply(req: PartnerRiderRequest): Promise<PartnerRiderDTO>
    resubmit(req: PartnerRiderRequest): Promise<PartnerRiderDTO>
    mine(): Promise<PartnerRiderDTO>
    setAvailable(available: boolean): Promise<PartnerRiderDTO>
    /** POST /rider/location */
    updateLocation(lat: number, lng: number): Promise<void>
  }
  /** POST /reports/{reportId}/appeal */
  appeals: {
    submit(reportId: number, req: { reason: string; evidence: AppealEvidence[] }): Promise<AppealDTO>
  }
  applications: {
    /** GET /applications/mine */
    mine(page?: number, size?: number): Promise<Page<ApplicationDTO>>
    /** POST /applications/{id}/screen — opens screening chat after the gig is unlocked. */
    screen(id: number): Promise<ApplicationDTO>
    /** POST /applications/{id}/accept */
    accept(id: number): Promise<ApplicationDTO>
    /**
     * POST /applications/{id}/accept-offer — accepts the price on the table. Poster: sends the hire offer
     * at that price. Gigster: accepting the poster's counteroffer hires them at it.
     */
    acceptOffer(id: number, offerId: number): Promise<ApplicationDTO>
    /** POST /applications/{id}/counter-offer — answers the price on the table with a new one. */
    counterOffer(id: number, offerId: number, amount: number, note?: string): Promise<ApplicationDTO>
    /** POST /applications/{id}/withdraw-offer — takes back your pending counteroffer. */
    withdrawOffer(id: number, offerId: number): Promise<ApplicationDTO>
    /** POST /applications/{id}/decline */
    decline(id: number): Promise<ApplicationDTO>
    /** POST /applications/{id}/cancel (applicant cancels their own application) */
    cancel(id: number): Promise<ApplicationDTO>
    /** POST /applications/{id}/report-no-show (no body) */
    reportNoShow(id: number): Promise<ApplicationDTO>
    /** POST /applications/{id}/respond-invitation */
    respondToInvitation(id: number, accept: boolean): Promise<ApplicationDTO>
  }
  chat: {
    /** GET /chat/threads — conversations the caller is part of. */
    threads(): Promise<ChatThreadDTO[]>
    /** GET /chat/threads/{id}/messages?afterId= — newest 200 without afterId; does not mark the thread read. */
    messages(threadId: number, afterId?: number): Promise<ChatMessageDTO[]>
    /** POST /chat/threads/{id}/messages */
    send(threadId: number, req: SendMessageRequest): Promise<ChatMessageDTO>
    /** POST /chat/threads/{id}/read */
    markAsRead(threadId: number, lastReadId: number): Promise<void>
    /** POST /chat/threads/{id}/report */
    report(threadId: number, req: CreateChatReportRequest): Promise<ReportDTO>
  }
  notifications: {
    /** GET /notifications?page=&size=20 — newest first. */
    list(page: number): Promise<Page<NotificationDTO>>
    /** GET /notifications/unread-count */
    unreadCount(): Promise<{ count: number }>
    /** POST /notifications/{id}/read */
    markRead(id: number): Promise<void>
    /** POST /notifications/read-all */
    markAllRead(): Promise<void>
  }
  push: {
    /** GET /push/public-key — empty string when push is not configured on the server. */
    publicKey(): Promise<{ publicKey: string }>
    /** POST /push/subscribe */
    subscribe(sub: PushSubscriptionRequest): Promise<void>
    /** DELETE /push/subscribe — `token` overrides the stored one (used right after sign-out clears it). */
    unsubscribe(endpoint: string, token?: string): Promise<void>
  }
  admin: {
    /** GET /admin/overview */
    overview(): Promise<AdminOverviewDTO>
    getSettings(): Promise<SystemSettingsDTO>
    updateSettings(req: UpdateSystemSettingsRequest): Promise<SystemSettingsDTO>
    updateMerchantCompletionDeduction(id: number, req: UpdateCompletionDeductionRequest): Promise<AdminCatalogPartnerDTO>
    updateServiceProviderCompletionDeduction(id: number, req: UpdateCompletionDeductionRequest): Promise<AdminCatalogPartnerDTO>
    updateMerchantGigPostCost(id: number, req: UpdateGigPostCostRequest): Promise<AdminCatalogPartnerDTO>
    updateMerchantScreeningUnlockCost(id: number, req: UpdateScreeningUnlockCostRequest): Promise<AdminCatalogPartnerDTO>
    updateServiceProviderGigPostCost(id: number, req: UpdateGigPostCostRequest): Promise<AdminCatalogPartnerDTO>
    /** GET /admin/applications */
    applications(params: AdminApplicationSearchParams): Promise<Page<AdminApplicationDTO>>
    /** GET /admin/gigs */
    gigs(params: AdminGigSearchParams): Promise<Page<AdminGigDTO>>
    /** GET /admin/gigs/{id} */
    gig(id: number): Promise<AdminGigDTO>
    /** PATCH /admin/gigs/{id}/cancel */
    cancelGig(id: number): Promise<AdminGigDTO>
    /** GET /admin/users */
    users(params: AdminUserSearchParams): Promise<Page<AdminUserDTO>>
    /** GET /admin/users/{id}/gigster-services */
    userGigsterServices(id: number): Promise<GigsterServiceDTO[]>
    /** GET /admin/merchants */
    merchants(params: AdminCatalogPartnerSearchParams): Promise<Page<AdminCatalogPartnerDTO>>
    /** GET /admin/merchants/{id} */
    merchant(id: number): Promise<AdminCatalogPartnerDTO>
    /** PATCH /admin/merchants/{id}/moderation */
    moderateMerchant(id: number, req: UpdateAdminCatalogModerationRequest): Promise<AdminCatalogPartnerDTO>
    /** GET /admin/service-providers */
    serviceProviders(params: AdminCatalogPartnerSearchParams): Promise<Page<AdminCatalogPartnerDTO>>
    /** GET /admin/service-providers/{id} */
    serviceProvider(id: number): Promise<AdminCatalogPartnerDTO>
    /** PATCH /admin/service-providers/{id}/moderation */
    moderateServiceProvider(id: number, req: UpdateAdminCatalogModerationRequest): Promise<AdminCatalogPartnerDTO>
    /** GET /admin/properties */
    properties(params: AdminCatalogPartnerSearchParams): Promise<Page<AdminCatalogPartnerDTO>>
    /** GET /admin/properties/{id} */
    property(id: number): Promise<AdminCatalogPartnerDTO>
    /** PATCH /admin/properties/{id}/moderation — deactivating cancels upcoming confirmed stays. */
    moderateProperty(id: number, req: UpdateAdminCatalogModerationRequest): Promise<AdminCatalogPartnerDTO>
    /** PATCH /admin/properties/{id}/completion-deduction */
    updatePropertyCompletionDeduction(id: number, req: UpdateCompletionDeductionRequest): Promise<AdminCatalogPartnerDTO>
    /** GET /admin/stays */
    stays(params: AdminStaySearchParams): Promise<Page<AdminStayDTO>>
    /** PATCH /admin/users/{id}/status */
    setUserStatus(id: number, enabled: boolean): Promise<AdminUserDTO>
    /** POST /admin/users/{id}/gigcoins */
    adjustGigCoins(id: number, req: AdjustGigCoinsRequest): Promise<AdminUserDTO>
    /** GET /admin/reports */
    reports(params: AdminReportSearchParams): Promise<Page<AdminReportDTO>>
    /** GET /admin/reports/{id} */
    report(id: number): Promise<AdminReportDTO>
    /** POST /admin/reports/{reportId}/resolve */
    resolveReport(reportId: number, req: ResolveReportRequest): Promise<AdminReportDTO>
    /** GET /admin/topups?status=&page=&size= */
    topups(params?: { status?: TopupStatus | 'ALL'; page?: number; size?: number }): Promise<Page<AdminTopupRequestDTO>>
    /** POST /admin/topups/{id}/approve */
    approveTopup(id: number): Promise<GigcoinTopupRequestDTO>
    /** POST /admin/topups/{id}/reject */
    rejectTopup(id: number, req: ReviewGigcoinTopupRequest): Promise<GigcoinTopupRequestDTO>
    /** GET /admin/partner-riders?status=&page= */
    partnerRiders(status?: PartnerRiderStatus, page?: number): Promise<Page<PartnerRiderDTO>>
    /** POST /admin/partner-riders/{id}/moderate */
    moderatePartnerRider(id: number, req: RiderModerationRequest): Promise<PartnerRiderDTO>
    /** GET /admin/rider-orders/flagged */
    flaggedRiderOrders(): Promise<FlaggedRiderOrdersDTO>
    /** GET /admin/todas */
    todas(params: TodaSearchParams): Promise<Page<TodaDTO>>
    /** GET /admin/todas/{id} */
    toda(id: number): Promise<TodaDTO>
    /** PATCH /admin/todas/{id}/moderation */
    moderateToda(id: number, req: TricycleModerationRequest): Promise<TodaDTO>
    /** GET /admin/tricycle-drivers */
    tricycleDrivers(params: TricycleDriverSearchParams): Promise<Page<TricycleDriverDTO>>
    /** PATCH /admin/tricycle-drivers/{id}/moderation */
    moderateTricycleDriver(id: number, req: TricycleModerationRequest): Promise<TricycleDriverDTO>
  }
}
