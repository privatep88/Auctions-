export type Language = 'ar' | 'en';

export type UserRole =
  | 'guest'
  | 'registered_user'
  | 'service_provider'
  | 'verified_bidder'
  | 'auction_supervisor'
  | 'vehicle_lister'
  | 'technical_inspector'
  | 'finance_officer'
  | 'customer_service'
  | 'executive_readonly'
  | 'super_admin';

export type PermissionKey =
  | 'view_public'
  | 'manage_favorites'
  | 'place_bid'
  | 'submit_vehicle'
  | 'approve_vehicle'
  | 'manage_auctions'
  | 'approve_results'
  | 'manage_finance'
  | 'view_executive'
  | 'export_reports'
  | 'manage_users'
  | 'manage_settings'
  | 'view_audit_logs';

export type VehicleLifecycleStage =
  | 'draft'
  | 'submitted'
  | 'needs_info'
  | 'approved'
  | 'scheduled'
  | 'live'
  | 'ended'
  | 'settled';

export type LotStatus =
  | 'live'
  | 'starting_soon'
  | 'ending_soon'
  | 'ended'
  | 'pending_approval'
  | 'sold'
  | 'unsold';

export type AuctionType = 'timed' | 'live_hall' | 'government_fleet' | 'salvage';

export interface BilingualText {
  ar: string;
  en: string;
}

