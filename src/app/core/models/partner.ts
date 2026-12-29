import { AccountSummary, Address, Role } from './account';

// Shapes of marocsphere-api's partner routes (docs/partner/). Money is integer centimes of MAD.

// ── Profiles ────────────────────────────────────────────────────────────────

export interface CooperativeRef {
  id: string;
  name: string;
  city: string | null;
}

export interface ArtisanProfile {
  id: string;
  account: AccountSummary;
  craftCategory: string;
  bio: string | null;
  city: string | null;
  cooperative: CooperativeRef | null;
  independent: boolean;
  exportEligible: boolean;
  pickupAddress: Address | null;
  /** Absent from an API that does not have it yet. */
  visitPoint?: VisitPoint | null;
  ratingAverage: number;
  ratingCount: number;
  createdAt: string;
}

/** `PUT /api/artisan/me`: replaces the whole profile. */
export interface ArtisanProfileRequest {
  craftCategory: string;
  bio: string | null;
  city: string | null;
  cooperativeId: string | null;
  cooperativeName: string | null;
  exportEligible: boolean;
  pickupAddress: Address | null;
}

export type CertificationStatus = 'PENDING' | 'CERTIFIED' | 'REJECTED';

export interface PrivateTour {
  enabled: boolean;
  pricePerHour: number | null;
  currency?: string;
  minHours: number;
  maxHours: number;
  minNoticeHours: number;
}

export interface GuideProfile {
  id: string;
  account: AccountSummary;
  bio: string | null;
  city: string | null;
  languages: string[];
  specialties: string[];
  yearsOfExperience: number | null;
  licenseNumber: string | null;
  certificationStatus: CertificationStatus;
  certificationScore: number | null;
  available: boolean;
  listed: boolean;
  privateTour: PrivateTour | null;
  /** Absent from an API that does not have it yet. */
  visitPoint?: VisitPoint | null;
  ratingAverage: number;
  ratingCount: number;
  createdAt: string;
}

/** Where travellers may come. `shownAt`: since when everyone sees it; `null` while only the partner does. */
export interface VisitPoint {
  latitude: number;
  longitude: number;
  directions: string | null;
  hours: string | null;
  shownAt: string | null;
}

/** `PUT /api/{artisan,guide}/visit-point`. */
export interface VisitPointRequest {
  latitude: number;
  longitude: number;
  directions: string | null;
  hours: string | null;
  shown: boolean;
}

/** `PUT /api/guide/me`: replaces the whole profile. */
export interface GuideProfileRequest {
  bio: string | null;
  city: string | null;
  languages: string[];
  specialties: string[];
  yearsOfExperience: number | null;
  licenseNumber: string | null;
  available: boolean;
}

// ── Offerings ───────────────────────────────────────────────────────────────

export type PublishStatus = 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED';

interface PhotoSize {
  url: string;
  width: number;
  height: number;
}

/** One photo in three sizes, 480, 960 and 1600 pixels wide at most (docs/partner/photos.md). */
export interface PhotoSizes {
  card: PhotoSize;
  page: PhotoSize;
  full: PhotoSize;
}

export interface ImageRef {
  id: string;
  url: string;
  cover: boolean;
  /** `null` for a photo sent before the sizes existed. */
  sizes: PhotoSizes | null;
}

/** What a product and an experience share about being on the site. */
export interface Listing {
  status: PublishStatus;
  publishedAt: string | null;
  /** What is missing to publish it, in English: see `problemKeys`. */
  publishProblems: string[];
  /** Since when MarocSphere hides it, whatever its status, and why, as staff wrote it. */
  hiddenAt: string | null;
  hiddenReason: string | null;
  images: ImageRef[];
  coverUrl: string | null;
  coverSizes: PhotoSizes | null;
}

