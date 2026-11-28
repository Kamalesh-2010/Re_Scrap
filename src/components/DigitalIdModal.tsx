import React from 'react';
import { X, ShieldCheck, QrCode, CheckCircle } from 'lucide-react';
import { CollectorProfile } from '../types';
import { PRIMARY_COLLECTOR } from '../data/mockData';

interface DigitalIdModalProps {
  isOpen: boolean;
  onClose: () => void;
  collector?: CollectorProfile | null;
}

export const DigitalIdModal: React.FC<DigitalIdModalProps> = ({ isOpen, onClose, collector }) => {
  if (!isOpen) return null;
  const safeCollector = collector || PRIMARY_COLLECTOR;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] rounded-2xl max-w-sm w-full overflow-hidden shadow-2xl border border-[#E2E8E5] dark:border-[#263630] relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close collector ID card"
          className="absolute top-2.5 right-2.5 z-20 min-h-[44px] min-w-[44px] rounded-lg bg-black/20 hover:bg-black/35 text-white flex items-center justify-center cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="bg-[#1B4332] dark:bg-[#0F1714] text-white p-6 pb-12 text-center border-b border-[#143326] dark:border-[#263630]">
          <span className="text-[11px] font-semibold tracking-widest text-[#FBBF24] uppercase block mb-1">
            Verified Field Executive
          </span>
          <h3 className="font-display text-xl font-bold tracking-tight">ReScrap Digital ID</h3>
          <p className="text-xs text-white/75">Urban Recycling Logistics</p>
        </div>

        <div className="relative -mt-10 text-center">
          <div className="inline-block relative">
            <img
              src={safeCollector.photoUrl}
              alt={safeCollector.name}
              className="h-20 w-20 rounded-2xl object-cover border-4 border-white dark:border-[#182420] shadow-lg mx-auto"
            />
            <div className="absolute -bottom-1 -right-1 bg-[#16A34A] dark:bg-[#4ADE80] text-white dark:text-[#0F1714] p-1 rounded-full">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </div>
        </div>

        <div className="p-6 pt-3 space-y-4 text-center">
          <div>
            <h4 className="font-display font-bold text-lg leading-snug">{safeCollector.name}</h4>
            <div className="text-xs text-[#52635C] dark:text-[#94A39E]">
              Senior Recycling Executive · ID <span className="font-data">{safeCollector.id}</span>
            </div>
          </div>

          <div className="p-3.5 bg-[#F7FAF8] dark:bg-[#0F1714] rounded-xl border border-[#E2E8E5] dark:border-[#263630] text-xs text-left space-y-2">
            <div className="flex justify-between">
              <span className="text-[#52635C] dark:text-[#94A39E]">Aadhaar Status</span>
              <span className="font-semibold text-[#16A34A] dark:text-[#4ADE80] flex items-center gap-1">
                <CheckCircle className="h-3.5 w-3.5" />
                UIDAI Verified
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#52635C] dark:text-[#94A39E]">Police Background</span>
              <span className="font-semibold text-[#16A34A] dark:text-[#4ADE80] flex items-center gap-1">
                <CheckCircle className="h-3.5 w-3.5" />
                Cleared (2026)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#52635C] dark:text-[#94A39E]">Operating Hub</span>
              <span className="font-medium">{safeCollector.hubLocation}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#52635C] dark:text-[#94A39E]">EV Vehicle</span>
              <span className="font-data font-semibold">{safeCollector.vehiclePlate}</span>
            </div>
          </div>

          <div className="p-3 border border-dashed border-[#E2E8E5] dark:border-[#263630] rounded-xl flex items-center gap-3 bg-[#EEF4F0] dark:bg-[#20302A]">
            <div className="p-2 bg-white dark:bg-[#182420] rounded-lg border border-[#E2E8E5] dark:border-[#263630]">
              <QrCode className="h-9 w-9" />
            </div>
            <div className="text-left">
              <div className="text-xs font-semibold">Scan to Authenticate</div>
              <p className="text-[11px] text-[#52635C] dark:text-[#94A39E]">
                Verified collector badge issued by ReScrap Operations.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs cursor-pointer"
          >
            Close Digital ID
          </button>
        </div>
      </div>
    </div>
  );
};
