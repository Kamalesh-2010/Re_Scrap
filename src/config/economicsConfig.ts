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
  // ── Phase 1: Cut Pickup Cost & Guarantee Profitability ─────────────────────
  /** Hard floor (INR) below which doorstep pickup cannot be booked. */
  hardMinBookingValueInr: 100,

  /** Minimum scrap value (INR) required for a free doorstep pickup (non-subscribers). */
  minPickupValueInr: 500,

  /** Lower free-pickup threshold (INR) for active Priority / Gold subscribers. */
  subscriberMinFreePickupValueInr: 350,

  /** Convenience fee (INR) charged on ₹100–₹499 non-subscriber orders. */
  smallPickupFeeInr: 50,

  /** Discounted small-order pickup fee (INR) charged on ₹100–₹349 subscriber orders (₹20 off). */
  subscriberSmallPickupFeeInr: 30,

  /** Default partner compensation mode used across dispatch & booking estimates. */
  defaultPartnerPayModel: 'per_kg' as PartnerPayModel,

  /** Variable payout when partnerPayModel === 'per_kg' (INR per kg weighed). */
  partnerRatePerKgInr: 2.5,

  /** Fixed payout per completed stop when partnerPayModel === 'per_stop' (INR). */
  partnerRatePerStopInr: 45,

  /** Minimum floor guaranteed per stop in per_kg mode to protect partner earnings. */
  partnerMinGuaranteePerStopInr: 25,

  // ── Route Clustering & Variable Costs ──────────────────────────────────────
  /** Total EV van operational cost per clustered route (charging, maintenance, insurance). */
  baseLogisticsCostPerRouteInr: 220,

  /** Default clustered stops completed per EV route (logistics/stop = baseLogisticsCostPerRouteInr / stopsOnRoute). */
  defaultStopsPerRoute: 20,

  /** Share of benchmark mandi wholesale rate actually realized under direct mill/recycler contracts (0.80–1.00). */
  mandiRealisationFactor: 0.98,

  /** Hub-to-mandi bulk transport cost per kg collected (INR/kg). */
  transportToMandiPerKgInr: 0.4,

  /** Moisture, sorting, and scale variance loss percentage applied to realized wholesale revenue. */
  weighingLossPct: 2,

  /** Cloud hosting, Firestore, and Gemini AI cost amortized per booking (INR). */
  hostingAndAiCostPerBookingInr: 3,

  /** Marketing & onboarding Customer Acquisition Cost charged once per new user (INR). */
  customerAcquisitionCostInr: 120,

  /** Monthly fixed overhead covering ops staff, hub storage rent, and tools (INR/month). */
  monthlyFixedOverheadInr: 30000,

  /** Automated daily mandi-sync & minimum-profit guardrail settings. */
  autoProfitGuard: {
    enabled: true,
    /** Minimum guaranteed net profit per kg after partner pay & mandi transport (INR/kg). */
    minProfitPerKgInr: 1.5,
    /** Minimum target net operating profit per regular pickup (INR). */
    minProfitPerPickupInr: 20,
    /** Daily automated mandi rate refresh hour in IST (0–23). */
    dailyRefreshHourIst: 7,
    /** Floor resident buy rates down to this step (INR) so rounding never erodes margin. */
    roundingStepInr: 0.5,
  },

  // ── Phase 2: Raise Revenue Per Pickup (Buy-Sell Spreads & Subscriptions) ────
  /**
   * Wholesale market sell multiplier over household scrap rates (derived fallback
   * when an item is not listed in benchmarkWholesaleRatesPerKg).
   */
  wholesaleSpreadMultiplierByCategory: {
    paper: 1.26,
    cardboard: 1.28,
    plastic: 1.33,
    metal: 1.25,
    ewaste: 1.38,
    glass: 1.45,
    all: 1.26,
  } as Record<ScrapCategory, number>,

  /**
   * Benchmark mandi wholesale rates per kg (INR/kg) — verify with local mandi quotes or daily sync.
   * Effective realized revenue multiplies these by mandiRealisationFactor and (1 - weighingLossPct/100).
   */
  benchmarkWholesaleRatesPerKg: {
    'paper-newspaper': 19.5, // Resident ₹13.5 -> Benchmark Mandi ₹19.5
    'paper-books': 21.0, // Resident ₹14.5 -> Benchmark Mandi ₹21.0
    'paper-magazines': 12.5, // Resident ₹8.0 -> Benchmark Mandi ₹12.5
    'cardboard-carton': 15.0, // Resident ₹10.0 -> Benchmark Mandi ₹15.0
    'cardboard-heavy': 16.5, // Resident ₹11.0 -> Benchmark Mandi ₹16.5
    'plastic-pet': 24.0, // Resident ₹17.5 -> Benchmark Mandi ₹24.0
    'plastic-hard': 22.5, // Resident ₹16.5 -> Benchmark Mandi ₹22.5
    'plastic-soft': 12.0, // Resident ₹7.5 -> Benchmark Mandi ₹12.0
    'metal-copper': 660.0, // Resident ₹520.0 -> Benchmark Mandi ₹660.0
    'metal-brass': 420.0, // Resident ₹360.0 -> Benchmark Mandi ₹420.0
    'metal-aluminum': 150.0, // Resident ₹125.0 -> Benchmark Mandi ₹150.0
    'metal-iron': 40.0, // Resident ₹29.0 -> Benchmark Mandi ₹40.0
    'ewaste-laptop': 200.0, // Resident ₹145.0 -> Benchmark Refurb/Mandi ₹200.0
    'ewaste-mobile': 320.0, // Resident ₹240.0 -> Benchmark Refurb/Mandi ₹320.0
    'ewaste-battery': 128.0, // Resident ₹98.0 -> Benchmark Smelter ₹128.0
    'ewaste-appliances': 58.0, // Resident ₹42.0 -> Benchmark Recycler ₹58.0
    'clothes-textile': 12.5, // Resident ₹7.5 -> Benchmark Shredder ₹12.5
    'glass-bottles': 6.0, // Resident ₹2.0 -> Benchmark Bottler ₹6.0
  } as Record<string, number>,

  /** Priority household membership tiers (INR / month). */
  subscriptionPlansInr: {
    basicPriority: 149,
    familyZeroWaste: 299,
  },

  /** Daily Gemini Vision/Voice call cap per signed-in resident to control cloud AI expense. */
  maxAiCallsPerUserPerDay: 12,

  // ── Phase 3: Profit Tracking & B2B Revenue (RWA Sponsorships & Units) ──────
  /** Default monthly RWA / Society stewardship fee or brand sponsorship (unverified projection, INR). */
  defaultSocietyMonthlyFeeInr: 2500,
} as const;

