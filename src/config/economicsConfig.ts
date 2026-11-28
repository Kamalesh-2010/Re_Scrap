import { ScrapCategory } from '../types';

/**
 * Single Source of Truth for ReScrap Economics & Unit-Profitability Configuration
 * -------------------------------------------------------------------------------
 * Tweak any threshold, fee, partner pay rate, spread, subscription tier, or
 * RWA sponsorship figure here without hunting across components.
 */

export type PartnerPayModel = 'per_kg' | 'per_stop';

export type WeekdayName =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export interface SubscriptionPlan {
  id: 'priority_49' | 'gold_99';
  name: string;
  monthlyFeeInr: number;
  tagline: string;
  badge: string;
  priorityMorningSlots: boolean;
  freePickupGuarantee: boolean;
  monthlyReportPdf: boolean;
  bonusPointsPct: number;
  features: string[];
}

export interface HighValueUpsellItem {
  id: string;
  name: string;
  localName: string;
  category: ScrapCategory;
  ratePerKg: number;
  wholesaleRatePerKg: number;
  defaultWeightKg: number;
  iconName: string;
  tag: string;
  marginPct: number;
  reason: string;
}

export const ECONOMICS_CONFIG = {
  // ── Phase 1: Cut Pickup Cost ───────────────────────────────────────────────
  /** Minimum scrap value (INR) required for a free doorstep pickup. */
  minPickupValueInr: 250,

  /** Convenience fee (INR) charged if the resident books under minPickupValueInr. */
  smallPickupFeeInr: 25,

  /** Default partner compensation mode used across dispatch & booking estimates. */
  defaultPartnerPayModel: 'per_kg' as PartnerPayModel,

  /** Variable payout when partnerPayModel === 'per_kg' (INR per kg weighed). */
  partnerRatePerKgInr: 2.5,

  /** Fixed payout per completed stop when partnerPayModel === 'per_stop' (INR). */
  partnerRatePerStopInr: 45,

  /** Minimum floor guaranteed per stop in per_kg mode to protect partner earnings. */
  partnerMinGuaranteePerStopInr: 25,

  // ── Phase 2: Raise Revenue Per Pickup (Buy-Sell Spreads & Subscriptions) ────
  /**
   * Explicit household vs wholesale mandi benchmark rates (INR / kg) per category.
   * Used as the single source of truth for buy-sell spread calculations when an item-specific
   * benchmark rate is not overridden below.
   */
  categoryRatesInr: {
    paper: { householdRatePerKg: 15.5, wholesaleRatePerKg: 19.5 },
    cardboard: { householdRatePerKg: 11.5, wholesaleRatePerKg: 15.0 },
    plastic: { householdRatePerKg: 18.0, wholesaleRatePerKg: 24.0 },
    metal: { householdRatePerKg: 125.0, wholesaleRatePerKg: 150.0 },
    ewaste: { householdRatePerKg: 145.0, wholesaleRatePerKg: 200.0 },
    glass: { householdRatePerKg: 4.0, wholesaleRatePerKg: 6.0 },
    all: { householdRatePerKg: 8.0, wholesaleRatePerKg: 12.5 },
  } as Record<ScrapCategory, { householdRatePerKg: number; wholesaleRatePerKg: number }>,

  /**
   * Wholesale market sell multiplier over household scrap rates (derived fallback).
   * e.g., Paper bought @ ₹15.5 sold wholesale @ ₹19.5 (~1.26x markup = ₹4.0/kg gross margin).
   */
  wholesaleSpreadMultiplierByCategory: {
    paper: 1.26,
    cardboard: 1.28,
    plastic: 1.33,
    metal: 1.22,
    ewaste: 1.38,
    glass: 1.45,
    all: 1.26,
  } as Record<ScrapCategory, number>,

  /** Wholesale mandi rate benchmark per kg (Mandi sell rates). */
  benchmarkWholesaleRatesPerKg: {
    'paper-newspaper': 19.5, // Resident ₹15.5 -> Mandi ₹19.5 (+₹4.0/kg)
    'paper-books': 21.0, // Resident ₹16.5 -> Mandi ₹21.0 (+₹4.5/kg)
    'paper-magazines': 12.5, // Resident ₹9.5 -> Mandi ₹12.5 (+₹3.0/kg)
    'cardboard-carton': 15.0, // Resident ₹11.5 -> Mandi ₹15.0 (+₹3.5/kg)
    'cardboard-heavy': 16.5, // Resident ₹12.5 -> Mandi ₹16.5 (+₹4.0/kg)
    'plastic-pet': 24.0, // Resident ₹18.0 -> Mandi ₹24.0 (+₹6.0/kg)
    'plastic-hard': 22.5, // Resident ₹17.0 -> Mandi ₹22.5 (+₹5.5/kg)
    'plastic-soft': 12.0, // Resident ₹9.0 -> Mandi ₹12.0 (+₹3.0/kg)
    'metal-copper': 610.0, // Resident ₹520 -> Mandi ₹610 (+₹90/kg)
    'metal-brass': 420.0, // Resident ₹360 -> Mandi ₹420 (+₹60/kg)
    'metal-aluminum': 150.0, // Resident ₹125 -> Mandi ₹150 (+₹25/kg)
    'metal-iron': 40.0, // Resident ₹32.5 -> Mandi ₹40.0 (+₹7.5/kg)
    'ewaste-laptop': 200.0, // Resident ₹145 -> Refurb/Mandi ₹200 (+₹55/kg)
    'ewaste-mobile': 320.0, // Resident ₹240 -> Refurb/Mandi ₹320 (+₹80/kg)
    'ewaste-battery': 128.0, // Resident ₹98 -> Smelter ₹128 (+₹30/kg)
    'ewaste-appliances': 58.0, // Resident ₹42 -> Recycler ₹58 (+₹16/kg)
    'clothes-textile': 12.5, // Resident ₹8.0 -> Shredder ₹12.5 (+₹4.5/kg)
    'glass-bottles': 6.0, // Resident ₹4.0 -> Bottler ₹6.0 (+₹2.0/kg)
  } as Record<string, number>,

  /** Priority household membership tiers (INR / month). */
  subscriptionPlansInr: {
    basicPriority: 49,
    familyZeroWaste: 99,
  },

  /** Daily Gemini Vision/Voice call cap per signed-in resident to control cloud AI expense. */
  maxAiCallsPerUserPerDay: 12,

  // ── Phase 3: Profit Tracking & B2B Revenue (RWA Sponsorships & Units) ──────
  /** Default monthly RWA / Society stewardship fee or brand sponsorship (INR). */
  defaultSocietyMonthlyFeeInr: 2500,

  /** Average operational cost per doorstep pickup stop (van EV charging, maintenance, insurance). */
  baseLogisticsCostPerStopInr: 22,
} as const;

