import React, { useState, useEffect, useMemo } from 'react';
import {
  User,
  LogIn,
  LogOut,
  MapPin,
  Sun,
  Moon,
  Gauge,
  Volume2,
  VolumeX,
  Shield,
  Wrench,
  ArrowRight,
  CheckCircle2,
  Crown,
  Check,
  FileDown,
  Lock,
} from 'lucide-react';
import { PageHero, StoryChapter } from '../design-system/PageStory';
import { SURFACE } from '../design-system/tokens';
import { useLiteMode } from '../context/LiteModeContext';
import { soundFx } from '../services/soundFx';
import { Booking, CityProfile, ImpactStats, PortalRole, UserProfile } from '../types';
import {
  ECONOMICS_CONFIG,
  SUBSCRIPTION_PLANS,
  calculateSubscriptionRenewalDate,
} from '../config/economicsConfig';
import { auth, updateUserSubscriptionInFirestore } from '../lib/firebase';
import {
  computeMonthlyImpactSummary,
  downloadMonthlyImpactReportPdf,
} from '../lib/pdfReports';
import type { AppView } from './Header';

interface AccountPageProps {
  currentUser: UserProfile | null;
  walletPoints?: number;
  currentCity: CityProfile;
  theme: 'light' | 'dark';
  portalRole: PortalRole;
  userBookings?: Booking[];
  impactStats?: ImpactStats;
  isUnverifiedEmail?: boolean;
  onOpenVerifyEmail?: () => void;
  onSubscriptionUpdated?: (
    plan: 'none' | 'priority_49' | 'gold_99',
    active: boolean,
    renewsAt: string
  ) => void;
  onToggleTheme: () => void;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onOpenCityModal: () => void;
  onSwitchRole: (role: PortalRole) => void;
  onLogout: () => void;
  onNavigate: (view: AppView) => void;
}

