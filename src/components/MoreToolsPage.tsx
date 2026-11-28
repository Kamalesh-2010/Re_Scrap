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
    {
      id: 'admin_economics',
      title: 'Admin Unit Economics',
      description: 'Operations view: buy-sell margins, partner pay per stop or kg, and society fees.',
      icon: TrendingUp,
      onClick: () => onNavigate('admin'),
    },
  ];

  return (
    <div className="max-w-5xl mx-auto pt-4 pb-24 lg:pb-16 space-y-16">
      {/* Page Hero */}
      <PageHero
        id="overview"
        eyebrow={`Household Tools · ${cityName}`}
        title="Helpful tools for every pickup"
        supportText="Scan scrap by photo, speak in your language, locate 24/7 bins, or open society RWA (Residents Welfare Association) reports."
        stat={{
          label: 'Available Tools',
          value: tools.length,
          suffix: ' tools',
          note: `${priceAlertsCount} active price alerts in ${cityName}`,
        }}
        actions={
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={SURFACE.primaryCta}
          >
            <span>Book a pickup</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        }
        moreActions={
          <>
            <button
              type="button"
              onClick={() => onNavigate('collector')}
              className={SURFACE.outlineCta}
            >
              <Truck className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
              <span>Track live pickup</span>
            </button>
            <button
              type="button"
              onClick={onOpenGreenPassbook}
              className={SURFACE.outlineCta}
            >
              <BookOpen className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
              <span>Green Passbook</span>
            </button>
            <button
              type="button"
              onClick={onOpenPriceAlerts}
              className={SURFACE.outlineCta}
            >
              <Bell className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
              <span>Price Alerts ({priceAlertsCount})</span>
            </button>
          </>
        }
      />

      {/* Section 1: Quick Access */}
      <StoryChapter
        id="quick-access"
        label="Quick Access"
        title="Track active pickups or open your passbook"
        copy="Check live digital weighing on active pickups, or view saved receipts and certificates."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <button
            type="button"
            onClick={() => onNavigate('collector')}
            className={`${SURFACE.interactiveCard} p-6 flex items-center justify-between gap-4 text-left min-h-[88px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332] dark:focus-visible:outline-[#40916C]`}
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center shrink-0">
                <Truck className="w-6 h-6" />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="font-display font-bold text-lg text-[#1E293B] dark:text-[#F1F5F3]">
                  {activeBooking ? 'Track live pickup & weighing' : 'Pickup tracking & scale view'}
                </p>
                <p className="text-sm text-[#52635C] dark:text-[#94A39E] truncate">
                  {activeBooking
                    ? `Pickup #${activeBooking.id} · ${activeBooking.slot}`
                    : 'See live collector arrival and digital scale readings.'}
                </p>
              </div>
            </div>
            <ArrowRight className="w-5 h-5 text-[#1B4332] dark:text-[#40916C] shrink-0" />
          </button>

          <button
            type="button"
            onClick={onOpenGreenPassbook}
            className={`${SURFACE.interactiveCard} p-6 flex items-center justify-between gap-4 text-left min-h-[88px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332] dark:focus-visible:outline-[#40916C]`}
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center shrink-0">
                <BookOpen className="w-6 h-6" />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="font-display font-bold text-lg text-[#1E293B] dark:text-[#F1F5F3]">
                  Green Passbook
                </p>
                <p className="text-sm text-[#52635C] dark:text-[#94A39E] truncate">
                  View your saved recycling certificates and payout history.
                </p>
              </div>
            </div>
            <ArrowRight className="w-5 h-5 text-[#1B4332] dark:text-[#40916C] shrink-0" />
          </button>
        </div>
      </StoryChapter>

      {/* Section 2: All Household & Society Tools */}
      <StoryChapter
        id="all-tools"
        label="All Tools"
        title="Scan, check prices, and manage society drives"
        copy="Everything you need for home pickups and housing society RWA (Residents Welfare Association) programs."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {tools.map((tool, index) => {
            const Icon = tool.icon;
            return (
              <Reveal key={tool.id} delay={Math.min(index * 0.03, 0.15)}>
                <button
                  type="button"
                  onClick={tool.onClick}
                  className={`${SURFACE.interactiveCard} w-full h-full min-h-[176px] p-6 flex flex-col justify-between text-left cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332] dark:focus-visible:outline-[#40916C]`}
                >
                  <div className="space-y-4">
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center text-[#1B4332] dark:text-[#40916C] bg-[#EEF4F0] dark:bg-[#20302A]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                        {tool.title}
                      </h3>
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
      </StoryChapter>
    </div>
  );
};
