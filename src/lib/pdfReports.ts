import { jsPDF } from 'jspdf';
import type { Booking, ImpactStats, UserProfile } from '../types';
import { SUBSCRIPTION_PLANS } from '../config/economicsConfig';

export interface MonthlyImpactSummary {
  monthLabel: string;
  monthSlug: string;
  kgRecycled: number;
  co2SavedKg: number;
  moneyEarnedInr: number;
  pickupsCount: number;
  isRealMonthlyData: boolean;
  bookingsInMonth: Booking[];
}

/**
 * Computes real monthly recycling metrics for a subscriber from their Firestore bookings.
 * Counts non-cancelled bookings created in the current calendar month (prioritizing completed
 * pickups when available so the report stays honest and never invents fake numbers).
 */
export function computeMonthlyImpactSummary(
  userBookings: Booking[],
  referenceDate: Date = new Date()
): MonthlyImpactSummary {
  const targetYear = referenceDate.getFullYear();
  const targetMonth = referenceDate.getMonth();

  const monthLabel = referenceDate.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
  const monthSlug = `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}`;

  const bookingsInMonth = userBookings.filter((b) => {
    if (b.status === 'cancelled') return false;
    const rawDate = b.createdAt || b.updatedAt;
    if (!rawDate) return false;
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) return false;
    return parsed.getFullYear() === targetYear && parsed.getMonth() === targetMonth;
  });

  const completedInMonth = bookingsInMonth.filter((b) => b.status === 'paid_completed');
  // Prefer completed pickups for settled cash; fall back to all non-cancelled bookings in the month if none completed yet
  const sourceBookings = completedInMonth.length > 0 ? completedInMonth : bookingsInMonth;

  const kgRecycled = Number(
    sourceBookings.reduce((sum, b) => sum + Number(b.estimatedWeightTotal || 0), 0).toFixed(1)
  );
  const moneyEarnedInr = Math.round(
    sourceBookings.reduce((sum, b) => sum + Number(b.estimatedPayoutTotal || 0), 0)
  );
  // Conservative average CO2 factor (1.6 kg CO2e saved per kg household scrap diverted)
  const co2SavedKg = Number((kgRecycled * 1.6).toFixed(1));

  return {
    monthLabel,
    monthSlug,
    kgRecycled,
    co2SavedKg,
    moneyEarnedInr,
    pickupsCount: sourceBookings.length,
    isRealMonthlyData: sourceBookings.length > 0,
    bookingsInMonth: sourceBookings,
  };
}

/**
 * Generates and downloads a real PDF file for a Priority/Gold subscriber's Monthly Impact Report
 * containing kg recycled, CO2 saved, money earned, and itemized pickup records.
 */