export const AccountPage: React.FC<AccountPageProps> = ({
  currentUser,
  walletPoints = 0,
  currentCity,
  theme,
  portalRole,
  userBookings = [],
  impactStats,
  isUnverifiedEmail = false,
  onOpenVerifyEmail,
  onSubscriptionUpdated,
  onToggleTheme,
  onOpenAuth,
  onOpenProfile,
  onOpenCityModal,
  onSwitchRole,
  onLogout,
  onNavigate,
}) => {
  const { isLiteMode, autoDetectedSlow, toggleLiteMode } = useLiteMode();
  const [isMuted, setIsMuted] = useState(() => soundFx.getMuted());
  const [activePlan, setActivePlan] = useState<'none' | 'priority_49' | 'gold_99'>(
    currentUser?.subscriptionActive && currentUser?.subscriptionPlan
      ? currentUser.subscriptionPlan
      : 'none'
  );
  const [renewsAt, setRenewsAt] = useState<string>(currentUser?.subscriptionRenewsAt || '');
  const [isSavingSub, setIsSavingSub] = useState(false);
  const [subFeedback, setSubFeedback] = useState<string | null>(null);
  const [subError, setSubError] = useState<string | null>(null);

  useEffect(() => {
    const nextPlan =
      currentUser?.subscriptionActive && currentUser?.subscriptionPlan
        ? currentUser.subscriptionPlan
        : 'none';
    setActivePlan(nextPlan);
    setRenewsAt(currentUser?.subscriptionRenewsAt || '');
  }, [
    currentUser?.subscriptionPlan,
    currentUser?.subscriptionActive,
    currentUser?.subscriptionRenewsAt,
  ]);

  const isSubscriberActive = Boolean(activePlan !== 'none' && currentUser?.subscriptionActive);
  const monthlySummary = useMemo(
    () => computeMonthlyImpactSummary(userBookings),
    [userBookings]
  );

  const handleActivatePlan = async (plan: (typeof SUBSCRIPTION_PLANS)[number]) => {
    soundFx.playClick();
    setSubError(null);

    // Require signed-in Firebase account so users/{uid}.subscriptionActive persists reliably
    if (!auth.currentUser || !currentUser?.id) {
      setSubError('Please sign in first to activate and save your Priority Membership.');
      onOpenAuth();
      return;
    }

    setIsSavingSub(true);
    try {
      const saved = await updateUserSubscriptionInFirestore(
        auth.currentUser.uid,
        plan.id,
        true
      );
      setActivePlan(saved.subscriptionPlan);
      setRenewsAt(saved.subscriptionRenewsAt);
      onSubscriptionUpdated?.(
        saved.subscriptionPlan,
        saved.subscriptionActive,
        saved.subscriptionRenewsAt
      );
      setSubFeedback(
        `Active (Demo payment): ${plan.name} (₹${plan.monthlyFeeInr}/mo). Renews on ${saved.subscriptionRenewsAt}.`
      );
      soundFx.playPayoutSuccess();
    } catch (e) {
      console.warn('Subscription activation failed:', e);
      const fallbackRenew = calculateSubscriptionRenewalDate();
      setSubError(
        `Could not save subscription to Firestore right now. Please publish firestore.rules or try again. (Next renewal would be ${fallbackRenew})`
      );
    } finally {
      setIsSavingSub(false);
    }
  };

  const handleCancelPlan = async () => {
    soundFx.playClick();
    setSubError(null);
    if (!auth.currentUser) {
      setActivePlan('none');
      setRenewsAt('');
      onSubscriptionUpdated?.('none', false, '');
      setSubFeedback('Subscription cancelled.');
      return;
    }

    setIsSavingSub(true);
    try {
      await updateUserSubscriptionInFirestore(auth.currentUser.uid, 'none', false);
      setActivePlan('none');
      setRenewsAt('');
      onSubscriptionUpdated?.('none', false, '');
      setSubFeedback('Subscription cancelled. You can reactivate anytime.');
    } catch (e) {
      console.warn('Subscription cancel failed:', e);
      setSubError('Could not cancel subscription in Firestore right now. Please try again.');
    } finally {
      setIsSavingSub(false);
    }
  };

  const handleDownloadMonthlyPdf = () => {
    if (!isSubscriberActive || !currentUser) return;
    soundFx.playClick();
    downloadMonthlyImpactReportPdf({
      user: {
        ...currentUser,
        subscriptionPlan: activePlan,
        subscriptionActive: true,
        subscriptionRenewsAt: renewsAt || calculateSubscriptionRenewalDate(),
      },
      userBookings,
      fallbackStats: impactStats,
      cityName: currentCity.name,
    });
    setSubFeedback(
      `Downloaded ${monthlySummary.monthLabel} Monthly Impact Report PDF (${monthlySummary.kgRecycled} kg · ${monthlySummary.co2SavedKg} kg CO₂ · ₹${monthlySummary.moneyEarnedInr}).`
    );
  };

  const allRoleOptions: { id: PortalRole; label: string; help: string }[] = [
    { id: 'resident', label: 'Homeowner', help: 'Book pickups and check prices' },
    { id: 'collector', label: 'Collector', help: 'View route stops and scale tools' },
    {
      id: 'rwa',
      label: 'Apartment RWA',
      help: 'Housing society committee (Residents Welfare Association) analytics & PDF reports',
    },
    { id: 'admin', label: 'Admin Economics', help: 'Margins, partner pay, and society fees' },
  ];
  const roleOptions = isUnverifiedEmail
    ? allRoleOptions.filter((r) => r.id !== 'collector' && r.id !== 'admin')
    : allRoleOptions;

  const pointsTotal = currentUser?.ecoPoints ?? walletPoints ?? 0;

  return (
    <div className="max-w-6xl mx-auto pt-6 pb-24 lg:pb-16 space-y-8">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E8E5] dark:border-[#263630] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
            Account &amp; Preferences
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
            Account &amp; Settings
          </h1>
          <p className="text-sm sm:text-base text-[#52635C] dark:text-[#94A39E]">
            Manage your sign-in, saved UPI ID, city, Priority Membership, and low-data Lite mode.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('tools')}
            className={SURFACE.outlineCta}
          >
            <Wrench className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
            <span>More Tools</span>
          </button>
          {currentUser ? (
            <button
              type="button"
              onClick={onOpenProfile}
              className={SURFACE.primaryCta}
            >
              <span>Edit Profile &amp; UPI</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className={SURFACE.primaryCta}
            >
              <LogIn className="w-4 h-4" />
              <span>Sign in with Google</span>
            </button>
          )}
        </div>
      </div>

      {/* Profile + App Settings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5">
          <div className={`${SURFACE.card} p-6 space-y-5 h-full flex flex-col justify-between`}>
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center shrink-0">
                  <User className="w-7 h-7" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-bold text-[#1E293B] dark:text-[#F1F5F3] truncate">
                    {currentUser ? currentUser.name : 'Guest User'}
                  </h2>
                  <p className="text-sm text-[#52635C] dark:text-[#94A39E] truncate">
                    {currentUser
                      ? currentUser.email
                      : 'Sign in with Google to save pickups and use AI tools.'}
                  </p>
                </div>
              </div>

              {currentUser && (
                <div className={`${SURFACE.subtle} p-4 space-y-2.5 text-sm`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#52635C] dark:text-[#94A39E]">UPI ID</span>
                    <span className="font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                      {currentUser.defaultUpiId || 'Add in profile'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#52635C] dark:text-[#94A39E]">Saved addresses</span>
                    <span className="font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                      {currentUser.savedAddresses?.length ?? 0}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#52635C] dark:text-[#94A39E]">Reward points</span>
                    <span className="font-data font-semibold text-[#D97706] dark:text-[#FBBF24]">
                      {pointsTotal.toLocaleString('en-IN')} pts
                    </span>
                  </div>
                  {auth.currentUser?.uid && (
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#E2E8E5] dark:border-[#263630]">
                      <span className="text-xs text-[#52635C] dark:text-[#94A39E]">Firebase UID</span>
                      <span className="font-data text-xs font-semibold text-[#1E293B] dark:text-[#F1F5F3] select-all">
                        {auth.currentUser.uid}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-wrap gap-3">
              {currentUser ? (
                <>
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    className={`${SURFACE.secondaryCta} flex-1`}
                  >
                    Edit Profile &amp; UPI
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className={SURFACE.outlineCta}
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className={`${SURFACE.primaryCta} w-full`}
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign in with Google</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className={`${SURFACE.card} p-6 space-y-4`}>
            <h2 className="font-display text-xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
              App Settings
            </h2>

            <div className="divide-y divide-[#E2E8E5] dark:divide-[#263630]">
              {/* Lite Mode Setting */}
              <div className="py-4 first:pt-0 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center shrink-0 mt-0.5">
                    <Gauge className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="font-semibold text-sm text-[#1E293B] dark:text-[#F1F5F3]">
                      Lite mode (low data)
                    </p>
                    <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
                      Skips heavy animations and large photos for faster loading.
                      {autoDetectedSlow ? ' Auto-enabled on slower network.' : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isLiteMode}
                  aria-label="Toggle Lite mode"
                  onClick={toggleLiteMode}
                  className={`min-h-[44px] min-w-[72px] px-4 rounded-xl font-semibold text-sm shrink-0 transition-colors cursor-pointer ${
                    isLiteMode
                      ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
                      : 'bg-[#EEF4F0] dark:bg-[#20302A] text-[#1E293B] dark:text-[#F1F5F3]'
                  }`}
                >
                  {isLiteMode ? 'On' : 'Off'}
                </button>
              </div>

              {/* Theme Toggle */}
              <div className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center shrink-0 mt-0.5">
                    {theme === 'dark' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                  </div>
                  <div className="space-y-0.5">
                    <p className="font-semibold text-sm text-[#1E293B] dark:text-[#F1F5F3]">
                      Display theme
                    </p>
                    <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
                      Switch between daytime clarity and evening dark mode.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onToggleTheme();
                  }}
                  className={`${SURFACE.outlineCta} shrink-0`}
                >
                  {theme === 'dark' ? 'Dark' : 'Light'}
                </button>
              </div>

              {/* City Selector */}
              <div className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="font-semibold text-sm text-[#1E293B] dark:text-[#F1F5F3]">
                      Your city
                    </p>
                    <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
                      Rates and pickup vans are shown for {currentCity.name}.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenCityModal}
                  className={`${SURFACE.outlineCta} shrink-0`}
                >
                  {currentCity.name}
                </button>
              </div>

              {/* Sound Toggle */}
              <div className="py-4 last:pb-0 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center shrink-0 mt-0.5">
                    {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </div>
                  <div className="space-y-0.5">
                    <p className="font-semibold text-sm text-[#1E293B] dark:text-[#F1F5F3]">
                      Button &amp; alert sounds
                    </p>
                    <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
                      Play gentle chimes when booking pickups or weighing items.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMuted(soundFx.toggleMute())}
                  className={`${SURFACE.outlineCta} shrink-0`}
                >
                  {isMuted ? 'Muted' : 'Sound On'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Priority Membership + Monthly Impact PDF */}
      <div className={`${SURFACE.card} p-6 space-y-6`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#D97706] dark:text-[#FBBF24]">
              <Crown className="w-4 h-4" />
              <span>Priority Membership · Demo payment</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
              {isSubscriberActive
                ? `Active: ${SUBSCRIPTION_PLANS.find((p) => p.id === activePlan)?.name || activePlan}${renewsAt ? ` · Renews ${renewsAt}` : ''}`
                : 'Early morning slots & monthly impact PDF'}
            </h2>
            <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
              Optional monthly plans lower your free-pickup threshold to ₹{ECONOMICS_CONFIG.subscriberMinFreePickupValueInr} (with ₹{ECONOMICS_CONFIG.smallPickupFeeInr - ECONOMICS_CONFIG.subscriberSmallPickupFeeInr} off small-order fees), unlock 7–9 AM early slots, and generate downloadable monthly PDF impact reports. Checkout uses simulated Demo payment.
            </p>
          </div>
          {isSubscriberActive && (
            <button
              type="button"
              id="btn-cancel-membership"
              disabled={isSavingSub}
              onClick={() => void handleCancelPlan()}
              className="min-h-[44px] px-3 text-sm font-semibold text-[#DC2626] dark:text-[#F87171] hover:underline cursor-pointer disabled:opacity-50"
            >
              Cancel Membership
            </button>
          )}
        </div>

        {subFeedback && (
          <div className="p-4 rounded-xl bg-[#EEF4F0] dark:bg-[#14201C] border border-[#1B4332]/25 text-sm font-semibold text-[#1B4332] dark:text-[#95D5B2] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{subFeedback}</span>
          </div>
        )}

        {subError && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-sm font-medium text-[#DC2626] dark:text-[#F87171]">
            {subError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {SUBSCRIPTION_PLANS.map((plan) => {
            const isSelected = isSubscriberActive && activePlan === plan.id;
            return (
              <div
                key={plan.id}
                className={`p-5 rounded-2xl border transition-colors flex flex-col justify-between gap-5 ${
                  isSelected
                    ? 'bg-amber-50/60 dark:bg-[#1D2B24] border-[#F59E0B] dark:border-[#FBBF24]'
                    : 'bg-[#F7FAF8] dark:bg-[#0F1714] border-[#E2E8E5] dark:border-[#263630]'
                }`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#D97706] dark:text-[#FBBF24]">
                      {plan.badge}
                    </span>
                    <div className="font-data font-bold text-xl text-[#1E293B] dark:text-[#F1F5F3]">
                      ₹{plan.monthlyFeeInr}
                      <span className="text-xs font-normal text-[#52635C] dark:text-[#94A39E]">/mo</span>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                      {plan.name}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E] mt-1">
                      {plan.tagline}
                    </p>
                  </div>

                  <ul className="space-y-2 text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
                    {plan.features.map((feat, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#1B4332] dark:text-[#40916C] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  id={`btn-plan-${plan.id}`}
                  disabled={isSavingSub || isSelected}
                  onClick={() => void handleActivatePlan(plan)}
                  className={`${isSelected ? SURFACE.secondaryCta : SURFACE.primaryCta} w-full disabled:opacity-75`}
                >
                  {isSelected
                    ? `Current Plan (Renews ${renewsAt || calculateSubscriptionRenewalDate()})`
                    : isSavingSub
                    ? 'Saving Plan...'
                    : `Activate for ₹${plan.monthlyFeeInr}/mo (Demo payment)`}
                </button>
              </div>
            );
          })}
        </div>

        {/* Subscriber-Only Downloadable Monthly Impact Report PDF */}
        <div className="p-5 rounded-2xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <FileDown className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
              <h3 className="text-sm sm:text-base font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                Monthly Impact Report (PDF) — {monthlySummary.monthLabel}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
              {monthlySummary.isRealMonthlyData
                ? `${monthlySummary.kgRecycled} kg recycled · ${monthlySummary.co2SavedKg} kg CO₂ saved · ₹${monthlySummary.moneyEarnedInr.toLocaleString('en-IN')} earned across ${monthlySummary.pickupsCount} pickup(s) this month.`
                : '0 kg recycled in this calendar month yet — your PDF report reflects your saved monthly bookings.'}
            </p>
          </div>
          <button
            type="button"
            id="btn-download-monthly-impact-pdf"
            disabled={!isSubscriberActive}
            onClick={handleDownloadMonthlyPdf}
            className={`${
              isSubscriberActive ? SURFACE.primaryCta : SURFACE.outlineCta
            } shrink-0 disabled:opacity-60 disabled:cursor-not-allowed`}
          >
            {isSubscriberActive ? (
              <>
                <FileDown className="w-4 h-4" />
                <span>Download Monthly PDF</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span>Subscribers Only</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Switch App View */}
      <div className={`${SURFACE.card} p-6 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
              Switch App View
            </h2>
            <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
              RWA means Residents Welfare Association (your housing society committee).
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#1B4332] dark:text-[#40916C]">
            <Shield className="w-4 h-4" />
            <span>Active: {roleOptions.find((r) => r.id === portalRole)?.label || portalRole}</span>
          </div>
        </div>

        {isUnverifiedEmail && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
            <span>
              Partner (Collector) and Admin views stay hidden until your email address is verified.
            </span>
            {onOpenVerifyEmail && (
              <button
                type="button"
                onClick={onOpenVerifyEmail}
                className="px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] font-semibold cursor-pointer shrink-0"
              >
                Verify Email
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {roleOptions.map((opt) => {
            const active = portalRole === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                id={`btn-role-${opt.id}`}
                onClick={() => onSwitchRole(opt.id)}
                className={`min-h-[84px] p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EEF4F0] dark:bg-[#20302A] border-[#1B4332] dark:border-[#40916C]'
                    : 'bg-white dark:bg-[#182420] border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-[#1E293B] dark:text-[#F1F5F3]">
                    {opt.label}
                  </span>
                  {active && (
                    <CheckCircle2 className="w-4 h-4 text-[#1B4332] dark:text-[#40916C] shrink-0" />
                  )}
                </div>
                <p className="text-xs text-[#52635C] dark:text-[#94A39E] mt-1">{opt.help}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
