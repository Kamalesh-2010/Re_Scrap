import React, { useState } from 'react';
import { X, Printer, Award, ShieldCheck, Leaf, QrCode } from 'lucide-react';
import { ImpactStats } from '../types';

interface CertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  userName: string;
  stats: ImpactStats;
}

export const CertificateModal: React.FC<CertificateModalProps> = ({
  isOpen,
  onClose,
  userName,
  stats,
}) => {
  const [certCode] = useState(() => `RSC-ECO-2026-${Math.floor(1000 + Math.random() * 9000)}`);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/70 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-[#E2E8E5] dark:border-[#263630] my-8"
      >
        <div className="flex items-center justify-between p-4 px-6 border-b border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714]">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E]">
            Green Citizen Certificate
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] text-xs font-semibold cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close certificate modal"
              className="min-h-[44px] min-w-[44px] rounded-lg text-[#52635C] dark:text-[#94A39E] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-10 bg-[#F7FAF8] dark:bg-[#0F1714]">
          <div className="p-8 sm:p-10 bg-white dark:bg-[#182420] rounded-2xl border-4 border-double border-[#1B4332]/50 dark:border-[#40916C]/50 text-center relative overflow-hidden space-y-6">
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.04]">
              <Leaf className="w-80 h-80 text-[#1B4332] dark:text-[#40916C]" />
            </div>

            <div className="flex items-center justify-center gap-2.5 text-[#1B4332] dark:text-[#40916C]">
              <Award className="h-7 w-7" />
              <div className="text-left">
                <span className="text-[11px] font-semibold uppercase tracking-widest block">
                  National Circular Economy Initiative
                </span>
                <span className="text-xs font-data text-[#52635C] dark:text-[#94A39E]">
                  Cert ID: {certCode}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Certificate of Eco-Contribution
              </h2>
              <p className="text-xs text-[#52635C] dark:text-[#94A39E] uppercase tracking-widest">
                This certifies that
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#1B4332] dark:text-[#40916C] underline decoration-[#F59E0B] dark:decoration-[#FBBF24] underline-offset-8">
                {userName}
              </h3>
              <p className="text-xs text-[#52635C] dark:text-[#94A39E] max-w-lg mx-auto pt-3 leading-relaxed">
                has diverted household dry waste away from landfills into verified closed-loop
                recycling mills.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 py-4 border-y border-[#E2E8E5] dark:border-[#263630]">
              <div>
                <div className="text-xl sm:text-2xl font-bold font-data">
                  {stats.totalScrapRecycledKg} kg
                </div>
                <div className="text-[11px] text-[#52635C] dark:text-[#94A39E]">Scrap Recycled</div>
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-bold font-data text-[#16A34A] dark:text-[#4ADE80]">
                  {stats.co2FootprintSavedKg} kg
                </div>
                <div className="text-[11px] text-[#52635C] dark:text-[#94A39E]">CO₂ Prevented</div>
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-bold font-data text-[#D97706] dark:text-[#FBBF24]">
                  {stats.treesSaved} Trees
                </div>
                <div className="text-[11px] text-[#52635C] dark:text-[#94A39E]">Timber Saved</div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 text-left">
              <div className="space-y-1">
                <div className="h-7 w-28 border-b border-[#E2E8E5] dark:border-[#263630] italic text-xs text-[#52635C] dark:text-[#94A39E] flex items-end">
                  Dr. Arvind K.
                </div>
                <div className="text-[10px] font-semibold uppercase">Director of Sustainability</div>
                <div className="text-[10px] text-[#52635C] dark:text-[#94A39E]">
                  ReScrap Urban Mission
                </div>
              </div>

              <div className="h-16 w-16 rounded-full border-2 border-dashed border-[#1B4332] dark:border-[#40916C] flex flex-col items-center justify-center text-[#1B4332] dark:text-[#40916C] text-[8px] font-bold uppercase p-1 text-center bg-[#EEF4F0] dark:bg-[#20302A]">
                <ShieldCheck className="h-5 w-5 mb-0.5" />
                <span>VERIFIED</span>
              </div>

              <div className="text-right">
                <div className="p-1.5 bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] rounded-lg inline-block">
                  <QrCode className="h-8 w-8" />
                </div>
                <div className="text-[10px] text-[#52635C] dark:text-[#94A39E] font-data mt-0.5">
                  Scan to Verify
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 px-6 bg-[#F7FAF8] dark:bg-[#0F1714] border-t border-[#E2E8E5] dark:border-[#263630] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
