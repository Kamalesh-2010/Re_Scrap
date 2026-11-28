import React, { useState, useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Building2,
  ShieldCheck,
  Download,
  Award,
  Trees,
  Droplets,
  Leaf,
  Users,
  Lock,
  FileSpreadsheet,
  CheckCircle2,
  X,
  ChevronDown,
  FileDown,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type { Booking, SocietyProfile, UserProfile, SocietyDrive } from '../types';
import { MOCK_SOCIETY } from '../data/mockData';
import {
  ECONOMICS_CONFIG,
  SOCIETY_SCHEDULES,
  type SocietySchedule,
} from '../config/economicsConfig';
import { downloadSocietySustainabilityPdf } from '../lib/pdfReports';
import { soundFx } from '../services/soundFx';
import { StickyChapterNav } from '../design-system/components';
import { PageHero, StoryChapter, PageFaqAndCta } from '../design-system/PageStory';
import { MOTION_CONFIG } from '../design-system/tokens';
import { useLiteMode } from '../context/LiteModeContext';
import { UnfoldReveal, AnimatedCounter, SpotlightSpecCard } from './FlagshipMotion';

const DEFAULT_SPONSOR_PLACEHOLDER = 'Your brand here';

interface SocietyAnalyticsDashboardProps {
  society?: SocietyProfile;
  societies?: SocietySchedule[];
  bookings?: Booking[];
  currentUser?: UserProfile | null;
  isRwaUser: boolean;
  isAdminUser?: boolean;
  onToggleRwaRole: () => void;
  onOpenAuthModal?: () => void;
  onNavigateToBookPickup?: () => void;
  onUpdateSocietyEconomics?: (
    societyId: string,
    updates: { monthlySocietyFeeInr: number; sponsorshipPartner: string }
  ) => Promise<void>;
  drives?: SocietyDrive[];
  onCreateDrive?: (drive: SocietyDrive) => void;
  onPledgeDrive?: (driveId: string, addKg: number) => void;
}

const DEFAULT_DRIVES: SocietyDrive[] = [
  {
    id: 'drv-hsr-oct',
    title: 'Diwali Cleanout & E-Waste Mega Drive',
    societyName: 'Green Glen Heights RWA',
    city: 'Bengaluru',
    targetKg: 800,
    currentKg: 540,
    bonusPercent: 12,
    date: 'This Sunday',
    timeWindow: '08:30 AM - 02:00 PM',
    participantsCount: 46,
    status: 'active',
  },
  {
    id: 'drv-kor-nov',
    title: 'Zero-Plastic Carton & PET Weekend',
    societyName: 'Green Glen Heights RWA',
    city: 'Bengaluru',
    targetKg: 500,
    currentKg: 195,
    bonusPercent: 8,
    date: 'Next Saturday',
    timeWindow: '09:00 AM - 01:00 PM',
    participantsCount: 21,
    status: 'upcoming',
  },
];

const SOCIETY_FAQS = [
  {
    q: 'What is an RWA (Residents Welfare Association) society plan?',
    a: 'Your housing society committee schedules one weekly pickup day for all flats, cutting pickup costs and generating a downloadable monthly sustainability PDF.',
  },
  {
    q: 'How are monthly society numbers calculated?',
    a: 'Totals are aggregated from real non-cancelled Firestore bookings for the selected society. When a society has no bookings yet, a clearly labelled Demo data preview can be shown.',
  },
  {
    q: 'Can individual residents still pledge to drives?',
    a: 'Yes. Any resident can pledge +10 kg to an active drive or schedule a new tower drive.',
  },
];

export const SocietyAnalyticsDashboard: React.FC<SocietyAnalyticsDashboardProps> = ({
  society = MOCK_SOCIETY,
  societies = SOCIETY_SCHEDULES,
  bookings = [],
  isRwaUser,
  isAdminUser = false,
  onToggleRwaRole,
  onOpenAuthModal,
  onNavigateToBookPickup,
  onUpdateSocietyEconomics,
  drives = DEFAULT_DRIVES,
  onCreateDrive,
  onPledgeDrive,
}) => {
  const { isLiteMode } = useLiteMode();
  const prefersReduced = useReducedMotion();
  const staticMode = Boolean(isLiteMode || prefersReduced);

  const societyList = societies.length > 0 ? societies : SOCIETY_SCHEDULES;
  const [selectedSocietyId, setSelectedSocietyId] = useState<string>(societyList[0]?.id || 'soc-blr-green-glen');
  const [isCsrModalOpen, setIsCsrModalOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [newDriveTitle, setNewDriveTitle] = useState('');
  const [newDriveTarget, setNewDriveTarget] = useState(600);
  const [pledgedDrives, setPledgedDrives] = useState<Record<string, boolean>>({});
  const [editingB2B, setEditingB2B] = useState(false);
  const [feeInput, setFeeInput] = useState('');
  const [sponsorInput, setSponsorInput] = useState('');
  const [savingB2B, setSavingB2B] = useState(false);

  const activeSocietySchedule = useMemo(
    () => societyList.find((s) => s.id === selectedSocietyId) || societyList[0],
    [societyList, selectedSocietyId]
  );

  const currentMonthLabel = useMemo(
    () =>
      new Date().toLocaleDateString('en-IN', {
        month: 'long',
        year: 'numeric',
      }),
    []
  );

  // Filter real non-cancelled bookings belonging to the selected society
  const societyRealBookings = useMemo(() => {
    if (!activeSocietySchedule) return [];
    const targetName = activeSocietySchedule.name.trim().toLowerCase();
    return bookings.filter(
      (b) =>
        b.status !== 'cancelled' &&
        (b.societyId === activeSocietySchedule.id ||
          (b.societyName && b.societyName.trim().toLowerCase() === targetName))
    );
  }, [bookings, activeSocietySchedule]);

  const hasRealData = societyRealBookings.length > 0;

  // Compute live society analytics from real Firestore bookings, falling back to clearly labelled Demo data if 0 bookings exist
  const analytics = useMemo(() => {
    if (hasRealData) {
      const totalWasteDivertedKg = Number(
        societyRealBookings
          .reduce((sum, b) => sum + Number(b.estimatedWeightTotal || 0), 0)
          .toFixed(1)
      );
      const totalEarningsInr = Math.round(
        societyRealBookings.reduce((sum, b) => sum + Number(b.estimatedPayoutTotal || 0), 0)
      );
      const co2PreventedKg = Number((totalWasteDivertedKg * 1.6).toFixed(1));
      const treesSaved = Number((totalWasteDivertedKg * 0.02).toFixed(1));
      const waterConservedLiters = Math.round(totalWasteDivertedKg * 26);

      // Unique residents from bookings
      const residentMap = new Map<
        string,
        { id: string; name: string; flatNumber: string; emailId: string; totalKgDiverted: number; totalEarningsGenerated: number; pointsEarned: number }
      >();
      const catTotals = new Map<string, number>();

      societyRealBookings.forEach((b, idx) => {
        const key = (b.userId || b.phone || b.customerName || `res-${idx}`).toLowerCase();
        const existing = residentMap.get(key);
        const kg = Number(b.estimatedWeightTotal || 0);
        const inr = Math.round(Number(b.estimatedPayoutTotal || 0));
        if (existing) {
          existing.totalKgDiverted = Number((existing.totalKgDiverted + kg).toFixed(1));
          existing.totalEarningsGenerated += inr;
          existing.pointsEarned += inr;
        } else {
          residentMap.set(key, {
            id: key,
            name: b.customerName || 'Resident',
            flatNumber: (b.address || '').split(',')[0] || activeSocietySchedule.area,
            emailId: '',
            totalKgDiverted: Number(kg.toFixed(1)),
            totalEarningsGenerated: inr,
            pointsEarned: inr,
          });
        }

        (b.selectedItems || []).forEach((it) => {
          const catLabel =
            it.category === 'paper'
              ? 'Paper & Books'
              : it.category === 'cardboard'
              ? 'Cardboard & Boxes'
              : it.category === 'plastic'
              ? 'Plastic Bottles & HDPE'
              : it.category === 'metal'
              ? 'Metals & Wire'
              : it.category === 'ewaste'
              ? 'E-Waste & Appliances'
              : 'Glass & Textiles';
          catTotals.set(catLabel, Number(((catTotals.get(catLabel) || 0) + Number(it.estimatedWeightKg || 0)).toFixed(1)));
        });
      });

      const residents = Array.from(residentMap.values()).sort(
        (a, b) => b.totalKgDiverted - a.totalKgDiverted
      );
      const breakdown = Array.from(catTotals.entries())
        .map(([category, weightKg]) => ({ category, weightKg }))
        .sort((a, b) => b.weightKg - a.weightKg);

      return {
        isDemoData: false,
        periodLabel: currentMonthLabel,
        totalWasteDivertedKg,
        totalEarningsInr,
        co2PreventedKg,
        treesSaved,
        waterConservedLiters,
        participatingHomes: Math.max(
          residents.length,
          activeSocietySchedule?.participatingHomesCount || 0
        ),
        residents,
        breakdown:
          breakdown.length > 0
            ? breakdown
            : [{ category: 'Mixed Recyclables', weightKg: totalWasteDivertedKg }],
      };
    }

    // Clearly labelled Demo data fallback when 0 real bookings exist for this society yet
    const fallbackMonth = society.monthData[0];
    return {
      isDemoData: true,
      periodLabel: `${fallbackMonth.month} (Demo data)`,
      totalWasteDivertedKg: fallbackMonth.totalWasteDivertedKg,
      totalEarningsInr: fallbackMonth.totalEarningsInr,
      co2PreventedKg: fallbackMonth.co2PreventedKg,
      treesSaved: fallbackMonth.treesSaved,
      waterConservedLiters: fallbackMonth.waterConservedLiters,
      participatingHomes:
        activeSocietySchedule?.participatingHomesCount || fallbackMonth.activeResidentsCount,
      residents: society.residents,
      breakdown: fallbackMonth.breakdown,
    };
  }, [hasRealData, societyRealBookings, activeSocietySchedule, currentMonthLabel, society]);

  const monthlySocietyFeeInr = Math.max(
    0,
    Number(
      activeSocietySchedule?.monthlySocietyFeeInr ??
        society.monthlySocietyFeeInr ??
        ECONOMICS_CONFIG.defaultSocietyMonthlyFeeInr
    )
  );
  const sponsorshipPartner =
    activeSocietySchedule?.sponsorshipPartner || DEFAULT_SPONSOR_PLACEHOLDER;
  const totalSocietyProgramValueInr = analytics.totalEarningsInr + monthlySocietyFeeInr;

  const activeDrivesList = drives.length > 0 ? drives : DEFAULT_DRIVES;
  const totalDriveKg = activeDrivesList.reduce((acc, d) => acc + d.currentKg, 0);

  const chapters = isRwaUser
    ? [
        { id: 'overview', label: 'Overview' },
        { id: 'charts', label: 'Charts' },
        { id: 'drives', label: 'Drives' },
        { id: 'faq', label: 'FAQ' },
      ]
    : [
        { id: 'overview', label: 'Overview' },
        { id: 'drives', label: 'Drives' },
        { id: 'rwa-portal', label: 'RWA portal' },
        { id: 'faq', label: 'FAQ' },
      ];

  const handleDownloadRealPdf = () => {
    soundFx.playClick();
    downloadSocietySustainabilityPdf({
      societyName: activeSocietySchedule?.name || society.name,
      societyId: activeSocietySchedule?.id || society.societyId,
      city: activeSocietySchedule?.city || 'Bengaluru',
      area: activeSocietySchedule?.area || society.address,
      pincode: activeSocietySchedule?.pincode || society.pincode,
      periodLabel: analytics.periodLabel,
      kgRecycled: analytics.totalWasteDivertedKg,
      co2SavedKg: analytics.co2PreventedKg,
      treesSaved: analytics.treesSaved,
      participatingHomes: analytics.participatingHomes,
      rwaFundEarningsInr: analytics.totalEarningsInr,
      monthlySocietyFeeInr,
      sponsorshipPartner,
      breakdown: analytics.breakdown,
      isDemoData: analytics.isDemoData,
      pickupsCount: societyRealBookings.length,
    });
    setExportNotice(
      `Downloaded Sustainability PDF for ${activeSocietySchedule?.name || society.name}.`
    );
    setTimeout(() => setExportNotice(null), 4000);
  };

  const handleExportCsv = () => {
    soundFx.playClick();
    const headers =
      'Data Source,Resident Name,Flat Number,Total Kg Diverted,Fund Contribution INR,Points Earned\n';
    const sourceTag = analytics.isDemoData ? 'Demo data' : 'Firestore actuals';
    const rows = analytics.residents
      .map(
        (r) =>
          `"${sourceTag}","${r.name}","${r.flatNumber}",${r.totalKgDiverted},${r.totalEarningsGenerated},${r.pointsEarned}`
      )
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `ReScrap_Society_Report_${(activeSocietySchedule?.id || 'society')}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportNotice('Society ledger CSV downloaded.');
    setTimeout(() => setExportNotice(null), 3500);
  };

  const handleSaveB2B = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateSocietyEconomics || !activeSocietySchedule) return;
    setSavingB2B(true);
    try {
      await onUpdateSocietyEconomics(activeSocietySchedule.id, {
        monthlySocietyFeeInr: Math.max(0, Number.parseInt(feeInput, 10) || 0),
        sponsorshipPartner: sponsorInput.trim() || DEFAULT_SPONSOR_PLACEHOLDER,
      });
      setEditingB2B(false);
      setExportNotice('Updated society fee & sponsor partner in Firestore.');
      setTimeout(() => setExportNotice(null), 3500);
    } catch (err) {
      console.warn('Society B2B update failed:', err);
      setExportNotice('Could not save (verified admin sign-in required).');
      setTimeout(() => setExportNotice(null), 4000);
    } finally {
      setSavingB2B(false);
    }
  };

  const handleScheduleNewDrive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDriveTitle.trim()) return;
    soundFx.playPayoutSuccess();
    const created: SocietyDrive = {
      id: `drv-${Date.now()}`,
      title: newDriveTitle.trim(),
      societyName: activeSocietySchedule?.name || society.name,
      city: activeSocietySchedule?.city || 'Bengaluru',
      targetKg: Math.max(100, Number(newDriveTarget) || 500),
      currentKg: 25,
      bonusPercent: 10,
      date: 'Next Sunday',
      timeWindow: '09:00 AM - 01:00 PM',
      participantsCount: 1,
      status: 'upcoming',
    };
    if (onCreateDrive) onCreateDrive(created);
    setNewDriveTitle('');
    setExportNotice(`Scheduled "${created.title}" for ${created.societyName}.`);
    setTimeout(() => setExportNotice(null), 3500);
  };

  const DrivesBoardSection = (
    <StoryChapter
      id="drives"
      label="Apartment Cleanout Drives"
      title="Community drives & collective bonus goals"
      copy="Pledge household scrap to unlock collective RWA (housing society committee) bonus payouts."
    >
      <div className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeDrivesList.map((drive) => {
            const pct = Math.min(
              100,
              Math.round((drive.currentKg / Math.max(drive.targetKg, 1)) * 100)
            );
            const hasPledged = Boolean(pledgedDrives[drive.id]);
            return (
              <SpotlightSpecCard
                key={drive.id}
                className="p-5 space-y-4 flex flex-col justify-between bg-[#F7FAF8] dark:bg-[#0F1714]"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-data font-bold text-[#1B4332] dark:text-[#4ADE80]">
                      +{drive.bonusPercent}% Society Bonus
                    </span>
                    <span className="font-data text-[#52635C] dark:text-[#94A39E]">
                      {drive.date} · {drive.timeWindow}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                    {drive.title}
                  </h3>
                  <div className="text-sm text-[#52635C] dark:text-[#94A39E]">
                    {drive.societyName} · {drive.participantsCount} flats participating
                  </div>
                </div>

                <div className="space-y-2.5 pt-2">
                  <div className="flex justify-between text-xs font-data">
                    <span className="text-[#1B4332] dark:text-[#40916C] font-bold tabular-nums">
                      {drive.currentKg} / {drive.targetKg} kg
                    </span>
                    <span className="text-[#1E293B] dark:text-[#F1F5F3] font-semibold tabular-nums">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#E2E8E5] dark:bg-[#263630] overflow-hidden">
                    <motion.div
                      initial={staticMode ? { scaleX: pct / 100 } : { scaleX: 0 }}
                      whileInView={{ scaleX: pct / 100 }}
                      viewport={{ once: true }}
                      transition={{ duration: staticMode ? 0.1 : 0.7, ease: MOTION_CONFIG.ease }}
                      className="h-full w-full origin-left bg-[#1B4332] dark:bg-[#40916C] rounded-full"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={hasPledged}
                    onClick={() => {
                      soundFx.playClick();
                      setPledgedDrives((p) => ({ ...p, [drive.id]: true }));
                      if (onPledgeDrive) onPledgeDrive(drive.id, 10);
                    }}
                    className={`min-h-[44px] w-full py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                      hasPledged
                        ? 'bg-[#EEF4F0] dark:bg-[#182420] text-[#16A34A] dark:text-[#4ADE80] border border-[#E2E8E5] dark:border-[#263630] cursor-default'
                        : 'bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#2D6A4F] text-white dark:text-[#0F1714]'
                    }`}
                  >
                    {hasPledged ? 'Pledged +10 kg to Goal' : 'Pledge +10 kg & Join Drive'}
                  </button>
                </div>
              </SpotlightSpecCard>
            );
          })}
        </div>

        <form
          onSubmit={handleScheduleNewDrive}
          className="p-4 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-[#52635C] dark:text-[#94A39E] mb-1">
              Schedule New Apartment Drive
            </label>
            <input
              type="text"
              value={newDriveTitle}
              onChange={(e) => setNewDriveTitle(e.target.value)}
              placeholder="e.g. Tower B Paper & E-Waste Cleanout"
              className="w-full min-h-[44px] rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] px-3 py-2 text-sm text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#52635C] dark:text-[#94A39E] mb-1">
              Target (kg)
            </label>
            <input
              type="number"
              min={100}
              max={5000}
              value={newDriveTarget}
              onChange={(e) => setNewDriveTarget(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] px-3 py-2 text-sm text-[#1E293B] dark:text-[#F1F5F3] font-data focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] py-2 px-4 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#337A5A] text-white dark:text-[#0F1714] font-semibold text-sm cursor-pointer"
          >
            + Schedule Drive
          </button>
        </form>
      </div>
    </StoryChapter>
  );

  if (!isRwaUser) {
    return (
      <div className="max-w-6xl mx-auto pt-4 pb-24 lg:pb-16 space-y-12">
        <PageHero
          id="overview"
          eyebrow={`Community Drives · ${activeSocietySchedule?.name || society.name}`}
          title="Recycle together with your apartment society"
          supportText="Join weekend complex drives or open the RWA (Residents Welfare Association) dashboard to download verified monthly sustainability PDFs."
          stat={{
            label: 'Total Pledged in Active Drives',
            value: totalDriveKg,
            suffix: ' kg',
            note: `${activeDrivesList.length} apartment drives open`,
          }}
        />

        <StickyChapterNav chapters={chapters} ariaLabel="Society drive sections" />

        {DrivesBoardSection}

        <StoryChapter
          id="rwa-portal"
          label="RWA Secretary Portal"
          title="Society scrap treasury & downloadable sustainability PDFs"
          copy="For housing society committees (RWAs) to track kg recycled, CO₂ saved, participating homes, and monthly stewardship reports."
        >
          <div className="max-w-3xl mx-auto rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-8 sm:p-10 text-center space-y-6">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] flex items-center justify-center text-[#1B4332] dark:text-[#40916C]">
              <Lock className="h-7 w-7" />
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                id="btn-unlock-rwa-demo"
                onClick={onToggleRwaRole}
                className="min-h-[44px] w-full sm:w-auto px-6 py-3 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#2D6A4F] text-white dark:text-[#0F1714] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Building2 className="h-4 w-4" />
                <span>Open RWA Secretary Dashboard</span>
              </button>

              {onOpenAuthModal && (
                <button
                  type="button"
                  id="btn-rwa-secretary-login"
                  onClick={onOpenAuthModal}
                  className="min-h-[44px] w-full sm:w-auto px-6 py-3 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] hover:bg-[#E2E8E5] dark:hover:bg-[#20302A] text-[#1E293B] dark:text-[#F1F5F3] font-semibold text-sm border border-[#E2E8E5] dark:border-[#263630] cursor-pointer"
                >
                  Sign In with Society Email
                </button>
              )}
            </div>
          </div>
        </StoryChapter>

        <PageFaqAndCta
          faqId="faq"
          faqs={SOCIETY_FAQS}
          cta={{
            kicker: 'Society Recycling',
            title: 'Schedule your flat pickup on building collection day',
            copy: 'Every doorstep pickup automatically counts toward your apartment complex monthly report.',
            buttonLabel: 'Book a pickup',
            onAction: () => onNavigateToBookPickup?.(),
          }}
        />
      </div>
    );
  }

  const chartData = analytics.residents.slice(0, 8).map((resident) => ({
    name: resident.name.replace('Mr. ', '').replace('Mrs. ', '').replace('Dr. ', ''),
    kg: resident.totalKgDiverted,
    earnings: resident.totalEarningsGenerated,
  }));

  return (
    <div className="max-w-6xl mx-auto pt-4 pb-24 lg:pb-16 space-y-12">
      <PageHero
        id="overview"
        eyebrow={`RWA (Residents Welfare Association) Portal · ${analytics.isDemoData ? 'Demo data preview' : 'Verified Firestore data'}`}
        title={`${activeSocietySchedule?.name || society.name}`}
        supportText={`${activeSocietySchedule?.area || society.address}, ${activeSocietySchedule?.city || 'Bengaluru'} · Weekly pickup day: ${activeSocietySchedule?.weeklyCollectionDay || 'Tuesday'}.`}
        stat={{
          label: `Monthly Recycled (${analytics.periodLabel})`,
          value: analytics.totalWasteDivertedKg,
          suffix: ' kg',
          note: `₹${totalSocietyProgramValueInr.toLocaleString('en-IN')} total (₹${analytics.totalEarningsInr.toLocaleString('en-IN')} resident/RWA fund + ₹${monthlySocietyFeeInr.toLocaleString('en-IN')} monthly fee)`,
        }}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <select
                id="select-society-building"
                value={selectedSocietyId}
                onChange={(e) => setSelectedSocietyId(e.target.value)}
                className="min-h-[44px] appearance-none bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] rounded-xl py-2.5 pl-4 pr-9 text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C] cursor-pointer"
              >
                {societyList.map((soc) => (
                  <option key={soc.id} value={soc.id}>
                    {soc.name} ({soc.city})
                  </option>
                ))}
              </select>
              <ChevronDown className="h-4 w-4 text-[#52635C] dark:text-[#94A39E] absolute right-3 top-3.5 pointer-events-none" />
            </div>

            <button
              type="button"
              id="btn-download-society-pdf-top"
              onClick={handleDownloadRealPdf}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#2D6A4F] text-white dark:text-[#0F1714] font-semibold text-sm flex items-center gap-1.5 cursor-pointer"
            >
              <FileDown className="h-4 w-4" />
              <span>Download PDF Report</span>
            </button>

            <button
              type="button"
              id="btn-download-society-csv"
              onClick={handleExportCsv}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] text-[#1E293B] dark:text-[#F1F5F3] font-semibold text-sm flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4 text-[#1B4332] dark:text-[#40916C]" />
              <span>CSV</span>
            </button>
          </div>
        }
      />

      <StickyChapterNav chapters={chapters} ariaLabel="Society analytics sections" />

      {analytics.isDemoData && (
        <div className="p-4 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] text-sm text-[#52635C] dark:text-[#94A39E] flex flex-wrap items-center justify-between gap-3">
          <span>
            <strong className="text-[#1E293B] dark:text-[#F1F5F3]">Demo data:</strong> No Firestore pickups have been booked for{' '}
            <strong>{activeSocietySchedule?.name}</strong> yet. Book a pickup in this building to switch to live numbers automatically.
          </span>
          <span className="px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#4ADE80]">
            Demo data
          </span>
        </div>
      )}

      {exportNotice && (
        <div className="p-3.5 rounded-xl bg-[#EEF4F0] dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] text-sm text-[#16A34A] dark:text-[#4ADE80] font-medium flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* 4 Spotlight KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SpotlightSpecCard className="p-6 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#52635C] dark:text-[#94A39E]">
            <span>Monthly Kg Recycled</span>
            <Leaf className="h-4 w-4 text-[#1B4332] dark:text-[#40916C]" />
          </div>
          <div className="font-data text-3xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
            <AnimatedCounter value={analytics.totalWasteDivertedKg} suffix=" kg" />
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            {analytics.isDemoData ? 'Demo data preview' : `${societyRealBookings.length} real pickup(s)`}
          </p>
        </SpotlightSpecCard>

        <SpotlightSpecCard className="p-6 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#52635C] dark:text-[#94A39E]">
            <span>RWA Fund Earnings</span>
            <Award className="h-4 w-4 text-[#1B4332] dark:text-[#40916C]" />
          </div>
          <div className="font-data text-3xl font-bold text-[#1B4332] dark:text-[#4ADE80]">
            <AnimatedCounter value={analytics.totalEarningsInr} prefix="₹" />
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            + ₹{monthlySocietyFeeInr.toLocaleString('en-IN')}/mo stewardship fee
          </p>
        </SpotlightSpecCard>

        <SpotlightSpecCard className="p-6 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#52635C] dark:text-[#94A39E]">
            <span>Participating Homes</span>
            <Users className="h-4 w-4 text-[#1B4332] dark:text-[#40916C]" />
          </div>
          <div className="font-data text-3xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
            <AnimatedCounter value={analytics.participatingHomes} />
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            Active flats in {activeSocietySchedule?.name}
          </p>
        </SpotlightSpecCard>

        <SpotlightSpecCard className="p-6 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#52635C] dark:text-[#94A39E]">
            <span>CO₂ Saved &amp; Trees</span>
            <Trees className="h-4 w-4 text-[#1B4332] dark:text-[#40916C]" />
          </div>
          <div className="font-data text-3xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
            <AnimatedCounter value={analytics.co2PreventedKg} suffix=" kg" />
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            {analytics.treesSaved} trees · {analytics.waterConservedLiters.toLocaleString('en-IN')} L water
          </p>
        </SpotlightSpecCard>
      </div>

      {/* B2B Monthly Society Stewardship Fee & Sponsorship Banner */}
      <UnfoldReveal className="p-6 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1B4332] dark:text-[#4ADE80]">
                Monthly Society Stewardship Fee &amp; Sponsorship
              </span>
              <h3 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                ₹{monthlySocietyFeeInr.toLocaleString('en-IN')}/month · Sponsor: {sponsorshipPartner}
              </h3>
              <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
                Included in society totals ({totalSocietyProgramValueInr.toLocaleString('en-IN')} INR combined monthly value) to fund weekly EV vans and certified PDF reports.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isAdminUser && onUpdateSocietyEconomics && !editingB2B && (
              <button
                type="button"
                onClick={() => {
                  setFeeInput(String(monthlySocietyFeeInr));
                  setSponsorInput(sponsorshipPartner);
                  setEditingB2B(true);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E2E8E5] dark:border-[#263630] text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3] cursor-pointer"
              >
                Edit Fee / Sponsor
              </button>
            )}
            <button
              type="button"
              id="btn-download-sustainability-pdf"
              onClick={handleDownloadRealPdf}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#143326] text-white dark:bg-[#40916C] dark:hover:bg-[#2D6A4F] dark:text-[#0F1714] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Sustainability PDF</span>
            </button>
          </div>
        </div>

        {editingB2B && (
          <form
            onSubmit={handleSaveB2B}
            className="pt-4 border-t border-[#E2E8E5] dark:border-[#263630] grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div>
              <label className="block text-sm font-medium text-[#52635C] dark:text-[#94A39E] mb-1">
                Monthly Society Fee (₹)
              </label>
              <input
                type="number"
                min={0}
                max={500000}
                value={feeInput}
                onChange={(e) => setFeeInput(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] text-sm font-data text-[#1E293B] dark:text-[#F1F5F3]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#52635C] dark:text-[#94A39E] mb-1">
                Sponsor Partner
              </label>
              <input
                type="text"
                value={sponsorInput}
                onChange={(e) => setSponsorInput(e.target.value)}
                placeholder={DEFAULT_SPONSOR_PLACEHOLDER}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] text-sm text-[#1E293B] dark:text-[#F1F5F3]"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={savingB2B}
                className="min-h-[44px] flex-1 px-4 rounded-xl bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] text-sm font-semibold cursor-pointer"
              >
                {savingB2B ? 'Saving...' : 'Save to Firestore'}
              </button>
              <button
                type="button"
                onClick={() => setEditingB2B(false)}
                className="min-h-[44px] px-3 rounded-xl border border-[#E2E8E5] dark:border-[#263630] text-sm font-semibold text-[#52635C] dark:text-[#94A39E] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </UnfoldReveal>

      {/* Material Breakdown */}
      <UnfoldReveal className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
            Material Breakdown — {analytics.periodLabel}
          </h2>
          <span className="text-xs text-[#52635C] dark:text-[#94A39E]">
            Verified by digital scale
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {analytics.breakdown.map((item) => {
            const ratio = Math.min(
              1,
              item.weightKg / Math.max(analytics.totalWasteDivertedKg, 1)
            );
            return (
              <div
                key={item.category}
                className="p-4 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] space-y-2"
              >
                <span className="text-xs text-[#52635C] dark:text-[#94A39E] block truncate">
                  {item.category}
                </span>
                <div className="text-xl font-bold font-data text-[#1E293B] dark:text-[#F1F5F3]">
                  {item.weightKg}{' '}
                  <span className="text-xs font-normal text-[#52635C] dark:text-[#94A39E]">kg</span>
                </div>
                <div className="w-full bg-[#E2E8E5] dark:bg-[#263630] rounded-full h-1.5 overflow-hidden">
                  <motion.div
                    initial={staticMode ? { scaleX: ratio } : { scaleX: 0 }}
                    whileInView={{ scaleX: ratio }}
                    viewport={{ once: true }}
                    transition={{ duration: staticMode ? 0.1 : 0.7, ease: MOTION_CONFIG.ease }}
                    className="bg-[#1B4332] dark:bg-[#40916C] h-1.5 w-full origin-left rounded-full"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </UnfoldReveal>

      {/* Charts & Apartment Ledger */}
      <StoryChapter
        id="charts"
        label="Charts & Ledger"
        title="Resident contributions & flat ledger"
        copy="Inspect household kg diverted and export a clean CSV or PDF report for your next RWA meeting."
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <UnfoldReveal className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                Resident Contribution Chart
              </h3>
              <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
                Kilograms recycled ({analytics.isDemoData ? 'Demo data' : 'Firestore actuals'})
              </p>
            </div>

            <div className="h-64 sm:h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                  <XAxis
                    dataKey="name"
                    stroke="#52635C"
                    fontSize={11}
                    tickLine={false}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                  />
                  <YAxis stroke="#52635C" fontSize={11} tickLine={false} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-2.5 text-xs shadow-lg text-[#1E293B] dark:text-[#F1F5F3]">
                            <p className="font-semibold">{payload[0].payload.name}</p>
                            <p className="mt-1 font-data">Scrap: {payload[0].value} kg</p>
                            <p className="font-data font-bold text-[#1B4332] dark:text-[#4ADE80]">
                              Earned: ₹{payload[0].payload.earnings}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="kg" radius={[6, 6, 0, 0]} isAnimationActive={!isLiteMode}>
                    {chartData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={index === 0 ? '#1B4332' : '#40916C'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </UnfoldReveal>

          <UnfoldReveal
            delay={0.08}
            className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 space-y-4 h-full"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                  Apartment Ledger
                </h3>
                <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
                  Flat contributions to society sustainability
                </p>
              </div>
              <span className="text-xs font-data text-[#52635C] dark:text-[#94A39E]">
                {analytics.residents.length} flats
              </span>
            </div>

            <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
              {analytics.residents.map((resident, idx) => (
                <div
                  key={resident.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span className="h-6 w-6 rounded-full bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] flex items-center justify-center font-bold text-xs shrink-0 font-data">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                        {resident.name}
                      </div>
                      <div className="text-xs text-[#52635C] dark:text-[#94A39E] font-data">
                        {resident.flatNumber}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-data font-bold text-[#1B4332] dark:text-[#40916C]">
                      {resident.totalKgDiverted} kg
                    </div>
                    <div className="text-xs font-data font-semibold text-[#52635C] dark:text-[#94A39E]">
                      ₹{resident.totalEarningsGenerated}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </UnfoldReveal>
        </div>
      </StoryChapter>

      {DrivesBoardSection}

      <PageFaqAndCta
        faqId="faq"
        faqs={SOCIETY_FAQS}
        cta={{
          kicker: 'RWA Sustainability',
          title: 'Download your official society PDF report',
          copy: 'Share verified recycling and carbon-savings figures at your next committee meeting.',
          buttonLabel: 'Download Sustainability PDF',
          onAction: handleDownloadRealPdf,
          secondaryLabel: 'Preview CSR Certificate',
          onSecondaryAction: () => setIsCsrModalOpen(true),
        }}
      />

      {/* CSR Certificate Preview Modal */}
      {isCsrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl max-w-2xl w-full p-6 sm:p-8 space-y-6 text-[#1E293B] dark:text-[#F1F5F3] shadow-2xl relative">
            <button
              type="button"
              onClick={() => setIsCsrModalOpen(false)}
              aria-label="Close CSR report"
              className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-[#EEF4F0] dark:bg-[#0F1714] text-[#52635C] dark:text-[#94A39E] flex items-center justify-center cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="border-4 border-double border-[#1B4332] dark:border-[#40916C] p-6 sm:p-8 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] text-center space-y-4">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4332] dark:text-[#40916C] uppercase tracking-wider">
                <ShieldCheck className="h-4 w-4" />
                <span>Official CSR Sustainability Record</span>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-bold">
                Certificate of Environmental Stewardship
              </h2>

              <div className="text-xl sm:text-2xl font-bold text-[#1B4332] dark:text-[#40916C] font-display">
                {activeSocietySchedule?.name || society.name}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 py-2 text-left">
                <div className="p-2.5 rounded-lg bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]">
                  <span className="text-xs text-[#52635C] dark:text-[#94A39E] block">Recycled</span>
                  <span className="font-data font-bold text-sm text-[#1B4332] dark:text-[#4ADE80]">
                    {analytics.totalWasteDivertedKg} kg
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]">
                  <span className="text-xs text-[#52635C] dark:text-[#94A39E] block">CO₂ Saved</span>
                  <span className="font-data font-bold text-sm text-[#1B4332] dark:text-[#4ADE80]">
                    {analytics.co2PreventedKg} kg
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]">
                  <span className="text-xs text-[#52635C] dark:text-[#94A39E] block">Homes</span>
                  <span className="font-data font-bold text-sm text-[#1E293B] dark:text-[#F1F5F3]">
                    {analytics.participatingHomes}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]">
                  <span className="text-xs text-[#52635C] dark:text-[#94A39E] block">RWA Fund</span>
                  <span className="font-data font-bold text-sm text-[#1B4332] dark:text-[#4ADE80]">
                    ₹{analytics.totalEarningsInr.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <p className="text-sm text-[#52635C] dark:text-[#94A39E] max-w-lg mx-auto leading-relaxed">
                For diverting <strong>{analytics.totalWasteDivertedKg} kg</strong> of household scrap during{' '}
                <strong>{analytics.periodLabel}</strong>, preventing{' '}
                <strong>{analytics.co2PreventedKg} kg CO₂</strong> with stewardship support from{' '}
                <strong>{sponsorshipPartner}</strong> (₹{monthlySocietyFeeInr.toLocaleString('en-IN')}/mo).
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-end gap-3">
              <button
                type="button"
                id="btn-download-csr-csv-modal"
                onClick={handleExportCsv}
                className="min-h-[44px] w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Download CSV</span>
              </button>

              <button
                type="button"
                id="btn-download-csr-pdf-modal"
                onClick={handleDownloadRealPdf}
                className="min-h-[44px] w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#2D6A4F] text-white dark:text-[#0F1714] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileDown className="h-4 w-4" />
                <span>Download Real PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