/**
 * High-value scrap items promoted in the "Anything else?" upsell modal and prompt.
 * These boost pickup ticket sizes from ~₹120 up to ₹400–800, generating strong margins.
 */
export const HIGH_VALUE_UPSELL_ITEMS: HighValueUpsellItem[] = [
  {
    id: 'metal-copper',
    name: 'Copper Wire & AC Pipes (Taamba)',
    localName: 'Motor winding, Copper piping',
    category: 'metal',
    ratePerKg: 520.0,
    wholesaleRatePerKg: 610.0,
    defaultWeightKg: 2.0,
    iconName: 'Zap',
    tag: 'Highest Value',
    marginPct: 17.3,
    reason: 'Adds ₹1,040+ in 2 kg alone · Zero landfill waste',
  },
  {
    id: 'ewaste-laptop',
    name: 'Old Laptops & Desktop Towers',
    localName: 'Dead computers, CPUs, monitors',
    category: 'ewaste',
    ratePerKg: 145.0,
    wholesaleRatePerKg: 200.0,
    defaultWeightKg: 4.0,
    iconName: 'Laptop',
    tag: 'E-Waste',
    marginPct: 37.9,
    reason: 'Certified data-destruction & rare metal recovery',
  },
  {
    id: 'metal-brass',
    name: 'Brass Utensils & Lamps (Pital)',
    localName: 'Puja vessels, antique hardware',
    category: 'metal',
    ratePerKg: 360.0,
    wholesaleRatePerKg: 420.0,
    defaultWeightKg: 3.0,
    iconName: 'Flame',
    tag: 'Precious Metal',
    marginPct: 16.7,
    reason: 'Instant cash on old kitchen brassware',
  },
  {
    id: 'ewaste-appliances',
    name: 'Small Broken Appliances (Mixers/Irons)',
    localName: 'Mixer grinders, toasters, kettles',
    category: 'ewaste',
    ratePerKg: 42.0,
    wholesaleRatePerKg: 58.0,
    defaultWeightKg: 5.0,
    iconName: 'Tv',
    tag: 'Appliances',
    marginPct: 38.1,
    reason: 'Clears kitchen counter clutter instantly',
  },
  {
    id: 'paper-books',
    name: 'Old School Books & Office Paper',
    localName: 'Textbooks, notebooks, study guides',
    category: 'paper',
    ratePerKg: 16.5,
    wholesaleRatePerKg: 21.0,
    defaultWeightKg: 8.0,
    iconName: 'BookOpen',
    tag: 'High Density',
    marginPct: 27.3,
    reason: 'Heavy weight builds order value fast',
  },
  {
    id: 'clothes-textile',
    name: 'Old Cotton Clothes & Bed Linen',
    localName: 'Unwearable fabrics for upcycling',
    category: 'all',
    ratePerKg: 8.0,
    wholesaleRatePerKg: 12.5,
    defaultWeightKg: 6.0,
    iconName: 'Shirt',
    tag: 'Circular Textiles',
    marginPct: 56.2,
    reason: 'Sent to certified industrial fiber shredders',
  },
];