export interface KycSubmission {
  id: string;
  docType: 'emirates_id' | 'passport' | 'trade_license';
  docNumberMasked: string;
  expiryDate: string;
  companyName?: string;
  status: 'unverified' | 'pending' | 'verified' | 'rejected' | 'expired';
  notes?: string;
  rejectionReason?: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface SavedSearch {
  id: string;
  name: string;
  query: string;
  categorySlug: string;
  statusFilter: string;
  emirateFilter: string;
  makeFilter: string;
  minYear?: number;
  maxYear?: number;
  minPriceAed?: number;
  maxPriceAed?: number;
  maxOdometerKm?: number;
  fuelFilter: string;
  transmissionFilter: string;
  gradeFilter: string;
  sortBy: string;
  createdAt: string;
}

export interface User {
  id: string;
  fullName: BilingualText;
  email: string;
  phone: string;
  roles: UserRole[];
  primaryRole: UserRole;
  bidderCode: string; // Anonymized public bidding handle e.g. BID-4821
  providerId?: string;
  providerName?: BilingualText;
  kycStatus: 'unverified' | 'pending' | 'verified' | 'rejected' | 'expired';
  kycSubmission?: KycSubmission;
  uaePassLinked: boolean;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  address?: string;
  emirate?: string;
  notificationPrefs?: {
    bidAlerts: boolean;
    invoiceAlerts: boolean;
    marketingEmails: boolean;
  };
  mfaEnabled: boolean;
  termsAcceptedAt?: string;
  depositFils: number;
  heldDepositFils?: number;
  creditMultiplier: number;
  favorites: string[];
  savedSearches?: SavedSearch[];
  active: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  slug: string;
  name: BilingualText;
  description: BilingualText;
  imageUrl: string;
  sortOrder: number;
  active: boolean;
}

export interface VehicleMedia {
  id: string;
  url: string;
  angle: 'front' | 'rear' | 'side_left' | 'side_right' | 'interior' | 'engine' | 'odometer' | 'tires' | 'damage';
  label: BilingualText;
  isPrimary?: boolean;
}

export interface DamageItem {
  area: BilingualText;
  severity: 'minor' | 'moderate' | 'major';
  notes: BilingualText;
}

export interface InspectionReport {
  inspectorName: string;
  inspectedAt: string;
  overallGrade: 'A' | 'B' | 'C' | 'D' | 'Salvage';
  drivable: boolean;
  engineStatus: BilingualText;
  transmissionStatus: BilingualText;
  chassisStatus: BilingualText;
  bodyCondition: BilingualText;
  keysCount: number;
  tiresCondition: BilingualText;
  damages: DamageItem[];
  notes: BilingualText;
  reportCode: string;
  has360Media: boolean;
}

export interface LifecycleEvent {
  id: string;
  stage: string;
  label: BilingualText;
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
  notes?: BilingualText;
}

export type PostAuctionStatus =
  | 'sold'
  | 'unsold'
  | 'pending_seller_approval'
  | 'awaiting_payment'
  | 'paid'
  | 'ready_for_delivery'
  | 'delivered'
  | 'relisted'
  | 'cancelled';

export interface Vehicle {
  id: string;
  lotNumber: string;
  vin: string;
  categorySlug: string;
  make: string;
  model: string;
  year: number;
  originCountry?: BilingualText;
  bodyType?: BilingualText;
  color: BilingualText;
  interiorColor?: BilingualText;
  fuelType: BilingualText;
  transmission: BilingualText;
  engineCapacity?: string;
  cylinders?: number;
  doorsCount?: number;
  seatsCount?: number;
  gccSpecs?: boolean;
  odometerKm: number;
  emirate: BilingualText;
  yardLocation: BilingualText;
  inspectionHours?: BilingualText;
  mapsUrl?: string;
  accessInstructions?: BilingualText;
  providerId: string;
  providerName: BilingualText;
  lifecycleStage: VehicleLifecycleStage;
  postAuctionStatus?: PostAuctionStatus;
  estimatedValueFils: number;
  startingPriceFils: number;
  reservePriceFils: number;
  buyNowPriceFils?: number;
  buyNowEnabled: boolean;
  media: VehicleMedia[];
  videoUrl?: string;
  documents: { id: string; title: BilingualText; type: string; verified: boolean; restricted?: boolean }[];
  inspection: InspectionReport;
  rejectionReason?: string;
  lifecycle: LifecycleEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface Bid {
  id: string;
  lotId: string;
  auctionId: string;
  bidderId: string;
  bidderCode: string; // Anonymized handle for public display
  amountFils: number;
  isAutoBid: boolean;
  isPreBid: boolean;
  idempotencyKey: string;
  serverTimestamp: string;
  status: 'accepted' | 'outbid' | 'winning';
}

export interface AutoBid {
  id: string;
  lotId: string;
  bidderId: string;
  bidderCode: string;
  maxAmountFils: number;
  active: boolean;
  updatedAt: string;
}

export interface AuctionLot {
  id: string;
  auctionId: string;
  vehicleId: string;
  sequenceOrder: number;
  status: LotStatus;
  startsAt: string;
  endsAt: string;
  currentBidFils: number;
  startingPriceFils: number;
  reservePriceFils: number;
  reserveMet: boolean;
  buyNowPriceFils?: number;
  buyNowEnabled: boolean;
  bidCount: number;
  highestBidderId?: string;
  highestBidderCode?: string;
  winnerId?: string;
  winnerCode?: string;
  extensionCount: number;
  allowPreBid: boolean;
  saleApprovedAt?: string;
  saleApprovedBy?: string;
  flaggedForReview?: boolean;
  flagReason?: string;
}

export interface Auction {
  id: string;
  code: string;
  title: BilingualText;
  type: AuctionType;
  emirate: BilingualText;
  status: 'draft' | 'approved' | 'published' | 'live' | 'paused' | 'closed' | 'archived';
  startsAt: string;
  endsAt: string;
  antiSnipeWindowSec: number;
  antiSnipeExtensionSec: number;
  allowPreBid: boolean;
  createdBy: string;
  approvedBy?: string;
  lotIds: string[];
  lifecycle: LifecycleEvent[];
}

export interface FeeRule {
  id: string;
  name: BilingualText;
  categorySlug: string; // 'all' or specific slug
  auctionType: AuctionType | 'all';
  saaedCommissionBps: number; // basis points (e.g. 500 = 5.00%)
  thirdPartyShareBps: number; // basis points (e.g. 150 = 1.50%)
  platformFeeFils: number;
  postSaleAdminFeeFils: number;
  forkliftFeeFils: number;
  transportFeeFils: number;
  additionalFeeFils: number;
  vatRateBps: number; // 500 = 5.00% UAE VAT
}

export interface InvoiceAfterSales {
  recoveryRequested?: boolean;
  recoveryDestination?: string;
  recoveryStatus?: 'none' | 'requested' | 'dispatched' | 'completed';
  pickupDate?: string;
  pickupSlot?: string;
  ownershipTransferStatus?: 'not_started' | 'in_progress' | 'completed';
  deliveryProofRef?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  receiptNumber?: string;
  lotId: string;
  auctionId: string;
  vehicleId: string;
  buyerId: string;
  buyerName: string;
  providerId: string;
  hammerPriceFils: number;
  saaedCommissionFils: number;
  thirdPartyShareFils: number;
  platformFeeFils: number;
  adminFeeFils: number;
  forkliftFeeFils: number;
  transportFeeFils: number;
  additionalFeeFils: number;
  vatFils: number;
  totalDueFils: number;
  paidFils: number;
  netProviderPayoutFils: number;
  status: 'pending_payment' | 'verification_pending' | 'paid' | 'overdue' | 'refunded';
  paymentMethod?: 'demo_sandbox_wire' | 'bank_transfer_verified' | 'hosted_checkout_test';
  releaseOrderCode?: string;
  deliveryConfirmedAt?: string;
  afterSales?: InvoiceAfterSales;
  dueDate: string;
  createdAt: string;
  paidAt?: string;
}

export interface DepositRecord {
  id: string;
  userId: string;
  userName: string;
  amountFils: number;
  type: 'deposit' | 'topup_request' | 'limit_increase_request' | 'refund_request' | 'refund_approved' | 'rejected';
  status: 'active' | 'pending_review' | 'completed' | 'rejected';
  reference: string;
  notes?: string;
  reason?: string;
  requestedMultiplier?: number;
  createdAt: string;
}

export interface PaymentTransaction {
  id: string;
  idempotencyKey: string;
  invoiceId?: string;
  userId: string;
  purpose: 'invoice_settlement' | 'security_deposit';
  amountFils: number;
  mode: 'sandbox_test';
  gatewayName: string;
  status: 'initiated' | 'succeeded_test' | 'failed';
  receiptNumber?: string;
  createdAt: string;
  completedAt?: string;
}

export interface NotificationItem {
  id: string;
  userId: string; // 'all' or specific userId
  type:
    | 'auction_open'
    | 'ending_soon'
    | 'outbid'
    | 'bid_accepted'
    | 'auction_won'
    | 'auction_lost'
    | 'payment_due'
    | 'vehicle_approved'
    | 'vehicle_rejected'
    | 'delivery_ready'
    | 'operational_alert';
  title: BilingualText;
  message: BilingualText;
  lotId?: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  timestamp: string;
}

export interface DisputeTicket {
  id: string;
  userId: string;
  userName: string;
  lotId?: string;
  subject: string;
  details: string;
  status: 'open' | 'under_review' | 'resolved';
  createdAt: string;
}

export interface BidIncrementTier {
  upToFils: number; // 0 = infinity
  incrementFils: number;
}

export interface PlatformSettings {
  platformName: BilingualText;
  heroTitle: BilingualText;
  heroSubtitle: BilingualText;
  heroImageUrl: string;
  logoUrl: string;
  defaultLanguage: Language;
  defaultCreditMultiplier: number;
  antiSnipeWindowSec: number;
  antiSnipeExtensionSec: number;
  incrementTiers: BidIncrementTier[];
  contactPhone: string;
  contactEmail: string;
  headquarters: BilingualText;
  termsText: BilingualText;
  privacyText: BilingualText;
  demoMode: boolean;
}

export interface PulseEvent {
  id: string;
  kind: 'bid' | 'live' | 'added' | 'ending' | 'sold';
  lotId: string;
  lotNumber: string;
  vehicleLabel: string;
  amountFils?: number;
  actorHandle?: string;
  timestamp: string;
}

export interface EnrichedLot extends AuctionLot {
  vehicle: Vehicle;
  auctionCode: string;
  auctionTitle: BilingualText;
  auctionType: AuctionType;
  nextMinimumBidFils: number;
  recentBids: Bid[];
}

export interface BootstrapPayload {
  serverTimeMs: number;
  demoMode: boolean;
  adminClaimRequired: boolean;
  currentUser: User | null;
  myAutoBids?: AutoBid[];
  settings: PlatformSettings;
  categories: Category[];
  auctions: Auction[];
  lots: EnrichedLot[];
  pulse: PulseEvent[];
  notifications: NotificationItem[];
  feeRules: FeeRule[];
  roleMatrix: Record<UserRole, PermissionKey[]>;
}

export type WsServerEvent =
  | { type: 'heartbeat'; serverTimeMs: number; onlineCount: number }
  | { type: 'lot:updated'; lot: EnrichedLot; serverTimeMs: number }
  | { type: 'pulse:event'; event: PulseEvent }
  | { type: 'notification:new'; notification: NotificationItem }
  | { type: 'state:refresh' };
