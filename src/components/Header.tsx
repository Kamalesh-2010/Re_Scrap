import React, { useEffect, useRef, useState } from 'react';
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
  LogIn,
  LogOut,
  ChevronDown,
  Truck,
  Menu,
  X,
  Wrench,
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
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onOpenMyPickups: () => void;
  onLogout: () => void;
}

const NEUTRAL_AVATAR = '/images/avatar-neutral-placeholder.svg';

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigate,
  theme,
  onToggleTheme,
  onOpenBooking,
  currentUser,
  onOpenAuth,
  onOpenProfile,
  onOpenMyPickups,
  onLogout,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const desktopUserMenuRef = useRef<HTMLDivElement>(null);
  const mobileUserMenuRef = useRef<HTMLDivElement>(null);
  const { isLiteMode, toggleLiteMode } = useLiteMode();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      const inDesktop = desktopUserMenuRef.current?.contains(target);
      const inMobile = mobileUserMenuRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setUserMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setUserMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const isTransparentHero = false;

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
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
    onNavigate(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const firstName = currentUser?.name?.trim().split(/\s+/)[0] || 'Account';
  const avatarSrc = currentUser?.avatarUrl || NEUTRAL_AVATAR;

  const renderUserDropdownMenu = (alignRight = true) => (
    <div
      role="menu"
      aria-label="Account actions"
      className={`absolute ${
        alignRight ? 'right-0' : 'left-0'
      } mt-2 w-52 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] shadow-xl shadow-black/15 py-1.5 z-50 text-[#1E293B] dark:text-[#F1F5F3]`}
    >
      <div className="px-3.5 py-2 border-b border-[#E2E8E5] dark:border-[#263630]">
        <p className="text-xs font-bold truncate">{currentUser?.name}</p>
        <p className="text-[11px] text-[#52635C] dark:text-[#94A39E] truncate">
          {currentUser?.email}
        </p>
      </div>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          soundFx.playClick();
          setUserMenuOpen(false);
          setMobileMenuOpen(false);
          onOpenProfile();
        }}
        className="w-full px-3.5 py-2.5 text-left text-xs sm:text-sm font-medium flex items-center gap-2.5 hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] transition-colors cursor-pointer"
      >
        <User className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
        <span>Profile</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          soundFx.playClick();
          setUserMenuOpen(false);
          setMobileMenuOpen(false);
          onOpenMyPickups();
        }}
        className="w-full px-3.5 py-2.5 text-left text-xs sm:text-sm font-medium flex items-center gap-2.5 hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] transition-colors cursor-pointer"
      >
        <Truck className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
        <span>My Pickups</span>
      </button>
      <div className="my-1 border-t border-[#E2E8E5] dark:border-[#263630]" />
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          soundFx.playClick();
          setUserMenuOpen(false);
          setMobileMenuOpen(false);
          onLogout();
        }}
        className="w-full px-3.5 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#DC2626] dark:text-[#F87171] flex items-center gap-2.5 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
      >
        <LogOut className="w-4 h-4" />
        <span>Logout</span>
      </button>
    </div>
  );

  return (
    <>
      {/* DESKTOP: Sticky Header Bar (visible on every page) */}
      <header className="hidden lg:block fixed top-0 left-0 right-0 z-50 pointer-events-none">
        <div
          className={`pointer-events-auto transition-[background-color,border-color,box-shadow] duration-200 ${
            scrolled
              ? 'max-w-6xl mx-auto mt-2.5 px-5 h-14 rounded-2xl bg-[#F7FAF8]/95 dark:bg-[#0F1714]/95 backdrop-blur-md border border-[#E2E8E5] dark:border-[#263630] shadow-lg shadow-[#0F1714]/8 dark:shadow-black/35'
              : isTransparentHero
              ? 'max-w-7xl mx-auto px-6 lg:px-8 h-16 bg-transparent text-white'
              : 'w-full px-6 lg:px-8 h-16 bg-[#F7FAF8]/95 dark:bg-[#0F1714]/95 backdrop-blur-md border-b border-[#E2E8E5] dark:border-[#263630]'
          }`}
        >
          <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-6">
            {/* Zone 1: Brand Wordmark */}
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

            {/* Zone 2: Primary Nav Links */}
            <nav aria-label="Main navigation" className="flex items-center gap-5 text-sm font-medium">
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

            {/* Zone 3: Install App, Book Pickup & Top-Right Login / Account Dropdown */}
            <div className="shrink-0 flex items-center gap-2.5">
              <PWAInstallButton />
              <button
                id="header-book-pickup-cta"
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onOpenBooking();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] dark:text-[#0F1714]"
              >
                Book a pickup
              </button>

              {currentUser ? (
                <div ref={desktopUserMenuRef} className="relative">
                  <button
                    id="header-user-menu-btn"
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={userMenuOpen}
                    onClick={() => {
                      soundFx.playClick();
                      setUserMenuOpen((prev) => !prev);
                    }}
                    className={`min-h-[44px] pl-2 pr-3 py-1.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                      isTransparentHero
                        ? 'border-white/30 bg-white/10 hover:bg-white/20 text-white'
                        : 'border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] hover:border-[#1B4332] dark:hover:border-[#40916C] text-[#1E293B] dark:text-[#F1F5F3]'
                    }`}
                  >
                    <img
                      src={avatarSrc}
                      alt={currentUser.name}
                      className="w-7 h-7 rounded-full object-cover border border-[#E2E8E5] dark:border-[#263630]"
                    />
                    <span className="max-w-[96px] truncate">{firstName}</span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                  </button>
                  {userMenuOpen && renderUserDropdownMenu(true)}
                </div>
              ) : (
                <button
                  id="header-login-btn"
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onOpenAuth();
                  }}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                    isTransparentHero
                      ? 'border-white/30 bg-white/10 hover:bg-white/20 text-white'
                      : 'border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] hover:border-[#1B4332] dark:hover:border-[#40916C] text-[#1E293B] dark:text-[#F1F5F3]'
                  }`}
                >
                  <LogIn className="w-4 h-4" />
                  <span>Login</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* MOBILE: Sticky Top Utility Header with Visible Login/User Control & Hamburger Menu */}
      <header
        className={`lg:hidden fixed top-0 left-0 right-0 z-50 h-14 px-3.5 flex items-center justify-between transition-colors ${
          isTransparentHero
            ? 'bg-[#0F1714]/60 backdrop-blur-sm text-white'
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

        <div className="flex items-center gap-1.5 shrink-0">
          {currentUser ? (
            <div ref={mobileUserMenuRef} className="relative">
              <button
                id="mobile-header-user-btn"
                type="button"
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                onClick={() => {
                  soundFx.playClick();
                  setUserMenuOpen((prev) => !prev);
                }}
                className={`min-h-[40px] pl-1.5 pr-2.5 py-1 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  isTransparentHero
                    ? 'border-white/30 bg-white/10 hover:bg-white/20 text-white'
                    : 'border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3]'
                }`}
              >
                <img
                  src={avatarSrc}
                  alt={currentUser.name}
                  className="w-6 h-6 rounded-full object-cover"
                />
                <span className="max-w-[72px] truncate">{firstName}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-80" />
              </button>
              {userMenuOpen && renderUserDropdownMenu(true)}
            </div>
          ) : (
            <button
              id="mobile-header-login-btn"
              type="button"
              onClick={() => {
                soundFx.playClick();
                onOpenAuth();
              }}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                isTransparentHero
                  ? 'border-white/30 bg-white/15 hover:bg-white/25 text-white'
                  : 'border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3]'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Login</span>
            </button>
          )}

          <button
            id="mobile-hamburger-btn"
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => {
              soundFx.playClick();
              setMobileMenuOpen((prev) => !prev);
            }}
            className={`min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center cursor-pointer transition-colors ${
              isTransparentHero
                ? 'text-white hover:bg-white/10'
                : 'text-[#1E293B] dark:text-[#F1F5F3] hover:bg-[#EEF4F0] dark:hover:bg-[#182420]'
            }`}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* MOBILE: Hamburger Slide-Down Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 pt-14">
          <div
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-[#0F1714]/60 backdrop-blur-xs"
          />
          <div className="relative bg-[#F7FAF8] dark:bg-[#0F1714] border-b border-[#E2E8E5] dark:border-[#263630] shadow-xl p-4 space-y-4 max-h-[82vh] overflow-y-auto">
            {/* Account / Login Block inside Hamburger Menu */}
            {currentUser ? (
              <div className="p-3.5 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] space-y-3">
                <div className="flex items-center gap-3">
                  <img
                    src={avatarSrc}
                    alt={currentUser.name}
                    className="w-10 h-10 rounded-full object-cover border border-[#E2E8E5] dark:border-[#263630]"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1E293B] dark:text-[#F1F5F3] truncate">
                      {currentUser.name}
                    </p>
                    <p className="text-xs text-[#52635C] dark:text-[#94A39E] truncate">
                      {currentUser.email}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenProfile();
                    }}
                    className="min-h-[40px] px-2.5 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-xs font-semibold text-[#1E293B] dark:text-[#F1F5F3] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenMyPickups();
                    }}
                    className="min-h-[40px] px-2.5 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-xs font-semibold text-[#1E293B] dark:text-[#F1F5F3] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>My Pickups</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLogout();
                    }}
                    className="min-h-[40px] px-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 text-xs font-semibold text-[#DC2626] dark:text-[#F87171] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                id="mobile-drawer-login-btn"
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setMobileMenuOpen(false);
                  onOpenAuth();
                }}
                className="min-h-[44px] w-full px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#337A5A] text-white dark:text-[#0F1714] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Login / Sign up</span>
              </button>
            )}

            {/* Navigation Links */}
            <nav aria-label="Mobile drawer navigation" className="grid grid-cols-1 gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isItemActive(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C]'
                        : 'text-[#1E293B] dark:text-[#F1F5F3] hover:bg-[#EEF4F0]/60 dark:hover:bg-[#182420]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.desktopLabel}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleNavClick('tools')}
                className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer ${
                  activeView === 'tools'
                    ? 'bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C]'
                    : 'text-[#1E293B] dark:text-[#F1F5F3] hover:bg-[#EEF4F0]/60 dark:hover:bg-[#182420]'
                }`}
              >
                <Wrench className="w-4 h-4 shrink-0" />
                <span>More Tools</span>
              </button>
            </nav>

            {/* Quick Settings */}
            <div className="pt-2 border-t border-[#E2E8E5] dark:border-[#263630] flex flex-wrap items-center gap-2">
              <PWAInstallButton />
              <button
                type="button"
                onClick={toggleLiteMode}
                aria-pressed={isLiteMode}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isLiteMode
                    ? 'bg-[#1B4332] text-white border-[#1B4332] dark:bg-[#40916C] dark:text-[#0F1714]'
                    : 'bg-white dark:bg-[#182420] border-[#E2E8E5] dark:border-[#263630] text-[#1E293B] dark:text-[#F1F5F3]'
                }`}
              >
                <Gauge className="w-4 h-4" />
                <span>Lite mode: {isLiteMode ? 'On' : 'Off'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onToggleTheme();
                }}
                className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] text-xs font-semibold text-[#1E293B] dark:text-[#F1F5F3] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-[#FBBF24]" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
                <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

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
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
