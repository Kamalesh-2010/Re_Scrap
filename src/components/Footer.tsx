import React from 'react';
import { Sun, Moon, Gauge } from 'lucide-react';
import { useLiteMode } from '../context/LiteModeContext';
import type { AppView } from './Header';

interface FooterProps {
  onNavigate?: (view: AppView) => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, theme = 'light', onToggleTheme }) => {
  const { isLiteMode, toggleLiteMode } = useLiteMode();

  const go = (view: AppView) => {
    if (onNavigate) {
      onNavigate(view);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <footer
      id="main-app-footer"
      className="bg-white dark:bg-[#182420] text-[#52635C] dark:text-[#94A39E] border-t border-[#E2E8E5] dark:border-[#263630] pt-14 pb-28 lg:pb-10 mt-auto transition-colors"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-[#E2E8E5] dark:border-[#263630]">
          {/* Brand Column */}
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-2.5 font-display text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3] tracking-tight">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="text-[#1B4332] dark:text-[#40916C]"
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
            </div>
            <p className="text-sm leading-relaxed max-w-sm">
              Clean doorstep scrap pickup for homes. Clear daily rates, verified digital scales, and instant UPI payout.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={toggleLiteMode}
                aria-pressed={isLiteMode}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] text-xs font-semibold text-[#1E293B] dark:text-[#F1F5F3] inline-flex items-center gap-2 hover:border-[#1B4332] dark:hover:border-[#40916C] cursor-pointer"
              >
                <Gauge className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                <span>Lite mode: {isLiteMode ? 'On' : 'Off'}</span>
              </button>
              {onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] text-xs font-semibold text-[#1E293B] dark:text-[#F1F5F3] inline-flex items-center gap-2 hover:border-[#1B4332] dark:hover:border-[#40916C] cursor-pointer"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4 text-[#FBBF24]" />
                  ) : (
                    <Moon className="w-4 h-4" />
                  )}
                  <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Primary Navigation Column */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] dark:text-[#F1F5F3]">
              Main Pages
            </h3>
            <ul className="space-y-1 text-sm">
              {[
                { id: 'landing' as AppView, label: 'Home' },
                { id: 'home' as AppView, label: 'Book Pickup' },
                { id: 'rates' as AppView, label: 'Live Rates' },
                { id: 'impact' as AppView, label: 'My Impact & Rewards' },
                { id: 'account' as AppView, label: 'Account & Settings' },
              ].map((link) => (
                <li key={link.id}>
                  <button
                    type="button"
                    onClick={() => go(link.id)}
                    className="min-h-[44px] flex items-center hover:text-[#1B4332] dark:hover:text-[#40916C] transition-colors cursor-pointer"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Household Tools Column */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] dark:text-[#F1F5F3]">
              Tools
            </h3>
            <ul className="space-y-1 text-sm">
              {[
                { id: 'tools' as AppView, label: 'All More Tools' },
                { id: 'vision' as AppView, label: 'AI Scrap Scanner' },
                { id: 'collector' as AppView, label: 'Track Pickup & Scale' },
                { id: 'society' as AppView, label: 'Society Drives' },
              ].map((link) => (
                <li key={link.id}>
                  <button
                    type="button"
                    onClick={() => go(link.id)}
                    className="min-h-[44px] flex items-center hover:text-[#1B4332] dark:hover:text-[#40916C] transition-colors cursor-pointer"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Standards Column */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] dark:text-[#F1F5F3]">
              Our Promise
            </h3>
            <ul className="space-y-2 text-sm">
              <li>Verified Digital Scales</li>
              <li>Instant Doorstep UPI Payout</li>
              <li>Background-Checked Staff</li>
              <li>Bengaluru · Mumbai · Delhi NCR · Hyderabad · Chennai</li>
            </ul>
          </div>
        </div>

        <div className="pt-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5">
            <p>© 2026 ReScrap · Team EcoSparks. All rights reserved.</p>
            <span className="px-2 py-0.5 rounded-md bg-[#EEF4F0] dark:bg-[#20302A] border border-[#E2E8E5] dark:border-[#263630] text-[10px] font-semibold uppercase tracking-wider text-[#1B4332] dark:text-[#40916C]">
              MVP
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span>Fair Rate Promise</span>
            <span aria-hidden="true">·</span>
            <span>No Unfair Weight Cuts</span>
            <span aria-hidden="true">·</span>
            <span>Verified Recycling</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
