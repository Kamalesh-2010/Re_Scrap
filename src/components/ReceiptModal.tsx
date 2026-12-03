import React, { useState } from 'react';
import { X, Printer, ShieldCheck, Camera } from 'lucide-react';
import { WeighedBatch, CollectorProfile, DisputeShieldSignature } from '../types';
import { PRIMARY_COLLECTOR } from '../data/mockData';
import { BatchPhotoLightboxModal } from './BatchPhotoLightboxModal';
import paperBalesImg from '../assets/images/scrap_paper_bundles_1796301406963.jpg';
import smartScaleImg from '../assets/images/scrap_digital_weighing_1796301407217.jpg';
import recyclingHubImg from '../assets/images/scrap_plastic_bottles_1796301406098.jpg';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  batches: WeighedBatch[];
  totalWeight: number;
  totalAmount: number;
  collector?: CollectorProfile | null;
  customerName?: string;
  utrNumber: string;
  date?: string;
  disputeShield?: DisputeShieldSignature | null;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  isOpen,
  onClose,
  batches,
  totalWeight,
  totalAmount,
  collector,
  customerName = 'Valued Customer',
  utrNumber,
  date,
  disputeShield,
}) => {
  const [selectedPhotoBatch, setSelectedPhotoBatch] = useState<WeighedBatch | null>(null);
  const [receiptCode] = useState(() => `REC-${String(utrNumber || '849201').slice(-6)}`);

  if (!isOpen) return null;
  const safeCollector = collector || PRIMARY_COLLECTOR;

  const displayBatches =
    batches.length > 0
      ? batches
      : [
          {
            id: 'B1',
            itemId: '1',
            itemName: 'Old Newspaper (Raddi / Akhbar)',
            category: 'paper' as const,
            ratePerKg: 15.5,
            weightKg: 14.5,
            subtotal: 224.75,
            timestamp: '10:15 AM',
            photoUrl: paperBalesImg,
            photoTimestamp: '10:15 AM',
            photoAuditStatus: 'camera_verified' as const,
          },
          {
            id: 'B2',
            itemId: '2',
            itemName: 'Cardboard & Packaging Boxes',
            category: 'cardboard' as const,
            ratePerKg: 11.5,
            weightKg: 8.2,
            subtotal: 94.3,
            timestamp: '10:18 AM',
            photoUrl: smartScaleImg,
            photoTimestamp: '10:18 AM',
            photoAuditStatus: 'camera_verified' as const,
          },
          {
            id: 'B3',
            itemId: '3',
            itemName: 'PET Beverage Bottles',
            category: 'plastic' as const,
            ratePerKg: 18.0,
            weightKg: 3.4,
            subtotal: 61.2,
            timestamp: '10:22 AM',
            photoUrl: recyclingHubImg,
            photoTimestamp: '10:22 AM',
            photoAuditStatus: 'camera_verified' as const,
          },
        ];

  const calcWeight = batches.length > 0 ? totalWeight : 26.1;
  const calcAmount = batches.length > 0 ? totalAmount : 380.25;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/70 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl border border-[#E2E8E5] dark:border-[#263630] my-8"
      >
        <div className="flex items-center justify-between p-4 px-6 border-b border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714]">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E]">
            Digital Recycling Memo
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] text-xs font-semibold cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt modal"
              className="min-h-[44px] min-w-[44px] rounded-lg text-[#52635C] dark:text-[#94A39E] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div id="printable-receipt" className="p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between border-b border-[#E2E8E5] dark:border-[#263630] pb-5">
            <div>
              <div className="font-display font-bold text-xl tracking-tight">
                ReScrap <span className="text-xs font-normal text-[#52635C] dark:text-[#94A39E]">Logistics Pvt Ltd</span>
              </div>
              <p className="text-[11px] text-[#52635C] dark:text-[#94A39E] mt-0.5">
                CPCB Registration #CPCB/WM/KA/2026/842
              </p>
              <p className="text-[11px] text-[#52635C] dark:text-[#94A39E]">
                Indiranagar Sorting Hub, Bengaluru - 560038
              </p>
            </div>
            <div className="text-right">
              <div className="font-data font-bold text-xs">{receiptCode}</div>
              <div className="text-[11px] text-[#52635C] dark:text-[#94A39E] mt-0.5">
                {date || new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </div>
              <span className="inline-block mt-1 text-[11px] font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                UPI PAID
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-[#52635C] dark:text-[#94A39E] font-medium block uppercase tracking-wider text-[10px]">
                Household Seller
              </span>
              <div className="font-bold text-sm mt-0.5">{customerName}</div>
              <p className="text-[#52635C] dark:text-[#94A39E] text-[11px] mt-0.5">
                HSR Layout, Bengaluru
              </p>
              <p className="text-[#52635C] dark:text-[#94A39E] text-[11px] font-data">
                Consumer / GST Exempt
              </p>
            </div>

            <div>
              <span className="text-[#52635C] dark:text-[#94A39E] font-medium block uppercase tracking-wider text-[10px]">
                Collection Executive
              </span>
              <div className="font-bold text-sm mt-0.5">{safeCollector.name}</div>
              <p className="text-[#52635C] dark:text-[#94A39E] text-[11px] mt-0.5 font-data">
                ID: {safeCollector.id}
              </p>
              <p className="text-[#52635C] dark:text-[#94A39E] text-[11px]">
                Vehicle: {safeCollector.vehiclePlate}
              </p>
            </div>
          </div>

          <div className="border border-[#E2E8E5] dark:border-[#263630] rounded-xl overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F7FAF8] dark:bg-[#0F1714] text-[10px] uppercase font-semibold text-[#52635C] dark:text-[#94A39E] border-b border-[#E2E8E5] dark:border-[#263630]">
                <tr>
                  <th className="py-2.5 px-3">Material</th>
                  <th className="py-2.5 px-3 text-right">Weight</th>
                  <th className="py-2.5 px-3 text-right">Rate/kg</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E5] dark:divide-[#263630]">
                {displayBatches.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        {b.photoUrl && (
                          <button
                            type="button"
                            onClick={() => setSelectedPhotoBatch(b)}
                            className="shrink-0 cursor-pointer"
                            title="Zoom verification photo"
                          >
                            <img
                              src={b.photoUrl}
                              alt={b.itemName}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="h-8 w-8 rounded-lg object-cover border border-[#E2E8E5] dark:border-[#263630]"
                            />
                          </button>
                        )}
                        <div>
                          <span className="font-medium block">{b.itemName}</span>
                          <span className="text-[10px] text-[#52635C] dark:text-[#94A39E] font-data">
                            {b.timestamp} · Photo Verified
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-data">{b.weightKg.toFixed(2)} kg</td>
                    <td className="py-2.5 px-3 text-right font-data">₹{b.ratePerKg.toFixed(2)}</td>
                    <td className="py-2.5 px-3 text-right font-data font-bold">
                      ₹{b.subtotal.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#F7FAF8] dark:bg-[#0F1714] font-semibold border-t border-[#E2E8E5] dark:border-[#263630]">
                <tr>
                  <td className="py-2.5 px-3">Total Net Disposed</td>
                  <td className="py-2.5 px-3 text-right font-data">{calcWeight.toFixed(2)} kg</td>
                  <td className="py-2.5 px-3 text-right text-[11px] text-[#52635C] dark:text-[#94A39E]">
                    Gross Payout
                  </td>
                  <td className="py-2.5 px-3 text-right font-data font-bold text-[#D97706] dark:text-[#FBBF24] text-sm">
                    ₹{calcAmount.toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {displayBatches.some((b) => b.photoUrl) && (
            <div className="p-3.5 bg-[#F7FAF8] dark:bg-[#0F1714] rounded-xl border border-[#E2E8E5] dark:border-[#263630] space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-1.5">
                  <Camera className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
                  Photographic Weight Evidence
                </span>
                <span className="text-[10px] font-data text-[#16A34A] dark:text-[#4ADE80]">
                  TIMESTAMPED
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {displayBatches
                  .filter((b) => b.photoUrl)
                  .map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedPhotoBatch(b)}
                      className="rounded-lg overflow-hidden border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] text-left cursor-pointer"
                    >
                      <img
                        src={b.photoUrl}
                        alt={b.itemName}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-14 w-full object-cover"
                      />
                      <div className="p-1.5 text-[10px]">
                        <p className="font-semibold truncate">{b.itemName}</p>
                        <div className="flex justify-between text-[#52635C] dark:text-[#94A39E] font-data text-[9px]">
                          <span className="text-[#16A34A] dark:text-[#4ADE80]">
                            {b.weightKg.toFixed(2)} kg
                          </span>
                          <span>{b.photoTimestamp || b.timestamp}</span>
                        </div>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          )}

          <div className="p-3.5 bg-[#F7FAF8] dark:bg-[#0F1714] rounded-xl border border-[#E2E8E5] dark:border-[#263630] text-[11px] space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[#52635C] dark:text-[#94A39E]">Payment Mode</span>
              <span className="font-semibold">Instant UPI Direct Credit</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#52635C] dark:text-[#94A39E]">UPI Ref / UTR</span>
              <span className="font-data font-bold">{utrNumber || '429188392109'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#52635C] dark:text-[#94A39E]">Smart Scale Cert</span>
              <span className="font-data">BIS-LM-2026-IND-049182</span>
            </div>
          </div>

          {disputeShield?.disputeStatus === 'sealed' && (
            <div className="p-3.5 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] border border-[#1B4332]/25 dark:border-[#40916C]/30 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#1B4332] dark:text-[#40916C] flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" />
                  Dispute Shield Sign-Off
                </span>
                <span className="font-data text-[10px]">
                  {disputeShield.scaleSnapshotHash || 'SEALED'}
                </span>
              </div>
              <div className="text-[11px] text-[#52635C] dark:text-[#94A39E]">
                Verified at {disputeShield.signedAt || 'Doorstep'} ·{' '}
                {disputeShield.scaleSnapshotKg ?? calcWeight.toFixed(2)} kg locked
              </div>
            </div>
          )}

          <p className="text-[10px] text-[#52635C] dark:text-[#94A39E] leading-tight">
            *Exempt from GST under Notification No. 12/2017 - Central Tax (Rate) for domestic household recyclables.
          </p>
        </div>

        <div className="p-4 px-6 bg-[#F7FAF8] dark:bg-[#0F1714] border-t border-[#E2E8E5] dark:border-[#263630] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>

      <BatchPhotoLightboxModal
        isOpen={!!selectedPhotoBatch}
        onClose={() => setSelectedPhotoBatch(null)}
        batch={selectedPhotoBatch}
      />
    </div>
  );
};
