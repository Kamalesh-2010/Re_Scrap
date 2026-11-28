import React from 'react';
import { X, ShieldCheck } from 'lucide-react';
import { WeighedBatch } from '../types';

interface BatchPhotoLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  batch: WeighedBatch | null;
}

export const BatchPhotoLightboxModal: React.FC<BatchPhotoLightboxModalProps> = ({
  isOpen,
  onClose,
  batch,
}) => {
  if (!isOpen || !batch || !batch.photoUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/80 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between p-4 px-5 border-b border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714]">
          <div className="flex items-center gap-2">
            <span className="text-xs font-data font-bold text-[#1B4332] dark:text-[#40916C]">
              {batch.id}
            </span>
            <span className="text-sm font-bold">{batch.itemName}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo preview"
            className="min-h-[44px] min-w-[44px] rounded-lg text-[#52635C] dark:text-[#94A39E] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="bg-[#0F1714] flex items-center justify-center p-2">
          <img
            src={batch.photoUrl}
            alt={batch.itemName}
            className="max-h-[380px] w-full object-contain rounded-xl"
          />
        </div>

        <div className="p-4 sm:p-5 bg-[#F7FAF8] dark:bg-[#0F1714] border-t border-[#E2E8E5] dark:border-[#263630] space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]">
              <span className="text-[#52635C] dark:text-[#94A39E] block text-[10px] uppercase font-semibold">
                Net Weight
              </span>
              <span className="font-data text-[#16A34A] dark:text-[#4ADE80] font-bold text-sm">
                {batch.weightKg.toFixed(2)} kg
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]">
              <span className="text-[#52635C] dark:text-[#94A39E] block text-[10px] uppercase font-semibold">
                Rate / kg
              </span>
              <span className="font-data font-bold text-sm">₹{batch.ratePerKg.toFixed(2)}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]">
              <span className="text-[#52635C] dark:text-[#94A39E] block text-[10px] uppercase font-semibold">
                Subtotal
              </span>
              <span className="font-data text-[#D97706] dark:text-[#FBBF24] font-bold text-sm">
                ₹{batch.subtotal.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#52635C] dark:text-[#94A39E] pt-1">
            <span className="flex items-center gap-1.5 text-[#1B4332] dark:text-[#40916C] font-medium">
              <ShieldCheck className="h-4 w-4" />
              Camera Weight Proof Logged
            </span>
            <span className="font-data">{batch.photoTimestamp || batch.timestamp}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
