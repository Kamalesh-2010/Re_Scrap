import React, { useState, useMemo, useEffect } from 'react';
import {
  TrendingUp,
  IndianRupee,
  Building2,
  Truck,
  Repeat,
  Download,
  Search,
  CheckCircle2,
  Percent,
  Sliders,
  RotateCcw,
  Edit3,
  Save,
  X,
  Database,
  Scale,
  AlertTriangle,
  Target,
  Sparkles,
  Loader2,
  ExternalLink,
  Calendar,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import {
  ECONOMICS_CONFIG,
  SOCIETY_SCHEDULES,
  SURVEY_BASKETS,
  COMPARISON_BASKETS,
  BREAK_EVEN_CATEGORY_IDS,
  getLogisticsCostPerStop,
  computePickupFeeBreakdown,
  calculatePartnerPay,
  calculatePickupMargin,
  calculateBreakEvenKgForItem,
  type PartnerPayModel,
  type SocietySchedule,
  type MandiRateRecord,
  type MandiRateSource,
} from '../config/economicsConfig';
import { SCRAP_ITEMS } from '../data/mockData';
import type { Booking, ScrapItem } from '../types';
import { auth } from '../lib/firebase';
import { soundFx } from '../services/soundFx';
import { PageHero } from '../design-system/PageStory';
import { SpotlightSpecCard, UnfoldReveal } from './FlagshipMotion';

const DEFAULT_SPONSOR_PLACEHOLDER = 'Your brand here';

const SCRAP_ITEM_MAP: Record<string, ScrapItem> = Object.fromEntries(
  SCRAP_ITEMS.map((item) => [item.id, item])
);

interface GeminiRateVerificationItem {
  itemId: string;
  suggestedMandiRatePerKg: number;
  suggestedHouseholdRatePerKg: number;
  status: 'verified' | 'too_high' | 'too_low' | 'thin_margin';
  marketRangeText: string;
  marginNote: string;
}

interface DailyAutoMandiRow {
  itemId: string;
  todayMandiRate: number;
  autoResidentRate: number;
  guaranteedNetSpreadPerKg: number;
}

interface DailyAutoMandiSnapshot {
  lastUpdatedIso: string;
  city: string;
  autoProfitEnabled: boolean;
  minProfitPerKgInr: number;
  minProfitPerPickupInr: number;
  mandiRatesByItemId: Record<string, number>;
  autoResidentRatesByItemId: Record<string, number>;
  recommendedSmallPickupFeeInr: number;
  rows: DailyAutoMandiRow[];
  source: 'gemini' | 'benchmark_fallback' | 'manual_override';
}

interface AdminUnitEconomicsDashboardProps {
  bookings?: Booking[];
  societies?: SocietySchedule[];
  isAdminUser?: boolean;
  liveMandiRates?: MandiRateRecord | null;
  onSaveDailyMandiRates?: (
    record: Omit<MandiRateRecord, 'id' | 'updatedAt'>
  ) => Promise<void>;
  currentCityName?: string;
  adminEmail?: string;
  onUpdateSocietyEconomics?: (
    societyId: string,
    updates: { monthlySocietyFeeInr: number; sponsorshipPartner: string }
  ) => Promise<void>;
  onNavigateToBooking?: () => void;
  onNavigateToSociety?: () => void;
}

interface ComputedBookingMetrics {
  booking: Booking;
  weightKg: number;
  householdPayoutInr: number;
  pickupFeeInr: number;
  wholesaleRevenueInr: number;
  grossMarginInr: number;
  partnerPayInr: number;
  logisticsCostInr: number;
  transportToMandiCostInr: number;
  hostingAndAiCostInr: number;
  operationalCostInr: number;
  netProfitInr: number;
}

function buildDemoBookingsPreview(societies: SocietySchedule[]): Booking[] {
  const demoList: Booking[] = [];
  // Realistic urban Indian apartment basket mix (combines typical, large, books+e-waste, and metal baskets)
  const baskets = [
    ...SURVEY_BASKETS,
    ...COMPARISON_BASKETS.slice(2), // Rich mixed, Paper + copper, Books + laptop
  ];

  societies.forEach((soc, idx) => {
    const stops = 4 + (idx % 4); // 4–7 estimated weekly pickups per society
    for (let s = 0; s < stops; s++) {
      const basket = baskets[(idx * 2 + s) % baskets.length];
      if (!basket) continue;

      const selectedItems = basket.items.map((entry) => {
        const catalogItem = SCRAP_ITEM_MAP[entry.itemId];
        return {
          itemId: entry.itemId,
          itemName: catalogItem?.name || entry.itemId,
          category: catalogItem?.category || 'paper',
          estimatedWeightKg: entry.kg,
          ratePerKg: catalogItem?.ratePerKg ?? 15,
        };
      });

      const totalWeight = Number(
        selectedItems.reduce((sum, item) => sum + item.estimatedWeightKg, 0).toFixed(1)
      );
      const grossHousehold = selectedItems.reduce(
        (sum, item) => sum + item.estimatedWeightKg * item.ratePerKg,
        0
      );
      const feeInfo = computePickupFeeBreakdown(grossHousehold, true, false);
      const marginCalc = calculatePickupMargin(
        selectedItems,
        ECONOMICS_CONFIG.defaultPartnerPayModel,
        feeInfo.pickupFeeInr,
        ECONOMICS_CONFIG.defaultStopsPerRoute
      );

      demoList.push({
        id: `DEMO-${soc.id}-${s + 1}`,
        userId: `demo-user-${idx}-${s % 3}`, // creates realistic ~55% repeat households
        customerName: `Demo Resident ${idx + 1}-${s + 1} (${basket.label})`,
        phone: '+91 90000 00000',
        city: soc.city || soc.cityName,
        address: `${soc.name}, ${soc.area}`,
        landmark: soc.area,
        pincode: soc.pincode,
        societyId: soc.id,
        societyName: soc.name,
        collectionDay: soc.weeklyCollectionDay,
        pickupDate: `${soc.weeklyCollectionDay} (Demo)`,
        slot: '09:00 AM - 11:00 AM',
        selectedItems,
        estimatedWeightTotal: totalWeight,
        estimatedPayoutTotal: feeInfo.netPayoutInr,
        wholesaleRevenueInr: marginCalc.grossWholesaleRevenueInr,
        marginInr: marginCalc.grossMarginInr,
        marginPercentage: marginCalc.grossMarginPct,
        partnerPayModel: ECONOMICS_CONFIG.defaultPartnerPayModel,
        partnerPayInr: marginCalc.estimatedPartnerCostInr,
        pickupFeeInr: feeInfo.pickupFeeInr,
        otp: '0000',
        status: 'paid_completed',
        frequency: 'one_time',
        isRecurring: false,
        collectorVerified: true,
        etaMinutes: 0,
        distanceKm: 1.5,
        collectorId: 'DEMO-COL',
        createdAt: new Date().toISOString(),
      });
    }
  });
  return demoList;
}

export const AdminUnitEconomicsDashboard: React.FC<AdminUnitEconomicsDashboardProps> = ({
  bookings = [],
  societies = SOCIETY_SCHEDULES,
  isAdminUser = false,
  liveMandiRates = null,
  onSaveDailyMandiRates,
  currentCityName = 'Bengaluru',
  adminEmail,
  onUpdateSocietyEconomics,
  onNavigateToBooking,
  onNavigateToSociety,
}) => {
  const [selectedCityFilter, setSelectedCityFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showDemoPreview, setShowDemoPreview] = useState(true);

  // What-if simulator controls (clearly labelled & layered on top of actual Firestore numbers)
  const [whatIfEnabled, setWhatIfEnabled] = useState(false);
  const [simPartnerPayModel, setSimPartnerPayModel] = useState<PartnerPayModel>(
    ECONOMICS_CONFIG.defaultPartnerPayModel
  );
  const [simMandiRealisation, setSimMandiRealisation] = useState<number>(
    ECONOMICS_CONFIG.mandiRealisationFactor
  );
  const [simStopsPerRoute, setSimStopsPerRoute] = useState<number>(
    ECONOMICS_CONFIG.defaultStopsPerRoute
  );
  const [simSocietyFeeOverride, setSimSocietyFeeOverride] = useState<number | null>(null);

  // Inline society B2B fee & sponsorship editor state
  const [editingSocietyId, setEditingSocietyId] = useState<string | null>(null);
  const [editFeeValue, setEditFeeValue] = useState<string>('0');
  const [editSponsorValue, setEditSponsorValue] = useState<string>('');
  const [savingSocietyId, setSavingSocietyId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Daily Mandi Rates & Gemini Margin Verifier state
  const buildDefaultWholesaleDraft = () => {
    const out: Record<string, string> = {};
    BREAK_EVEN_CATEGORY_IDS.forEach((id) => {
      const val =
        liveMandiRates?.wholesaleRates?.[id] ??
        ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg[id] ??
        20;
      out[id] = String(val);
    });
    return out;
  };

  const buildDefaultHouseholdDraft = () => {
    const out: Record<string, string> = {};
    BREAK_EVEN_CATEGORY_IDS.forEach((id) => {
      const val =
        liveMandiRates?.householdRates?.[id] ?? SCRAP_ITEM_MAP[id]?.ratePerKg ?? 15;
      out[id] = String(val);
    });
    return out;
  };

  const [rateEffectiveDate, setRateEffectiveDate] = useState<string>(
    () => liveMandiRates?.effectiveDate || new Date().toISOString().slice(0, 10)
  );
  const [rateCity, setRateCity] = useState<string>(
    () => liveMandiRates?.city || currentCityName || 'Bengaluru'
  );
  const [draftWholesaleRates, setDraftWholesaleRates] = useState<Record<string, string>>(
    buildDefaultWholesaleDraft
  );
  const [draftHouseholdRates, setDraftHouseholdRates] = useState<Record<string, string>>(
    buildDefaultHouseholdDraft
  );
  const [hasUnsavedRateEdits, setHasUnsavedRateEdits] = useState(false);
  const [rateSourceMode, setRateSourceMode] = useState<'manual' | 'gemini_verified' | 'hybrid'>(
    () => liveMandiRates?.sourceMode || 'manual'
  );
  const [isVerifyingRates, setIsVerifyingRates] = useState(false);
  const [isSavingRates, setIsSavingRates] = useState(false);
  const [geminiVerifyError, setGeminiVerifyError] = useState<string | null>(null);
  const [geminiVerifyNotice, setGeminiVerifyNotice] = useState<string | null>(null);
  const [geminiAuditSummary, setGeminiAuditSummary] = useState<string | null>(
    () => liveMandiRates?.verificationSummary || null
  );
  const [geminiSources, setGeminiSources] = useState<MandiRateSource[]>(
    () => liveMandiRates?.sources || []
  );
  const [geminiFeedbackMap, setGeminiFeedbackMap] = useState<
    Record<string, GeminiRateVerificationItem>
  >({});

  // Auto-Profit & Daily Mandi Sync panel state
  const [autoProfitEnabled, setAutoProfitEnabled] = useState<boolean>(
    ECONOMICS_CONFIG.autoProfitGuard.enabled
  );
  const [minProfitPerKgInput, setMinProfitPerKgInput] = useState<string>(
    String(ECONOMICS_CONFIG.autoProfitGuard.minProfitPerKgInr)
  );
  const [minProfitPerPickupInput, setMinProfitPerPickupInput] = useState<string>(
    String(ECONOMICS_CONFIG.autoProfitGuard.minProfitPerPickupInr)
  );
  const [autoSyncSnapshot, setAutoSyncSnapshot] = useState<DailyAutoMandiSnapshot | null>(null);
  const [isSyncingDailyMandi, setIsSyncingDailyMandi] = useState(false);
  const [autoSyncError, setAutoSyncError] = useState<string | null>(null);

  // Load current auto-filled daily mandi snapshot from backend on mount
  useEffect(() => {
    let active = true;
    fetch('/api/rates/daily-live')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success) return;
        setAutoSyncSnapshot(data as DailyAutoMandiSnapshot);
        if (typeof data.autoProfitEnabled === 'boolean') {
          setAutoProfitEnabled(data.autoProfitEnabled);
        }
        if (typeof data.minProfitPerKgInr === 'number') {
          setMinProfitPerKgInput(String(data.minProfitPerKgInr));
        }
        if (typeof data.minProfitPerPickupInr === 'number') {
          setMinProfitPerPickupInput(String(data.minProfitPerPickupInr));
        }
      })
      .catch(() => {
        // Offline fallback gracefully leaves snapshot null until manually synced
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSyncDailyMandiNow = async () => {
    soundFx.playClick();
    setAutoSyncError(null);
    const fbUser = auth.currentUser;
    if (!fbUser || !isAdminUser) {
      setAutoSyncError('Sign in with an authorized admin account to sync daily mandi prices.');
      return;
    }

    setIsSyncingDailyMandi(true);
    try {
      const idToken = await fbUser.getIdToken();
      const parsedMinPerKg = Number.parseFloat(minProfitPerKgInput);
      const parsedMinPerPickup = Number.parseFloat(minProfitPerPickupInput);

      const resp = await fetch('/api/admin/autofill-daily-mandi', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          city: rateCity,
          autoProfitEnabled,
          minProfitPerKgInr:
            Number.isFinite(parsedMinPerKg) && parsedMinPerKg >= 0.5
              ? parsedMinPerKg
              : ECONOMICS_CONFIG.autoProfitGuard.minProfitPerKgInr,
          minProfitPerPickupInr:
            Number.isFinite(parsedMinPerPickup) && parsedMinPerPickup >= 0
              ? parsedMinPerPickup
              : ECONOMICS_CONFIG.autoProfitGuard.minProfitPerPickupInr,
        }),
      });

      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        throw new Error(data?.message || 'Could not sync daily mandi prices.');
      }

      const snapshot = data as DailyAutoMandiSnapshot;
      setAutoSyncSnapshot(snapshot);

      // Sync the manual daily rate editor drafts too so admin can immediately inspect or publish to Firestore
      if (snapshot.mandiRatesByItemId && snapshot.autoResidentRatesByItemId) {
        const nextWholesale: Record<string, string> = { ...draftWholesaleRates };
        const nextHousehold: Record<string, string> = { ...draftHouseholdRates };
        BREAK_EVEN_CATEGORY_IDS.forEach((id) => {
          if (snapshot.mandiRatesByItemId[id]) {
            nextWholesale[id] = String(snapshot.mandiRatesByItemId[id]);
          }
          if (snapshot.autoResidentRatesByItemId[id]) {
            nextHousehold[id] = String(snapshot.autoResidentRatesByItemId[id]);
          }
        });
        setDraftWholesaleRates(nextWholesale);
        setDraftHouseholdRates(nextHousehold);
        setRateSourceMode('gemini_verified');
        setHasUnsavedRateEdits(true);
      }

      setStatusMessage(
        `Synced ${snapshot.rows.length} daily mandi prices for ${snapshot.city} (min ₹${snapshot.minProfitPerKgInr}/kg locked, recommended small-pickup fee ₹${snapshot.recommendedSmallPickupFeeInr}).`
      );
      setTimeout(() => setStatusMessage(null), 5000);
    } catch (err: any) {
      console.warn('Daily mandi sync failed:', err);
      setAutoSyncError(err?.message || 'Could not sync today’s mandi prices right now.');
    } finally {
      setIsSyncingDailyMandi(false);
    }
  };

  // Sync Firestore liveMandiRates into the editor whenever Firestore updates and admin has no unsaved edits
  useEffect(() => {
    if (!liveMandiRates || hasUnsavedRateEdits) return;
    setRateEffectiveDate(liveMandiRates.effectiveDate || new Date().toISOString().slice(0, 10));
    setRateCity(liveMandiRates.city || currentCityName || 'Bengaluru');
    setRateSourceMode(liveMandiRates.sourceMode || 'manual');
    setGeminiAuditSummary(liveMandiRates.verificationSummary || null);
    setGeminiSources(liveMandiRates.sources || []);
    const nextWholesale: Record<string, string> = {};
    const nextHousehold: Record<string, string> = {};
    BREAK_EVEN_CATEGORY_IDS.forEach((id) => {
      nextWholesale[id] = String(
        liveMandiRates.wholesaleRates?.[id] ??
          ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg[id] ??
          20
      );
      nextHousehold[id] = String(
        liveMandiRates.householdRates?.[id] ?? SCRAP_ITEM_MAP[id]?.ratePerKg ?? 15
      );
    });
    setDraftWholesaleRates(nextWholesale);
    setDraftHouseholdRates(nextHousehold);
  }, [liveMandiRates, hasUnsavedRateEdits, currentCityName]);

  const activeWholesaleOverrides = useMemo<Record<string, number> | undefined>(() => {
    if (!liveMandiRates?.wholesaleRates || Object.keys(liveMandiRates.wholesaleRates).length === 0) {
      return undefined;
    }
    return liveMandiRates.wholesaleRates;
  }, [liveMandiRates]);

  const activeHouseholdOverrides = useMemo<Record<string, number> | undefined>(() => {
    if (!liveMandiRates?.householdRates || Object.keys(liveMandiRates.householdRates).length === 0) {
      return undefined;
    }
    return liveMandiRates.householdRates;
  }, [liveMandiRates]);

  const hasLiveDailyRates = Boolean(activeWholesaleOverrides);
  const rateSourceBadgeText = hasLiveDailyRates
    ? `Daily mandi rates (${liveMandiRates?.effectiveDate}) · ${
        liveMandiRates?.sourceMode === 'gemini_verified'
          ? 'Gemini verified'
          : liveMandiRates?.sourceMode === 'hybrid'
          ? 'Manual + Gemini'
          : 'Manual entry'
      }`
    : 'Assumed rate – verify with local mandi quotes';

  const activeSocieties = societies.length > 0 ? societies : SOCIETY_SCHEDULES;

  const effectivePartnerPayModel: PartnerPayModel = whatIfEnabled
    ? simPartnerPayModel
    : ECONOMICS_CONFIG.defaultPartnerPayModel;
  const effectiveMandiRealisation = whatIfEnabled
    ? simMandiRealisation
    : ECONOMICS_CONFIG.mandiRealisationFactor;
  const effectiveStopsOnRoute = whatIfEnabled
    ? simStopsPerRoute
    : ECONOMICS_CONFIG.defaultStopsPerRoute;
  const logisticsPerStopInr = getLogisticsCostPerStop(effectiveStopsOnRoute);

  // Real non-cancelled Firestore bookings
  const realBookings = useMemo(
    () => bookings.filter((b) => b.status !== 'cancelled'),
    [bookings]
  );

  const isDemoMode = realBookings.length === 0 && showDemoPreview;
  const sourceBookings = useMemo(
    () =>
      realBookings.length > 0
        ? realBookings
        : isDemoMode
        ? buildDemoBookingsPreview(activeSocieties)
        : [],
    [realBookings, isDemoMode, activeSocieties]
  );

  // Compute realistic per-booking unit economics using current config + saved daily mandi rates (and What-if overrides)
  const computedBookings = useMemo<ComputedBookingMetrics[]>(() => {
    return sourceBookings.map((b) => {
      const weightKg = Math.max(0, Number(b.estimatedWeightTotal || 0));
      const pickupFeeInr = Math.max(0, Number(b.pickupFeeInr || 0));
      const householdPayoutInr = Math.max(0, Number(b.estimatedPayoutTotal || 0));
      const bookingPartnerModel = whatIfEnabled
        ? simPartnerPayModel
        : b.partnerPayModel || ECONOMICS_CONFIG.defaultPartnerPayModel;

      let wholesaleRevenueInr = 0;
      let grossMarginInr = 0;
      let partnerPayInr = 0;
      let logisticsCostInr = logisticsPerStopInr;
      let transportToMandiCostInr = Number(
        (weightKg * ECONOMICS_CONFIG.transportToMandiPerKgInr).toFixed(1)
      );
      const hostingAndAiCostInr = ECONOMICS_CONFIG.hostingAndAiCostPerBookingInr;

      if (b.selectedItems && b.selectedItems.length > 0) {
        const calc = calculatePickupMargin(
          b.selectedItems.map((it) => ({
            itemId: it.itemId,
            category: it.category,
            estimatedWeightKg: it.estimatedWeightKg,
            ratePerKg:
              it.ratePerKg ||
              activeHouseholdOverrides?.[it.itemId] ||
              SCRAP_ITEM_MAP[it.itemId]?.ratePerKg ||
              15,
          })),
          bookingPartnerModel,
          pickupFeeInr,
          effectiveStopsOnRoute,
          {
            mandiRealisationFactor: effectiveMandiRealisation,
            wholesaleRateOverrides: activeWholesaleOverrides,
          }
        );
        wholesaleRevenueInr = calc.grossWholesaleRevenueInr;
        grossMarginInr = calc.grossMarginInr;
        partnerPayInr = calc.estimatedPartnerCostInr;
        logisticsCostInr = calc.logisticsCostInr;
        transportToMandiCostInr = calc.transportToMandiCostInr;
      } else {
        // Fallback for legacy bookings without itemized selectedItems: still apply mandiRealisationFactor & weighingLossPct
        const grossValueBeforeFee = householdPayoutInr + pickupFeeInr;
        const benchmarkFallback =
          Number(b.wholesaleRevenueInr || 0) > 0
            ? Number(b.wholesaleRevenueInr)
            : grossValueBeforeFee * ECONOMICS_CONFIG.wholesaleSpreadMultiplierByCategory.all;
        const realizedBeforeLoss = benchmarkFallback * effectiveMandiRealisation;
        const netRealized =
          realizedBeforeLoss * (1 - ECONOMICS_CONFIG.weighingLossPct / 100);
        wholesaleRevenueInr = Math.round(netRealized);
        grossMarginInr = Math.round(netRealized - householdPayoutInr);
        partnerPayInr =
          !whatIfEnabled && typeof b.partnerPayInr === 'number' && b.partnerPayInr > 0
            ? b.partnerPayInr
            : calculatePartnerPay(weightKg, 1, bookingPartnerModel, effectiveStopsOnRoute);
      }

      const operationalCostInr = Number(
        (partnerPayInr + logisticsCostInr + transportToMandiCostInr + hostingAndAiCostInr).toFixed(
          1
        )
      );
      const netProfitInr = Number((grossMarginInr - operationalCostInr).toFixed(1));

      return {
        booking: b,
        weightKg,
        householdPayoutInr,
        pickupFeeInr,
        wholesaleRevenueInr,
        grossMarginInr,
        partnerPayInr,
        logisticsCostInr,
        transportToMandiCostInr,
        hostingAndAiCostInr,
        operationalCostInr,
        netProfitInr,
      };
    });
  }, [
    sourceBookings,
    whatIfEnabled,
    simPartnerPayModel,
    effectiveMandiRealisation,
    effectiveStopsOnRoute,
    logisticsPerStopInr,
    activeWholesaleOverrides,
    activeHouseholdOverrides,
  ]);

  // Repeat booking rate & unique user count (used for one-time CAC per new user)
  const repeatStats = useMemo(() => {
    const countsByUser = new Map<string, number>();
    sourceBookings.forEach((b) => {
      const key = (b.userId || b.phone || b.customerName || b.id).trim().toLowerCase();
      countsByUser.set(key, (countsByUser.get(key) || 0) + 1);
    });
    const totalUsers = countsByUser.size;
    let repeatUsers = 0;
    countsByUser.forEach((count) => {
      if (count >= 2) repeatUsers += 1;
    });
    const repeatRatePct =
      totalUsers > 0 ? Number(((repeatUsers / totalUsers) * 100).toFixed(1)) : 0;
    return { totalUsers, repeatUsers, repeatRatePct };
  }, [sourceBookings]);

  // Group bookings by society — NEVER add projected monthly society fees into pickup profit
  const societyEconomics = useMemo(() => {
    const bySocietyId = new Map<string, ComputedBookingMetrics[]>();
    const bySocietyName = new Map<string, ComputedBookingMetrics[]>();

    computedBookings.forEach((m) => {
      if (m.booking.societyId) {
        const list = bySocietyId.get(m.booking.societyId) || [];
        list.push(m);
        bySocietyId.set(m.booking.societyId, list);
      } else if (m.booking.societyName) {
        const key = m.booking.societyName.trim().toLowerCase();
        const list = bySocietyName.get(key) || [];
        list.push(m);
        bySocietyName.set(key, list);
      }
    });

    return activeSocieties.map((soc) => {
      const matched =
        bySocietyId.get(soc.id) ||
        bySocietyName.get(soc.name.trim().toLowerCase()) ||
        [];

      const pickupsCount = matched.length;
      const totalKg = Number(matched.reduce((s, m) => s + m.weightKg, 0).toFixed(1));
      const grossHouseholdPayout = Math.round(
        matched.reduce((s, m) => s + m.householdPayoutInr, 0)
      );
      const wholesaleRevenue = Math.round(
        matched.reduce((s, m) => s + m.wholesaleRevenueInr, 0)
      );
      const grossMargin = Math.round(matched.reduce((s, m) => s + m.grossMarginInr, 0));
      const grossMarginPct =
        wholesaleRevenue > 0
          ? Number(((grossMargin / wholesaleRevenue) * 100).toFixed(1))
          : 0;
      const totalOperationalCost = Math.round(
        matched.reduce((s, m) => s + m.operationalCostInr, 0)
      );
      const pickupNetProfit = Math.round(matched.reduce((s, m) => s + m.netProfitInr, 0));

      const baseSocietyFee = Math.max(0, Number(soc.monthlySocietyFeeInr || 0));
      const projectedMonthlySocietyFee =
        whatIfEnabled && simSocietyFeeOverride !== null ? simSocietyFeeOverride : baseSocietyFee;

      const userCounts = new Map<string, number>();
      matched.forEach((m) => {
        const key = (m.booking.userId || m.booking.phone || m.booking.customerName || m.booking.id)
          .trim()
          .toLowerCase();
        userCounts.set(key, (userCounts.get(key) || 0) + 1);
      });
      let socRepeatUsers = 0;
      userCounts.forEach((c) => {
        if (c >= 2) socRepeatUsers += 1;
      });
      const repeatRatePct =
        userCounts.size > 0
          ? Number(((socRepeatUsers / userCounts.size) * 100).toFixed(1))
          : 0;

      return {
        id: soc.id,
        name: soc.name,
        area: soc.area,
        city: soc.city || soc.cityName,
        collectionDay: soc.weeklyCollectionDay || soc.collectionDay,
        pincode: soc.pincode,
        pickupsCount,
        totalKg,
        grossHouseholdPayout,
        wholesaleRevenue,
        grossMargin,
        grossMarginPct,
        totalOperationalCost,
        projectedMonthlySocietyFee,
        savedMonthlySocietyFee: baseSocietyFee,
        sponsorshipPartner: soc.sponsorshipPartner || DEFAULT_SPONSOR_PLACEHOLDER,
        participatingHomesCount: soc.participatingHomesCount || 0,
        pickupNetProfit,
        repeatRatePct,
      };
    });
  }, [activeSocieties, computedBookings, whatIfEnabled, simSocietyFeeOverride]);

  const availableCities = useMemo(() => {
    const set = new Set<string>();
    activeSocieties.forEach((s) => {
      if (s.city || s.cityName) set.add(s.city || s.cityName);
    });
    return Array.from(set).sort();
  }, [activeSocieties]);

  const filteredSocieties = useMemo(() => {
    return societyEconomics.filter((soc) => {
      const matchCity =
        selectedCityFilter === 'all' ||
        soc.city.toLowerCase() === selectedCityFilter.toLowerCase();
      const matchSearch =
        !searchQuery.trim() ||
        soc.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        soc.area.toLowerCase().includes(searchQuery.toLowerCase()) ||
        soc.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
        soc.sponsorshipPartner.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCity && matchSearch;
    });
  }, [societyEconomics, selectedCityFilter, searchQuery]);

  // Executive rollups — Pickup Contribution strictly separated from Projected Society Fees
  const totalPickups = computedBookings.length;
  const totalKgAll = Number(
    computedBookings.reduce((sum, m) => sum + m.weightKg, 0).toFixed(1)
  );
  const totalHouseholdPayoutAll = Math.round(
    computedBookings.reduce((sum, m) => sum + m.householdPayoutInr, 0)
  );
  const totalWholesaleRevenueAll = Math.round(
    computedBookings.reduce((sum, m) => sum + m.wholesaleRevenueInr, 0)
  );
  const totalGrossMarginAll = Math.round(
    computedBookings.reduce((sum, m) => sum + m.grossMarginInr, 0)
  );
  const totalOperationalCostAll = Math.round(
    computedBookings.reduce((sum, m) => sum + m.operationalCostInr, 0)
  );
  const totalPickupContributionAll = Math.round(
    computedBookings.reduce((sum, m) => sum + m.netProfitInr, 0)
  );
  const totalNewUserCacInr = Math.round(
    repeatStats.totalUsers * ECONOMICS_CONFIG.customerAcquisitionCostInr
  );
  const totalProjectedSocietyFeesMonthly = Math.round(
    societyEconomics.reduce((sum, s) => sum + s.projectedMonthlySocietyFee, 0)
  );

  const avgPickupValueInr =
    totalPickups > 0 ? Math.round(totalHouseholdPayoutAll / totalPickups) : 0;
  const avgRevenuePerPickupInr =
    totalPickups > 0 ? Math.round(totalWholesaleRevenueAll / totalPickups) : 0;
  const avgCostPerPickupInr =
    totalPickups > 0 ? Math.round(totalOperationalCostAll / totalPickups) : 0;
  const avgProfitPerPickupInr =
    totalPickups > 0
      ? Number((totalPickupContributionAll / totalPickups).toFixed(1))
      : 0;
  const overallGrossMarginPct =
    totalWholesaleRevenueAll > 0
      ? Number(((totalGrossMarginAll / totalWholesaleRevenueAll) * 100).toFixed(1))
      : 0;

  // Monthly break-even pickups = monthlyFixedOverheadInr / average profit per pickup
  const monthlyBreakEvenPickups =
    totalPickups > 0 && avgProfitPerPickupInr > 0
      ? Math.ceil(ECONOMICS_CONFIG.monthlyFixedOverheadInr / avgProfitPerPickupInr)
      : null;

  const cacPaybackPickups =
    totalPickups > 0 && avgProfitPerPickupInr > 0
      ? Number((ECONOMICS_CONFIG.customerAcquisitionCostInr / avgProfitPerPickupInr).toFixed(1))
      : null;

  // Profit by basket type chart (evaluated strictly via calculatePickupMargin & current config/live daily rates)
  const basketProfitChartData = useMemo(() => {
    return COMPARISON_BASKETS.map((basket) => {
      const items = basket.items.map((entry) => {
        const catalog = SCRAP_ITEM_MAP[entry.itemId];
        return {
          itemId: entry.itemId,
          category: catalog?.category || 'paper',
          estimatedWeightKg: entry.kg,
          ratePerKg: activeHouseholdOverrides?.[entry.itemId] ?? catalog?.ratePerKg ?? 15,
        };
      });
      const totalKg = Number(items.reduce((s, i) => s + i.estimatedWeightKg, 0).toFixed(1));
      const calc = calculatePickupMargin(
        items,
        effectivePartnerPayModel,
        0, // pure scrap unit profit before any small-pickup fee
        effectiveStopsOnRoute,
        {
          mandiRealisationFactor: effectiveMandiRealisation,
          wholesaleRateOverrides: activeWholesaleOverrides,
        }
      );
      return {
        name: basket.label,
        totalKg,
        householdPayoutInr: calc.grossHouseholdPayoutInr,
        wholesaleRevenueInr: calc.grossWholesaleRevenueInr,
        variableCostInr: Math.round(calc.totalVariableCostInr),
        netProfitInr: calc.netContributionProfitInr,
      };
    });
  }, [
    effectivePartnerPayModel,
    effectiveStopsOnRoute,
    effectiveMandiRealisation,
    activeWholesaleOverrides,
    activeHouseholdOverrides,
  ]);

  // Break-even basket table across all 10 core scrap categories
  const breakEvenBasketRows = useMemo(() => {
    return BREAK_EVEN_CATEGORY_IDS.map((itemId) => {
      const catalog = SCRAP_ITEM_MAP[itemId];
      const householdRate = activeHouseholdOverrides?.[itemId] ?? catalog?.ratePerKg ?? 15;
      const category = catalog?.category ?? 'paper';
      const result = calculateBreakEvenKgForItem(
        itemId,
        householdRate,
        category,
        effectivePartnerPayModel,
        effectiveStopsOnRoute,
        effectiveMandiRealisation,
        activeWholesaleOverrides?.[itemId]
      );
      return {
        ...result,
        label: catalog?.name.split(' (')[0] || itemId,
        category,
      };
    });
  }, [
    effectivePartnerPayModel,
    effectiveStopsOnRoute,
    effectiveMandiRealisation,
    activeWholesaleOverrides,
    activeHouseholdOverrides,
  ]);

  // Live preview rows for the Daily Mandi Rate Editor table (recalculates live as admin types)
  const dailyRateEditorRows = useMemo(() => {
    return BREAK_EVEN_CATEGORY_IDS.map((itemId) => {
      const catalog = SCRAP_ITEM_MAP[itemId];
      const category = catalog?.category ?? 'paper';
      const parsedHousehold = Number.parseFloat(draftHouseholdRates[itemId]);
      const parsedWholesale = Number.parseFloat(draftWholesaleRates[itemId]);
      const householdRate =
        Number.isFinite(parsedHousehold) && parsedHousehold > 0
          ? parsedHousehold
          : catalog?.ratePerKg ?? 15;
      const wholesaleRate =
        Number.isFinite(parsedWholesale) && parsedWholesale > 0
          ? parsedWholesale
          : ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg[itemId] ?? 20;

      const calc = calculateBreakEvenKgForItem(
        itemId,
        householdRate,
        category,
        effectivePartnerPayModel,
        effectiveStopsOnRoute,
        effectiveMandiRealisation,
        wholesaleRate
      );

      return {
        itemId,
        label: catalog?.name.split(' (')[0] || itemId,
        category,
        householdRate,
        wholesaleRate,
        calc,
        feedback: geminiFeedbackMap[itemId],
      };
    });
  }, [
    draftHouseholdRates,
    draftWholesaleRates,
    effectivePartnerPayModel,
    effectiveStopsOnRoute,
    effectiveMandiRealisation,
    geminiFeedbackMap,
  ]);

  const handleDraftWholesaleChange = (itemId: string, value: string) => {
    setDraftWholesaleRates((prev) => ({ ...prev, [itemId]: value }));
    setHasUnsavedRateEdits(true);
    setRateSourceMode((prev) => (prev === 'gemini_verified' ? 'hybrid' : prev));
  };

  const handleDraftHouseholdChange = (itemId: string, value: string) => {
    setDraftHouseholdRates((prev) => ({ ...prev, [itemId]: value }));
    setHasUnsavedRateEdits(true);
    setRateSourceMode((prev) => (prev === 'gemini_verified' ? 'hybrid' : prev));
  };

  const handleResetDailyRatesToConfig = () => {
    soundFx.playClick();
    const nextWholesale: Record<string, string> = {};
    const nextHousehold: Record<string, string> = {};
    BREAK_EVEN_CATEGORY_IDS.forEach((id) => {
      nextWholesale[id] = String(ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg[id] ?? 20);
      nextHousehold[id] = String(SCRAP_ITEM_MAP[id]?.ratePerKg ?? 15);
    });
    setDraftWholesaleRates(nextWholesale);
    setDraftHouseholdRates(nextHousehold);
    setRateSourceMode('manual');
    setGeminiFeedbackMap({});
    setGeminiAuditSummary(null);
    setGeminiSources([]);
    setGeminiVerifyError(null);
    setHasUnsavedRateEdits(true);
  };

  const handleVerifyAndAutofillWithGemini = async () => {
    soundFx.playClick();
    setGeminiVerifyError(null);
    setGeminiVerifyNotice(null);
    const fbUser = auth.currentUser;
    if (!fbUser || !isAdminUser) {
      setGeminiVerifyError(
        !fbUser
          ? 'Please sign in with an authorized admin Google account to verify & autofill live mandi rates.'
          : 'Your signed-in account does not have verified admin access. Sign in with your authorized admin Google account.'
      );
      return;
    }

    setIsVerifyingRates(true);
    try {
      const idToken = await fbUser.getIdToken(true);
      const payloadItems = dailyRateEditorRows.map((row) => ({
        itemId: row.itemId,
        name: row.label,
        category: row.category,
        householdRatePerKg: row.householdRate,
        manualMandiRatePerKg: row.wholesaleRate,
      }));

      const resp = await fetch('/api/admin/verify-mandi-rates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          cityName: rateCity,
          effectiveDate: rateEffectiveDate,
          items: payloadItems,
          economicsParams: {
            mandiRealisationFactor: effectiveMandiRealisation,
            weighingLossPct: ECONOMICS_CONFIG.weighingLossPct,
            transportToMandiPerKgInr: ECONOMICS_CONFIG.transportToMandiPerKgInr,
            partnerRatePerKgInr: ECONOMICS_CONFIG.partnerRatePerKgInr,
            logisticsPerStopInr,
            hostingAndAiCostPerBookingInr: ECONOMICS_CONFIG.hostingAndAiCostPerBookingInr,
          },
        }),
      });

      const rawText = await resp.text();
      let data: any = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        throw new Error(
          `Server returned an unexpected response (HTTP ${resp.status}). Please retry in a moment.`
        );
      }

      if (!resp.ok || !data?.success) {
        throw new Error(data?.message || `Verification failed (HTTP ${resp.status}).`);
      }

      const returnedItems: GeminiRateVerificationItem[] = Array.isArray(data.items)
        ? data.items
        : [];
      const feedbackById: Record<string, GeminiRateVerificationItem> = {};
      const autofilledWholesale: Record<string, string> = { ...draftWholesaleRates };
      const autofilledHousehold: Record<string, string> = { ...draftHouseholdRates };
      let adjustedHouseholdCount = 0;

      returnedItems.forEach((it) => {
        if (it && it.itemId) {
          feedbackById[it.itemId] = it;
          if (Number.isFinite(it.suggestedMandiRatePerKg) && it.suggestedMandiRatePerKg > 0) {
            autofilledWholesale[it.itemId] = String(it.suggestedMandiRatePerKg);
          }
          const currentHousehold = Number.parseFloat(autofilledHousehold[it.itemId] || '');
          if (
            Number.isFinite(it.suggestedHouseholdRatePerKg) &&
            it.suggestedHouseholdRatePerKg > 0 &&
            (!Number.isFinite(currentHousehold) || currentHousehold > it.suggestedHouseholdRatePerKg)
          ) {
            autofilledHousehold[it.itemId] = String(it.suggestedHouseholdRatePerKg);
            adjustedHouseholdCount += 1;
          }
        }
      });

      const isLiveGemini = data.verificationMode === 'gemini_live';
      setGeminiFeedbackMap(feedbackById);
      setDraftWholesaleRates(autofilledWholesale);
      setDraftHouseholdRates(autofilledHousehold);
      setGeminiAuditSummary(data.overallSummary || null);
      setGeminiSources(Array.isArray(data.sources) ? data.sources : []);
      setGeminiVerifyNotice(typeof data.geminiNotice === 'string' ? data.geminiNotice : null);
      setRateSourceMode(isLiveGemini ? 'gemini_verified' : 'hybrid');
      setHasUnsavedRateEdits(true);
      setStatusMessage(
        `${isLiveGemini ? 'Gemini verified' : 'Unit-economics engine audited'} ${returnedItems.length} ${rateCity} mandi rates and autofilled the wholesale column${
          adjustedHouseholdCount > 0
            ? ` (plus tightened ${adjustedHouseholdCount} thin-margin household rate${adjustedHouseholdCount === 1 ? '' : 's'})`
            : ''
        }. Review and click "Save Daily Rates Live" to publish.`
      );
      setTimeout(() => setStatusMessage(null), 5000);
    } catch (err: any) {
      console.warn('Gemini mandi verification error:', err);
      setGeminiVerifyError(
        err?.message ||
          'Could not verify live mandi rates right now. You can still enter and save manual rates.'
      );
    } finally {
      setIsVerifyingRates(false);
    }
  };

  const handleApplyGeminiHouseholdRates = () => {
    soundFx.playClick();
    const nextHousehold: Record<string, string> = { ...draftHouseholdRates };
    (Object.values(geminiFeedbackMap) as GeminiRateVerificationItem[]).forEach((fb) => {
      if (Number.isFinite(fb.suggestedHouseholdRatePerKg) && fb.suggestedHouseholdRatePerKg > 0) {
        nextHousehold[fb.itemId] = String(fb.suggestedHouseholdRatePerKg);
      }
    });
    setDraftHouseholdRates(nextHousehold);
    setHasUnsavedRateEdits(true);
    setStatusMessage(
      'Applied Gemini margin-safe household buy rates. Click "Save Daily Rates Live" to publish.'
    );
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleSaveDailyMandiRates = async () => {
    soundFx.playClick();
    setGeminiVerifyError(null);
    if (!onSaveDailyMandiRates || !isAdminUser) {
      setGeminiVerifyError('Admin sign-in is required to save daily mandi rates to Firestore.');
      return;
    }

    const wholesaleRates: Record<string, number> = {};
    const householdRates: Record<string, number> = {};
    for (const row of dailyRateEditorRows) {
      wholesaleRates[row.itemId] = Number(row.wholesaleRate.toFixed(2));
      householdRates[row.itemId] = Number(row.householdRate.toFixed(2));
    }

    setIsSavingRates(true);
    try {
      await onSaveDailyMandiRates({
        city: rateCity,
        effectiveDate: rateEffectiveDate,
        wholesaleRates,
        householdRates,
        sourceMode: rateSourceMode,
        verificationSummary: geminiAuditSummary || undefined,
        sources: geminiSources.length > 0 ? geminiSources : undefined,
        updatedByEmail: adminEmail || auth.currentUser?.email || undefined,
      });
      setHasUnsavedRateEdits(false);
      setStatusMessage(
        `Saved ${rateCity} daily mandi & household rates for ${rateEffectiveDate} live across Admin & Resident views.`
      );
      setTimeout(() => setStatusMessage(null), 4500);
    } catch (err: any) {
      console.warn('Failed to save daily mandi rates:', err);
      setGeminiVerifyError(
        err?.message || 'Could not save daily mandi rates to Firestore (admin permission required).'
      );
    } finally {
      setIsSavingRates(false);
    }
  };

  // Society bar chart (strictly pickup metrics — never adds projected monthly society fees)
  const societyChartData = useMemo(() => {
    const sorted = [...filteredSocieties].sort(
      (a, b) => b.pickupsCount - a.pickupsCount || b.totalKg - a.totalKg
    );
    return sorted.slice(0, 6).map((soc) => ({
      name: soc.name.split(' ').slice(0, 2).join(' '),
      householdPayout: soc.grossHouseholdPayout,
      wholesaleRevenue: soc.wholesaleRevenue,
      pickupProfit: soc.pickupNetProfit,
    }));
  }, [filteredSocieties]);

  const handleResetWhatIf = () => {
    soundFx.playClick();
    setWhatIfEnabled(false);
    setSimPartnerPayModel(ECONOMICS_CONFIG.defaultPartnerPayModel);
    setSimMandiRealisation(ECONOMICS_CONFIG.mandiRealisationFactor);
    setSimStopsPerRoute(ECONOMICS_CONFIG.defaultStopsPerRoute);
    setSimSocietyFeeOverride(null);
  };

  const handleStartEditSociety = (soc: (typeof societyEconomics)[number]) => {
    setEditingSocietyId(soc.id);
    setEditFeeValue(String(soc.savedMonthlySocietyFee));
    setEditSponsorValue(soc.sponsorshipPartner);
  };

  const handleSaveSocietyEconomics = async (societyId: string) => {
    if (!onUpdateSocietyEconomics) return;
    setSavingSocietyId(societyId);
    try {
      await onUpdateSocietyEconomics(societyId, {
        monthlySocietyFeeInr: Math.max(0, Number.parseInt(editFeeValue, 10) || 0),
        sponsorshipPartner: editSponsorValue.trim() || DEFAULT_SPONSOR_PLACEHOLDER,
      });
      setEditingSocietyId(null);
      setStatusMessage('Saved projected monthly society fee and sponsor partner to Firestore.');
      setTimeout(() => setStatusMessage(null), 3500);
    } catch (err) {
      console.warn('Failed to save society economics:', err);
      setStatusMessage('Could not save society fields (admin sign-in required).');
      setTimeout(() => setStatusMessage(null), 4000);
    } finally {
      setSavingSocietyId(null);
    }
  };

  const handleExportCsv = () => {
    soundFx.playClick();
    const sourceTag = isDemoMode ? 'DEMO_DATA' : 'FIRESTORE_ACTUALS';
    const headers =
      'Data Source,Society,City,Area,Collection Day,Pickups,Total Kg,Household Payout INR,Realized Wholesale Revenue INR (Assumed Rate),Gross Margin INR,Margin %,Variable Op Cost INR,Pickup Profit INR,Projected Monthly Society Fee INR (Unverified Assumption),Sponsor Partner,Repeat Rate %\n';
    const rows = filteredSocieties
      .map(
        (s) =>
          `"${sourceTag}","${s.name}","${s.city}","${s.area}","${s.collectionDay}",${s.pickupsCount},${s.totalKg},${s.grossHouseholdPayout},${s.wholesaleRevenue},${s.grossMargin},${s.grossMarginPct}%,${s.totalOperationalCost},${s.pickupNetProfit},${s.projectedMonthlySocietyFee},"${s.sponsorshipPartner}",${s.repeatRatePct}%`
      )
      .join('\n');

    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `ReScrap_Unit_Economics_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setStatusMessage('Unit economics CSV report downloaded.');
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const formatSignedRupees = (val: number) => {
    const rounded = Math.round(val);
    return rounded < 0
      ? `-₹${Math.abs(rounded).toLocaleString('en-IN')}`
      : `₹${rounded.toLocaleString('en-IN')}`;
  };

  return (
    <div className="max-w-7xl mx-auto pt-4 pb-24 lg:pb-16 space-y-10">
      <PageHero
        id="unit-economics-overview"
        eyebrow={`Admin Portal · ${isDemoMode ? 'Demo data' : 'Live Firestore data'}${whatIfEnabled ? ' · What-if simulator active' : ''}`}
        title="Household pickup unit economics"
        supportText={`Honest per-pickup contribution using ${Math.round(effectiveMandiRealisation * 100)}% mandi realisation, ${ECONOMICS_CONFIG.weighingLossPct}% weighing loss, route-clustered logistics (₹${ECONOMICS_CONFIG.baseLogisticsCostPerRouteInr} ÷ ${effectiveStopsOnRoute} stops), mandi transport, and hosting/AI costs.`}
        stat={{
          label: whatIfEnabled
            ? 'What-If Pickup Contribution (Bookings Only)'
            : isDemoMode
            ? 'Pickup Contribution (Demo data)'
            : 'Pickup Contribution (Bookings Only)',
          value: Math.abs(totalPickupContributionAll),
          prefix: totalPickupContributionAll < 0 ? '-₹' : '₹',
          note:
            totalPickups > 0
              ? `Across ${totalPickups.toLocaleString('en-IN')} ${isDemoMode ? 'demo' : 'Firestore'} pickup${totalPickups === 1 ? '' : 's'} · Excludes unverified society fees`
              : '0 pickups recorded yet · Society fees tracked separately below',
        }}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              id="btn-export-economics-csv"
              onClick={handleExportCsv}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] text-[#1E293B] dark:text-[#F1F5F3] font-semibold text-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
              <span>Export CSV</span>
            </button>
            {onNavigateToSociety && (
              <button
                type="button"
                onClick={onNavigateToSociety}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#2D6A4F] text-white dark:text-[#0F1714] font-semibold text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Building2 className="w-4 h-4" />
                <span>Society (RWA) View</span>
              </button>
            )}
          </div>
        }
      />

      {/* Empty-state / Demo data banner when no real Firestore bookings exist yet */}
      {realBookings.length === 0 && (
        <div className="p-5 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-[#1B4332] dark:text-[#40916C] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                  {isDemoMode
                    ? 'Showing Demo data built from SURVEY_BASKETS (0 real Firestore bookings yet)'
                    : 'No real Firestore bookings recorded yet'}
                </h2>
                {isDemoMode && (
                  <span className="px-2 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider bg-amber-100 dark:bg-amber-950/50 text-[#92400E] dark:text-[#FBBF24]">
                    Demo data
                  </span>
                )}
              </div>
              <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
                Book a pickup while signed in to populate live revenue, cost, profit, and repeat-rate metrics automatically.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowDemoPreview((prev) => !prev)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3] cursor-pointer"
            >
              {isDemoMode ? 'Show real empty state' : 'Preview Demo data'}
            </button>
            {onNavigateToBooking && (
              <button
                type="button"
                onClick={onNavigateToBooking}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] text-sm font-semibold cursor-pointer"
              >
                Book a pickup
              </button>
            )}
          </div>
        </div>
      )}

      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-[#EEF4F0] dark:bg-[#182420] border border-[#16A34A]/30 text-sm font-semibold text-[#16A34A] dark:text-[#4ADE80] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Auto-Profit & Daily Mandi Sync Engine Panel */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
              <h2 className="font-display text-base font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                Auto-Profit &amp; Daily Mandi Sync
              </h2>
              <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#4ADE80]">
                {autoSyncSnapshot?.lastUpdatedIso
                  ? `Last synced ${new Date(autoSyncSnapshot.lastUpdatedIso).toLocaleString('en-IN')}`
                  : 'Ready to sync'}
              </span>
              {autoSyncSnapshot && (
                <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-100 dark:bg-amber-950/50 text-[#92400E] dark:text-[#FBBF24]">
                  Recommended fee: ₹{autoSyncSnapshot.recommendedSmallPickupFeeInr}
                </span>
              )}
            </div>
            <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
              Automatically refreshes wholesale mandi prices daily at {ECONOMICS_CONFIG.autoProfitGuard.dailyRefreshHourIst}:00 AM IST (clamped within ±25% of benchmark) and floors resident buy rates to ₹{ECONOMICS_CONFIG.autoProfitGuard.roundingStepInr.toFixed(2)} so every item and pickup stays profitable.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSyncDailyMandiNow}
            disabled={isSyncingDailyMandi || !isAdminUser}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#2D6A4F] disabled:opacity-50 text-white dark:text-[#0F1714] font-semibold text-sm flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
          >
            {isSyncingDailyMandi ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            <span>
              {isSyncingDailyMandi ? 'Syncing Today’s Mandi Prices...' : "Sync Today's Mandi Prices Now"}
            </span>
          </button>
        </div>

        {/* Guardrail Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] cursor-pointer">
            <span className="text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
              Auto-fill daily mandi prices &amp; lock min profit
            </span>
            <input
              type="checkbox"
              checked={autoProfitEnabled}
              onChange={(e) => setAutoProfitEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#1B4332] dark:accent-[#40916C] cursor-pointer shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]">
            <span className="text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
              Min Profit / kg (₹)
            </span>
            <input
              type="number"
              step="0.5"
              min="0.5"
              max="50"
              value={minProfitPerKgInput}
              onChange={(e) => setMinProfitPerKgInput(e.target.value)}
              className="w-24 text-right font-data font-bold px-2.5 py-1.5 rounded-lg border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]">
            <span className="text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
              Min Profit / pickup (₹)
            </span>
            <input
              type="number"
              step="1"
              min="0"
              max="200"
              value={minProfitPerPickupInput}
              onChange={(e) => setMinProfitPerPickupInput(e.target.value)}
              className="w-24 text-right font-data font-bold px-2.5 py-1.5 rounded-lg border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332]"
            />
          </label>
        </div>

        {autoSyncError && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs font-medium text-[#DC2626] dark:text-[#F87171] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{autoSyncError}</span>
          </div>
        )}

        {/* Compact 18-item Preview Table */}
        {autoSyncSnapshot && autoSyncSnapshot.rows.length > 0 && (
          <div className="overflow-x-auto max-h-64 overflow-y-auto rounded-xl border border-[#E2E8E5] dark:border-[#263630]">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="sticky top-0 bg-[#F7FAF8] dark:bg-[#0F1714] text-[#52635C] dark:text-[#94A39E] border-b border-[#E2E8E5] dark:border-[#263630]">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Item ({autoSyncSnapshot.rows.length})</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Today Mandi Rate</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Auto Resident Rate</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Guaranteed Profit / kg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E5] dark:divide-[#263630]">
                {autoSyncSnapshot.rows.map((row) => {
                  const catalog = SCRAP_ITEM_MAP[row.itemId];
                  return (
                    <tr
                      key={row.itemId}
                      className="hover:bg-[#F7FAF8] dark:hover:bg-[#0F1714] transition-colors"
                    >
                      <td className="py-2 px-4 font-medium text-[#1E293B] dark:text-[#F1F5F3]">
                        {catalog?.name.split(' (')[0] || row.itemId}
                      </td>
                      <td className="py-2 px-3 text-right font-data text-[#52635C] dark:text-[#94A39E]">
                        ₹{row.todayMandiRate.toFixed(1)}/kg
                      </td>
                      <td className="py-2 px-3 text-right font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                        ₹{row.autoResidentRate.toFixed(1)}/kg
                      </td>
                      <td className="py-2 px-4 text-right font-data font-bold text-[#16A34A] dark:text-[#4ADE80]">
                        +₹{row.guaranteedNetSpreadPerKg.toFixed(2)}/kg
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Split Headline Cards: Pickup Contribution vs Projected Society Fees (Unverified) + Monthly Break-even */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SpotlightSpecCard className="p-6 space-y-2.5 bg-white dark:bg-[#182420]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E]">
              Pickup contribution
            </span>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#4ADE80]">
              {isDemoMode ? 'Demo data' : 'Bookings only'}
            </span>
          </div>
          <div
            className={`font-data text-3xl font-bold ${
              totalPickupContributionAll >= 0
                ? 'text-[#16A34A] dark:text-[#4ADE80]'
                : 'text-[#DC2626] dark:text-[#F87171]'
            }`}
          >
            {formatSignedRupees(totalPickupContributionAll)}
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E] leading-relaxed">
            {totalPickups} pickup{totalPickups === 1 ? '' : 's'} · Avg{' '}
            <strong className="font-data text-[#1E293B] dark:text-[#F1F5F3]">
              {formatSignedRupees(avgProfitPerPickupInr)}/pickup
            </strong>{' '}
            after partner pay, EV route logistics, mandi transport &amp; hosting/AI.
          </p>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E] pt-1 border-t border-[#E2E8E5] dark:border-[#263630]">
            One-time new-user CAC ({repeatStats.totalUsers} user
            {repeatStats.totalUsers === 1 ? '' : 's'} × ₹
            {ECONOMICS_CONFIG.customerAcquisitionCostInr}):{' '}
            <strong className="font-data text-[#1E293B] dark:text-[#F1F5F3]">
              ₹{totalNewUserCacInr.toLocaleString('en-IN')}
            </strong>{' '}
            (net after CAC: {formatSignedRupees(totalPickupContributionAll - totalNewUserCacInr)})
          </p>
        </SpotlightSpecCard>

        <SpotlightSpecCard className="p-6 space-y-2.5 bg-white dark:bg-[#182420]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E]">
              Projected society fees (unverified assumption)
            </span>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-100 dark:bg-amber-950/50 text-[#92400E] dark:text-[#FBBF24]">
              Projection
            </span>
          </div>
          <div className="font-data text-3xl font-bold text-[#1B4332] dark:text-[#4ADE80]">
            ₹{totalProjectedSocietyFeesMonthly.toLocaleString('en-IN')}
            <span className="text-sm font-normal text-[#52635C] dark:text-[#94A39E]"> / mo</span>
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E] leading-relaxed">
            Assumed monthly retainers across {activeSocieties.length} societies. Kept strictly separate and never added into pickup profit.
          </p>
        </SpotlightSpecCard>

        <SpotlightSpecCard className="p-6 space-y-2.5 bg-white dark:bg-[#182420]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E]">
              Monthly break-even
            </span>
            <Target className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
          </div>
          {monthlyBreakEvenPickups !== null ? (
            <div className="font-data text-3xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
              {monthlyBreakEvenPickups.toLocaleString('en-IN')}
              <span className="text-sm font-normal text-[#52635C] dark:text-[#94A39E]">
                {' '}
                pickups / mo
              </span>
            </div>
          ) : (
            <div className="text-lg font-bold text-[#DC2626] dark:text-[#F87171] leading-snug pt-1">
              Not reachable at current margins
            </div>
          )}
          <p className="text-xs text-[#52635C] dark:text-[#94A39E] leading-relaxed">
            Fixed overhead: ₹{ECONOMICS_CONFIG.monthlyFixedOverheadInr.toLocaleString('en-IN')}/mo
            (ops, storage, tools) ÷ {formatSignedRupees(avgProfitPerPickupInr)} avg profit/pickup.
            {cacPaybackPickups !== null
              ? ` CAC payback: ${cacPaybackPickups} pickups/user.`
              : ' Increase basket mix or mandi realisation to turn positive.'}
          </p>
        </SpotlightSpecCard>
      </div>

      {/* 5 Executive Per-Pickup KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <SpotlightSpecCard className="p-5 space-y-1.5 bg-white dark:bg-[#182420]">
          <div className="flex items-center justify-between text-xs text-[#52635C] dark:text-[#94A39E]">
            <span>Avg Pickup Value</span>
            <IndianRupee className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
          </div>
          <div className="font-data text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
            ₹{avgPickupValueInr.toLocaleString('en-IN')}
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            Avg paid to household (min ₹{ECONOMICS_CONFIG.minPickupValueInr})
          </p>
        </SpotlightSpecCard>

        <SpotlightSpecCard className="p-5 space-y-1.5 bg-white dark:bg-[#182420]">
          <div className="flex items-center justify-between text-xs text-[#52635C] dark:text-[#94A39E]">
            <span>Realized Revenue / Pickup</span>
            <TrendingUp className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
          </div>
          <div className="font-data text-2xl font-bold text-[#16A34A] dark:text-[#4ADE80]">
            ₹{avgRevenuePerPickupInr.toLocaleString('en-IN')}
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            {overallGrossMarginPct}% margin · {hasLiveDailyRates ? `Live mandi (${liveMandiRates?.effectiveDate})` : 'Assumed rate'} ({Math.round(effectiveMandiRealisation * 100)}% mandi, -{ECONOMICS_CONFIG.weighingLossPct}% loss)
          </p>
        </SpotlightSpecCard>

        <SpotlightSpecCard className="p-5 space-y-1.5 bg-white dark:bg-[#182420]">
          <div className="flex items-center justify-between text-xs text-[#52635C] dark:text-[#94A39E]">
            <span>Variable Cost / Pickup</span>
            <Truck className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
          </div>
          <div className="font-data text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
            ₹{avgCostPerPickupInr.toLocaleString('en-IN')}
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            Partner + ₹{logisticsPerStopInr} stop + ₹{ECONOMICS_CONFIG.transportToMandiPerKgInr}/kg + ₹{ECONOMICS_CONFIG.hostingAndAiCostPerBookingInr} AI/host
          </p>
        </SpotlightSpecCard>

        <SpotlightSpecCard className="p-5 space-y-1.5 bg-white dark:bg-[#182420]">
          <div className="flex items-center justify-between text-xs text-[#52635C] dark:text-[#94A39E]">
            <span>Profit / Pickup</span>
            <Percent className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
          </div>
          <div
            className={`font-data text-2xl font-bold ${
              avgProfitPerPickupInr >= 0
                ? 'text-[#16A34A] dark:text-[#4ADE80]'
                : 'text-[#DC2626] dark:text-[#F87171]'
            }`}
          >
            {formatSignedRupees(avgProfitPerPickupInr)}
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            Pickups only (excludes society fees)
          </p>
        </SpotlightSpecCard>

        <SpotlightSpecCard className="p-5 space-y-1.5 bg-white dark:bg-[#182420]">
          <div className="flex items-center justify-between text-xs text-[#52635C] dark:text-[#94A39E]">
            <span>Repeat Booking Rate</span>
            <Repeat className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
          </div>
          <div className="font-data text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
            {repeatStats.repeatRatePct}%
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            {repeatStats.repeatUsers} of {repeatStats.totalUsers} users (2+ bookings)
          </p>
        </SpotlightSpecCard>
      </div>

      {/* Clearly Labelled What-If Simulator */}
      <UnfoldReveal className="p-6 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Sliders className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
              <h3 className="font-display text-base font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                What-if simulator
              </h3>
              <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#4ADE80]">
                {whatIfEnabled ? 'Simulated overlay ON' : 'Showing config defaults'}
              </span>
            </div>
            <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
              Test mandi realisation, route clustering density, partner pay models, and projected society fees without changing saved Firestore data.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setWhatIfEnabled((prev) => !prev);
              }}
              className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
                whatIfEnabled
                  ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
                  : 'bg-[#EEF4F0] dark:bg-[#20302A] text-[#1E293B] dark:text-[#F1F5F3]'
              }`}
            >
              {whatIfEnabled ? 'What-if: ON' : 'Enable What-if'}
            </button>
            {whatIfEnabled && (
              <button
                type="button"
                onClick={handleResetWhatIf}
                className="min-h-[44px] px-3.5 rounded-xl border border-[#E2E8E5] dark:border-[#263630] text-sm font-semibold text-[#52635C] dark:text-[#94A39E] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset to defaults</span>
              </button>
            )}
          </div>
        </div>

        {whatIfEnabled && (
          <div className="space-y-5 pt-2 border-t border-[#E2E8E5] dark:border-[#263630]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSimPartnerPayModel('per_stop')}
                className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
                  simPartnerPayModel === 'per_stop'
                    ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
                    : 'bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] text-[#52635C] dark:text-[#94A39E]'
                }`}
              >
                Pay Per Stop (₹{ECONOMICS_CONFIG.partnerRatePerStopInr}/stop)
              </button>
              <button
                type="button"
                onClick={() => setSimPartnerPayModel('per_kg')}
                className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
                  simPartnerPayModel === 'per_kg'
                    ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
                    : 'bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] text-[#52635C] dark:text-[#94A39E]'
                }`}
              >
                Pay Per Kg (₹{ECONOMICS_CONFIG.partnerRatePerKgInr}/kg · ₹{ECONOMICS_CONFIG.partnerMinGuaranteePerStopInr} floor)
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                    Mandi realisation
                  </span>
                  <span className="font-data font-bold text-[#16A34A] dark:text-[#4ADE80]">
                    {simMandiRealisation.toFixed(2)} ({Math.round(simMandiRealisation * 100)}%)
                  </span>
                </div>
                <input
                  type="range"
                  min="0.80"
                  max="1.00"
                  step="0.01"
                  value={simMandiRealisation}
                  onChange={(e) => setSimMandiRealisation(parseFloat(e.target.value))}
                  className="w-full accent-[#1B4332] dark:accent-[#40916C] cursor-pointer"
                />
                <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
                  Share of benchmark mandi rate actually realized (0.80–1.00)
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                    Stops per route
                  </span>
                  <span className="font-data font-bold text-[#1B4332] dark:text-[#40916C]">
                    {simStopsPerRoute} stops (₹{getLogisticsCostPerStop(simStopsPerRoute)}/stop)
                  </span>
                </div>
                <input
                  type="range"
                  min="4"
                  max="20"
                  step="1"
                  value={simStopsPerRoute}
                  onChange={(e) => setSimStopsPerRoute(parseInt(e.target.value, 10))}
                  className="w-full accent-[#1B4332] dark:accent-[#40916C] cursor-pointer"
                />
                <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
                  ₹{ECONOMICS_CONFIG.baseLogisticsCostPerRouteInr} EV route cost ÷ stops on route
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                    Projected Society Fee (separate)
                  </span>
                  <span className="font-data font-bold text-[#1B4332] dark:text-[#40916C]">
                    {simSocietyFeeOverride === null
                      ? 'Saved per society'
                      : `₹${simSocietyFeeOverride.toLocaleString('en-IN')}/mo`}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="6000"
                  step="250"
                  value={simSocietyFeeOverride ?? ECONOMICS_CONFIG.defaultSocietyMonthlyFeeInr}
                  onChange={(e) => setSimSocietyFeeOverride(parseInt(e.target.value, 10))}
                  className="w-full accent-[#1B4332] dark:accent-[#40916C] cursor-pointer"
                />
                <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
                  Unverified monthly projection only — never added to pickup profit
                </p>
              </div>
            </div>
          </div>
        )}
      </UnfoldReveal>

      {/* NEW: Profit by Basket Type Chart */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                Profit by basket type
              </h3>
              <span
                className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                  hasLiveDailyRates
                    ? 'bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#4ADE80]'
                    : 'bg-amber-100 dark:bg-amber-950/50 text-[#92400E] dark:text-[#FBBF24]'
                }`}
              >
                {rateSourceBadgeText}
              </span>
            </div>
            <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
              Net profit per pickup (before any small-pickup fee) at {Math.round(effectiveMandiRealisation * 100)}% mandi realisation, {ECONOMICS_CONFIG.weighingLossPct}% weighing loss, and {effectiveStopsOnRoute} stops/route — showing clearly which baskets lose money.
            </p>
          </div>
        </div>

        <div className="h-72 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={basketProfitChartData} margin={{ top: 12, right: 16, left: 0, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(val) => `₹${val}`} />
              <ReferenceLine y={0} stroke="#64748B" strokeDasharray="4 4" />
              <Tooltip
                formatter={(value: unknown) => [formatSignedRupees(Number(value)), 'Net Profit / Pickup']}
                contentStyle={{
                  backgroundColor: '#182420',
                  borderRadius: '12px',
                  border: 'none',
                  color: '#fff',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="netProfitInr" name="Net Profit per Pickup (₹)" radius={[6, 6, 0, 0]}>
                {basketProfitChartData.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={entry.netProfitInr >= 0 ? '#16A34A' : '#DC2626'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
          {basketProfitChartData.map((b) => (
            <div
              key={b.name}
              className="p-3 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] space-y-0.5"
            >
              <div className="text-xs font-semibold text-[#1E293B] dark:text-[#F1F5F3] truncate">
                {b.name}
              </div>
              <div className="text-[11px] text-[#52635C] dark:text-[#94A39E]">
                {b.totalKg} kg · Paid ₹{b.householdPayoutInr}
              </div>
              <div
                className={`font-data text-sm font-bold ${
                  b.netProfitInr >= 0
                    ? 'text-[#16A34A] dark:text-[#4ADE80]'
                    : 'text-[#DC2626] dark:text-[#F87171]'
                }`}
              >
                {formatSignedRupees(b.netProfitInr)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Daily Mandi Rates Manager + Gemini Profit Margin & Rate Verifier */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
              <h3 className="font-display text-base font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                Daily Mandi Rates &amp; Gemini Margin Verifier
              </h3>
              <span
                className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                  hasLiveDailyRates
                    ? 'bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#4ADE80]'
                    : 'bg-amber-100 dark:bg-amber-950/50 text-[#92400E] dark:text-[#FBBF24]'
                }`}
              >
                {rateSourceBadgeText}
              </span>
              {hasUnsavedRateEdits && (
                <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-100 dark:bg-amber-950/50 text-[#92400E] dark:text-[#FBBF24]">
                  Unsaved edits
                </span>
              )}
            </div>
            <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
              Enter today&apos;s wholesale mandi rates manually every morning, or click{' '}
              <strong className="text-[#1E293B] dark:text-[#F1F5F3]">
                Verify &amp; Autofill with Gemini
              </strong>{' '}
              to search live Indian scrap mandi quotes, audit profit margins, and autofill verified rates before publishing to Firestore.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714]">
              <Calendar className="w-4 h-4 text-[#52635C] dark:text-[#94A39E]" />
              <input
                type="date"
                aria-label="Effective date for daily mandi rates"
                value={rateEffectiveDate}
                onChange={(e) => {
                  setRateEffectiveDate(e.target.value);
                  setHasUnsavedRateEdits(true);
                }}
                className="bg-transparent text-xs font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none"
              />
            </div>

            <select
              aria-label="Select city for daily mandi rates"
              value={rateCity}
              onChange={(e) => {
                setRateCity(e.target.value);
                setHasUnsavedRateEdits(true);
              }}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] text-xs font-semibold text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none"
            >
              {Array.from(new Set(['Bengaluru', 'Mumbai', 'Delhi NCR', 'Hyderabad', 'Chennai', 'Pune', ...availableCities])).map(
                (city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                )
              )}
            </select>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleVerifyAndAutofillWithGemini}
              disabled={isVerifyingRates || !isAdminUser}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#2D6A4F] disabled:opacity-50 text-white dark:text-[#0F1714] font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors"
            >
              {isVerifyingRates ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>
                {isVerifyingRates
                  ? 'Searching & verifying with Gemini...'
                  : 'Verify & Autofill with Gemini'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleSaveDailyMandiRates}
              disabled={isSavingRates || !isAdminUser}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-[#0F1714] border-2 border-[#1B4332] dark:border-[#40916C] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] disabled:opacity-50 text-[#1B4332] dark:text-[#4ADE80] font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors"
            >
              {isSavingRates ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{isSavingRates ? 'Saving...' : 'Save Daily Rates Live'}</span>
            </button>

            {Object.keys(geminiFeedbackMap).length > 0 && (
              <button
                type="button"
                onClick={handleApplyGeminiHouseholdRates}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] hover:bg-amber-100 dark:hover:bg-amber-950/50 cursor-pointer transition-colors"
              >
                Apply Gemini safe household rates
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleResetDailyRatesToConfig}
            className="min-h-[40px] px-3 py-2 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] text-xs font-semibold text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to config defaults</span>
          </button>
        </div>

        {!isAdminUser && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs font-medium text-[#92400E] dark:text-[#FBBF24] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Sign in with an authorized admin email to run Gemini live rate verification or save daily rates to Firestore.
            </span>
          </div>
        )}

        {geminiVerifyError && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs font-medium text-[#DC2626] dark:text-[#F87171] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{geminiVerifyError}</span>
          </div>
        )}

        {geminiVerifyNotice && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs font-medium text-[#92400E] dark:text-[#FBBF24] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{geminiVerifyNotice}</span>
          </div>
        )}

        {geminiAuditSummary && (
          <div className="p-4 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A]/60 border border-[#1B4332]/20 dark:border-[#40916C]/30 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1B4332] dark:text-[#4ADE80]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Gemini Market &amp; Margin Verification Summary</span>
            </div>
            <p className="text-sm text-[#1E293B] dark:text-[#F1F5F3] leading-relaxed">
              {geminiAuditSummary}
            </p>
            {geminiSources.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] font-semibold text-[#52635C] dark:text-[#94A39E]">
                  Grounded sources:
                </span>
                {geminiSources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] text-[11px] font-medium text-[#1B4332] dark:text-[#4ADE80] hover:underline max-w-[240px] truncate"
                  >
                    <span className="truncate">{src.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Editable Daily Rates Table */}
        <div className="overflow-x-auto rounded-xl border border-[#E2E8E5] dark:border-[#263630]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F7FAF8] dark:bg-[#0F1714] text-[#52635C] dark:text-[#94A39E] border-b border-[#E2E8E5] dark:border-[#263630]">
              <tr>
                <th className="py-3 px-4 font-semibold">Scrap Category</th>
                <th className="py-3 px-3 font-semibold text-right">Household Buy (₹/kg)</th>
                <th className="py-3 px-3 font-semibold text-right">Today&apos;s Mandi (₹/kg)</th>
                <th className="py-3 px-3 font-semibold text-right">Realized Net</th>
                <th className="py-3 px-3 font-semibold text-right">Live Spread / kg</th>
                <th className="py-3 px-3 font-semibold text-right">Break-Even</th>
                <th className="py-3 px-4 font-semibold">Gemini Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8E5] dark:divide-[#263630]">
              {dailyRateEditorRows.map((row) => {
                const spread = row.calc.netSpreadPerKgBeforePartner;
                const fb = row.feedback;
                return (
                  <tr
                    key={row.itemId}
                    className="hover:bg-[#F7FAF8] dark:hover:bg-[#0F1714] transition-colors align-top"
                  >
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                        {row.label}
                      </div>
                      <div className="text-[11px] text-[#52635C] dark:text-[#94A39E] uppercase tracking-wider">
                        {row.category}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        step="0.5"
                        min="1"
                        max="10000"
                        aria-label={`Household buy rate for ${row.label}`}
                        value={draftHouseholdRates[row.itemId] ?? ''}
                        onChange={(e) => handleDraftHouseholdChange(row.itemId, e.target.value)}
                        className="w-24 text-right font-data font-semibold px-2.5 py-1.5 rounded-lg border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        step="0.5"
                        min="1"
                        max="10000"
                        aria-label={`Today's mandi rate for ${row.label}`}
                        value={draftWholesaleRates[row.itemId] ?? ''}
                        onChange={(e) => handleDraftWholesaleChange(row.itemId, e.target.value)}
                        className="w-24 text-right font-data font-bold px-2.5 py-1.5 rounded-lg border border-[#1B4332]/40 dark:border-[#40916C]/50 bg-[#F7FAF8] dark:bg-[#0F1714] text-[#1B4332] dark:text-[#4ADE80] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right font-data text-[#1E293B] dark:text-[#F1F5F3] pt-4">
                      ₹{row.calc.netRealizedMandiRatePerKg.toFixed(2)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-data font-bold pt-4 ${
                        spread >= 3
                          ? 'text-[#16A34A] dark:text-[#4ADE80]'
                          : spread > 0
                          ? 'text-[#D97706] dark:text-[#FBBF24]'
                          : 'text-[#DC2626] dark:text-[#F87171]'
                      }`}
                    >
                      {spread >= 0 ? '+' : ''}₹{spread.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-data font-semibold pt-4">
                      {row.calc.breakEvenKg !== null ? (
                        <span className="text-[#1E293B] dark:text-[#F1F5F3]">
                          {row.calc.breakEvenKg} kg
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
                          Loss
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 max-w-[260px]">
                      {fb ? (
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                fb.status === 'verified'
                                  ? 'bg-[#EEF4F0] dark:bg-[#20302A] text-[#16A34A] dark:text-[#4ADE80]'
                                  : fb.status === 'thin_margin'
                                  ? 'bg-red-100 dark:bg-red-950/50 text-[#DC2626] dark:text-[#F87171]'
                                  : 'bg-amber-100 dark:bg-amber-950/50 text-[#92400E] dark:text-[#FBBF24]'
                              }`}
                            >
                              {fb.status === 'verified'
                                ? 'Verified'
                                : fb.status === 'thin_margin'
                                ? 'Thin margin'
                                : fb.status === 'too_high'
                                ? 'Above market'
                                : 'Below market'}
                            </span>
                            {fb.marketRangeText && (
                              <span className="font-data text-[11px] font-semibold text-[#52635C] dark:text-[#94A39E]">
                                {fb.marketRangeText}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#52635C] dark:text-[#94A39E] leading-snug">
                            {fb.marginNote}
                          </p>
                          <div className="text-[11px] font-data text-[#1B4332] dark:text-[#4ADE80]">
                            Safe buy: ₹{fb.suggestedHouseholdRatePerKg}/kg
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-[#52635C] dark:text-[#94A39E]">
                          Click Verify &amp; Autofill to audit
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {liveMandiRates?.updatedAt && (
          <div className="text-xs text-[#52635C] dark:text-[#94A39E] flex flex-wrap items-center justify-between gap-2">
            <span>
              Last saved to Firestore: {new Date(liveMandiRates.updatedAt).toLocaleString('en-IN')}
              {liveMandiRates.updatedByEmail ? ` by ${liveMandiRates.updatedByEmail}` : ''}
            </span>
            <span>
              Saved rates immediately update unit economics charts, break-even table, and resident Live Rates.
            </span>
          </div>
        )}
      </div>

      {/* NEW: Break-Even Basket Table */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Scale className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
              <h3 className="font-display text-base font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                Break-even basket by category
              </h3>
              <span
                className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                  hasLiveDailyRates
                    ? 'bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#4ADE80]'
                    : 'bg-amber-100 dark:bg-amber-950/50 text-[#92400E] dark:text-[#FBBF24]'
                }`}
              >
                {rateSourceBadgeText}
              </span>
            </div>
            <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
              Kg needed of a single category to cover per-pickup cost (partner pay + ₹{logisticsPerStopInr} stop logistics + ₹{ECONOMICS_CONFIG.transportToMandiPerKgInr}/kg transport + ₹{ECONOMICS_CONFIG.hostingAndAiCostPerBookingInr} AI/hosting) at {Math.round(effectiveMandiRealisation * 100)}% mandi realisation and {ECONOMICS_CONFIG.weighingLossPct}% weighing loss.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E2E8E5] dark:border-[#263630]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F7FAF8] dark:bg-[#0F1714] text-[#52635C] dark:text-[#94A39E] border-b border-[#E2E8E5] dark:border-[#263630]">
              <tr>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-3 font-semibold text-right">Household (₹/kg)</th>
                <th className="py-3 px-3 font-semibold text-right">
                  {hasLiveDailyRates ? 'Daily Mandi (₹/kg)' : 'Assumed Mandi (₹/kg)'}
                </th>
                <th className="py-3 px-3 font-semibold text-right">Realized Net (₹/kg)</th>
                <th className="py-3 px-3 font-semibold text-right">Spread after Transport</th>
                <th className="py-3 px-4 font-semibold text-right">Kg to Break Even</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8E5] dark:divide-[#263630]">
              {breakEvenBasketRows.map((row) => (
                <tr
                  key={row.itemId}
                  className="hover:bg-[#F7FAF8] dark:hover:bg-[#0F1714] transition-colors"
                >
                  <td className="py-2.5 px-4 font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                    {row.label}
                  </td>
                  <td className="py-2.5 px-3 text-right font-data">
                    ₹{row.householdRatePerKg.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-data text-[#52635C] dark:text-[#94A39E]">
                    ₹{row.benchmarkMandiRatePerKg.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-data font-medium text-[#1E293B] dark:text-[#F1F5F3]">
                    ₹{row.netRealizedMandiRatePerKg.toFixed(2)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-data font-semibold ${
                      row.netSpreadPerKgBeforePartner > 0
                        ? 'text-[#16A34A] dark:text-[#4ADE80]'
                        : 'text-[#DC2626] dark:text-[#F87171]'
                    }`}
                  >
                    {row.netSpreadPerKgBeforePartner >= 0 ? '+' : ''}₹
                    {row.netSpreadPerKgBeforePartner.toFixed(2)}/kg
                  </td>
                  <td className="py-2.5 px-4 text-right font-data font-bold">
                    {row.breakEvenKg !== null ? (
                      <span className="text-[#1B4332] dark:text-[#4ADE80]">
                        {row.breakEvenKg} kg
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Not reachable</span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Society Pickup Economics Breakdown Chart (Bookings only — excludes projected society fees) */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                Society Pickup Economics {isDemoMode ? '(Demo data)' : '(Firestore actuals)'}
              </h3>
              <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#4ADE80]">
                {isDemoMode ? 'Demo data · Assumed rate' : 'Assumed mandi rate'}
              </span>
            </div>
            <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
              Household payout, realized wholesale revenue, and pickup profit per society (excludes unverified society retainers).
            </p>
          </div>
        </div>

        <div className="h-64 sm:h-72 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={societyChartData} margin={{ top: 10, right: 10, left: 0, bottom: 25 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(val) => `₹${val}`} />
              <ReferenceLine y={0} stroke="#64748B" strokeDasharray="4 4" />
              <Tooltip
                formatter={(value: unknown) => [formatSignedRupees(Number(value)), '']}
                contentStyle={{
                  backgroundColor: '#182420',
                  borderRadius: '12px',
                  border: 'none',
                  color: '#fff',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
              <Bar dataKey="householdPayout" name="Resident Payout (₹)" fill="#52635C" radius={[4, 4, 0, 0]} />
              <Bar dataKey="wholesaleRevenue" name="Realized Wholesale (₹)" fill="#1B4332" radius={[4, 4, 0, 0]} />
              <Bar dataKey="pickupProfit" name="Pickup Profit (₹)" fill="#16A34A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Totals Per Society Table with Inline B2B Fee & Sponsor Editor (Fees kept separate from Pickup Profit) */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                Totals Per Apartment Society ({filteredSocieties.length} societies)
              </h3>
              {isDemoMode && (
                <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-100 dark:bg-amber-950/50 text-[#92400E] dark:text-[#FBBF24]">
                  Demo data
                </span>
              )}
            </div>
            <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
              Pickup profit is shown separately from projected monthly RWA (housing society committee) fees — fees are unverified assumptions and are never summed into pickup profit.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-[#52635C] dark:text-[#94A39E] absolute left-3 top-3.5 pointer-events-none" />
              <input
                type="text"
                placeholder="Search society, area, sponsor..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-h-[44px] pl-9 pr-3 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] text-sm text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332]"
              />
            </div>

            <select
              value={selectedCityFilter}
              onChange={(e) => setSelectedCityFilter(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] cursor-pointer"
            >
              <option value="all">All Cities</option>
              {availableCities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E2E8E5] dark:border-[#263630]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F7FAF8] dark:bg-[#0F1714] text-[#52635C] dark:text-[#94A39E] border-b border-[#E2E8E5] dark:border-[#263630]">
              <tr>
                <th className="py-3 px-4 font-semibold">Society &amp; Sponsor</th>
                <th className="py-3 px-3 font-semibold">Day</th>
                <th className="py-3 px-3 font-semibold text-right">Pickups</th>
                <th className="py-3 px-3 font-semibold text-right">Kg</th>
                <th className="py-3 px-3 font-semibold text-right">Household</th>
                <th className="py-3 px-3 font-semibold text-right">Realized Wholesale</th>
                <th className="py-3 px-3 font-semibold text-right">Var. Cost</th>
                <th className="py-3 px-4 font-semibold text-right">Pickup Profit</th>
                <th className="py-3 px-3 font-semibold text-right">
                  Projected Fee/mo
                  <div className="text-[10px] font-normal text-[#92400E] dark:text-[#FBBF24]">
                    (unverified)
                  </div>
                </th>
                {onUpdateSocietyEconomics && isAdminUser && (
                  <th className="py-3 px-3 font-semibold text-right">Edit</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8E5] dark:divide-[#263630]">
              {filteredSocieties.map((soc) => {
                const isEditing = editingSocietyId === soc.id;
                return (
                  <tr
                    key={soc.id}
                    className="hover:bg-[#F7FAF8] dark:hover:bg-[#0F1714] transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                        {soc.name}
                      </div>
                      <div className="text-xs text-[#52635C] dark:text-[#94A39E]">
                        {soc.area}, {soc.city}
                      </div>
                      {isEditing ? (
                        <input
                          type="text"
                          value={editSponsorValue}
                          onChange={(e) => setEditSponsorValue(e.target.value)}
                          placeholder={DEFAULT_SPONSOR_PLACEHOLDER}
                          className="mt-1.5 w-full min-h-[36px] px-2.5 rounded-lg border border-[#1B4332] bg-white dark:bg-[#182420] text-xs text-[#1E293B] dark:text-[#F1F5F3]"
                        />
                      ) : (
                        <div className="text-xs text-[#1B4332] dark:text-[#40916C] mt-0.5">
                          Sponsor: {soc.sponsorshipPartner}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 font-medium text-[#1E293B] dark:text-[#F1F5F3]">
                      {soc.collectionDay}
                    </td>
                    <td className="py-3 px-3 text-right font-data">{soc.pickupsCount}</td>
                    <td className="py-3 px-3 text-right font-data font-semibold text-[#1B4332] dark:text-[#40916C]">
                      {soc.totalKg} kg
                    </td>
                    <td className="py-3 px-3 text-right font-data">
                      ₹{soc.grossHouseholdPayout.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                      ₹{soc.wholesaleRevenue.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-data text-[#52635C] dark:text-[#94A39E]">
                      ₹{soc.totalOperationalCost.toLocaleString('en-IN')}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-data font-bold ${
                        soc.pickupNetProfit >= 0
                          ? 'text-[#16A34A] dark:text-[#4ADE80]'
                          : 'text-[#DC2626] dark:text-[#F87171]'
                      }`}
                    >
                      {formatSignedRupees(soc.pickupNetProfit)}
                    </td>
                    <td className="py-3 px-3 text-right font-data font-semibold text-[#92400E] dark:text-[#FBBF24]">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          max={500000}
                          value={editFeeValue}
                          onChange={(e) => setEditFeeValue(e.target.value)}
                          className="w-24 min-h-[36px] px-2 rounded-lg border border-[#1B4332] bg-white dark:bg-[#182420] text-right text-xs text-[#1E293B] dark:text-[#F1F5F3]"
                        />
                      ) : (
                        `₹${soc.projectedMonthlySocietyFee.toLocaleString('en-IN')}`
                      )}
                    </td>
                    {onUpdateSocietyEconomics && isAdminUser && (
                      <td className="py-3 px-3 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={savingSocietyId === soc.id}
                              onClick={() => void handleSaveSocietyEconomics(soc.id)}
                              aria-label="Save society fee and sponsor"
                              className="min-h-[36px] min-w-[36px] rounded-lg bg-[#1B4332] text-white flex items-center justify-center cursor-pointer"
                            >
                              <Save className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSocietyId(null)}
                              aria-label="Cancel editing"
                              className="min-h-[36px] min-w-[36px] rounded-lg border border-[#E2E8E5] dark:border-[#263630] flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleStartEditSociety(soc)}
                            aria-label={`Edit ${soc.name} fee and sponsor`}
                            className="min-h-[36px] min-w-[36px] rounded-lg border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4 text-[#52635C] dark:text-[#94A39E]" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-[#EEF4F0] dark:bg-[#182420] font-semibold text-[#1E293B] dark:text-[#F1F5F3] border-t-2 border-[#1B4332]/20 dark:border-[#40916C]/30">
              <tr>
                <td className="py-3 px-4">Total ({filteredSocieties.length} Societies)</td>
                <td className="py-3 px-3">Weekly</td>
                <td className="py-3 px-3 text-right font-data">{totalPickups}</td>
                <td className="py-3 px-3 text-right font-data">{totalKgAll} kg</td>
                <td className="py-3 px-3 text-right font-data">
                  ₹{totalHouseholdPayoutAll.toLocaleString('en-IN')}
                </td>
                <td className="py-3 px-3 text-right font-data">
                  ₹{totalWholesaleRevenueAll.toLocaleString('en-IN')}
                </td>
                <td className="py-3 px-3 text-right font-data">
                  ₹{totalOperationalCostAll.toLocaleString('en-IN')}
                </td>
                <td
                  className={`py-3 px-4 text-right font-data text-base ${
                    totalPickupContributionAll >= 0
                      ? 'text-[#16A34A] dark:text-[#4ADE80]'
                      : 'text-[#DC2626] dark:text-[#F87171]'
                  }`}
                >
                  {formatSignedRupees(totalPickupContributionAll)}
                </td>
                <td className="py-3 px-3 text-right font-data text-[#92400E] dark:text-[#FBBF24]">
                  ₹{totalProjectedSocietyFeesMonthly.toLocaleString('en-IN')}/mo
                </td>
                {onUpdateSocietyEconomics && isAdminUser && <td />}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