/**
 * Available monthly subscription plans.
 */
export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'priority_49',
    name: 'ReScrap Priority Green',
    monthlyFeeInr: ECONOMICS_CONFIG.subscriptionPlansInr.basicPriority,
    tagline: 'Ideal for busy apartments and monthly recyclers',
    badge: 'Popular',
    priorityMorningSlots: true,
    freePickupGuarantee: true,
    monthlyReportPdf: true,
    bonusPointsPct: 5,
    features: [
      'Priority early-morning 07:00 AM – 09:00 AM arrival slots',
      `Zero ₹${ECONOMICS_CONFIG.smallPickupFeeInr} fee on any pickup value (no minimum gate)`,
      'Monthly RWA zero-waste carbon report (PDF)',
      '+5% bonus Eco-Points on all weighed scrap',
    ],
  },
  {
    id: 'gold_99',
    name: 'Zero-Waste Family Gold',
    monthlyFeeInr: ECONOMICS_CONFIG.subscriptionPlansInr.familyZeroWaste,
    tagline: 'Premium concierge cleanouts & hazardous e-waste care',
    badge: 'VIP Club',
    priorityMorningSlots: true,
    freePickupGuarantee: true,
    monthlyReportPdf: true,
    bonusPointsPct: 10,
    features: [
      'Guaranteed same-day EV van dispatch on request',
      'Free doorstep safe pickup for lead batteries & toxic e-waste',
      'Certified corporate-grade data wiping statement',
      'Official framed Annual Society Eco-Hero Certificate (PDF)',
      '+10% bonus Eco-Points & store discount vouchers',
    ],
  },
];

export interface SocietySchedule {
  id: string;
  cityId: string;
  /** Canonical city name stored in Firestore `societies` collection. */
  city: string;
  cityName: string;
  name: string;
  area: string;
  pincode: string;
  /** Canonical weekly building pickup day stored in Firestore `societies` collection. */
  weeklyCollectionDay: WeekdayName;
  /** Alias kept in sync with weeklyCollectionDay for legacy callers. */
  collectionDay: WeekdayName;
  slots: string[];
  isClusterRoute?: boolean;
  monthlySocietyFeeInr: number;
  sponsorshipPartner: string;
  participatingHomesCount: number;
  updatedAt?: string;
}

/** Early-morning slots reserved strictly for active Priority/Gold subscribers. */
export const PRIORITY_MORNING_SLOTS = ['07:00 AM - 09:00 AM'] as const;

export const STANDARD_SOCIETY_SLOTS = [
  '09:00 AM - 11:00 AM',
  '11:00 AM - 01:00 PM',
  '02:00 PM - 04:00 PM',
  '04:30 PM - 06:30 PM',
];

export function isPrioritySlot(slot: string): boolean {
  return (PRIORITY_MORNING_SLOTS as readonly string[]).includes(slot);
}

/**
 * Calculates the real subscription renewal date as exactly one calendar month
 * from activation (clamping end-of-month dates such as Jan 31 -> Feb 28).
 */
