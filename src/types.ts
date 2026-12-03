export type ScrapCategory = 'all' | 'paper' | 'plastic' | 'metal' | 'ewaste' | 'cardboard' | 'glass';

export interface UserAddress {
  id: string;
  label: string; // 'Home' | 'Office' | 'Apartment' | 'Other'
  tag?: string;
  addressLine: string;
  landmark?: string;
  city: string;
  pincode: string;
  isDefault?: boolean;
}

export type PortalRole = 'resident' | 'collector' | 'rwa' | 'admin';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  defaultUpiId?: string;
  avatarUrl?: string;
  savedAddresses: UserAddress[];
  joinedDate: string;
  notificationsEnabled: boolean;
  ecoPoints?: number;
  totalEarnings?: number;
  totalWeightSoldKg?: number;
  // Phase 2 Subscription (monthly priority & family plans configured in economicsConfig)
  subscriptionPlan?: 'none' | 'priority_49' | 'gold_99';
  subscriptionActive?: boolean;
  subscriptionRenewsAt?: string;
}

export interface ScrapItem {
  id: string;
  name: string;
  localName?: string; // e.g. "Raddi / Akhbar", "Gatta", "Taamba"
  category: ScrapCategory;
  ratePerKg: number;
  unit: string;
  trend: 'up' | 'down' | 'stable';
  changeAmount: number; // e.g. +1.50
  iconName: string;
  co2Factor: number; // kg CO2 saved per kg of scrap recycled
  waterFactor: number; // Liters of water saved per kg
  description: string;
  demandLevel: 'High' | 'Very High' | 'Moderate';
}

export type BookingFrequency = 'one_time' | 'weekly' | 'bi_weekly' | 'monthly';

export interface Booking {
  id: string;
  userId?: string;
  customerName: string;
  phone: string;
  city: string;
  address: string;
  landmark?: string;
  pincode: string;
  pickupDate: string;
  slot: string;
  selectedItems: {
    itemId: string;
    itemName: string;
    category: ScrapCategory;
    estimatedWeightKg: number;
    ratePerKg: number;
  }[];
  estimatedWeightTotal: number;
  estimatedPayoutTotal: number;
  otp: string;
  status: 'confirmed' | 'assigned' | 'collector_en_route' | 'weighing' | 'verified_by_collector' | 'paid_completed' | 'cancelled' | 'rescheduled';
  collectorId?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
  // Recurring pickups
  frequency: BookingFrequency;
  isRecurring: boolean;
  recurringDay?: string; // e.g., "Every Saturday"
  // Reschedule & cancellation tracking
  rescheduledCount?: number;
  cancellationReason?: string;
  // Collector Quality Verification
  collectorVerified: boolean;
  collectorVerifiedAt?: string;
  collectorVerificationCode?: string;
  collectorInspectionNotes?: string;
  // Live Tracking & Location
  collectorCoordinates?: { lat: number; lng: number };
  destinationCoordinates?: { lat: number; lng: number };
  etaMinutes: number;
  distanceKm: number;
  // Phase 1 Cost & Dispatch Economics
  societyId?: string;
  societyName?: string;
  collectionDay?: string;
  pickupFeeInr?: number;
  isWaitlistedForMore?: boolean;
  partnerPayModel?: 'per_kg' | 'per_stop';
  partnerPayInr?: number;
  // Phase 2 Buy-Sell Spread & Upsell Margin
  wholesaleRevenueInr?: number;
  marginInr?: number;
  marginPercentage?: number;
  upsellItemsAdded?: string[];
}

export interface CollectorProfile {
  id: string;
  name: string;
  photoUrl: string;
  phone: string;
  rating: number;
  totalPickups: number;
  yearsExperience: number;
  aadhaarVerified: boolean;
  policeVerified: boolean;
  policeVerificationDate?: string;
  bisScaleCertified?: boolean;
  averageRating?: number;
  tier?: 'Platinum' | 'Silver' | 'Bronze';
  verifiedSinceYear?: number;
  uniformId: string;
  vehicleModel: string;
  vehiclePlate: string;
  hubLocation: string;
  currentEtaMinutes: number;
  currentLat: number;
  currentLng: number;
}

export interface WeighedBatch {
  id: string;
  itemId: string;
  itemName: string;
  category: ScrapCategory;
  ratePerKg: number;
  weightKg: number;
  subtotal: number;
  timestamp: string;
  photoUrl?: string;
  photoTimestamp?: string;
  photoAuditStatus?: 'camera_verified' | 'skipped';
}

