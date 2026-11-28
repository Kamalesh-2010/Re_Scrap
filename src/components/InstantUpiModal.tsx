import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { X, CheckCircle2, Zap, Download, Copy, Check } from 'lucide-react';
import { WeighedBatch, CollectorProfile } from '../types';
import { PRIMARY_COLLECTOR } from '../data/mockData';
import { soundFx } from '../services/soundFx';

interface InstantUpiModalProps {
  isOpen: boolean;
  onClose: () => void;
  amount: number;
  totalWeight: number;
  batches: WeighedBatch[];
  collector?: CollectorProfile | null;
  onPaymentSuccess: (utr: string) => void;
  onOpenReceipt: () => void;
}

export const InstantUpiModal: React.FC<InstantUpiModalProps> = ({
  isOpen,
  onClose,
  amount,
  totalWeight,
  batches,
  collector,
  onPaymentSuccess,
  onOpenReceipt,
}) => {
  const safeCollector = collector || PRIMARY_COLLECTOR;
  const [selectedMethod, setSelectedMethod] = useState<'gpay' | 'phonepe' | 'paytm' | 'custom_upi'>('gpay');
  const [customUpiId, setCustomUpiId] = useState('kamalesh@okhdfcbank');
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'processing' | 'success'>('idle');
  const [utrNumber, setUtrNumber] = useState('');
  const [copiedUtr, setCopiedUtr] = useState(false);

  if (!isOpen) return null;

  const upiMethods = [
    { id: 'gpay' as const, name: 'Google Pay', subtext: 'kamalesh@okhdfcbank', tag: 'Fastest' },
    { id: 'phonepe' as const, name: 'PhonePe', subtext: '9876543210@ybl', tag: 'Popular' },
    { id: 'paytm' as const, name: 'Paytm UPI', subtext: '9876543210@paytm', tag: 'Instant' },
    { id: 'custom_upi' as const, name: 'Other UPI ID', subtext: 'Enter VPA handle', tag: 'Custom' },
  ];

  const handleTriggerPayment = () => {
    soundFx.playClick();
    setPaymentStatus('processing');

    setTimeout(() => {
      const generatedUtr = `429188${Math.floor(100000 + Math.random() * 900000)}`;
      setUtrNumber(generatedUtr);
      setPaymentStatus('success');
      soundFx.playPayoutSuccess();

      try {
        confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.6 },
          colors: ['#1B4332', '#40916C', '#F59E0B', '#FBBF24'],
        });
      } catch {
        // ignore confetti error
      }

      onPaymentSuccess(generatedUtr);
    }, 1400);
  };

  const copyUtrToClipboard = () => {
    navigator.clipboard?.writeText(utrNumber);
    setCopiedUtr(true);
    setTimeout(() => setCopiedUtr(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/65 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#E2E8E5] dark:border-[#263630] my-8"
      >
        <div className="flex items-center justify-between p-5 sm:p-6 border-b border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714]">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-[#1B4332] dark:bg-[#40916C] flex items-center justify-center text-white dark:text-[#0F1714]">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base sm:text-lg">
                Instant Doorstep UPI Payout
              </h3>
              <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
                NPCI Direct Bank Settlement
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close instant UPI payment modal"
            className="min-h-[44px] min-w-[44px] rounded-lg text-[#52635C] dark:text-[#94A39E] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {paymentStatus === 'idle' && (
            <>
              <div className="p-5 rounded-2xl bg-[#1B4332] dark:bg-[#0F1714] border border-[#143326] dark:border-[#263630] text-white text-center space-y-1">
                <span className="text-xs uppercase tracking-wider text-white/75 font-medium">
                  Total Cash Payout Due
                </span>
                <div className="text-4xl font-bold font-data text-[#FBBF24]">
                  ₹{amount.toFixed(2)}
                </div>
                <div className="text-xs text-white/70 font-data">
                  Net {totalWeight.toFixed(2)} kg across {batches.length} batches
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-[#52635C] dark:text-[#94A39E] uppercase tracking-wider">
                  Select Payout Handle
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {upiMethods.map((m) => {
                    const isSelected = selectedMethod === m.id;
                    return (
                      <button
                        type="button"
                        key={m.id}
                        onClick={() => setSelectedMethod(m.id)}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#1B4332] dark:border-[#40916C] bg-[#EEF4F0] dark:bg-[#20302A]'
                            : 'border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-semibold text-sm">{m.name}</span>
                          <span className="text-[11px] font-medium text-[#1B4332] dark:text-[#40916C]">
                            {m.tag}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] font-data">
                          {m.subtext}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedMethod === 'custom_upi' && (
                  <div className="pt-1">
                    <label className="block text-xs font-medium text-[#52635C] dark:text-[#94A39E] mb-1">
                      UPI ID / VPA
                    </label>
                    <input
                      type="text"
                      value={customUpiId}
                      onChange={(e) => setCustomUpiId(e.target.value)}
                      placeholder="e.g. name@okhdfcbank"
                      className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] font-data focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                    />
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold block">Account Verified</span>
                  <span className="text-[#52635C] dark:text-[#94A39E] text-[11px]">
                    HDFC Bank · A/c **4102
                  </span>
                </div>
                <span className="font-data font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                  NPCI Ready
                </span>
              </div>

              <div className="text-xs text-[#52635C] dark:text-[#94A39E] flex items-center justify-between">
                <span>Collector: {safeCollector.name}</span>
                <span className="font-data">Hub #{safeCollector.uniformId}</span>
              </div>

              <button
                type="button"
                id="btn-confirm-upi-transfer"
                onClick={handleTriggerPayment}
                className="w-full py-3.5 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Zap className="h-4 w-4" />
                <span>Send ₹{amount.toFixed(2)} via Instant UPI</span>
              </button>
            </>
          )}

          {paymentStatus === 'processing' && (
            <div className="py-12 text-center space-y-4">
              <div className="relative mx-auto w-14 h-14">
                <div className="w-14 h-14 rounded-full border-4 border-[#EEF4F0] dark:border-[#20302A] border-t-[#1B4332] dark:border-t-[#40916C] animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center text-[#1B4332] dark:text-[#40916C] font-bold">
                  ₹
                </div>
              </div>
              <div className="space-y-1">
                <h4 className="font-display font-bold text-lg">Processing Instant UPI Transfer</h4>
                <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
                  Settling funds via NPCI to your linked bank account...
                </p>
              </div>
            </div>
          )}

          {paymentStatus === 'success' && (
            <div className="space-y-5 text-center">
              <div className="h-14 w-14 bg-[#EEF4F0] dark:bg-[#20302A] text-[#16A34A] dark:text-[#4ADE80] rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-8 w-8" />
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#16A34A] dark:text-[#4ADE80]">
                  Payout Credited
                </p>
                <h4 className="text-3xl font-bold font-data text-[#D97706] dark:text-[#FBBF24] mt-1">
                  ₹{amount.toFixed(2)}
                </h4>
                <p className="text-xs text-[#52635C] dark:text-[#94A39E] mt-1">
                  Sent to {selectedMethod.toUpperCase()} (HDFC A/c **4102)
                </p>
              </div>

              <div className="bg-[#F7FAF8] dark:bg-[#0F1714] rounded-xl p-4 border border-[#E2E8E5] dark:border-[#263630] text-xs space-y-2 text-left">
                <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E5] dark:border-[#263630]">
                  <span className="text-[#52635C] dark:text-[#94A39E]">UPI Ref (UTR)</span>
                  <div className="flex items-center gap-1.5 font-data font-bold">
                    <span>{utrNumber}</span>
                    <button
                      type="button"
                      onClick={copyUtrToClipboard}
                      className="p-1 rounded hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] cursor-pointer"
                    >
                      {copiedUtr ? (
                        <Check className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[#52635C] dark:text-[#94A39E]">Scrap Recycled</span>
                  <span className="font-data font-semibold">{totalWeight.toFixed(2)} kg</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[#52635C] dark:text-[#94A39E]">Collector</span>
                  <span className="font-medium">{safeCollector.name}</span>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  id="btn-view-official-receipt"
                  onClick={() => {
                    onClose();
                    onOpenReceipt();
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>View Official Digital Receipt</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#E2E8E5] dark:border-[#263630] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] font-semibold text-xs cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