export function calculateSubscriptionRenewalDate(fromDate: Date = new Date()): string {
  const targetYear = fromDate.getFullYear();
  const targetMonth = fromDate.getMonth() + 1;
  const originalDay = fromDate.getDate();

  // Compute last day of the target month so Jan 31 clamps cleanly to Feb 28/29
  const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const renewalDate = new Date(
    targetYear,
    targetMonth,
    Math.min(originalDay, lastDayOfTargetMonth)
  );

  return renewalDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Seed & offline fallback list for the Firestore `societies` collection.
 * When online, App loads live documents from Firestore `societies` and falls back to this list if offline or empty.
 */
export const SOCIETY_SCHEDULES: SocietySchedule[] = [
  // Bengaluru
  {
    id: 'soc-blr-green-glen',
    cityId: 'blr',
    city: 'Bengaluru',
    cityName: 'Bengaluru',
    name: 'Green Glen Heights RWA',
    area: 'HSR Layout Sector 2',
    pincode: '560102',
    weeklyCollectionDay: 'Tuesday',
    collectionDay: 'Tuesday',
    slots: STANDARD_SOCIETY_SLOTS,
    monthlySocietyFeeInr: 2500,
    sponsorshipPartner: 'EcoCorp Clean Bengaluru Fund',
    participatingHomesCount: 142,
  },
  {
    id: 'soc-blr-prestige-shanti',
    cityId: 'blr',
    city: 'Bengaluru',
    cityName: 'Bengaluru',
    name: 'Prestige Shantiniketan RWA',
    area: 'Whitefield Main Road',
    pincode: '560048',
    weeklyCollectionDay: 'Thursday',
    collectionDay: 'Thursday',
    slots: STANDARD_SOCIETY_SLOTS,
    monthlySocietyFeeInr: 4500,
    sponsorshipPartner: 'Whitefield Rising CSR',
    participatingHomesCount: 310,
  },
  {
    id: 'soc-blr-brigade-metro',
    cityId: 'blr',
    city: 'Bengaluru',
    cityName: 'Bengaluru',
    name: 'Brigade Metropolis RWA',
    area: 'Mahadevapura',
    pincode: '560048',
    weeklyCollectionDay: 'Saturday',
    collectionDay: 'Saturday',
    slots: STANDARD_SOCIETY_SLOTS,
    monthlySocietyFeeInr: 3500,
    sponsorshipPartner: 'GreenCity Mobility Initiative',
    participatingHomesCount: 220,
  },
  {
    id: 'soc-blr-indie-cluster',
    cityId: 'blr',
    city: 'Bengaluru',
    cityName: 'Bengaluru',
    name: 'Independent Home (HSR–Koramangala Route)',
    area: 'Koramangala & Indiranagar',
    pincode: '560034',
    weeklyCollectionDay: 'Wednesday',
    collectionDay: 'Wednesday',
    slots: STANDARD_SOCIETY_SLOTS,
    isClusterRoute: true,
    monthlySocietyFeeInr: 0,
    sponsorshipPartner: 'Your brand here',
    participatingHomesCount: 68,
  },

  // Mumbai
  {
    id: 'soc-mum-sea-breeze',
    cityId: 'mum',
    city: 'Mumbai',
    cityName: 'Mumbai',
    name: 'Sea Breeze CHS RWA',
    area: 'Bandra West',
    pincode: '400050',
    weeklyCollectionDay: 'Tuesday',
    collectionDay: 'Tuesday',
    slots: STANDARD_SOCIETY_SLOTS,
    monthlySocietyFeeInr: 3000,
    sponsorshipPartner: 'Bandra Green Citizens Forum',
    participatingHomesCount: 96,
  },
  {
    id: 'soc-mum-hiranandani',
    cityId: 'mum',
    city: 'Mumbai',
    cityName: 'Mumbai',
    name: 'Hiranandani Gardens RWA',
    area: 'Powai',
    pincode: '400076',
    weeklyCollectionDay: 'Friday',
    collectionDay: 'Friday',
    slots: STANDARD_SOCIETY_SLOTS,
    monthlySocietyFeeInr: 5000,
    sponsorshipPartner: 'Powai Lake Conservation Trust',
    participatingHomesCount: 410,
  },
  {
    id: 'soc-mum-indie-cluster',
    cityId: 'mum',
    city: 'Mumbai',
    cityName: 'Mumbai',
    name: 'Independent Home (Bandra–Worli Route)',
    area: 'Andheri & Worli',
    pincode: '400018',
    weeklyCollectionDay: 'Saturday',
    collectionDay: 'Saturday',
    slots: STANDARD_SOCIETY_SLOTS,
    isClusterRoute: true,
    monthlySocietyFeeInr: 0,
    sponsorshipPartner: 'Your brand here',
    participatingHomesCount: 74,
  },

  // Delhi NCR
  {
    id: 'soc-del-gulmohar',
    cityId: 'del',
    city: 'Delhi NCR',
    cityName: 'Delhi NCR',
    name: 'Gulmohar Enclave RWA',
    area: 'Hauz Khas',
    pincode: '110016',
    weeklyCollectionDay: 'Wednesday',
    collectionDay: 'Wednesday',
    slots: STANDARD_SOCIETY_SLOTS,
    monthlySocietyFeeInr: 3000,
    sponsorshipPartner: 'Clean Air Delhi RWA Forum',
    participatingHomesCount: 165,
  },
  {
    id: 'soc-del-dlf-phase4',
    cityId: 'del',
    city: 'Delhi NCR',
    cityName: 'Delhi NCR',
    name: 'DLF Phase IV Regency RWA',
    area: 'Gurugram',
    pincode: '122009',
    weeklyCollectionDay: 'Saturday',
    collectionDay: 'Saturday',
    slots: STANDARD_SOCIETY_SLOTS,
    monthlySocietyFeeInr: 4000,
    sponsorshipPartner: 'Gurugram Clean Tech Alliance',
    participatingHomesCount: 240,
  },

  // Hyderabad
  {
    id: 'soc-hyd-rainbow-greens',
    cityId: 'hyd',
    city: 'Hyderabad',
    cityName: 'Hyderabad',
    name: 'Rainbow Greens Residents Society',
    area: 'Jubilee Hills',
    pincode: '500033',
    weeklyCollectionDay: 'Tuesday',
    collectionDay: 'Tuesday',
    slots: STANDARD_SOCIETY_SLOTS,
    monthlySocietyFeeInr: 2500,
    sponsorshipPartner: 'Telangana Zero Waste Foundation',
    participatingHomesCount: 118,
  },
  {
    id: 'soc-hyd-myhome-bhooja',
    cityId: 'hyd',
    city: 'Hyderabad',
    cityName: 'Hyderabad',
    name: 'My Home Bhooja RWA',
    area: 'Madhapur / Hi-Tech City',
    pincode: '500081',
    weeklyCollectionDay: 'Friday',
    collectionDay: 'Friday',
    slots: STANDARD_SOCIETY_SLOTS,
    monthlySocietyFeeInr: 6000,
    sponsorshipPartner: 'Cyberabad Green IT Park',
    participatingHomesCount: 520,
  },

  // Chennai
  {
    id: 'soc-chn-green-crest',
    cityId: 'chn',
    city: 'Chennai',
    cityName: 'Chennai',
    name: 'Green Crest Apartment Owners Assn',
    area: 'Anna Nagar',
    pincode: '600040',
    weeklyCollectionDay: 'Thursday',
    collectionDay: 'Thursday',
    slots: STANDARD_SOCIETY_SLOTS,
    monthlySocietyFeeInr: 2500,
    sponsorshipPartner: 'Chennai Circular Economy Circle',
    participatingHomesCount: 130,
  },

  // Pune
  {
    id: 'soc-pun-marvel-cerise',
    cityId: 'pun',
    city: 'Pune',
    cityName: 'Pune',
    name: 'Marvel Cerise CHS',
    area: 'Kalyani Nagar',
    pincode: '411006',
    weeklyCollectionDay: 'Wednesday',
    collectionDay: 'Wednesday',
    slots: STANDARD_SOCIETY_SLOTS,
    monthlySocietyFeeInr: 2800,
    sponsorshipPartner: 'Pune Smart City RWA League',
    participatingHomesCount: 155,
  },

  // Kolkata
  {
    id: 'soc-kol-urbana-heritage',
    cityId: 'kol',
    city: 'Kolkata',
    cityName: 'Kolkata',
    name: 'Urbana Heritage Residents Assn',
    area: 'New Town Action Area 1',
    pincode: '700156',
    weeklyCollectionDay: 'Friday',
    collectionDay: 'Friday',
    slots: STANDARD_SOCIETY_SLOTS,
    monthlySocietyFeeInr: 3200,
    sponsorshipPartner: 'New Town Eco Park Green Mission',
    participatingHomesCount: 180,
  },

  // Ahmedabad
  {
    id: 'soc-ahm-shivalik-parkview',
    cityId: 'ahm',
    city: 'Ahmedabad',
    cityName: 'Ahmedabad',
    name: 'Shivalik Parkview RWA',
    area: 'Bodakdev',
    pincode: '380054',
    weeklyCollectionDay: 'Tuesday',
    collectionDay: 'Tuesday',
    slots: STANDARD_SOCIETY_SLOTS,
    monthlySocietyFeeInr: 2500,
    sponsorshipPartner: 'Gujarat Green Mandi Circle',
    participatingHomesCount: 125,
  },
];

const WEEKDAY_INDEX: Record<WeekdayName, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

export function isValidWeekdayName(value: unknown): value is WeekdayName {
  return typeof value === 'string' && value in WEEKDAY_INDEX;
}

/**
 * Filters a live or fallback society list by city name, falling back gracefully
 * if a city does not yet have a dedicated society record.
 */
export function filterSocietiesForCity(
  societies: SocietySchedule[],
  cityName: string
): SocietySchedule[] {
  const source = societies.length > 0 ? societies : SOCIETY_SCHEDULES;
  const normalized = cityName.trim().toLowerCase();
  const matched = source.filter(
    (s) => (s.city || s.cityName || '').trim().toLowerCase() === normalized
  );
  return matched.length > 0 ? matched : source.slice(0, 4);
}

/**
 * Returns societies matching a city name from the offline seed list.
 */
export function getSocietiesForCity(cityName: string): SocietySchedule[] {
  return filterSocietiesForCity(SOCIETY_SCHEDULES, cityName);
}

/**
 * Finds the next calendar occurrence for a society's weekly collection day.
 */
export function getNextCollectionDateInfo(
  collectionDay: WeekdayName,
  referenceDate = new Date()
): { dayName: WeekdayName; formattedDate: string; pickupDateLabel: string; daysAway: number } {
  const safeDay: WeekdayName = isValidWeekdayName(collectionDay) ? collectionDay : 'Tuesday';
  const targetDow = WEEKDAY_INDEX[safeDay];
  const currentDow = referenceDate.getDay();
  let daysAway = (targetDow - currentDow + 7) % 7;

  // After 4:00 PM on the collection day itself, roll to next week's building slot.
  if (daysAway === 0 && referenceDate.getHours() >= 16) {
    daysAway = 7;
  }

  const nextDate = new Date(referenceDate);
  nextDate.setDate(referenceDate.getDate() + daysAway);

  const formattedDate = nextDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });

  const pickupDateLabel =
    daysAway === 0
      ? `${safeDay} (Today, ${formattedDate})`
      : `${safeDay}, ${formattedDate}`;

  return {
    dayName: safeDay,
    formattedDate,
    pickupDateLabel,
    daysAway,
  };
}