export interface ScaleSyncState {
  isConnected: boolean;
  deviceName: string;
  modelNumber: string;
  batteryLevel: number;
  currentLiveWeight: number;
  isStable: boolean;
  calibrationCertNumber: string;
  loggedBatches: WeighedBatch[];
}

export interface UpiPaymentDetails {
  method: 'gpay' | 'phonepe' | 'paytm' | 'custom_upi';
  upiId: string;
  verifiedName: string;
  amount: number;
  utrNumber: string;
  status: 'idle' | 'processing' | 'success';
  timestamp?: string;
}

export interface ImpactStats {
  totalScrapRecycledKg: number;
  co2FootprintSavedKg: number;
  treesSaved: number;
  waterSavedLiters: number;
  landfillSpaceDivertedCuFt: number;
  greenKarmaPoints: number;
  completedPickupsCount: number;
  totalEarningsInr: number;
}

export interface PriceAlertSubscription {
  itemId: string;
  itemName: string;
  category: ScrapCategory;
  subscribedRate: number;
  targetRate?: number;
  direction: 'any' | 'rise_only';
  thresholdPercentage?: number; // e.g., 3% or 5%
  subscribedAt: string;
  city: string;
}

export interface PriceAlertToast {
  id: string;
  itemId: string;
  itemName: string;
  category: ScrapCategory;
  oldRate: number;
  newRate: number;
  changeAmount: number;
  percentChange: number;
  direction: 'up' | 'down';
  city: string;
  timestamp: string;
}

// Society / RWA Analytics Types
export interface SocietyResident {
  id: string;
  name: string;
  flatNumber: string;
  emailId: string;
  totalKgDiverted: number;
  totalEarningsGenerated: number;
  pointsEarned: number;
}

export interface SocietyMonthData {
  month: string; // e.g. "September 2026"
  totalWasteDivertedKg: number;
  totalEarningsInr: number;
  breakdown: {
    category: string;
    weightKg: number;
  }[];
  treesSaved: number;
  co2PreventedKg: number;
  waterConservedLiters: number;
  activeResidentsCount: number;
}

export interface SocietyProfile {
  societyId: string;
  name: string;
  address: string;
  pincode: string;
  rwaSecretaryName: string;
  rwaSecretaryEmail: string;
  totalWasteDiverted: number;
  totalEarnings: number;
  totalWasteDivertedKg?: number;
  totalEarningsInr?: number;
  co2SavedKg?: number;
  treesSaved?: number;
  residents: SocietyResident[];
  monthData: SocietyMonthData[];
  // Phase 3 B2B Society Fee & Sponsorship
  monthlySocietyFeeInr?: number;
  sponsorshipPartner?: string;
  participatingHomesCount?: number;
}

export interface SocietyDrive {
  id: string;
  title: string;
  societyName: string;
  city: string;
  targetKg: number;
  currentKg: number;
  bonusPercent: number;
  date: string;
  timeWindow: string;
  participantsCount: number;
  status: 'upcoming' | 'active' | 'completed';
  createdByUid?: string;
  updatedAt?: string;
}

export interface SmartBinKiosk {
  id: string;
  name: string;
  area: string;
  cityId: string;
  lat: number;
  lng: number;
  hours: string;
  accepts: ('paper' | 'plastic' | 'ewaste' | 'metal')[];
  fillLevels: {
    paper: number;
    plastic: number;
    ewaste: number;
  };
  instantUpiBonusPct: number;
  status: 'operational' | 'almost_full';
}

export interface RestoreProduct {
  id: string;
  title: string;
  subtitle: string;
  category: 'Stationery' | 'Solar Lighting' | 'Tech Carry' | 'Zero-Waste Home';
  pointsCost: number;
  retailValueInr: number;
  imageUrl: string;
  recycledOrigin: string;
  stockCount: number;
}

export interface EwasteQuote {
  estimatedScrapValueInr: number;
  refurbishValueInr: number;
  recommendedTrack: 'Circular Refurbish' | 'Certified Component Recovery';
  wipeCertificateLevel: string;
  recoverableMetals: {
    metal: string;
    grams: number;
    valueInr: number;
  }[];
  auditSummary: string;
  safetyNote: string;
}

