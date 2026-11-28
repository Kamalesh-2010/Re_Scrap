import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { FileText, Award, ArrowRight, CheckCircle2, Target, FileDown, Lock } from 'lucide-react';
import { Booking, ImpactStats, RewardsWalletState, UserProfile } from '../types';
import { PAST_PICKUPS, INITIAL_REWARDS_WALLET } from '../data/mockData';
import { downloadMonthlyImpactReportPdf } from '../lib/pdfReports';
import { CountUp } from '../design-system/components';
import { PageHero, StoryChapter, PageFaqAndCta } from '../design-system/PageStory';
import { MOTION_CONFIG, SURFACE } from '../design-system/tokens';
import { useLiteMode } from '../context/LiteModeContext';
import {
  AnimatedCounter,
  FoldSpecTabs,
  SpotlightSpecCard,
  FoldCompareSlider,
} from './FlagshipMotion';

interface ImpactDashboardProps {
  stats: ImpactStats;
  userName: string;
  onOpenReceipt: () => void;
  onOpenCertificate: () => void;
  wallet?: RewardsWalletState;
  onNavigateToRewards?: () => void;
  currentUser?: UserProfile | null;
  userBookings?: Booking[];
  onNavigateToAccount?: () => void;
}

const IMPACT_FAQS = [
  {
    q: 'How is my CO₂ saved number calculated?',
    a: 'Each material saves a verified amount of factory energy compared to making new paper, plastic, or metal from raw ore.',
  },
  {
    q: 'Can I download an official household green certificate?',
    a: 'Yes. Tap Green Certificate at the top of this page to view, save, or share your verified recycling record.',
  },
  {
    q: 'Do reward points expire?',
    a: 'No. Your Eco-Points stay in your wallet and can be redeemed for tree planting or upcycled home goods anytime.',
  },
];