/**
 * Returns the next N weekly occurrences of a society's fixed collection day
 * (used when rescheduling so residents stay inside their building's weekly route).
 */
export function getUpcomingCollectionDates(
  collectionDay: WeekdayName,
  count = 3,
  referenceDate = new Date()
): string[] {
  const first = getNextCollectionDateInfo(collectionDay, referenceDate);
  const results: string[] = [first.pickupDateLabel];

  for (let i = 1; i < count; i++) {
    const d = new Date(referenceDate);
    d.setDate(referenceDate.getDate() + first.daysAway + i * 7);
    const formatted = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    results.push(`${first.dayName}, ${formatted}`);
  }
  return results;
}

/**
 * Computes net household payout and pickup fee given gross scrap value.
 */
export function computePickupFeeBreakdown(
  grossScrapValueInr: number,
  feeAccepted: boolean,
  hasSubscription = false
): {
  isBelowMinimum: boolean;
  shortfallInr: number;
  pickupFeeInr: number;
  netPayoutInr: number;
} {
  const roundedGross = Math.round(grossScrapValueInr);
  const isBelowMinimum = roundedGross > 0 && roundedGross < ECONOMICS_CONFIG.minPickupValueInr;
  const shortfallInr = isBelowMinimum
    ? Math.max(0, ECONOMICS_CONFIG.minPickupValueInr - roundedGross)
    : 0;

  // Subscribers never pay a small-pickup fee
  const pickupFeeInr =
    isBelowMinimum && feeAccepted && !hasSubscription ? ECONOMICS_CONFIG.smallPickupFeeInr : 0;
  const netPayoutInr = Math.max(0, roundedGross - pickupFeeInr);

  return {
    isBelowMinimum: isBelowMinimum && !hasSubscription,
    shortfallInr,
    pickupFeeInr,
    netPayoutInr,
  };
}