export const PRODUCT_CATEGORIES = [
  'TEXTILES',
  'HOME_DECOR',
  'JEWELRY',
  'POTTERY_CERAMICS',
  'LEATHERWORK',
  'METALWORK',
  'WOODWORK',
  'BEAUTY_WELLNESS',
  'FOOD_SPICES',
  'MUSICAL_INSTRUMENTS',
  'CARPETS_RUGS',
  'BASKETRY',
  'OTHER',
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

/** What an artisan does: the API's codes. Not a product category. */
export const CRAFTS = [
  'CARPETS',
  'WEAVING',
  'EMBROIDERY',
  'POTTERY',
  'ZELLIGE',
  'LEATHERWORK',
  'JEWELRY',
  'WOODWORK',
  'METALWORK',
  'BASKETRY',
  'MUSICAL_INSTRUMENTS',
  'COSMETICS',
  'FOOD',
  'OTHER',
] as const;

/** What customs ask for a parcel abroad, in English. */
export interface CustomsData {
  hsCode: string | null;
  description: string | null;
  material: string | null;
  countryOfOrigin?: string;
}

export interface SaleOption {
  enabled: boolean;
  price: number | null;
  currency?: string;
  stock: number | null;
  weightGrams: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  customs?: CustomsData | null;
}

export interface WorkshopOption {
  enabled: boolean;
  pricePerPerson: number | null;
  currency?: string;
  durationMinutes: number | null;
  maxParticipants: number | null;
  minNoticeHours: number | null;
  description: string | null;
  meetingAddress: Address | null;
}

export interface ProductRequest {
  name: string;
  description: string | null;
  category: ProductCategory;
  materials: string[];
  manufacturingProcess: string | null;
  sale: SaleOption | null;
  workshop: WorkshopOption | null;
}

export interface Product extends ProductRequest, Listing {
  id: string;
  sustainability: Sustainability | null;
  createdAt: string;
  updatedAt: string;
}

export const EXPERIENCE_CATEGORIES = ['CULTURAL', 'ADVENTURE', 'CULINARY', 'NATURE', 'WELLNESS', 'HISTORICAL', 'OTHER'] as const;
export type ExperienceCategory = (typeof EXPERIENCE_CATEGORIES)[number];

export interface ExperienceRequest {
  title: string;
  description: string | null;
  category: ExperienceCategory;
  city: string | null;
  meetingPoint: string | null;
  durationMinutes: number | null;
  languages: string[];
  included: string[];
  notIncluded: string[];
  program: string | null;
  maxParticipants: number | null;
  pricePerPerson: number | null;
  minNoticeHours: number | null;
}

export interface Experience extends ExperienceRequest, Listing {
  id: string;
  currency: string;
  onMarketplace: boolean;
  bookingsCount: number;
  createdAt: string;
  updatedAt: string;
}

// ── Sustainability ──────────────────────────────────────────────────────────

export const SOURCES = ['LOCAL', 'REGIONAL', 'NATIONAL', 'INTERNATIONAL', 'UNKNOWN'] as const;
export const ENERGY_SOURCES = ['SOLAR', 'WIND', 'HYDRO', 'MIXED', 'FOSSIL'] as const;
export const PRODUCTION_TYPES = ['HANDMADE', 'MIXED', 'MACHINE_ASSISTED'] as const;
export const PACKAGING_TYPES = ['ECO_FRIENDLY', 'RECYCLED', 'STANDARD', 'PLASTIC_HEAVY'] as const;
export const BADGES = ['NONE', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'MASTER_ARTISAN'] as const;
export type Badge = (typeof BADGES)[number];

export interface SustainabilityForm {
  materials: {
    mainMaterial: string | null;
    rawMaterialSource: (typeof SOURCES)[number];
    materialSource: (typeof SOURCES)[number];
    usesNaturalDyes: boolean;
    usesRecycledMaterials: boolean;
    usesOrganicMaterials: boolean;
    recycledMaterialPercent: number | null;
    localSourcingPercent: number | null;
    productWeightKg: number | null;
  };
  production: {
    productionType: (typeof PRODUCTION_TYPES)[number];
    productionHours: number | null;
    energySource: (typeof ENERGY_SOURCES)[number];
    usesRenewableEnergy: boolean;
    waterRecycling: boolean;
    waterUsageLiters: number | null;
    wasteRecycledPercent: number | null;
    recyclesWaste: boolean;
  };
  logistics: {
    packagingType: (typeof PACKAGING_TYPES)[number];
    transportDistanceKm: number | null;
    usesLocalSuppliers: boolean;
    usesRecycledMaterialsPractice: boolean;
  };
}

export interface Sustainability extends SustainabilityForm {
  computed: {
    score: number;
    badge: Badge;
    carbonFootprintKg: number;
    waterUsageLiters: number;
    materialCo2: number;
    productionCo2: number;
    transportCo2: number;
    packagingCo2: number;
    assessedAt: string;
  };
}

export interface SustainabilityDashboard {
  totalProducts: number;
  summary: {
    productsAssessed: number;
    averageScore: number;
    overallBadge: Badge;
    totalCarbonSavedKg: number;
    totalWaterSavedLiters: number;
    ecoInnovationCount: number;
    ecoFriendlyProducts: number;
    totalEstimatedCo2: number;
    avgCo2PerProduct: number;
    localMaterialPercent: number;
    recycledMaterialPercent: number;
    renewableEnergyPercent: number;
  };
  badgeCounts: Record<Badge, number>;
}

// ── Availability ────────────────────────────────────────────────────────────

export interface Window {
  /** 0 Sunday … 6 Saturday. */
  dayOfWeek: number;
  start: string;
  end: string;
}

export interface Availability {
  offeringType?: string;
  offeringId?: string;
  timezone?: string;
  weekly: Window[];
  blockedDates: string[];
  updatedAt?: string | null;
}

// ── Bookings ────────────────────────────────────────────────────────────────

export type OfferingType = 'WORKSHOP' | 'EXPERIENCE' | 'GUIDE';

export const BOOKING_STATUSES = [
  'PENDING_PAYMENT',
  'AWAITING_CONFIRMATION',
  'CONFIRMED',
  'COMPLETED',
  'NO_SHOW',
  'REJECTED',
  'EXPIRED',
  'CANCELLED',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** A booking of one of my offerings (`/api/{artisan,guide}/reservations`). */
export interface ProviderReservation {
  id: string;
  reference: string;
  offeringType: OfferingType;
  offeringId: string;
  status: BookingStatus;
  startAt: string;
  endAt: string;
  timezone: string;
  participants: number;
  hours: number | null;
  title: string;
  unit: 'PERSON' | 'HOUR';
  unitPrice: number;
  amount: number;
  currency: string;
  commissionPercent: number | null;
  client: { id: string; firstName: string | null; lastName: string | null; phone: string | null };
  message: string | null;
  confirmBy: string | null;
  rejectionReason: string | null;
  cancellationReason: string | null;
  cancelledBy: string | null;
  refundAmount: number | null;
  createdAt: string;
  updatedAt: string;
}

// ── Orders (artisan) ────────────────────────────────────────────────────────

export const ORDER_STATUSES = ['AWAITING_PAYMENT', 'TO_SHIP', 'SHIPPED', 'DELIVERED', 'DELIVERY_FAILED', 'RETURNED', 'CANCELLED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const SHIPMENT_STATUSES = ['LABEL_CREATED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'EXCEPTION', 'RETURNED'] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export interface OrderItem {
  productId: string;
  name: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Parcel {
  weightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

export interface ArtisanOrder {
  id: string;
  reference: string;
  client: { id: string; userId: string; firstName: string | null; lastName: string | null } | null;
  items: OrderItem[];
  itemsSubtotal: number;
  shippingFee: number;
  total: number;
  currency: string;
  commissionPercent: number | null;
  shippingAddress: Address | null;
  shipping: { carrier: string; service: string; estimatedDays: number | null; international: boolean } | null;
  status: OrderStatus;
  paymentStatus: string;
  paidAt: string | null;
  shipBy: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  tracking: {
    carrier: string;
    service: string;
    trackingNumber: string;
    status: ShipmentStatus;
    events: { status: ShipmentStatus; at: string; description: string | null; location: string | null }[];
    pickupDate: string | null;
  } | null;
  refundedAmount: number;
  cancellationReason: string | null;
  cancelledBy: string | null;
  createdAt: string;
  updatedAt: string;
}

// ── Reviews ─────────────────────────────────────────────────────────────────

export interface ProviderReview {
  id: string;
  rating: number;
  comment: string | null;
  authorName: string | null;
  createdAt: string;
  updatedAt: string;
}

/** What a report may say of a review or a message received. `OTHER` needs a note. */
export const REPORT_REASONS = ['SCAM', 'FALSE_INFORMATION', 'COUNTERFEIT', 'OFFENSIVE', 'SEXUAL_OR_VIOLENT', 'PAYMENT_OUTSIDE', 'SPAM', 'OTHER'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export interface Report {
  itemType: 'REVIEW' | 'MESSAGE';
  itemId: string;
  reason: ReportReason;
  note: string | null;
}

export interface OwnPlatformReview {
  id: string;
  rating: number;
  comment: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

// ── Earnings and payouts ────────────────────────────────────────────────────

export type EarningStatus = 'HELD' | 'RELEASED' | 'PAID' | 'REVERSED';
export type PayoutStatus = 'PENDING' | 'PAID' | 'FAILED';

export interface Earning {
  id: string;
  sourceType: 'BOOKING' | 'ORDER' | 'ADJUSTMENT';
  reservationId: string | null;
  orderId: string | null;
  reference: string | null;
  adjusts: string | null;
  currency: string;
  gross: number;
  commissionPercent: number;
  commission: number;
  net: number;
  refunded: number;
  status: EarningStatus;
  holdUntil: string | null;
  payoutId: string | null;
  releasedAt: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface EarningSummary {
  currency: string;
  held: number;
  available: number;
  inPayout: number;
  paid: number;
}

export interface PayoutAccount {
  holderName: string;
  bankName: string;
  rib: string;
  ribLast4: string;
  masked: boolean;
  updatedAt: string | null;
}

export interface Payout {
  id: string;
  reference: string;
  amount: number;
  currency: string;
  earningIds: string[];
  account: PayoutAccount | null;
  status: PayoutStatus;
  bankReference: string | null;
  failureReason: string | null;
  createdAt: string;
  paidAt: string | null;
  failedAt: string | null;
}

// ── Messaging and notifications ─────────────────────────────────────────────

export interface Conversation {
  id: string;
  type: 'DIRECT' | 'SUPPORT';
  with: { type: string; id: string | null; name: string | null };
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  lastMessageMine: boolean;
  unread: number;
  open: boolean;
  closedAt: string | null;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderRole: Role;
  senderName: string | null;
  mine: boolean;
  body: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  kind: string;
  category: string;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  refType: string | null;
  refId: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}