export const ImpactDashboard: React.FC<ImpactDashboardProps> = ({
  stats,
  userName,
  onOpenReceipt,
  onOpenCertificate,
  wallet = INITIAL_REWARDS_WALLET,
  onNavigateToRewards,
  currentUser = null,
  userBookings = [],
  onNavigateToAccount,
}) => {
  const { isLiteMode } = useLiteMode();
  const prefersReduced = useReducedMotion();
  const staticMode = Boolean(isLiteMode || prefersReduced);
  const hasActiveSubscription = Boolean(
    currentUser?.subscriptionActive &&
      currentUser?.subscriptionPlan &&
      currentUser.subscriptionPlan !== 'none'
  );

  const [timeframe, setTimeframe] = useState<'all' | 'year' | 'month'>('all');
  const mult = timeframe === 'month' ? 0.25 : timeframe === 'year' ? 0.75 : 1.0;

  const annualGoalKg = 250;
  const currentTotalKg = stats.totalScrapRecycledKg * mult;
  const goalPct = Math.min(100, Math.round((currentTotalKg / annualGoalKg) * 100));
  const ringRadius = 54;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - goalPct / 100);

  const materials = [
    { name: 'Paper & Books', pct: 48, weight: '88.5 kg' },
    { name: 'Cardboard & Cartons', pct: 24, weight: '44.2 kg' },
    { name: 'Plastic Bottles & Crates', pct: 14, weight: '25.8 kg' },
    { name: 'Metals & Copper', pct: 9, weight: '16.6 kg' },
    { name: 'E-Waste & Batteries', pct: 5, weight: '9.4 kg' },
  ];

  const evolutionMilestones = [
    {
      stage: 'Starter Pickup',
      thresholdKg: 10,
      summary: 'Completed your first doorstep digital-scale pickup with instant UPI payout.',
    },
    {
      stage: '50 kg Household Club',
      thresholdKg: 50,
      summary: 'Saved your first full tree worth of clean household paper and cartons.',
    },
    {
      stage: 'Smart E-Waste Diverter',
      thresholdKg: 120,
      summary: 'Safely routed old electronics, copper cables, and batteries away from landfills.',
    },
    {
      stage: 'Zero-Waste Household',
      thresholdKg: 250,
      summary: 'Top 5% neighbourhood contributor eligible for a printed Green Champion Certificate.',
    },
  ];

  return (
    <div className="max-w-5xl mx-auto pt-4 pb-24 lg:pb-16 space-y-16">
      {/* Page Hero */}
      <PageHero
        id="overview"
        eyebrow="My Impact & Circular Proof"
        title={`${userName}’s recycling impact`}
        supportText="See every kilogram you kept out of landfills, your instant cash earnings, and your next milestone."
        stat={{
          label: 'CO₂ Emissions Prevented',
          value: Number((stats.co2FootprintSavedKg * mult).toFixed(1)),
          suffix: ' kg',
          decimals: 1,
          note: `${(stats.treesSaved * mult).toFixed(1)} trees equivalent · ${stats.completedPickupsCount} verified pickups`,
        }}
        actions={
          <button
            type="button"
            onClick={onOpenCertificate}
            className={SURFACE.primaryCta}
          >
            <Award className="w-4 h-4" />
            <span>Green Certificate</span>
          </button>
        }
        moreActions={
          <>
            <FoldSpecTabs
              layoutGroupId="impact-timeframe-tabs"
              value={timeframe}
              onChange={setTimeframe}
              options={[
                { id: 'all', label: 'All Time' },
                { id: 'year', label: 'This Year' },
                { id: 'month', label: 'This Month' },
              ]}
            />
            <button
              type="button"
              onClick={onOpenReceipt}
              className={SURFACE.outlineCta}
            >
              <FileText className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
              <span>Last Receipt</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (hasActiveSubscription && currentUser) {
                  downloadMonthlyImpactReportPdf({
                    user: currentUser,
                    userBookings,
                    fallbackStats: stats,
                  });
                } else {
                  onNavigateToAccount?.();
                }
              }}
              className={SURFACE.outlineCta}
            >
              {hasActiveSubscription ? (
                <>
                  <FileDown className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                  <span>Monthly PDF</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-[#52635C] dark:text-[#94A39E]" />
                  <span>Monthly PDF (Priority)</span>
                </>
              )}
            </button>
          </>
        }
      />

      {/* Section 1: Goal Progress, 4 KPIs, Material Mix & Recent Pickups */}
      <StoryChapter
        id="your-goal"
        label="Your Goal"
        title="Closer to your 250 kg Zero-Waste Household goal"
        copy="Every doorstep pickup fills your annual target and earns Eco-Points you can redeem in the store."
        visual={
          <div className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 flex items-center gap-6">
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg className="w-32 h-32 -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
                <circle
                  cx="64"
                  cy="64"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="10"
                  className="text-[#EEF4F0] dark:text-[#0F1714]"
                />
                <circle
                  cx="64"
                  cy="64"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="text-[#1B4332] dark:text-[#40916C]"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-data tabular-nums text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                  <CountUp value={goalPct} suffix="%" />
                </span>
                <span className="text-sm font-medium text-[#52635C] dark:text-[#94A39E]">
                  {annualGoalKg} kg
                </span>
              </div>
            </div>

            <div className="space-y-2 min-w-0">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#1B4332] dark:text-[#40916C]">
                <Target className="w-4 h-4" />
                <span>Annual Milestone</span>
              </div>
              <p className="font-data tabular-nums text-xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                {currentTotalKg.toFixed(1)} / {annualGoalKg} kg
              </p>
              <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
                {currentTotalKg >= annualGoalKg
                  ? 'Goal achieved! Ready for your Gold Certificate.'
                  : `${Math.max(0, annualGoalKg - currentTotalKg).toFixed(1)} kg remaining to unlock Champion tier.`}
              </p>
            </div>
          </div>
        }
      >
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <SpotlightSpecCard className="p-6 space-y-2">
              <div className="text-sm font-medium text-[#52635C] dark:text-[#94A39E]">
                Total Scrap Diverted
              </div>
              <div className="font-data text-3xl font-bold text-[#1B4332] dark:text-[#40916C]">
                <AnimatedCounter value={currentTotalKg} decimals={1} suffix=" kg" />
              </div>
              <div className="text-sm text-[#52635C] dark:text-[#94A39E]">
                {stats.completedPickupsCount} verified pickups
              </div>
            </SpotlightSpecCard>

            <SpotlightSpecCard className="p-6 space-y-2">
              <div className="text-sm font-medium text-[#52635C] dark:text-[#94A39E]">
                Instant Cash Earned
              </div>
              <div className="font-data text-3xl font-bold text-[#1B4332] dark:text-[#40916C]">
                <AnimatedCounter value={Math.round(stats.totalEarningsInr * mult)} prefix="₹" />
              </div>
              <div className="text-sm text-[#52635C] dark:text-[#94A39E]">
                Zero hidden deductions
              </div>
            </SpotlightSpecCard>

            <SpotlightSpecCard className="p-6 space-y-2">
              <div className="text-sm font-medium text-[#52635C] dark:text-[#94A39E]">
                CO₂ Prevented
              </div>
              <div className="font-data text-3xl font-bold text-[#1B4332] dark:text-[#40916C]">
                <AnimatedCounter value={stats.co2FootprintSavedKg * mult} decimals={1} suffix=" kg" />
              </div>
              <div className="text-sm text-[#52635C] dark:text-[#94A39E]">
                {(stats.treesSaved * mult).toFixed(1)} trees equivalent
              </div>
            </SpotlightSpecCard>

            <SpotlightSpecCard className="p-6 space-y-2">
              <div className="text-sm font-medium text-[#52635C] dark:text-[#94A39E]">
                Water Conserved
              </div>
              <div className="font-data text-3xl font-bold text-[#1B4332] dark:text-[#40916C]">
                <AnimatedCounter value={Math.round(stats.waterSavedLiters * mult)} suffix=" L" />
              </div>
              <div className="text-sm text-[#52635C] dark:text-[#94A39E]">
                {(wallet?.totalPoints ?? 0).toLocaleString('en-IN')} Eco-Points
              </div>
            </SpotlightSpecCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl p-6 space-y-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                  Material Breakdown
                </h3>
                {onNavigateToRewards && (
                  <button
                    type="button"
                    onClick={onNavigateToRewards}
                    className="min-h-[44px] px-2 text-sm font-semibold text-[#1B4332] dark:text-[#40916C] inline-flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <span>Redeem</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="space-y-4">
                {materials.map((m, idx) => (
                  <div key={m.name} className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium text-[#1E293B] dark:text-[#F1F5F3]">
                        {m.name}
                      </span>
                      <span className="font-data text-[#52635C] dark:text-[#94A39E]">
                        {m.weight} ({m.pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EEF4F0] dark:bg-[#0F1714] overflow-hidden">
                      <motion.div
                        initial={staticMode ? { scaleX: m.pct / 100 } : { scaleX: 0 }}
                        whileInView={{ scaleX: m.pct / 100 }}
                        viewport={{ once: true }}
                        transition={{
                          duration: staticMode ? 0.1 : 0.65,
                          delay: staticMode ? 0 : idx * 0.06,
                          ease: MOTION_CONFIG.ease,
                        }}
                        className="h-full w-full origin-left rounded-full bg-[#1B4332] dark:bg-[#40916C]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                Recent Verified Pickups
              </h3>
              <div className="divide-y divide-[#E2E8E5] dark:divide-[#263630]">
                {PAST_PICKUPS.map((p) => (
                  <div key={p.id} className="py-4 flex items-center justify-between gap-4 text-sm">
                    <div>
                      <div className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                        {p.date} · {p.collectorName}
                      </div>
                      <div className="text-sm text-[#52635C] dark:text-[#94A39E] mt-1 font-data">
                        {p.id} · UTR {p.utrNumber}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-data font-bold text-[#1B4332] dark:text-[#40916C]">
                        ₹{p.payoutInr}
                      </div>
                      <div className="font-data text-sm text-[#52635C] dark:text-[#94A39E]">
                        {p.totalWeightKg} kg · Credited
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </StoryChapter>

      {/* Section 2: Milestones & Compare Path */}
      <StoryChapter
        id="compare-path"
        label="Milestones & Circular Path"
        title="How your household recycling adds up"
        copy="Unlock stages as your verified weight climbs, and compare certified recycling against landfill disposal."
      >
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {evolutionMilestones.map((m) => {
              const unlocked = stats.totalScrapRecycledKg >= m.thresholdKg;
              return (
                <div
                  key={m.stage}
                  className={`rounded-2xl border p-6 space-y-3 ${
                    unlocked
                      ? 'bg-white dark:bg-[#182420] border-[#1B4332]/35 dark:border-[#40916C]/40'
                      : 'bg-[#F7FAF8] dark:bg-[#0F1714] border-[#E2E8E5] dark:border-[#263630] opacity-80'
                  }`}
                >
                  <div className="flex items-center justify-between text-sm font-data">
                    <span className="font-bold text-[#1B4332] dark:text-[#40916C]">
                      {m.thresholdKg} kg
                    </span>
                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 text-[#1B4332] dark:text-[#40916C] font-semibold">
                        <CheckCircle2 className="w-4 h-4" />
                        Unlocked
                      </span>
                    ) : (
                      <span className="text-[#52635C] dark:text-[#94A39E]">Next</span>
                    )}
                  </div>
                  <h3 className="font-display font-bold text-base text-[#1E293B] dark:text-[#F1F5F3]">
                    {m.stage}
                  </h3>
                  <p className="text-sm text-[#52635C] dark:text-[#94A39E] leading-relaxed">
                    {m.summary}
                  </p>
                </div>
              );
            })}
          </div>

          <FoldCompareSlider
            leftLabel="Landfill Disposal"
            leftTitle="Lost material & methane impact"
            leftPoints={[
              'Recyclables dumped into mixed waste',
              'Zero household recovery value',
              'Untracked e-waste battery toxins',
              'Higher city landfill burden',
            ]}
            rightLabel="ReScrap Circular Path"
            rightTitle="Sorted mills & household rewards"
            rightPoints={[
              '100% routed to certified recyclers',
              'Instant UPI cash for every kilogram',
              'Safe e-waste & lithium handling',
              'Downloadable green household certificate',
            ]}
          />
        </div>
      </StoryChapter>

      {/* Section 3: FAQ + Final CTA */}
      <PageFaqAndCta
        faqId="faq"
        faqs={IMPACT_FAQS}
        cta={{
          kicker: 'Turn points into rewards',
          title: 'Spend your Eco-Points or download your certificate',
          copy: 'Redeem points for tree planting and upcycled household kits, or grab your printable green record.',
          buttonLabel: 'Open Rewards & Store',
          onAction: () => {
            if (onNavigateToRewards) onNavigateToRewards();
            else onOpenCertificate();
          },
          secondaryLabel: 'Green Certificate',
          onSecondaryAction: onOpenCertificate,
        }}
      />
    </div>
  );
};
