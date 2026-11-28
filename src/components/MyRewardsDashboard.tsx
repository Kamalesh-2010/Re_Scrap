import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { motion, useReducedMotion } from 'motion/react';
import { Award, CheckCircle2, ArrowRight, Sparkles, ShieldCheck } from 'lucide-react';
import { RewardsWalletState, RedemptionOption } from '../types';
import { REDEMPTION_OPTIONS } from '../data/mockData';
import { CircularRestorePanel } from './CircularRestorePanel';
import { CountUp } from '../design-system/components';
import { PageHero, StoryChapter, PageFaqAndCta } from '../design-system/PageStory';
import { MOTION_CONFIG, SURFACE } from '../design-system/tokens';
import { useLiteMode } from '../context/LiteModeContext';
import { SpotlightSpecCard } from './FlagshipMotion';

interface MyRewardsDashboardProps {
  wallet: RewardsWalletState;
  onRedeemPoints?: (option: RedemptionOption) => boolean;
  onRedeem?: (option: RedemptionOption) => boolean;
  onNavigateToPickup?: () => void;
  onNavigateToBookPickup?: () => void;
  userName?: string;
}

const TIERS = [
  { name: 'Bronze', min: 0 },
  { name: 'Silver', min: 500 },
  { name: 'Gold', min: 1500 },
  { name: 'Platinum', min: 3500 },
];

const REWARDS_FAQS = [
  {
    q: 'How do I earn Eco-Points?',
    a: 'You earn 1 Eco-Point for every ₹1 of verified scrap payout settled via ReScrap.',
  },
  {
    q: 'What do Bronze, Silver, Gold, and Platinum tiers unlock?',
    a: 'Higher tiers unlock priority pickup windows and extra bonus vouchers in our Upcycled Store.',
  },
  {
    q: 'How are upcycled items delivered?',
    a: 'Redeemed notebooks, solar lamps, and kits can be delivered free with your very next pickup van visit.',
  },
];