export interface SurveyBasketItem {
  itemId: string;
  kg: number;
}

export interface SurveyBasket {
  label: string;
  items: SurveyBasketItem[];
}

/**
 * Configurable survey-based household baskets used to build realistic demo bookings.
 * Replace these placeholder weights with real resident survey numbers.
 */
export const SURVEY_BASKETS: SurveyBasket[] = [
  {
    label: 'Typical household',
    items: [
      { itemId: 'paper-newspaper', kg: 6 },
      { itemId: 'cardboard-carton', kg: 2 },
      { itemId: 'plastic-pet', kg: 1 },
    ],
  },
  {
    label: 'Large household',
    items: [
      { itemId: 'paper-newspaper', kg: 10 },
      { itemId: 'plastic-pet', kg: 2 },
      { itemId: 'metal-iron', kg: 3 },
      { itemId: 'metal-aluminum', kg: 1 },
    ],
  },
];

/**
 * Standard basket archetypes plotted in the Admin "Profit by basket type" chart.
 */
export const COMPARISON_BASKETS: SurveyBasket[] = [
  {
    label: 'Paper-only',
    items: [{ itemId: 'paper-newspaper', kg: 10 }],
  },
  {
    label: 'Typical mixed',
    items: SURVEY_BASKETS[0].items,
  },
  {
    label: 'Rich mixed',
    items: [
      { itemId: 'paper-books', kg: 4 },
      { itemId: 'metal-aluminum', kg: 2 },
      { itemId: 'metal-brass', kg: 2 },
      { itemId: 'ewaste-appliances', kg: 2 },
    ],
  },
  {
    label: 'Paper + copper',
    items: [
      { itemId: 'paper-newspaper', kg: 10 },
      { itemId: 'metal-copper', kg: 2 },
    ],
  },
  {
    label: 'Books + laptop',
    items: [
      { itemId: 'paper-books', kg: 6 },
      { itemId: 'ewaste-laptop', kg: 3 },
    ],
  },
];

