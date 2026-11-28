import React, { useState, useMemo } from 'react';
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
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import {
  ECONOMICS_CONFIG,
  SOCIETY_SCHEDULES,
  calculatePartnerPay,
  calculatePickupMargin,
  type PartnerPayModel,
  type SocietySchedule,
} from '../config/economicsConfig';
import type { Booking } from '../types';
import { soundFx } from '../services/soundFx';
import { PageHero } from '../design-system/PageStory';
import { SpotlightSpecCard, UnfoldReveal } from './FlagshipMotion';

const DEFAULT_SPONSOR_PLACEHOLDER = 'Your brand here';

interface AdminUnitEconomicsDashboardProps {
  bookings?: Booking[];
  societies?: SocietySchedule[];
  isAdminUser?: boolean;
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
  wholesaleRevenueInr: number;
  grossMarginInr: number;
  partnerPayInr: number;
  operationalCostInr: number;
  netProfitInr: number;
}

function buildDemoBookingsPreview(societies: SocietySchedule[]): Booking[] {
  const sampleSocs = societies.slice(0, 6);
  const demoList: Booking[] = [];
  sampleSocs.forEach((soc, idx) => {
    const stops = 3 + (idx % 3);
    for (let s = 0; s < stops; s++) {
      const weight = 14 + ((idx + s) % 4) * 5;
      const household = Math.round(weight * ECONOMICS_CONFIG.categoryRatesInr.paper.householdRatePerKg);
      const wholesale = Math.round(weight * ECONOMICS_CONFIG.categoryRatesInr.paper.wholesaleRatePerKg);
      const margin = Math.max(0, wholesale - household);
      const partnerPay = calculatePartnerPay(weight, 1, ECONOMICS_CONFIG.defaultPartnerPayModel);
      demoList.push({
        id: `DEMO-${soc.id}-${s + 1}`,
        userId: `demo-user-${idx}-${s % 2}`, // creates realistic repeat households
        customerName: `Demo Resident ${idx + 1}-${s + 1}`,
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
        selectedItems: [
          {
            itemId: 'paper-newspaper',
            itemName: 'Newspaper',
            category: 'paper',
            estimatedWeightKg: weight,
            ratePerKg: ECONOMICS_CONFIG.categoryRatesInr.paper.householdRatePerKg,
          },
        ],
        estimatedWeightTotal: weight,
        estimatedPayoutTotal: household,
        wholesaleRevenueInr: wholesale,
        marginInr: margin,
        marginPercentage: wholesale > 0 ? Number(((margin / wholesale) * 100).toFixed(1)) : 0,
        partnerPayModel: ECONOMICS_CONFIG.defaultPartnerPayModel,
        partnerPayInr: partnerPay,
        pickupFeeInr: 0,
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
  onUpdateSocietyEconomics,
  onNavigateToBooking,
  onNavigateToSociety,
}) => {
  const [selectedCityFilter, setSelectedCityFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showDemoPreview, setShowDemoPreview] = useState(false);

  // What-if simulator controls (clearly labelled & layered on top of actual Firestore numbers)
  const [whatIfEnabled, setWhatIfEnabled] = useState(false);
  const [simPartnerPayModel, setSimPartnerPayModel] = useState<PartnerPayModel>(
    ECONOMICS_CONFIG.defaultPartnerPayModel
  );
  const [simWholesaleMultiplier, setSimWholesaleMultiplier] = useState<number>(1.28);
  const [simSocietyFeeOverride, setSimSocietyFeeOverride] = useState<number | null>(null);

  // Inline society B2B fee & sponsorship editor state
  const [editingSocietyId, setEditingSocietyId] = useState<string | null>(null);
  const [editFeeValue, setEditFeeValue] = useState<string>('0');
  const [editSponsorValue, setEditSponsorValue] = useState<string>('');
  const [savingSocietyId, setSavingSocietyId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const activeSocieties = societies.length > 0 ? societies : SOCIETY_SCHEDULES;

  // Real non-cancelled Firestore bookings
  const realBookings = useMemo(
    () => bookings.filter((b) => b.status !== 'cancelled'),
    [bookings]
  );

  const isDemoMode = realBookings.length === 0 && showDemoPreview;
  const sourceBookings = useMemo(
    () => (realBookings.length > 0 ? realBookings : isDemoMode ? buildDemoBookingsPreview(activeSocieties) : []),
    [realBookings, isDemoMode, activeSocieties]
  );

  // Compute exact per-booking economics from real saved fields (falling back to calculatePickupMargin if legacy booking lacks margin fields)
  const computedBookings = useMemo<ComputedBookingMetrics[]>(() => {
    return sourceBookings.map((b) => {
      const weightKg = Math.max(0, Number(b.estimatedWeightTotal || 0));
      const pickupFeeInr = Math.max(0, Number(b.pickupFeeInr || 0));
      const householdPayoutInr = Math.max(0, Number(b.estimatedPayoutTotal || 0));

      let wholesaleRevenueInr = Number(b.wholesaleRevenueInr || 0);
      let grossMarginInr = Number(b.marginInr || 0);

      if (wholesaleRevenueInr <= 0 && b.selectedItems && b.selectedItems.length > 0) {
        const calc = calculatePickupMargin(
          b.selectedItems.map((it) => ({
            itemId: it.itemId,
            category: it.category,
            estimatedWeightKg: it.estimatedWeightKg,
            ratePerKg: it.ratePerKg,
          })),
          b.partnerPayModel || ECONOMICS_CONFIG.defaultPartnerPayModel,
          pickupFeeInr
        );
        wholesaleRevenueInr = calc.grossWholesaleRevenueInr;
        grossMarginInr = calc.grossMarginInr;
      } else if (wholesaleRevenueInr <= 0 && householdPayoutInr > 0) {
        const fallbackMult = ECONOMICS_CONFIG.wholesaleSpreadMultiplierByCategory.all;
        wholesaleRevenueInr = Math.round(householdPayoutInr * fallbackMult);
        grossMarginInr = Math.max(0, wholesaleRevenueInr - householdPayoutInr);
      } else if (grossMarginInr === 0 && wholesaleRevenueInr > 0) {
        grossMarginInr = Math.max(0, wholesaleRevenueInr - householdPayoutInr);
      }

      const savedPartnerModel = b.partnerPayModel || ECONOMICS_CONFIG.defaultPartnerPayModel;
      const partnerPayInr =
        typeof b.partnerPayInr === 'number' && b.partnerPayInr > 0
          ? b.partnerPayInr
          : calculatePartnerPay(weightKg, 1, savedPartnerModel);

      // Apply what-if overrides ONLY when user explicitly activates the What-if simulator
      const effectiveWholesale = whatIfEnabled
        ? Math.round((householdPayoutInr + pickupFeeInr) * simWholesaleMultiplier)
        : wholesaleRevenueInr;
      const effectiveMargin = whatIfEnabled
        ? Math.max(0, effectiveWholesale - householdPayoutInr)
        : grossMarginInr;
      const effectivePartnerPay = whatIfEnabled
        ? calculatePartnerPay(weightKg, 1, simPartnerPayModel)
        : partnerPayInr;
      const operationalCostInr = effectivePartnerPay + ECONOMICS_CONFIG.baseLogisticsCostPerStopInr;
      const netProfitInr = effectiveMargin - operationalCostInr;

      return {
        booking: b,
        weightKg,
        householdPayoutInr,
        wholesaleRevenueInr: effectiveWholesale,
        grossMarginInr: effectiveMargin,
        partnerPayInr: effectivePartnerPay,
        operationalCostInr,
        netProfitInr,
      };
    });
  }, [sourceBookings, whatIfEnabled, simWholesaleMultiplier, simPartnerPayModel]);

  // Repeat booking rate computed strictly from unique users (users with 2+ bookings / users with 1+ bookings)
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

  // Group real bookings by society + combine with each society's real B2B monthly fee & sponsor field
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
      const monthlySocietyFee =
        whatIfEnabled && simSocietyFeeOverride !== null ? simSocietyFeeOverride : baseSocietyFee;

      const netContributionProfit = pickupNetProfit + monthlySocietyFee;

      // Per-society repeat rate from real bookings in this society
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
        monthlySocietyFee,
        savedMonthlySocietyFee: baseSocietyFee,
        sponsorshipPartner: soc.sponsorshipPartner || DEFAULT_SPONSOR_PLACEHOLDER,
        participatingHomesCount: soc.participatingHomesCount || 0,
        netContributionProfit,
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

  // Executive rollups computed strictly from computedBookings + society B2B fees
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
  const totalPickupNetProfitAll = Math.round(
    computedBookings.reduce((sum, m) => sum + m.netProfitInr, 0)
  );
  const totalSocietyFeesAll = Math.round(
    societyEconomics.reduce((sum, s) => sum + s.monthlySocietyFee, 0)
  );
  const totalNetProfitAll = totalPickupNetProfitAll + totalSocietyFeesAll;

  const avgPickupValueInr =
    totalPickups > 0 ? Math.round(totalHouseholdPayoutAll / totalPickups) : 0;
  const avgRevenuePerPickupInr =
    totalPickups > 0 ? Math.round(totalWholesaleRevenueAll / totalPickups) : 0;
  const avgCostPerPickupInr =
    totalPickups > 0 ? Math.round(totalOperationalCostAll / totalPickups) : 0;
  const avgProfitPerPickupInr =
    totalPickups > 0 ? Math.round(totalPickupNetProfitAll / totalPickups) : 0;
  const overallGrossMarginPct =
    totalWholesaleRevenueAll > 0
      ? Number(((totalGrossMarginAll / totalWholesaleRevenueAll) * 100).toFixed(1))
      : 0;

  // Chart data prioritizes societies with real activity or B2B retainers
  const chartData = useMemo(() => {
    const sorted = [...filteredSocieties].sort(
      (a, b) => b.pickupsCount - a.pickupsCount || b.monthlySocietyFee - a.monthlySocietyFee
    );
    return sorted.slice(0, 6).map((soc) => ({
      name: soc.name.split(' ').slice(0, 2).join(' '),
      householdPayout: soc.grossHouseholdPayout,
      wholesaleRevenue: soc.wholesaleRevenue,
      netProfit: soc.netContributionProfit,
    }));
  }, [filteredSocieties]);

  const handleResetWhatIf = () => {
    soundFx.playClick();
    setWhatIfEnabled(false);
    setSimPartnerPayModel(ECONOMICS_CONFIG.defaultPartnerPayModel);
    setSimWholesaleMultiplier(1.28);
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
      setStatusMessage('Saved monthly society fee and sponsor partner to Firestore.');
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
      'Data Source,Society,City,Area,Collection Day,Pickups,Total Kg,Household Payout INR,Wholesale Revenue INR,Gross Margin INR,Margin %,Partner & Op Cost INR,B2B Fee INR,Sponsor Partner,Net Contribution Profit INR,Repeat Rate %\n';
    const rows = filteredSocieties
      .map(
        (s) =>
          `"${sourceTag}","${s.name}","${s.city}","${s.area}","${s.collectionDay}",${s.pickupsCount},${s.totalKg},${s.grossHouseholdPayout},${s.wholesaleRevenue},${s.grossMargin},${s.grossMarginPct}%,${s.totalOperationalCost},${s.monthlySocietyFee},"${s.sponsorshipPartner}",${s.netContributionProfit},${s.repeatRatePct}%`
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

  return (
    <div className="max-w-7xl mx-auto pt-4 pb-24 lg:pb-16 space-y-10">
      <PageHero
        id="unit-economics-overview"
        eyebrow={`Admin Portal · ${isDemoMode ? 'Demo data preview' : 'Live Firestore data'}${whatIfEnabled ? ' · What-if simulator active' : ''}`}
        title="Household pickup unit economics"
        supportText="Actual pickup value, wholesale mandi (local recycling market) revenue, partner cost, repeat booking rate, and B2B housing society retainers."
        stat={{
          label: whatIfEnabled ? 'What-If Net Contribution' : 'Net Contribution (Pickups + RWA Fees)',
          value: totalNetProfitAll,
          prefix: '₹',
          note:
            totalPickups > 0
              ? `Across ${totalPickups.toLocaleString('en-IN')} ${isDemoMode ? 'demo' : 'Firestore'} pickup${totalPickups === 1 ? '' : 's'} + ₹${totalSocietyFeesAll.toLocaleString('en-IN')} B2B society fees`
              : `0 pickups recorded yet · ₹${totalSocietyFeesAll.toLocaleString('en-IN')}/mo configured society fees`,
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

      {/* Empty-state banner when no real Firestore bookings exist yet */}
      {realBookings.length === 0 && (
        <div className="p-5 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-[#1B4332] dark:text-[#40916C] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                  {isDemoMode
                    ? 'Showing Demo data preview (0 real Firestore bookings yet)'
                    : 'No real Firestore bookings recorded yet'}
                </h2>
                {isDemoMode && (
                  <span className="px-2 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#4ADE80]">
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

      {/* 6 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <SpotlightSpecCard className="p-5 space-y-1.5 bg-white dark:bg-[#182420]">
          <div className="flex items-center justify-between text-xs text-[#52635C] dark:text-[#94A39E]">
            <span>Avg Pickup Value</span>
            <IndianRupee className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
          </div>
          <div className="font-data text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
            ₹{avgPickupValueInr.toLocaleString('en-IN')}
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            Avg paid to household
          </p>
        </SpotlightSpecCard>

        <SpotlightSpecCard className="p-5 space-y-1.5 bg-white dark:bg-[#182420]">
          <div className="flex items-center justify-between text-xs text-[#52635C] dark:text-[#94A39E]">
            <span>Revenue / Pickup</span>
            <TrendingUp className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
          </div>
          <div className="font-data text-2xl font-bold text-[#16A34A] dark:text-[#4ADE80]">
            ₹{avgRevenuePerPickupInr.toLocaleString('en-IN')}
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            {overallGrossMarginPct}% wholesale margin
          </p>
        </SpotlightSpecCard>

        <SpotlightSpecCard className="p-5 space-y-1.5 bg-white dark:bg-[#182420]">
          <div className="flex items-center justify-between text-xs text-[#52635C] dark:text-[#94A39E]">
            <span>Cost / Pickup</span>
            <Truck className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
          </div>
          <div className="font-data text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
            ₹{avgCostPerPickupInr.toLocaleString('en-IN')}
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            Partner + ₹{ECONOMICS_CONFIG.baseLogisticsCostPerStopInr} EV stop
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
            ₹{avgProfitPerPickupInr.toLocaleString('en-IN')}
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            Before B2B RWA fees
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

        <SpotlightSpecCard className="p-5 space-y-1.5 bg-white dark:bg-[#182420]">
          <div className="flex items-center justify-between text-xs text-[#52635C] dark:text-[#94A39E]">
            <span>B2B Society Fees</span>
            <Building2 className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
          </div>
          <div className="font-data text-2xl font-bold text-[#1B4332] dark:text-[#4ADE80]">
            ₹{totalSocietyFeesAll.toLocaleString('en-IN')}
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            {activeSocieties.length} societies / month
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
                {whatIfEnabled ? 'Simulated overlay ON' : 'Showing actuals'}
              </span>
            </div>
            <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
              Test hypothetical partner pay models, wholesale markups, and society fees on top of your real bookings without changing saved Firestore data.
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
                <span>Reset to actuals</span>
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
                Pay Per Kg (₹{ECONOMICS_CONFIG.partnerRatePerKgInr}/kg)
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                    What-if Wholesale Markup
                  </span>
                  <span className="font-data font-bold text-[#16A34A] dark:text-[#4ADE80]">
                    {simWholesaleMultiplier.toFixed(2)}x (+
                    {Math.round((simWholesaleMultiplier - 1) * 100)}%)
                  </span>
                </div>
                <input
                  type="range"
                  min="1.15"
                  max="1.45"
                  step="0.01"
                  value={simWholesaleMultiplier}
                  onChange={(e) => setSimWholesaleMultiplier(parseFloat(e.target.value))}
                  className="w-full accent-[#1B4332] dark:accent-[#40916C] cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                    What-if Uniform Monthly Society Fee
                  </span>
                  <span className="font-data font-bold text-[#1B4332] dark:text-[#40916C]">
                    {simSocietyFeeOverride === null
                      ? 'Using each society’s saved fee'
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
              </div>
            </div>
          </div>
        )}
      </UnfoldReveal>

      {/* Revenue vs Cost Chart */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#1E293B] dark:text-[#F1F5F3]">
              Society Economics Breakdown {isDemoMode ? '(Demo data)' : '(Firestore actuals)'}
            </h3>
            <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
              Household payout, wholesale revenue, and net contribution (including monthly society retainers).
            </p>
          </div>
        </div>

        <div className="h-64 sm:h-72 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 25 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(val) => `₹${val}`} />
              <Tooltip
                formatter={(value: any) => [`₹${Number(value).toLocaleString('en-IN')}`, '']}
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
              <Bar dataKey="wholesaleRevenue" name="Wholesale Revenue (₹)" fill="#1B4332" radius={[4, 4, 0, 0]} />
              <Bar dataKey="netProfit" name="Net Contribution (₹)" fill="#16A34A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Totals Per Society Table with Inline B2B Fee & Sponsor Editor */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#1E293B] dark:text-[#F1F5F3]">
              Totals Per Apartment Society ({filteredSocieties.length} societies)
            </h3>
            <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
              Real pickup counts, kg collected, wholesale margins, monthly RWA (housing society committee) fee, and sponsor partner.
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
                <th className="py-3 px-3 font-semibold text-right">Wholesale</th>
                <th className="py-3 px-3 font-semibold text-right">Op Cost</th>
                <th className="py-3 px-3 font-semibold text-right">Monthly Fee</th>
                <th className="py-3 px-4 font-semibold text-right">Net Total</th>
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
                    <td className="py-3 px-3 text-right font-data font-semibold text-[#1B4332] dark:text-[#4ADE80]">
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
                        `₹${soc.monthlySocietyFee.toLocaleString('en-IN')}`
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-data font-bold text-[#16A34A] dark:text-[#4ADE80]">
                      ₹{soc.netContributionProfit.toLocaleString('en-IN')}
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
                <td className="py-3 px-3 text-right font-data text-[#1B4332] dark:text-[#4ADE80]">
                  ₹{totalSocietyFeesAll.toLocaleString('en-IN')}
                </td>
                <td className="py-3 px-4 text-right font-data text-base text-[#16A34A] dark:text-[#4ADE80]">
                  ₹{totalNetProfitAll.toLocaleString('en-IN')}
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