export const MyRewardsDashboard: React.FC<MyRewardsDashboardProps> = ({
  wallet,
  onRedeemPoints,
  onRedeem,
  onNavigateToPickup,
  onNavigateToBookPickup,
  userName = 'Member',
}) => {
  const { isLiteMode } = useLiteMode();
  const prefersReduced = useReducedMotion();
  const staticMode = Boolean(isLiteMode || prefersReduced);

  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);

  const pts = wallet?.totalPoints ?? 0;
  const currentTierIdx = TIERS.reduce((acc, tier, idx) => (pts >= tier.min ? idx : acc), 0);
  const currentTier = TIERS[currentTierIdx];
  const nextTier = TIERS[currentTierIdx + 1] || null;
  const tierProgressPct = nextTier
    ? Math.min(
        100,
        Math.max(0, Math.round(((pts - currentTier.min) / (nextTier.min - currentTier.min)) * 100))
      )
    : 100;

  const handleRedeem = (option: RedemptionOption) => {
    if (pts < option.costPoints) {
      setNotice({
        text: `You need ${option.costPoints} points for "${option.title}". Schedule a pickup to earn more.`,
        isError: true,
      });
      setTimeout(() => setNotice(null), 4000);
      return;
    }
    const fn = onRedeemPoints || onRedeem;
    if (fn && fn(option)) {
      if (!staticMode) {
        try {
          confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
        } catch {
          // ignore
        }
      }
      setNotice({ text: `Redeemed "${option.title}" for ${option.costPoints} Eco-Points.` });
      setTimeout(() => setNotice(null), 4000);
    }
  };

  return (
    <div className="max-w-7xl mx-auto pt-4 pb-24 lg:pb-16 space-y-12">
      {notice && (
        <div
          className={`p-4 rounded-xl border text-sm font-medium ${
            notice.isError
              ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/50 text-[#DC2626] dark:text-[#F87171]'
              : 'bg-[#EEF4F0] dark:bg-[#14201C] border-[#1B4332]/25 dark:border-[#40916C]/35 text-[#1B4332] dark:text-[#95D5B2]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Page Hero */}
      <PageHero
        id="overview"
        eyebrow="Eco-Rewards & Upcycled Store"
        title="Earn points every time you recycle"
        supportText="Every ₹1 earned from doorstep scrap gives 1 Eco-Point. Redeem for trees, vouchers, or upcycled home goods."
        stat={{
          label: 'Available Eco-Points',
          value: pts,
          suffix: ' pts',
          note: `${currentTier.name} Tier Member · ₹1 Earned = 1 Point`,
        }}
        actions={
          <button
            type="button"
            onClick={onNavigateToPickup || onNavigateToBookPickup}
            className={SURFACE.primaryCta}
          >
            <span>Earn More Points</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        }
        moreActions={
          <>
            <button
              type="button"
              onClick={() => document.getElementById('rewards')?.scrollIntoView({ behavior: 'smooth' })}
              className={SURFACE.outlineCta}
            >
              <span>Browse rewards</span>
            </button>
            <button
              type="button"
              onClick={() => document.getElementById('upcycled-store')?.scrollIntoView({ behavior: 'smooth' })}
              className={SURFACE.outlineCta}
            >
              <span>Upcycled store</span>
            </button>
          </>
        }
      />

      {/* Section 1: Eco-Wallet Card & Tier Progress */}
      <StoryChapter
        id="wallet-tiers"
        label="Wallet & Tiers"
        title="Climb from Bronze to Platinum Eco-Member"
        copy="Your points automatically unlock higher household tiers with priority slots and store bonuses."
        visual={
          <div className="rounded-2xl bg-[#1B4332] dark:bg-[#14201C] border border-[#1B4332] dark:border-[#263630] p-6 text-white space-y-6">
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-2 font-semibold text-[#FBBF24]">
                <Sparkles className="w-4 h-4" />
                <span>ReScrap Wallet</span>
              </span>
              <span className="font-data text-white/85">{currentTier.name} Tier</span>
            </div>

            <div>
              <p className="text-sm text-white/80">{userName}&apos;s Balance</p>
              <div className="font-data tabular-nums text-4xl font-bold text-[#FBBF24] mt-1">
                <CountUp value={pts} suffix=" pts" />
              </div>
            </div>

            <div className="flex items-center justify-between text-sm text-white/85 pt-4 border-t border-white/15">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#95D5B2]" />
                <span>Never expires</span>
              </span>
              <span className="font-data">
                {nextTier
                  ? `${Math.max(0, nextTier.min - pts).toLocaleString('en-IN')} pts to ${nextTier.name}`
                  : 'Top Platinum Tier'}
              </span>
            </div>
          </div>
        }
      >
        <div className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
              Current Tier: <strong className="text-[#1B4332] dark:text-[#40916C]">{currentTier.name}</strong>
            </span>
            <span className="font-data text-[#52635C] dark:text-[#94A39E]">
              {nextTier
                ? `${tierProgressPct}% toward ${nextTier.name} (${nextTier.min.toLocaleString('en-IN')} pts)`
                : 'Maximum Platinum status unlocked'}
            </span>
          </div>

          <div className="h-2.5 rounded-full bg-[#EEF4F0] dark:bg-[#0F1714] overflow-hidden">
            <motion.div
              initial={staticMode ? { scaleX: tierProgressPct / 100 } : { scaleX: 0 }}
              whileInView={{ scaleX: tierProgressPct / 100 }}
              viewport={{ once: true }}
              transition={{ duration: staticMode ? 0.1 : 0.7, ease: MOTION_CONFIG.ease }}
              className="h-full w-full origin-left rounded-full bg-[#1B4332] dark:bg-[#40916C]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {TIERS.map((tier, idx) => {
              const reached = idx <= currentTierIdx;
              return (
                <div
                  key={tier.name}
                  className={`p-4 rounded-xl border text-center ${
                    reached
                      ? 'bg-[#EEF4F0] dark:bg-[#20302A] border-[#1B4332]/30 dark:border-[#40916C]/40'
                      : 'bg-[#F7FAF8] dark:bg-[#0F1714] border-[#E2E8E5] dark:border-[#263630] opacity-75'
                  }`}
                >
                  <div className="text-sm font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                    {tier.name}
                  </div>
                  <div className="font-data text-sm text-[#52635C] dark:text-[#94A39E]">
                    {tier.min}+ pts
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </StoryChapter>

      {/* Section 2: Instant Rewards & Recycling Milestones */}
      <StoryChapter
        id="rewards"
        label="Instant Rewards"
        title="Redeem points for trees, vouchers & impact badges"
        copy="Pick any reward below to redeem right away, or track your kilogram recycling badges."
      >
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {REDEMPTION_OPTIONS.map((opt) => (
              <SpotlightSpecCard key={opt.id} className="p-6 flex flex-col justify-between gap-6">
                <div className="space-y-2">
                  <div className="font-data text-sm font-semibold text-[#D97706] dark:text-[#FBBF24]">
                    {opt.costPoints} Eco-Points
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                    {opt.title}
                  </h3>
                  <p className="text-sm text-[#52635C] dark:text-[#94A39E] leading-relaxed">
                    {opt.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRedeem(opt)}
                  className={`${SURFACE.primaryCta} w-full`}
                >
                  {opt.actionText}
                </button>
              </SpotlightSpecCard>
            ))}
          </div>

          <div className="bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl p-6 space-y-6">
            <h3 className="font-display text-xl font-bold text-[#1E293B] dark:text-[#F1F5F3] flex items-center gap-2">
              <Award className="w-5 h-5 text-[#1B4332] dark:text-[#40916C]" />
              <span>Household Recycling Milestones</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {wallet.badges.map((badge, idx) => {
                const prog = wallet.badgeProgress[badge.badgeId] || 0;
                const pct = Math.min(100, Math.round((prog / badge.thresholdKg) * 100));
                return (
                  <div
                    key={badge.badgeId}
                    className="p-4 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] space-y-3"
                  >
                    <div className="flex items-center justify-between text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                      <span>{badge.badgeName}</span>
                      {badge.unlockedDate && (
                        <CheckCircle2 className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                      )}
                    </div>
                    <p className="text-sm text-[#52635C] dark:text-[#94A39E]">{badge.description}</p>
                    <div className="h-2 rounded-full bg-[#E2E8E5] dark:bg-[#263630] overflow-hidden">
                      <motion.div
                        initial={staticMode ? { scaleX: pct / 100 } : { scaleX: 0 }}
                        whileInView={{ scaleX: pct / 100 }}
                        viewport={{ once: true }}
                        transition={{
                          duration: staticMode ? 0.1 : 0.6,
                          delay: staticMode ? 0 : idx * 0.06,
                          ease: MOTION_CONFIG.ease,
                        }}
                        className="h-full w-full origin-left bg-[#1B4332] dark:bg-[#40916C]"
                      />
                    </div>
                    <div className="font-data text-sm text-[#52635C] dark:text-[#94A39E]">
                      {prog} / {badge.thresholdKg} kg
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </StoryChapter>

      {/* Section 3: Upcycled Store + FAQ */}
      <StoryChapter
        id="upcycled-store"
        label="Upcycled ReStore"
        title="Everyday essentials made from recycled scrap"
        copy="Swap your points for notebooks, solar lamps, and recycled bottle sleeves delivered cleanly to your home."
      >
        <div className="space-y-12">
          <CircularRestorePanel
            totalPoints={pts}
            onRedeemProduct={onRedeemPoints || onRedeem || (() => false)}
          />

          <PageFaqAndCta
            faqId="faq"
            faqs={REWARDS_FAQS}
            cta={{
              kicker: 'Keep earning',
              title: 'Schedule a pickup to grow your Eco-Points',
              copy: 'Turn stacked newspapers, cartons, and old electronics into instant UPI cash plus matching reward points.',
              buttonLabel: 'Book a pickup now',
              onAction: () => (onNavigateToPickup || onNavigateToBookPickup)?.(),
            }}
          />
        </div>
      </StoryChapter>
    </div>
  );
};