/**
 * Item IDs displayed in the Admin "Break-even basket" table.
 */
export const BREAK_EVEN_CATEGORY_IDS = [
  'paper-newspaper',
  'paper-books',
  'cardboard-carton',
  'plastic-pet',
  'metal-aluminum',
  'metal-iron',
  'metal-copper',
  'metal-brass',
  'ewaste-laptop',
  'ewaste-appliances',
] as const;

/**
 * High-value scrap items promoted in the "Anything else?" upsell prompt and booking summary.
 * Ordered to highlight copper, brass, e-waste, and old books/office paper first.
 */
export const HIGH_VALUE_UPSELL_ITEMS: HighValueUpsellItem[] = [
  {
    id: 'metal-copper',
    name: 'Copper Wire & AC Pipes (Taamba)',
    localName: 'Motor winding, Copper piping',
    category: 'metal',
    ratePerKg: 520.0,
    wholesaleRatePerKg: ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg['metal-copper'],
    defaultWeightKg: 2.0,
    iconName: 'Zap',
    tag: 'Highest Payout',
    marginPct: 26.9,
    reason: 'Highest per-kg cash payout for household wires & AC pipes',
  },
  {
    id: 'metal-brass',
    name: 'Brass Utensils & Lamps (Pital)',
    localName: 'Puja vessels, antique hardware',
    category: 'metal',
    ratePerKg: 360.0,
    wholesaleRatePerKg: ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg['metal-brass'],
    defaultWeightKg: 3.0,
    iconName: 'Flame',
    tag: 'Precious Metal',
    marginPct: 16.7,
    reason: 'Instant UPI payout on old kitchen brassware & fixtures',
  },
  {
    id: 'ewaste-laptop',
    name: 'Old Laptops & Desktop Towers',
    localName: 'Dead computers, CPUs, monitors',
    category: 'ewaste',
    ratePerKg: 145.0,
    wholesaleRatePerKg: ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg['ewaste-laptop'],
    defaultWeightKg: 4.0,
    iconName: 'Laptop',
    tag: 'E-Waste',
    marginPct: 37.9,
    reason: 'Certified data-wiping & responsible rare-metal recovery',
  },
  {
    id: 'ewaste-appliances',
    name: 'Small Broken Appliances (Mixers/Irons)',
    localName: 'Mixer grinders, toasters, kettles',
    category: 'ewaste',
    ratePerKg: 42.0,
    wholesaleRatePerKg: ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg['ewaste-appliances'],
    defaultWeightKg: 5.0,
    iconName: 'Tv',
    tag: 'E-Waste & Appliances',
    marginPct: 38.1,
    reason: 'Clears broken kitchen appliances for quick extra cash',
  },
  {
    id: 'paper-books',
    name: 'Old School Books & Office Paper',
    localName: 'Textbooks, notebooks, study guides',
    category: 'paper',
    ratePerKg: 14.5,
    wholesaleRatePerKg: ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg['paper-books'],
    defaultWeightKg: 8.0,
    iconName: 'BookOpen',
    tag: 'Books & Paper',
    marginPct: 44.8,
    reason: 'Heavy stacks help you reach free doorstep pickup fast',
  },
  {
    id: 'clothes-textile',
    name: 'Old Cotton Clothes & Bed Linen',
    localName: 'Unwearable fabrics for upcycling',
    category: 'all',
    ratePerKg: 7.5,
    wholesaleRatePerKg: ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg['clothes-textile'],
    defaultWeightKg: 6.0,
    iconName: 'Shirt',
    tag: 'Circular Textiles',
    marginPct: 66.7,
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
      `Lower ₹${ECONOMICS_CONFIG.subscriberMinFreePickupValueInr} free-pickup threshold + ₹${ECONOMICS_CONFIG.smallPickupFeeInr - ECONOMICS_CONFIG.subscriberSmallPickupFeeInr} off small-order pickup fees (₹${ECONOMICS_CONFIG.subscriberSmallPickupFeeInr} instead of ₹${ECONOMICS_CONFIG.smallPickupFeeInr})`,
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
      'Everything in Priority Green, plus guaranteed same-day EV van dispatch on request',
      `Lower ₹${ECONOMICS_CONFIG.subscriberMinFreePickupValueInr} free-pickup threshold + ₹${ECONOMICS_CONFIG.smallPickupFeeInr - ECONOMICS_CONFIG.subscriberSmallPickupFeeInr} off small-order pickup fees`,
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

export interface SafeResidentRateOptions {
  mandiRealisationFactor?: number;
  weighingLossPct?: number;
  partnerRatePerKgInr?: number;
  transportToMandiPerKgInr?: number;
  minProfitPerKgInr?: number;
  roundingStepInr?: number;
}

/**
 * Pure helper that derives a guaranteed-profitable resident buy rate (INR/kg)
 * from today's wholesale mandi rate, floored down to the nearest roundingStepInr (₹0.50).
 */
export function computeSafeResidentRateFromMandi(
  mandiRatePerKg: number,
  options?: SafeResidentRateOptions
): number {
  const safeMandi = Math.max(0, Number(mandiRatePerKg) || 0);
  const mandiRealisationFactor =
    typeof options?.mandiRealisationFactor === 'number' &&
    Number.isFinite(options.mandiRealisationFactor)
      ? options.mandiRealisationFactor
      : ECONOMICS_CONFIG.mandiRealisationFactor;
  const weighingLossPct =
    typeof options?.weighingLossPct === 'number' && Number.isFinite(options.weighingLossPct)
      ? options.weighingLossPct
      : ECONOMICS_CONFIG.weighingLossPct;
  const partnerRatePerKgInr =
    typeof options?.partnerRatePerKgInr === 'number' &&
    Number.isFinite(options.partnerRatePerKgInr)
      ? options.partnerRatePerKgInr
      : ECONOMICS_CONFIG.partnerRatePerKgInr;
  const transportToMandiPerKgInr =
    typeof options?.transportToMandiPerKgInr === 'number' &&
    Number.isFinite(options.transportToMandiPerKgInr)
      ? options.transportToMandiPerKgInr
      : ECONOMICS_CONFIG.transportToMandiPerKgInr;
  const minProfitPerKgInr =
    typeof options?.minProfitPerKgInr === 'number' && Number.isFinite(options.minProfitPerKgInr)
      ? options.minProfitPerKgInr
      : ECONOMICS_CONFIG.autoProfitGuard.minProfitPerKgInr;
  const roundingStepInr =
    typeof options?.roundingStepInr === 'number' &&
    Number.isFinite(options.roundingStepInr) &&
    options.roundingStepInr > 0
      ? options.roundingStepInr
      : ECONOMICS_CONFIG.autoProfitGuard.roundingStepInr;

  const netRealizedMandi = safeMandi * mandiRealisationFactor * (1 - weighingLossPct / 100);
  const variablePerKgCost = partnerRatePerKgInr + transportToMandiPerKgInr;
  const rawMaxResidentRate = netRealizedMandi - variablePerKgCost - minProfitPerKgInr;
  const floored = Math.floor(rawMaxResidentRate / roundingStepInr) * roundingStepInr;
  return Number(Math.max(1.0, floored).toFixed(2));
}

/**
 * Computes the minimum small-pickup fee (INR) required to preserve target profit per pickup
 * given route clustering density and per-stop fixed costs.
 */
export function computeSafeSmallPickupFee(
  stopsOnRoute: number = ECONOMICS_CONFIG.defaultStopsPerRoute,
  minProfitPerPickupInr: number = ECONOMICS_CONFIG.autoProfitGuard.minProfitPerPickupInr
): number {
  const safeStops = Math.max(1, Number(stopsOnRoute) || ECONOMICS_CONFIG.defaultStopsPerRoute);
  const safeTargetProfit = Math.max(0, Number(minProfitPerPickupInr) || 0);
  const rawFee =
    ECONOMICS_CONFIG.baseLogisticsCostPerRouteInr / safeStops +
    ECONOMICS_CONFIG.hostingAndAiCostPerBookingInr +
    ECONOMICS_CONFIG.partnerMinGuaranteePerStopInr +
    safeTargetProfit -
    10;
  return Math.max(50, Math.ceil(rawFee));
}

/**
 * Computes net household payout, hard booking floor, and pickup fee given gross scrap value.
 * Preserves backward-compatible fields while adding hard-minimum and subscriber-tier guardrails.
 */
export function computePickupFeeBreakdown(
  grossScrapValueInr: number,
  feeAccepted: boolean,
  hasSubscription = false
): {
  isBelowHardMinimum: boolean;
  hardMinShortfallInr: number;
  isBelowMinimum: boolean;
  shortfallInr: number;
  effectiveFreeThresholdInr: number;
  applicableSmallPickupFeeInr: number;
  pickupFeeInr: number;
  netPayoutInr: number;
} {
  const roundedGross = Math.round(grossScrapValueInr);
  const isBelowHardMinimum =
    roundedGross > 0 && roundedGross < ECONOMICS_CONFIG.hardMinBookingValueInr;
  const hardMinShortfallInr = isBelowHardMinimum
    ? Math.max(0, ECONOMICS_CONFIG.hardMinBookingValueInr - roundedGross)
    : 0;

  const effectiveFreeThresholdInr = hasSubscription
    ? ECONOMICS_CONFIG.subscriberMinFreePickupValueInr
    : ECONOMICS_CONFIG.minPickupValueInr;
  const applicableSmallPickupFeeInr = hasSubscription
    ? ECONOMICS_CONFIG.subscriberSmallPickupFeeInr
    : ECONOMICS_CONFIG.smallPickupFeeInr;

  const isBelowMinimum = roundedGross > 0 && roundedGross < effectiveFreeThresholdInr;
  const shortfallInr = isBelowMinimum
    ? Math.max(0, effectiveFreeThresholdInr - roundedGross)
    : 0;

  const pickupFeeInr =
    !isBelowHardMinimum && isBelowMinimum && feeAccepted ? applicableSmallPickupFeeInr : 0;
  const netPayoutInr = Math.max(0, roundedGross - pickupFeeInr);

  return {
    isBelowHardMinimum,
    hardMinShortfallInr,
    isBelowMinimum,
    shortfallInr,
    effectiveFreeThresholdInr,
    applicableSmallPickupFeeInr,
    pickupFeeInr,
    netPayoutInr,
  };
}

/**
 * Computes EV route logistics cost allocated per pickup stop based on route clustering density.
 */
export function getLogisticsCostPerStop(
  stopsOnRoute: number = ECONOMICS_CONFIG.defaultStopsPerRoute
): number {
  const safeStopsOnRoute = Math.max(1, stopsOnRoute);
  return Number((ECONOMICS_CONFIG.baseLogisticsCostPerRouteInr / safeStopsOnRoute).toFixed(2));
}

/**
 * Calculates configurable partner compensation either by weight (per_kg) or
 * by completed stops (per_stop).
 * Accepts optional stopsOnRoute (default 10) for route-clustering parity; partner pay rules stay unchanged.
 */
export function calculatePartnerPay(
  totalWeightKg: number,
  stopCount = 1,
  model: PartnerPayModel = ECONOMICS_CONFIG.defaultPartnerPayModel,
  _stopsOnRoute: number = ECONOMICS_CONFIG.defaultStopsPerRoute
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

export interface MandiRateSource {
  title: string;
  uri: string;
}

export interface MandiRateRecord {
  id: string;
  city: string;
  effectiveDate: string;
  wholesaleRates: Record<string, number>;
  householdRates: Record<string, number>;
  sourceMode: 'manual' | 'gemini_verified' | 'hybrid';
  verificationSummary?: string;
  sources?: MandiRateSource[];
  updatedByEmail?: string;
  updatedAt: string;
}

export interface PickupMarginResult {
  grossHouseholdPayoutInr: number;
  benchmarkWholesaleRevenueInr: number;
  /** Net realized wholesale revenue after mandiRealisationFactor and weighingLossPct. */
  grossWholesaleRevenueInr: number;
  weighingLossInr: number;
  grossMarginInr: number;
  grossMarginPct: number;
  estimatedPartnerCostInr: number;
  logisticsCostInr: number;
  transportToMandiCostInr: number;
  hostingAndAiCostInr: number;
  cacCostInr: number;
  totalVariableCostInr: number;
  netContributionProfitInr: number;
  stopsOnRoute: number;
  mandiRealisationFactor: number;
}

/**
 * Computes ReScrap's realistic buy-sell spread and net unit profit on every pickup:
 * - Applies mandiRealisationFactor to every benchmark wholesale rate (or daily live override)
 * - Deducts weighingLossPct from realized wholesale revenue
 * - Applies route-clustered logistics (baseLogisticsCostPerRouteInr / stopsOnRoute),
 *   partner pay, transportToMandiPerKgInr, hostingAndAiCostPerBookingInr,
 *   and optional one-time customerAcquisitionCostInr (for new users).
 */
export function calculatePickupMargin(
  items: {
    itemId?: string;
    category: ScrapCategory;
    estimatedWeightKg: number;
    ratePerKg: number;
  }[],
  partnerPayModel: PartnerPayModel = ECONOMICS_CONFIG.defaultPartnerPayModel,
  pickupFeeInr = 0,
  stopsOnRoute: number = ECONOMICS_CONFIG.defaultStopsPerRoute,
  options?: {
    mandiRealisationFactor?: number;
    isNewUser?: boolean;
    wholesaleRateOverrides?: Record<string, number>;
  }
): PickupMarginResult {
  const safeStopsOnRoute = Math.max(1, stopsOnRoute);
  const effectiveMandiRealisation =
    typeof options?.mandiRealisationFactor === 'number' &&
    Number.isFinite(options.mandiRealisationFactor)
      ? Math.max(0.5, Math.min(1.2, options.mandiRealisationFactor))
      : ECONOMICS_CONFIG.mandiRealisationFactor;

  let grossHouseholdPayout = 0;
  let benchmarkWholesaleRevenue = 0;
  let totalWeight = 0;

  items.forEach((item) => {
    const weight = Math.max(0, item.estimatedWeightKg);
    const effectiveHouseholdRate = item.ratePerKg > 0 ? item.ratePerKg : 15.0;
    grossHouseholdPayout += weight * effectiveHouseholdRate;
    totalWeight += weight;

    const liveOverrideRate =
      item.itemId &&
      options?.wholesaleRateOverrides &&
      typeof options.wholesaleRateOverrides[item.itemId] === 'number' &&
      options.wholesaleRateOverrides[item.itemId] > 0
        ? options.wholesaleRateOverrides[item.itemId]
        : undefined;
    const specificBenchmarkRate =
      liveOverrideRate ??
      (item.itemId ? ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg[item.itemId] : undefined);
    const fallbackMult = ECONOMICS_CONFIG.wholesaleSpreadMultiplierByCategory[item.category] || 1.26;
    const benchmarkRate = specificBenchmarkRate ?? effectiveHouseholdRate * fallbackMult;

    benchmarkWholesaleRevenue += weight * benchmarkRate;
  });

  // Realistic mandi pricing + weighing loss
  const realizedBeforeWeighingLoss = benchmarkWholesaleRevenue * effectiveMandiRealisation;
  const weighingLossInr = realizedBeforeWeighingLoss * (ECONOMICS_CONFIG.weighingLossPct / 100);
  const netRealizedWholesaleRevenue = Math.max(0, realizedBeforeWeighingLoss - weighingLossInr);

  // Net payout to resident after any small-pickup convenience fee
  const netHouseholdPaid = Math.max(0, grossHouseholdPayout - Math.max(0, pickupFeeInr));
  // Signed buy-sell spread so losses are never masked
  const grossMarginInr = netRealizedWholesaleRevenue - netHouseholdPaid;
  const grossMarginPct =
    netRealizedWholesaleRevenue > 0
      ? Number(((grossMarginInr / netRealizedWholesaleRevenue) * 100).toFixed(1))
      : 0;

  // Per-booking variable operating costs
  const partnerPay = calculatePartnerPay(totalWeight, 1, partnerPayModel, safeStopsOnRoute);
  const logisticsCostInr = getLogisticsCostPerStop(safeStopsOnRoute);
  const transportToMandiCostInr = totalWeight * ECONOMICS_CONFIG.transportToMandiPerKgInr;
  const hostingAndAiCostInr = ECONOMICS_CONFIG.hostingAndAiCostPerBookingInr;
  const cacCostInr = options?.isNewUser ? ECONOMICS_CONFIG.customerAcquisitionCostInr : 0;

  const totalVariableCostInr =
    partnerPay + logisticsCostInr + transportToMandiCostInr + hostingAndAiCostInr + cacCostInr;

  const netContributionProfitInr = Number((grossMarginInr - totalVariableCostInr).toFixed(1));

  return {
    grossHouseholdPayoutInr: Math.round(grossHouseholdPayout),
    benchmarkWholesaleRevenueInr: Math.round(benchmarkWholesaleRevenue),
    grossWholesaleRevenueInr: Math.round(netRealizedWholesaleRevenue),
    weighingLossInr: Number(weighingLossInr.toFixed(1)),
    grossMarginInr: Math.round(grossMarginInr),
    grossMarginPct,
    estimatedPartnerCostInr: Number(partnerPay.toFixed(1)),
    logisticsCostInr,
    transportToMandiCostInr: Number(transportToMandiCostInr.toFixed(1)),
    hostingAndAiCostInr,
    cacCostInr,
    totalVariableCostInr: Number(totalVariableCostInr.toFixed(1)),
    netContributionProfitInr: Math.round(netContributionProfitInr),
    stopsOnRoute: safeStopsOnRoute,
    mandiRealisationFactor: effectiveMandiRealisation,
  };
}

export interface BreakEvenItemResult {
  itemId: string;
  householdRatePerKg: number;
  benchmarkMandiRatePerKg: number;
  netRealizedMandiRatePerKg: number;
  netSpreadPerKgBeforePartner: number;
  breakEvenKg: number | null;
}

/**
 * Computes exact kg needed of a single scrap item to cover per-pickup variable costs
 * (partner pay + route-clustered logistics + mandi transport + hosting/AI + weighing loss)
 * without relying on a small-pickup fee. Returns breakEvenKg: null if unreachable.
 */
export function calculateBreakEvenKgForItem(
  itemId: string,
  householdRatePerKg: number,
  category: ScrapCategory,
  partnerPayModel: PartnerPayModel = ECONOMICS_CONFIG.defaultPartnerPayModel,
  stopsOnRoute: number = ECONOMICS_CONFIG.defaultStopsPerRoute,
  mandiRealisationFactor: number = ECONOMICS_CONFIG.mandiRealisationFactor,
  wholesaleRateOverride?: number
): BreakEvenItemResult {
  const specificBenchmark =
    typeof wholesaleRateOverride === 'number' &&
    Number.isFinite(wholesaleRateOverride) &&
    wholesaleRateOverride > 0
      ? wholesaleRateOverride
      : ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg[itemId];
  const fallbackMult = ECONOMICS_CONFIG.wholesaleSpreadMultiplierByCategory[category] || 1.26;
  const benchmarkMandiRatePerKg = specificBenchmark ?? householdRatePerKg * fallbackMult;

  const netRealizedMandiRatePerKg =
    benchmarkMandiRatePerKg *
    mandiRealisationFactor *
    (1 - ECONOMICS_CONFIG.weighingLossPct / 100);

  const netSpreadPerKgBeforePartner =
    netRealizedMandiRatePerKg - householdRatePerKg - ECONOMICS_CONFIG.transportToMandiPerKgInr;

  const fixedPerStopCost =
    getLogisticsCostPerStop(stopsOnRoute) + ECONOMICS_CONFIG.hostingAndAiCostPerBookingInr;

  let breakEvenKg: number | null = null;

  if (partnerPayModel === 'per_stop') {
    const totalFixedStopCost = fixedPerStopCost + ECONOMICS_CONFIG.partnerRatePerStopInr;
    if (netSpreadPerKgBeforePartner > 0) {
      breakEvenKg = Number((totalFixedStopCost / netSpreadPerKgBeforePartner).toFixed(1));
    }
  } else {
    // Partner floor applies up to floorThresholdKg = partnerMinGuaranteePerStopInr / partnerRatePerKgInr
    const floorThresholdKg =
      ECONOMICS_CONFIG.partnerRatePerKgInr > 0
        ? ECONOMICS_CONFIG.partnerMinGuaranteePerStopInr / ECONOMICS_CONFIG.partnerRatePerKgInr
        : 0;
    const totalFloorStopCost = fixedPerStopCost + ECONOMICS_CONFIG.partnerMinGuaranteePerStopInr;

    if (netSpreadPerKgBeforePartner > 0) {
      const kgUnderFloor = totalFloorStopCost / netSpreadPerKgBeforePartner;
      if (kgUnderFloor <= floorThresholdKg) {
        breakEvenKg = Number(kgUnderFloor.toFixed(1));
      } else {
        const netSpreadAfterVariablePartner =
          netSpreadPerKgBeforePartner - ECONOMICS_CONFIG.partnerRatePerKgInr;
        if (netSpreadAfterVariablePartner > 0) {
          breakEvenKg = Number((fixedPerStopCost / netSpreadAfterVariablePartner).toFixed(1));
        }
      }
    }
  }

  return {
    itemId,
    householdRatePerKg,
    benchmarkMandiRatePerKg: Number(benchmarkMandiRatePerKg.toFixed(1)),
    netRealizedMandiRatePerKg: Number(netRealizedMandiRatePerKg.toFixed(2)),
    netSpreadPerKgBeforePartner: Number(netSpreadPerKgBeforePartner.toFixed(2)),
    breakEvenKg,
  };
}

export const ALL_SOCIETIES_MASTER = SOCIETY_SCHEDULES;