export interface VoiceAssistantResult {
  replyText: string;
  language: string;
  detectedItems: {
    itemId: string;
    itemName: string;
    weightKg: number;
  }[];
  preferredSlot: string;
  pickupDay: 'today' | 'tomorrow' | 'day_after';
  summary: string;
}

// Gamification / ReScrap Points & Eco-Badges Types
export type EcoBadgeId = 'plasticFighter' | 'paperSavior' | 'metalMaster' | 'zeroWasteChampion';

export interface EcoBadge {
  badgeId: EcoBadgeId;
  badgeName: string;
  category: string;
  iconName: string;
  thresholdKg: number;
  unlockedDate: string | null;
  description: string;
}

export interface RedemptionOption {
  id: string;
  title: string;
  costPoints: number;
  description: string;
  partner?: string;
  iconName: string;
  actionText: string;
}

export interface RedemptionRecord {
  redemptionId: string;
  option: string;
  pointsSpent: number;
  date: string;
  code?: string;
  partner?: string;
}

export interface RewardsWalletState {
  totalPoints: number;
  badges: EcoBadge[];
  badgeProgress: {
    plasticFighter: number;
    paperSavior: number;
    metalMaster: number;
    zeroWasteChampion: number;
    [key: string]: number;
  };
  redemptionHistory: RedemptionRecord[];
}

export interface CityProfile {
  id: string;
  name: string;
  state: string;
  activeCollectors: number;
  baseIndex: number;
  centerCoordinates: { lat: number; lng: number };
  routeWaypoints: [number, number][];
  defaultCollector: CollectorProfile;
  popularAreas: string[];
  mandiHubName: string;
  sampleAddress: string;
  landmark: string;
  pincode: string;
  societyName: string;
  societyAddress: string;
}

export interface BleTelemetryPacket {
  packetId: number;
  timestamp: string;
  hexData: string;
  weightKg: number;
  isStable: boolean;
  rssi: number;
  batteryPct: number;
  adcCounts: number;
}

export interface PickupQueueStop {
  id: string;
  bookingId: string;
  customerName: string;
  flatUnit: string;
  address: string;
  city: string;
  otp: string;
  estimatedKg: number;
  estimatedInr: number;
  etaMinutes: number;
  distanceKm: number;
  coordinates: { lat: number; lng: number };
  slot: string;
  status: 'queued' | 'en_route' | 'weighing' | 'completed';
  // Phase 1 Route Batching & Economics
  societyId?: string;
  societyName?: string;
  collectionDay?: string;
  pickupFeeInr?: number;
}

export interface BatchedSocietyRoute {
  batchKey: string;
  societyId: string;
  societyName: string;
  collectionDay: string;
  slot: string;
  stops: { stop: PickupQueueStop; queueIndex: number }[];
  pendingStopsCount: number;
  totalStopsCount: number;
  totalEstimatedKg: number;
  totalExpectedValueInr: number;
  totalPickupFeesInr: number;
  partnerPayInr: number;
  // Phase 2 Wholesale & Margin
  wholesaleRevenueInr?: number;
  netGrossProfitInr?: number;
}

export interface SocietyEconomicsRecord {
  societyId: string;
  societyName: string;
  city: string;
  collectionDay: string;
  monthlyPickupsCount: number;
  totalKgRecycled: number;
  grossHouseholdPayoutInr: number;
  wholesaleRevenueInr: number;
  grossMarginInr: number;
  grossMarginPct: number;
  monthlySocietyFeeInr: number;
  sponsorshipPartner?: string;
  netContributionProfitInr: number;
  repeatBookingRatePct: number;
  participatingHomesCount: number;
}

export interface UnitEconomicsReport {
  period: string;
  totalPickupsCompleted: number;
  averagePickupValueInr: number;
  averageWholesaleRevenueInr: number;
  averagePartnerCostPerStopInr: number;
  averageLogisticsCostPerStopInr: number;
  averageNetProfitPerPickupInr: number;
  averageGrossMarginPct: number;
  repeatBookingRatePct: number;
  monthlySocietyFeesTotalInr: number;
  totalNetProfitInr: number;
  societies: SocietyEconomicsRecord[];
}

export interface DisputeShieldSignature {
  residentSignatureDataUrl?: string;
  collectorSignOffName?: string;
  packedBagPhotoUrl?: string;
  scaleSnapshotKg?: number;
  scaleSnapshotHash?: string;
  signedAt?: string;
  moistureDeductionPct?: number;
  disputeStatus: 'pending_sign' | 'sealed';
}



