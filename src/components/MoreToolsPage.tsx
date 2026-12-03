import React from 'react';
import {
  Camera,
  Cpu,
  Mic,
  MapPin,
  Building2,
  Trophy,
  Bell,
  Languages,
  ArrowRight,
  Truck,
  BookOpen,
  TrendingUp,
} from 'lucide-react';
import { Reveal } from '../design-system/components';
import { PageHero, StoryChapter } from '../design-system/PageStory';
import { SURFACE } from '../design-system/tokens';
import { Booking } from '../types';
import type { AppView } from './Header';

interface MoreToolsPageProps {
  cityName: string;
  priceAlertsCount: number;
  activeBooking: Booking | null;
  isUnverifiedEmail?: boolean;
  onNavigate: (view: AppView) => void;
  onOpenEwasteDiagnostic: () => void;
  onOpenVoiceAssistant: () => void;
  onOpenDropBoxLocator: () => void;
  onOpenLeaderboard: () => void;
  onOpenPriceAlerts: () => void;
  onOpenVernacularGuide: () => void;
  onOpenGreenPassbook: () => void;
}

export const MoreToolsPage: React.FC<MoreToolsPageProps> = ({
  cityName,
  priceAlertsCount,
  activeBooking,
  isUnverifiedEmail = false,
  onNavigate,
  onOpenEwasteDiagnostic,
  onOpenVoiceAssistant,
  onOpenDropBoxLocator,
  onOpenLeaderboard,
  onOpenPriceAlerts,
  onOpenVernacularGuide,
  onOpenGreenPassbook,
}) => {
  const tools = [
    {
      id: 'scanner',
      title: 'AI Scrap Scanner',
      description: 'Take a photo of your scrap pile to check items and estimated cash.',
      icon: Camera,
      onClick: () => onNavigate('vision'),
    },
    {
      id: 'ewaste',
      title: 'E-waste Check',
      description: 'Check the scrap or resale price for old phones, laptops, and appliances.',
      icon: Cpu,
      onClick: onOpenEwasteDiagnostic,
    },
    {
      id: 'voice',
      title: 'Voice Assistant',
      description: 'Speak in Hindi, Tamil, Kannada, Telugu, or English to list your scrap.',
      icon: Mic,
      onClick: onOpenVoiceAssistant,
    },
    {
      id: 'dropbox',
      title: 'Drop-Box Finder',
      description: `Find the nearest 24/7 smart drop-off bin in ${cityName}.`,
      icon: MapPin,
      onClick: onOpenDropBoxLocator,
    },
    {
      id: 'society',
      title: 'Society & RWA Drives',
      description:
        'View your housing society’s RWA (Residents Welfare Association) recycling dashboard and PDF reports.',
      icon: Building2,
      onClick: () => onNavigate('society'),
    },
    {
      id: 'leaderboard',
      title: 'Leaderboard',
      description: `See the top recycling neighbourhoods and apartments in ${cityName}.`,
      icon: Trophy,
      onClick: onOpenLeaderboard,
    },
    {
      id: 'alerts',
      title: 'Price Alerts',
      description: `Get notified when scrap prices rise (${priceAlertsCount} active).`,
      icon: Bell,
      onClick: onOpenPriceAlerts,
    },
    {
      id: 'language',
      title: 'Language Guide',
      description: 'See local scrap names in your language so every item is priced fairly.',
      icon: Languages,
      onClick: onOpenVernacularGuide,
    },
    ...(!isUnverifiedEmail
      ? [
          {
            id: 'admin_economics',
            title: 'Admin Unit Economics',
            description:
              'Operations view: buy-sell margins, partner pay per stop or kg, and society fees.',
            icon: TrendingUp,
            onClick: () => onNavigate('admin'),
          },
        ]
      : []),
  ];

  return (
    <div className="max-w-6xl mx-auto pt-6 pb-24 lg:pb-16 space-y-8">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E8E5] dark:border-[#263630] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
            Household Tools · {cityName}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
            More Tools &amp; Utilities
          </h1>
          <p className="text-sm sm:text-base text-[#52635C] dark:text-[#94A39E] max-w-2xl">
            Scan scrap by photo, speak in your language, locate 24/7 bins, or open society RWA (Residents Welfare Association) reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={SURFACE.primaryCta}
          >
            <span>Book a pickup</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenPriceAlerts}
            className={SURFACE.outlineCta}
          >
            <Bell className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24]" />
            <span>Price Alerts ({priceAlertsCount})</span>
          </button>
        </div>
      </div>

      {/* Quick Access Row: Live Pickup + Green Passbook */}
      <div className={`grid grid-cols-1 ${!isUnverifiedEmail ? 'md:grid-cols-2' : ''} gap-4`}>
        {!isUnverifiedEmail && (
          <button
            type="button"
            onClick={() => onNavigate('collector')}
            className={`${SURFACE.interactiveCard} p-5 flex items-center justify-between gap-4 text-left min-h-[84px] cursor-pointer`}
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-[#D97706] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
                <Truck className="w-6 h-6" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="font-display font-bold text-base sm:text-lg text-[#1E293B] dark:text-[#F1F5F3]">
                  {activeBooking ? 'Track live pickup & weighing' : 'Pickup tracking & scale view'}
                </p>
                <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E] truncate">
                  {activeBooking
                    ? `Pickup #${activeBooking.id} · ${activeBooking.slot}`
                    : 'See live collector arrival and digital scale readings.'}
                </p>
              </div>
            </div>
            <ArrowRight className="w-5 h-5 text-[#1B4332] dark:text-[#40916C] shrink-0" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenGreenPassbook}
          className={`${SURFACE.interactiveCard} p-5 flex items-center justify-between gap-4 text-left min-h-[84px] cursor-pointer`}
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <p className="font-display font-bold text-base sm:text-lg text-[#1E293B] dark:text-[#F1F5F3]">
                Green Passbook
              </p>
              <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E] truncate">
                View your saved recycling certificates and payout history.
              </p>
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-[#1B4332] dark:text-[#40916C] shrink-0" />
        </button>
      </div>

      {/* Tools Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {tools.map((tool, index) => {
          const Icon = tool.icon;
          return (
            <Reveal key={tool.id} delay={Math.min(index * 0.03, 0.15)}>
              <button
                type="button"
                onClick={tool.onClick}
                className={`${SURFACE.interactiveCard} w-full h-full min-h-[168px] p-5 sm:p-6 flex flex-col justify-between text-left cursor-pointer group`}
              >
                <div className="space-y-3.5">
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center text-[#1B4332] dark:text-[#40916C] bg-[#EEF4F0] dark:bg-[#20302A]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                      {tool.title}
                    </h2>
                    <p className="text-sm text-[#52635C] dark:text-[#94A39E] leading-relaxed">
                      {tool.description}
                    </p>
                  </div>
                </div>

                <div className="pt-4 flex items-center gap-2 text-sm font-semibold text-[#1B4332] dark:text-[#40916C]">
                  <span>Open tool</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
                </div>
              </button>
            </Reveal>
          );
        })}
      </div>
    </div>
  );
};