/**
 * Calculates configurable partner compensation either by weight (per_kg) or
 * by completed stops (per_stop).
 */
export function calculatePartnerPay(
  totalWeightKg: number,
  stopCount = 1,
  model: PartnerPayModel = ECONOMICS_CONFIG.defaultPartnerPayModel
): number {
  const safeStops = Math.max(1, stopCount);
  const safeWeight = Math.max(0, totalWeightKg);

  if (model === 'per_stop') {
    return Math.round(safeStops * ECONOMICS_CONFIG.partnerRatePerStopInr);
  }

  const weightPay = safeWeight * ECONOMICS_CONFIG.partnerRatePerKgInr;
  const minimumGuarantee = safeStops * ECONOMICS_CONFIG.partnerMinGuaranteePerStopInr;
  return Number(Math.max(weightPay, minimumGuarantee).toFixed(2));
}

export interface PickupMarginResult {
  grossHouseholdPayoutInr: number;
  grossWholesaleRevenueInr: number;
  grossMarginInr: number;
  grossMarginPct: number;
  estimatedPartnerCostInr: number;
  netContributionProfitInr: number;
}

/**
 * Computes ReScrap's buy-sell spread and profit margin on every pickup.
 * Household Rate = what we pay the resident
 * Wholesale Rate = what our centralized recycling hub receives at wholesale mandi
 */
