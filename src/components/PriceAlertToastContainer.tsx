import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, TrendingUp, TrendingDown, X, ArrowRight } from 'lucide-react';
import { PriceAlertToast } from '../types';

interface PriceAlertToastContainerProps {
  toasts: PriceAlertToast[];
  onDismiss: (id: string) => void;
  onBookItem: (itemId: string) => void;
  onViewRates: () => void;
}

export const PriceAlertToastContainer: React.FC<PriceAlertToastContainerProps> = ({
  toasts,
  onDismiss,
  onBookItem,
  onViewRates,
}) => {
  return (
    <div
      id="price-alert-toast-container"
      className="fixed top-20 right-4 sm:right-6 z-50 flex flex-col gap-3 max-w-sm w-full pointer-events-none"
      aria-live="assertive"
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <SingleToastItem
            key={toast.id}
            toast={toast}
            onDismiss={onDismiss}
            onBookItem={onBookItem}
            onViewRates={onViewRates}
          />
        ))}
      </AnimatePresence>
    </div>
  );
};

interface SingleToastItemProps {
  toast: PriceAlertToast;
  onDismiss: (id: string) => void;
  onBookItem: (itemId: string) => void;
  onViewRates: () => void;
}

const SingleToastItem: React.FC<SingleToastItemProps> = ({
  toast,
  onDismiss,
  onBookItem,
  onViewRates,
}) => {
  const [progress, setProgress] = useState(100);
  const isUp = toast.direction === 'up';

  useEffect(() => {
    const duration = 7000;
    const intervalTime = 100;
    const decrement = (intervalTime / duration) * 100;

    const interval = setInterval(() => {
      setProgress((prev) => Math.max(0, prev - decrement));
    }, intervalTime);

    const timeout = setTimeout(() => {
      onDismiss(toast.id);
    }, duration);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [toast.id, onDismiss]);

  return (
    <motion.div
      id={`toast-${toast.id}`}
      initial={{ opacity: 0, x: 40, scale: 0.96 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 40, scale: 0.96 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-auto bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] rounded-2xl p-4 shadow-2xl border border-[#E2E8E5] dark:border-[#263630] relative overflow-hidden"
    >
      <div className="flex items-start justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center shrink-0">
            <Bell className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1B4332] dark:text-[#40916C]">
              Rate Alert · {toast.city}
            </div>
            <h4 className="font-bold text-sm leading-tight">{toast.itemName}</h4>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label="Dismiss rate alert"
          className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 rounded-lg text-[#52635C] dark:text-[#94A39E] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center cursor-pointer shrink-0"
          title="Dismiss Alert"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="bg-[#F7FAF8] dark:bg-[#0F1714] rounded-xl p-3 border border-[#E2E8E5] dark:border-[#263630] mb-3 space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#52635C] dark:text-[#94A39E]">
            Prev: <span className="line-through font-data">₹{toast.oldRate.toFixed(1)}</span>
          </span>
          <span
            className={`inline-flex items-center gap-1 font-data font-semibold ${
              isUp ? 'text-[#16A34A] dark:text-[#4ADE80]' : 'text-[#DC2626] dark:text-[#F87171]'
            }`}
          >
            {isUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {isUp ? '+' : '-'}₹{Math.abs(toast.changeAmount).toFixed(1)}/kg (
            {toast.percentChange.toFixed(1)}%)
          </span>
        </div>

        <div className="flex items-baseline justify-between">
          <span className="text-xs font-medium text-[#52635C] dark:text-[#94A39E]">
            New Live Rate
          </span>
          <span className="font-data text-lg font-bold text-[#D97706] dark:text-[#FBBF24]">
            ₹{toast.newRate.toFixed(1)}/kg
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            onBookItem(toast.itemId);
            onDismiss(toast.id);
          }}
          className="flex-1 min-h-[44px] py-2 px-3 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span>Sell at ₹{toast.newRate.toFixed(1)}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            onViewRates();
            onDismiss(toast.id);
          }}
          className="min-h-[44px] py-2 px-3.5 rounded-xl border border-[#E2E8E5] dark:border-[#263630] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] font-medium text-xs cursor-pointer"
        >
          Rates
        </button>
      </div>

      <div className="h-1 bg-[#EEF4F0] dark:bg-[#20302A] rounded-full overflow-hidden mt-2.5">
        <div
          className="h-full w-full origin-left bg-[#1B4332] dark:bg-[#40916C] transition-transform duration-100 ease-linear"
          style={{ transform: `scaleX(${progress / 100})` }}
        />
      </div>
    </motion.div>
  );
};
