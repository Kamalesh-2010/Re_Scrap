import React, { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';

interface HowToStripProps {
  toolKey: string;
  steps: string[];
}

/**
 * Short numbered "how to use" strip at the top of utility modals.
 * Automatically starts collapsed after the user dismisses/uses it once.
 */
export const CollapsibleHowToStrip: React.FC<HowToStripProps> = ({ toolKey, steps }) => {
  const storageKey = `rescrap_guide_collapsed_${toolKey}`;

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(storageKey, next ? '1' : '0');
    } catch {
      // ignore
    }
  };

  if (collapsed) {
    return (
      <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] text-xs">
        <span className="inline-flex items-center gap-1.5 text-[#52635C] dark:text-[#94A39E]">
          <HelpCircle className="w-3.5 h-3.5 text-[#1B4332] dark:text-[#40916C]" />
          <span>Quick 3-step guide available</span>
        </span>
        <button
          type="button"
          onClick={toggle}
          className="font-semibold text-[#1B4332] dark:text-[#40916C] hover:underline inline-flex items-center gap-1 cursor-pointer"
        >
          <span>Show steps</span>
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1B4332] dark:text-[#40916C]">
          How to use
        </span>
        <button
          type="button"
          onClick={toggle}
          className="text-xs font-semibold text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3] cursor-pointer"
        >
          Hide guide
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {steps.map((text, idx) => (
          <div
            key={idx}
            className="flex items-start gap-2 rounded-lg bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] px-3 py-2 text-xs text-[#1E293B] dark:text-[#F1F5F3]"
          >
            <span className="font-data font-bold text-[#1B4332] dark:text-[#40916C] shrink-0">
              {idx + 1}.
            </span>
            <span className="leading-snug">{text}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
