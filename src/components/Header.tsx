import React, { useEffect, useState } from 'react';
import {
  Home,
  CalendarPlus,
  TrendingUp,
  Award,
  User,
  Sun,
  Moon,
  Gauge,
  ArrowRight,
} from 'lucide-react';
import { useLiteMode } from '../context/LiteModeContext';
import { soundFx } from '../services/soundFx';
import { UserProfile } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

export type AppView =
  | 'landing'
  | 'home'
  | 'rates'
  | 'collector'
  | 'impact'
  | 'vision'
  | 'rewards'
  | 'society'
  | 'tools'
  | 'account'
  | 'admin';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenBooking: () => void;
  currentUser: UserProfile | null;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigate,
  theme,
  onToggleTheme,
  onOpenBooking,
  currentUser,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const { isLiteMode, toggleLiteMode } = useLiteMode();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isTransparentHero = activeView === 'landing' && !scrolled;

  const isItemActive = (id: AppView) => {
    if (id === 'impact') return activeView === 'impact' || activeView === 'rewards';
    if (id === 'account') return activeView === 'account' || activeView === 'tools';
    return activeView === id;
  };

  const navItems: {
    id: AppView;
    desktopLabel: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'landing', desktopLabel: 'Home', mobileLabel: 'Home', icon: Home },
    { id: 'home', desktopLabel: 'Book Pickup', mobileLabel: 'Book', icon: CalendarPlus },
    { id: 'rates', desktopLabel: 'Live Rates', mobileLabel: 'Rates', icon: TrendingUp },
    { id: 'impact', desktopLabel: 'My Impact & Rewards', mobileLabel: 'Impact', icon: Award },
    { id: 'account', desktopLabel: 'Account', mobileLabel: 'Account', icon: User },
  ];

  const handleNavClick = (view: AppView) => {
    soundFx.playClick();
    onNavigate(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* DESKTOP: Slim Top Bar that turns into a floating Sticky Mini-Nav on scroll */}
      <header className="hidden lg:block fixed top-0 left-0 right-0 z-50 pointer-events-none">
        <div
          className={`pointer-events-auto transition-[background-color,border-color,box-shadow] duration-200 ${
            scrolled
              ? 'max-w-5xl mx-auto mt-2.5 px-5 h-14 rounded-2xl bg-[#F7FAF8]/95 dark:bg-[#0F1714]/95 backdrop-blur-md border border-[#E2E8E5] dark:border-[#263630] shadow-lg shadow-[#0F1714]/8 dark:shadow-black/35'
              : isTransparentHero
              ? 'max-w-7xl mx-auto px-6 lg:px-8 h-16 bg-transparent text-white'
              : 'w-full px-6 lg:px-8 h-16 bg-[#F7FAF8]/95 dark:bg-[#0F1714]/95 backdrop-blur-md border-b border-[#E2E8E5] dark:border-[#263630]'
          }`}
        >
          <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-8">
            {/* Zone 1: Single clean Brand Wordmark */}
            <button
              type="button"
              onClick={() => handleNavClick('landing')}
              className={`min-h-[44px] flex items-center gap-2 font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer ${
                isTransparentHero
                  ? 'text-white'
                  : 'text-[#1E293B] dark:text-[#F1F5F3]'
              }`}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className={
                  isTransparentHero ? 'text-[#FBBF24]' : 'text-[#1B4332] dark:text-[#40916C]'
                }
              >
                <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.75" />
                <path
                  d="M8.5 13.5C8.5 10.5 11 8.5 15 8.5C15 12 13 15 9.5 15.5"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
              <span>ReScrap</span>
            </button>

            {/* Zone 2: Strictly 5 Top-Level Nav Items */}
            <nav aria-label="Main navigation" className="flex items-center gap-6 text-sm font-medium">
              {navItems.map((item) => {
                const active = isItemActive(item.id);
                return (
                  <button
                    key={item.id}
                    id={`tab-nav-${item.id}`}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`relative min-h-[44px] px-1 inline-flex items-center whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isTransparentHero
                        ? active
                          ? 'text-white font-semibold'
                          : 'text-white/80 hover:text-white'
                        : active
                        ? 'text-[#1B4332] dark:text-[#40916C] font-semibold'
                        : 'text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3]'
                    }`}
                  >
                    <span>{item.desktopLabel}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 right-0 bottom-1.5 h-0.5 rounded-full ${
                          isTransparentHero ? 'bg-[#FBBF24]' : 'bg-[#1B4332] dark:bg-[#40916C]'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Install App & Primary Action */}
            <div className="shrink-0 flex items-center gap-2.5">
              <PWAInstallButton />
              <button
                id="header-book-pickup-cta"
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onOpenBooking();
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] dark:text-[#0F1714]"
              >
                Book a pickup
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* MOBILE: Compact Top Utility Header (48px height, <=15% combined cap with bottom bar) */}
      <header
        className={`lg:hidden fixed top-0 left-0 right-0 z-40 h-12 px-4 flex items-center justify-between transition-colors ${
          isTransparentHero
            ? 'bg-[#0F1714]/55 backdrop-blur-sm text-white'
            : 'bg-[#F7FAF8]/95 dark:bg-[#0F1714]/95 backdrop-blur-md text-[#1E293B] dark:text-[#F1F5F3] border-b border-[#E2E8E5] dark:border-[#263630]'
        }`}
      >
        <button
          type="button"
          onClick={() => handleNavClick('landing')}
          className="min-h-[44px] flex items-center gap-2 font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className={isTransparentHero ? 'text-[#FBBF24]' : 'text-[#1B4332] dark:text-[#40916C]'}
          >
            <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.75" />
            <path
              d="M8.5 13.5C8.5 10.5 11 8.5 15 8.5C15 12 13 15 9.5 15.5"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
          <span>ReScrap</span>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={toggleLiteMode}
            aria-pressed={isLiteMode}
            aria-label={isLiteMode ? 'Turn off Lite mode' : 'Turn on Lite mode'}
            className={`min-h-[44px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors ${
              isLiteMode
                ? 'bg-[#1B4332] text-white dark:bg-[#40916C] dark:text-[#0F1714]'
                : isTransparentHero
                ? 'text-white/90 hover:bg-white/10'
                : 'text-[#52635C] dark:text-[#94A39E] hover:bg-[#EEF4F0] dark:hover:bg-[#182420]'
            }`}
          >
            <Gauge className="w-4 h-4" />
            <span>Lite</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onToggleTheme();
            }}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className={`min-h-[44px] min-w-[44px] rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors ${
              isTransparentHero
                ? 'text-white/90 hover:bg-white/10'
                : 'text-[#1E293B] dark:text-[#F1F5F3] hover:bg-[#EEF4F0] dark:hover:bg-[#182420]'
            }`}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#FBBF24]" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* MOBILE: Floating Primary Action Button ("Book a pickup") visible at all times */}
      <div className="lg:hidden fixed bottom-20 right-4 z-40">
        <button
          id="mobile-floating-book-cta"
          type="button"
          onClick={() => {
            soundFx.playClick();
            onOpenBooking();
          }}
          className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] dark:text-[#0F1714] font-semibold text-sm shadow-lg shadow-black/20 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <span>Book a pickup</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* MOBILE: Fixed 5-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#F7FAF8]/95 dark:bg-[#0F1714]/95 backdrop-blur-md border-t border-[#E2E8E5] dark:border-[#263630] grid grid-cols-5 items-center px-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isItemActive(item.id);
          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.desktopLabel}
              onClick={() => handleNavClick(item.id)}
              className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
                active
                  ? 'text-[#1B4332] dark:text-[#40916C] font-semibold'
                  : 'text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3]'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-[11px] leading-tight whitespace-nowrap truncate max-w-full px-1">
                {item.mobileLabel}
                {item.id === 'account' && !currentUser ? ' ·' : ''}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