export function downloadMonthlyImpactReportPdf(params: {
  user: UserProfile;
  userBookings: Booking[];
  fallbackStats?: ImpactStats;
  cityName?: string;
}): MonthlyImpactSummary {
  const { user, userBookings, fallbackStats, cityName = 'Bengaluru' } = params;
  const summary = computeMonthlyImpactSummary(userBookings);
  const planObj = SUBSCRIPTION_PLANS.find((p) => p.id === user.subscriptionPlan);
  const planLabel = planObj ? `${planObj.name} (Rs. ${planObj.monthlyFeeInr}/mo)` : 'Priority Member';

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  let y = 0;

  // Forest-green brand header banner
  doc.setFillColor(27, 67, 50); // #1B4332
  doc.rect(0, 0, pageWidth, 108, 'F');

  doc.setTextColor(251, 191, 36); // #FBBF24
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('RESCRAP PRIORITY MEMBERSHIP · MONTHLY IMPACT REPORT', margin, 36);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text(`Household Circular Report — ${summary.monthLabel}`, margin, 64);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(220, 235, 226);
  doc.text(
    `Generated on ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · ${cityName}`,
    margin,
    86
  );

  y = 132;

  // Member Details Box
  doc.setFillColor(247, 250, 248);
  doc.setDrawColor(226, 232, 229);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 66, 8, 8, 'FD');

  doc.setTextColor(82, 99, 92);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('SUBSCRIBER', margin + 16, y + 20);
  doc.text('ACTIVE PLAN', margin + 210, y + 20);
  doc.text('RENEWAL DATE', margin + 390, y + 20);

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text((user.name || 'Resident').slice(0, 28), margin + 16, y + 38);
  doc.text(planLabel.slice(0, 28), margin + 210, y + 38);
  doc.text(user.subscriptionRenewsAt || 'Active Monthly', margin + 390, y + 38);

  doc.setTextColor(82, 99, 92);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text((user.email || '').slice(0, 36), margin + 16, y + 54);

  y += 88;

  // Monthly KPI Section Header
  doc.setTextColor(27, 67, 50);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`${summary.monthLabel} Verified Summary`, margin, y);
  y += 14;

  // 3 KPI Cards (kg recycled, CO2 saved, money earned)
  const cardGap = 14;
  const cardWidth = (pageWidth - margin * 2 - cardGap * 2) / 3;
  const kpis = [
    {
      label: 'SCRAP RECYCLED',
      value: `${summary.kgRecycled.toFixed(1)} kg`,
      sub: `${summary.pickupsCount} pickup${summary.pickupsCount === 1 ? '' : 's'} this month`,
      accent: [27, 67, 50] as const,
    },
    {
      label: 'CO2 EMISSIONS SAVED',
      value: `${summary.co2SavedKg.toFixed(1)} kg`,
      sub: `${(summary.kgRecycled * 0.02).toFixed(2)} trees equivalent`,
      accent: [22, 163, 74] as const,
    },
    {
      label: 'MONEY EARNED',
      value: `Rs. ${summary.moneyEarnedInr.toLocaleString('en-IN')}`,
      sub: 'Zero small-pickup fees',
      accent: [217, 119, 6] as const,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (cardWidth + cardGap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 229);
    doc.roundedRect(x, y, cardWidth, 82, 8, 8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 99, 92);
    doc.text(kpi.label, x + 14, y + 22);

    doc.setFontSize(19);
    doc.setTextColor(kpi.accent[0], kpi.accent[1], kpi.accent[2]);
    doc.text(kpi.value, x + 14, y + 48);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 99, 92);
    doc.text(kpi.sub, x + 14, y + 66);
  });

  y += 108;

  // Itemized Pickups Table
  doc.setTextColor(27, 67, 50);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Pickups Included in This Month’s Report', margin, y);
  y += 16;

  if (summary.bookingsInMonth.length === 0) {
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(217, 119, 6);
    doc.roundedRect(margin, y, pageWidth - margin * 2, 54, 8, 8, 'FD');
    doc.setTextColor(120, 53, 15);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('No pickups recorded in Firestore for this calendar month yet.', margin + 14, y + 22);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(
      'Book your next weekly building pickup to see verified kg, CO2 savings, and UPI payouts appear here automatically.',
      margin + 14,
      y + 39
    );
    y += 74;
  } else {
    // Table Header
    doc.setFillColor(238, 244, 240);
    doc.rect(margin, y, pageWidth - margin * 2, 24, 'F');
    doc.setTextColor(27, 67, 50);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Booking ID', margin + 10, y + 16);
    doc.text('Date / Building', margin + 110, y + 16);
    doc.text('Weight (kg)', margin + 310, y + 16);
    doc.text('CO2 (kg)', margin + 380, y + 16);
    doc.text('Payout (Rs.)', margin + 440, y + 16);
    y += 28;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(9);

    summary.bookingsInMonth.slice(0, 14).forEach((b, idx) => {
      if (idx % 2 === 1) {
        doc.setFillColor(247, 250, 248);
        doc.rect(margin, y - 12, pageWidth - margin * 2, 22, 'F');
      }
      const weight = Number(b.estimatedWeightTotal || 0);
      const co2 = Number((weight * 1.6).toFixed(1));
      const payout = Math.round(Number(b.estimatedPayoutTotal || 0));
      const buildingLabel = `${b.pickupDate || 'Scheduled'} · ${(b.societyName || b.city || '').slice(0, 20)}`;

      doc.text(String(b.id).slice(0, 14), margin + 10, y + 3);
      doc.text(buildingLabel.slice(0, 34), margin + 110, y + 3);
      doc.text(weight.toFixed(1), margin + 310, y + 3);
      doc.text(co2.toFixed(1), margin + 380, y + 3);
      doc.text(`Rs. ${payout.toLocaleString('en-IN')}`, margin + 440, y + 3);
      y += 22;
    });
    y += 14;
  }

  // Optional Lifetime Account Summary Footer Box (clearly separated from monthly numbers)
  if (fallbackStats) {
    doc.setFillColor(247, 250, 248);
    doc.setDrawColor(226, 232, 229);
    doc.roundedRect(margin, y, pageWidth - margin * 2, 56, 8, 8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(27, 67, 50);
    doc.text('All-Time Account Totals (Lifetime Profile Reference)', margin + 14, y + 20);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(82, 99, 92);
    doc.text(
      `Total Diverted: ${fallbackStats.totalScrapRecycledKg.toFixed(1)} kg  |  CO2 Saved: ${fallbackStats.co2FootprintSavedKg.toFixed(1)} kg  |  Lifetime Payouts: Rs. ${Math.round(fallbackStats.totalEarningsInr).toLocaleString('en-IN')}`,
      margin + 14,
      y + 39
    );
    y += 74;
  }

  // Footer
  doc.setDrawColor(226, 232, 229);
  doc.line(margin, 780, pageWidth - margin, 780);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'ReScrap Circular Household Ledger · Verified digital-scale weighing · Generated from your saved account bookings.',
    margin,
    798
  );

  const safeName = (user.name || 'resident').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`rescrap-monthly-impact-${safeName}-${summary.monthSlug}.pdf`);

  return summary;
}

