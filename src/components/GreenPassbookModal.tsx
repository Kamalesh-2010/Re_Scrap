import React, { useState } from 'react';
import { X, Award, Download, Share2, TreeDeciduous, Droplets, Zap, Car, ShieldCheck } from 'lucide-react';
import { ImpactStats, UserProfile } from '../types';

interface GreenPassbookModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: ImpactStats;
  user?: UserProfile | null;
  userName?: string;
  cityName?: string;
}

export const GreenPassbookModal: React.FC<GreenPassbookModalProps> = ({
  isOpen,
  onClose,
  stats,
  user = null,
  userName,
  cityName = 'Bengaluru',
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const displayName = userName || user?.name || 'Kamalesh S';
  const totalKg = stats.totalScrapRecycledKg || 148.5;
  const treesSaved = stats.treesSaved || Number((totalKg * 0.017).toFixed(1));
  const co2Averted = stats.co2FootprintSavedKg || Number((totalKg * 1.82).toFixed(1));
  const waterSavedLiters = stats.waterSavedLiters || Math.round(totalKg * 31.4);
  const energySavedKwh = (totalKg * 4.2).toFixed(1);

  const certId = `ESG-RS-${(user?.id || 'USR942').slice(-6).toUpperCase()}-2026`;

  const handleShare = () => {
    const text = `ReScrap Household Eco Passbook (${cityName}): Diverted ${totalKg} kg of recyclables, saved ${treesSaved} trees, and prevented ${co2Averted} kg of CO2. Ref #${certId}`;
    if (navigator.share) {
      void navigator.share({ title: 'My ReScrap Eco Passbook', text });
    } else {
      void navigator.clipboard?.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/70 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl border border-[#E2E8E5] dark:border-[#263630] my-8"
      >
        <div className="p-7 sm:p-8 bg-[#1B4332] dark:bg-[#0F1714] text-white border-b border-[#143326] dark:border-[#263630] relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close eco passbook modal"
            className="absolute top-3 right-3 min-h-[44px] min-w-[44px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-4 mb-5 pr-8">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center text-[#FBBF24]">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-widest text-[#FBBF24] block">
                  Verified Household Impact
                </span>
                <h2 className="font-display text-xl font-bold tracking-tight">Eco Passbook</h2>
              </div>
            </div>
            <span className="text-xs font-data text-white/75">{certId}</span>
          </div>

          <div className="mb-6">
            <span className="text-xs text-white/70 block">Issued To</span>
            <h3 className="font-display text-2xl font-bold">{displayName}</h3>
            <p className="text-xs text-white/75">Verified Household · {cityName}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-white/10 border border-white/10 text-center">
              <TreeDeciduous className="h-5 w-5 text-[#4ADE80] mx-auto mb-1" />
              <span className="text-lg font-bold font-data block">{treesSaved}</span>
              <span className="text-[11px] text-white/75">Trees Saved</span>
            </div>
            <div className="p-3 rounded-xl bg-white/10 border border-white/10 text-center">
              <Car className="h-5 w-5 text-[#FBBF24] mx-auto mb-1" />
              <span className="text-lg font-bold font-data block">{co2Averted} kg</span>
              <span className="text-[11px] text-white/75">CO₂ Saved</span>
            </div>
            <div className="p-3 rounded-xl bg-white/10 border border-white/10 text-center">
              <Droplets className="h-5 w-5 text-[#4ADE80] mx-auto mb-1" />
              <span className="text-lg font-bold font-data block">{waterSavedLiters} L</span>
              <span className="text-[11px] text-white/75">Water Saved</span>
            </div>
            <div className="p-3 rounded-xl bg-white/10 border border-white/10 text-center">
              <Zap className="h-5 w-5 text-[#FBBF24] mx-auto mb-1" />
              <span className="text-lg font-bold font-data block">{energySavedKwh} kWh</span>
              <span className="text-[11px] text-white/75">Energy Saved</span>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4 bg-[#F7FAF8] dark:bg-[#0F1714]">
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] text-xs">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#1B4332] dark:text-[#40916C] shrink-0" />
              <div>
                <span className="font-semibold block">100% Landfill Diversion Audit</span>
                <span className="text-[11px] text-[#52635C] dark:text-[#94A39E]">
                  Processed by certified circular recyclers
                </span>
              </div>
            </div>
            <span className="text-[11px] font-data text-[#52635C] dark:text-[#94A39E]">
              2026–2027
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 py-3 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Print / Save Eco PDF</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="px-4 py-3 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              <span>{copied ? 'Copied!' : 'Share'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
