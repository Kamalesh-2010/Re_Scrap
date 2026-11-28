import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bell,
  BellRing,
  X,
  Trash2,
  ArrowRight,
  Zap,
  RefreshCw,
  Plus,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { PriceAlertSubscription } from '../types';

interface PriceAlertsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  subscriptions: PriceAlertSubscription[];
  onRemoveSubscription: (itemId: string) => void;
  onSimulateFluctuation: () => void;
  onTestSingleAlert: (itemId: string) => void;
  onBookItem: (itemId: string) => void;
  onOpenNewAlert: () => void;
  currentRatesMap: { [itemId: string]: number };
  cityName: string;
}

export const PriceAlertsDrawer: React.FC<PriceAlertsDrawerProps> = ({
  isOpen,
  onClose,
  subscriptions,
  onRemoveSubscription,
  onSimulateFluctuation,
  onTestSingleAlert,
  onBookItem,
  onOpenNewAlert,
  currentRatesMap,
  cityName,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Price alert watchlist"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0F1714]/60 backdrop-blur-xs"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 32 }}
            className="relative z-10 w-full max-w-md bg-[#F7FAF8] dark:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3] h-full shadow-2xl flex flex-col border-l border-[#E2E8E5] dark:border-[#263630]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 sm:p-6 border-b border-[#E2E8E5] dark:border-[#263630] flex items-center justify-between bg-white dark:bg-[#182420]">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center">
                  <BellRing className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-bold text-lg leading-tight">
                      Rate Alert Watchlist
                    </h3>
                    <span className="font-data text-xs font-semibold text-[#D97706] dark:text-[#FBBF24]">
                      ({subscriptions.length})
                    </span>
                  </div>
                  <p className="text-xs text-[#52635C] dark:text-[#94A39E] mt-0.5">
                    Monitoring {cityName} verified mandi rates
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close watchlist"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] rounded-lg text-[#52635C] dark:text-[#94A39E] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Simulation Controls Bar */}
            <div className="p-4 bg-[#1B4332] dark:bg-[#182420] text-white border-b border-[#143326] dark:border-[#263630] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Live Rate Ticker Check</span>
                <span className="font-data text-[#FBBF24]">15-min sync</span>
              </div>
              <p className="text-xs text-white/75 leading-snug">
                Preview a real-time rate surge alert for materials in your household watchlist.
              </p>
              <button
                type="button"
                id="btn-simulate-mandi-fluctuation"
                onClick={onSimulateFluctuation}
                className="min-h-[44px] w-full py-2.5 px-3.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] dark:text-[#0F1714] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Check &amp; Trigger Sample Rate Alert</span>
              </button>
            </div>

            {/* Subscription List */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
              {subscriptions.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
                  <div className="h-14 w-14 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] flex items-center justify-center text-[#52635C] dark:text-[#94A39E]">
                    <Bell className="h-7 w-7 stroke-[1.5]" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-display font-bold text-base">No Rate Alerts Set</h4>
                    <p className="text-xs text-[#52635C] dark:text-[#94A39E] max-w-xs leading-relaxed">
                      Subscribe to rate alerts on household materials. Get notified when rates rise in your city.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenNewAlert();
                    }}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Explore Live Rates</span>
                  </button>
                </div>
              ) : (
                subscriptions.map((sub) => {
                  const liveRate = currentRatesMap[sub.itemId] ?? sub.subscribedRate;
                  const rateDiff = liveRate - sub.subscribedRate;
                  const isUp = rateDiff > 0;

                  return (
                    <div
                      key={sub.itemId}
                      className="bg-white dark:bg-[#182420] rounded-2xl p-4 border border-[#E2E8E5] dark:border-[#263630] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1B4332] dark:text-[#40916C]">
                            {sub.category}
                          </span>
                          <h4 className="font-semibold text-sm leading-tight mt-0.5">
                            {sub.itemName}
                          </h4>
                          <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] block mt-0.5">
                            Tracked since {sub.subscribedAt}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveSubscription(sub.itemId)}
                          aria-label={`Remove rate alert for ${sub.itemName}`}
                          className="min-h-[44px] min-w-[44px] rounded-lg text-[#52635C] dark:text-[#94A39E] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center transition-colors cursor-pointer"
                          title="Remove alert"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="p-3 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] flex items-center justify-between text-xs">
                        <div>
                          <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] block">
                            Baseline
                          </span>
                          <span className="font-data font-semibold">
                            ₹{sub.subscribedRate.toFixed(1)}/kg
                          </span>
                        </div>

                        <div className="text-right">
                          <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] block">
                            Current Rate
                          </span>
                          <div className="flex items-center gap-1.5 justify-end">
                            <span className="font-data font-bold text-[#D97706] dark:text-[#FBBF24] text-sm">
                              ₹{liveRate.toFixed(1)}/kg
                            </span>
                            {rateDiff !== 0 && (
                              <span
                                className={`text-[11px] font-data font-semibold ${
                                  isUp
                                    ? 'text-[#16A34A] dark:text-[#4ADE80]'
                                    : 'text-[#DC2626] dark:text-[#F87171]'
                                }`}
                              >
                                {isUp ? '+' : ''}
                                {rateDiff.toFixed(1)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-xs text-[#52635C] dark:text-[#94A39E] flex items-center justify-between">
                        <span>
                          Trigger:{' '}
                          <strong className="text-[#1E293B] dark:text-[#F1F5F3]">
                            {sub.targetRate
                              ? `Target ≥ ₹${sub.targetRate}/kg`
                              : `Surge ≥ ${sub.thresholdPercentage || 3}%`}
                          </strong>
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-[#16A34A] dark:text-[#4ADE80] font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Active
                        </span>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-[#E2E8E5] dark:border-[#263630]">
                        <button
                          type="button"
                          onClick={() => onTestSingleAlert(sub.itemId)}
                          className="flex-1 py-2 px-3 rounded-xl border border-[#E2E8E5] dark:border-[#263630] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Zap className="h-3.5 w-3.5 text-[#D97706] dark:text-[#FBBF24]" />
                          <span>Test Alert</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onBookItem(sub.itemId);
                            onClose();
                          }}
                          className="flex-1 py-2 px-3 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>Sell Now</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] text-xs text-[#52635C] dark:text-[#94A39E] flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#1B4332] dark:text-[#40916C]" />
                <span>Verified Mandi Index</span>
              </div>
              <span>Updated every 15 mins</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