export function calculatePickupMargin(
  items: {
    itemId?: string;
    category: ScrapCategory;
    estimatedWeightKg: number;
    ratePerKg: number;
  }[],
  partnerPayModel: PartnerPayModel = ECONOMICS_CONFIG.defaultPartnerPayModel,
  pickupFeeInr = 0
): PickupMarginResult {
  let grossHouseholdPayout = 0;
  let grossWholesaleRevenue = 0;
  let totalWeight = 0;

  items.forEach((item) => {
    const weight = Math.max(0, item.estimatedWeightKg);
    const categoryRates = ECONOMICS_CONFIG.categoryRatesInr[item.category];
    // Fall back to configured category household rate if caller omits an explicit item rate
    const effectiveHouseholdRate =
      item.ratePerKg > 0 ? item.ratePerKg : categoryRates?.householdRatePerKg || 15.0;
    const householdSubtotal = weight * effectiveHouseholdRate;
    grossHouseholdPayout += householdSubtotal;
    totalWeight += weight;

    // Resolution order: specific item wholesale rate -> category spread ratio -> category multiplier
    const specificRate = item.itemId
      ? ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg[item.itemId]
      : undefined;
    const categoryRatio =
      categoryRates && categoryRates.householdRatePerKg > 0
        ? categoryRates.wholesaleRatePerKg / categoryRates.householdRatePerKg
        : ECONOMICS_CONFIG.wholesaleSpreadMultiplierByCategory[item.category] || 1.25;
    const wholesaleRate = specificRate ?? effectiveHouseholdRate * categoryRatio;

    grossWholesaleRevenue += weight * wholesaleRate;
  });

  const partnerPay = calculatePartnerPay(totalWeight, 1, partnerPayModel);
  // Net payout to resident after any small-pickup convenience fee
  const netHouseholdPaid = Math.max(0, grossHouseholdPayout - pickupFeeInr);
  // Gross buy-sell spread margin earned by ReScrap before van/partner logistics
  const grossMarginInr = Math.max(0, grossWholesaleRevenue - netHouseholdPaid);
  const grossMarginPct =
    grossWholesaleRevenue > 0
      ? Number(((grossMarginInr / grossWholesaleRevenue) * 100).toFixed(1))
      : 0;
  // Net unit contribution after partner payout and EV stop overhead
  const netContributionProfitInr = Number(
    (grossMarginInr - partnerPay - ECONOMICS_CONFIG.baseLogisticsCostPerStopInr).toFixed(1)
  );

  return {
    grossHouseholdPayoutInr: Math.round(grossHouseholdPayout),
    grossWholesaleRevenueInr: Math.round(grossWholesaleRevenue),
    grossMarginInr: Math.round(grossMarginInr),
    grossMarginPct,
    estimatedPartnerCostInr: Math.round(partnerPay),
    netContributionProfitInr: Math.round(netContributionProfitInr),
  };
}

export const ALL_SOCIETIES_MASTER = SOCIETY_SCHEDULES;