export interface SocietyPdfReportParams {
  societyName: string;
  societyId: string;
  city: string;
  area: string;
  pincode: string;
  periodLabel: string;
  kgRecycled: number;
  co2SavedKg: number;
  treesSaved: number;
  participatingHomes: number;
  rwaFundEarningsInr: number;
  monthlySocietyFeeInr: number;
  sponsorshipPartner: string;
  breakdown: { category: string; weightKg: number }[];
  isDemoData: boolean;
  pickupsCount: number;
}

/**
 * Generates and downloads a real PDF sustainability & B2B stewardship report
 * for a housing society (RWA) using jsPDF (replaces window.print()).
 */
export function downloadSocietySustainabilityPdf(params: SocietyPdfReportParams): void {
  const {
    societyName,
    societyId,
    city,
    area,
    pincode,
    periodLabel,
    kgRecycled,
    co2SavedKg,
    treesSaved,
    participatingHomes,
    rwaFundEarningsInr,
    monthlySocietyFeeInr,
    sponsorshipPartner,
    breakdown,
    isDemoData,
    pickupsCount,
  } = params;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  let y = 0;

  // Forest-green brand header banner
  doc.setFillColor(27, 67, 50);
  doc.rect(0, 0, pageWidth, 112, 'F');

  doc.setTextColor(251, 191, 36);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('RESCRAP SOCIETY (RWA) SUSTAINABILITY & STEWARDSHIP REPORT', margin, 34);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(21);
  doc.text(societyName.slice(0, 42), margin, 62);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(220, 235, 226);
  doc.text(
    `${area}, ${city} (${pincode}) · Period: ${periodLabel} · ID: ${societyId}`,
    margin,
    84
  );
  doc.text(
    `Data source: ${isDemoData ? 'Demo data preview (no Firestore bookings recorded for this society yet)' : `Verified Firestore bookings (${pickupsCount} pickups)`}`,
    margin,
    100
  );

  y = 134;

  // 4 KPI Cards (2x2 grid)
  const cardGap = 14;
  const cardWidth = (pageWidth - margin * 2 - cardGap) / 2;
  const kpis = [
    {
      label: 'MONTHLY SCRAP RECYCLED',
      value: `${kgRecycled.toFixed(1)} kg`,
      sub: `${pickupsCount} verified pickup${pickupsCount === 1 ? '' : 's'}`,
      accent: [27, 67, 50] as const,
    },
    {
      label: 'CO2 EMISSIONS PREVENTED',
      value: `${co2SavedKg.toFixed(1)} kg CO2`,
      sub: `${treesSaved.toFixed(1)} mature trees equivalent`,
      accent: [22, 163, 74] as const,
    },
    {
      label: 'PARTICIPATING HOMES',
      value: `${participatingHomes} flats`,
      sub: 'Active households in this society',
      accent: [30, 41, 59] as const,
    },
    {
      label: 'RWA / RESIDENT FUND EARNED',
      value: `Rs. ${Math.round(rwaFundEarningsInr).toLocaleString('en-IN')}`,
      sub: 'Transparent digital-scale payouts',
      accent: [217, 119, 6] as const,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = margin + col * (cardWidth + cardGap);
    const cardY = y + row * 82;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 229);
    doc.roundedRect(x, cardY, cardWidth, 70, 8, 8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 99, 92);
    doc.text(kpi.label, x + 14, cardY + 20);

    doc.setFontSize(18);
    doc.setTextColor(kpi.accent[0], kpi.accent[1], kpi.accent[2]);
    doc.text(kpi.value, x + 14, cardY + 44);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 99, 92);
    doc.text(kpi.sub, x + 14, cardY + 60);
  });

  y += 178;

  // B2B Society Fee & Sponsorship Summary Box
  doc.setFillColor(247, 250, 248);
  doc.setDrawColor(226, 232, 229);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 66, 8, 8, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(27, 67, 50);
  doc.text('B2B SOCIETY STEWARDSHIP & SPONSORSHIP', margin + 16, y + 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(
    `Monthly Stewardship Fee / Retainer: Rs. ${Math.round(monthlySocietyFeeInr).toLocaleString('en-IN')}/month`,
    margin + 16,
    y + 40
  );
  doc.text(
    `Sponsor Partner: ${sponsorshipPartner || 'Your brand here'}`,
    margin + 16,
    y + 56
  );

  y += 88;

  // Material Breakdown Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(27, 67, 50);
  doc.text(`Material Breakdown — ${periodLabel}`, margin, y);
  y += 16;

  doc.setFillColor(238, 244, 240);
  doc.rect(margin, y, pageWidth - margin * 2, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(27, 67, 50);
  doc.text('Material Category', margin + 12, y + 16);
  doc.text('Weight Recycled (kg)', margin + 300, y + 16);
  doc.text('Share (%)', margin + 440, y + 16);
  y += 28;

  const safeTotal = Math.max(kgRecycled, 1);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);

  if (breakdown.length === 0) {
    doc.text('No material breakdown recorded for this period yet.', margin + 12, y + 4);
    y += 24;
  } else {
    breakdown.slice(0, 10).forEach((row, idx) => {
      if (idx % 2 === 1) {
        doc.setFillColor(247, 250, 248);
        doc.rect(margin, y - 12, pageWidth - margin * 2, 22, 'F');
      }
      const sharePct = Math.round((row.weightKg / safeTotal) * 100);
      doc.text(row.category.slice(0, 38), margin + 12, y + 3);
      doc.text(`${row.weightKg.toFixed(1)} kg`, margin + 300, y + 3);
      doc.text(`${sharePct}%`, margin + 440, y + 3);
      y += 22;
    });
  }

  // Footer
  doc.setDrawColor(226, 232, 229);
  doc.line(margin, 778, pageWidth - margin, 778);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated on ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · ReScrap Circular Community Ledger · Audited digital weighing`,
    margin,
    796
  );

  const safeSlug = societyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
  const safePeriod = periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`rescrap-society-report-${safeSlug}-${safePeriod}.pdf`);
}
