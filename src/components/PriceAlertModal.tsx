import React, { useState, useEffect } from 'react';
import { Bell, BellRing, X, TrendingUp, ShieldCheck, Trash2, Zap } from 'lucide-react';
import { ScrapItem, PriceAlertSubscription } from '../types';

interface PriceAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: ScrapItem | null;
  currentRate: number;
  cityName: string;
  existingSubscription: PriceAlertSubscription | null;
  onSaveSubscription: (sub: PriceAlertSubscription) => void;
  onRemoveSubscription: (itemId: string) => void;
  onTriggerTestAlert?: (item: ScrapItem, currentRate: number) => void;
}

export const PriceAlertModal: React.FC<PriceAlertModalProps> = ({
  isOpen,
  onClose,
  item,
  currentRate,
  cityName,
  existingSubscription,
  onSaveSubscription,
  onRemoveSubscription,
  onTriggerTestAlert,
}) => {
  const [alertType, setAlertType] = useState<'any' | 'percentage' | 'target'>(
    existingSubscription?.targetRate
      ? 'target'
      : existingSubscription?.thresholdPercentage
      ? 'percentage'
      : 'any'
  );
  const [thresholdPercent, setThresholdPercent] = useState<number>(
    existingSubscription?.thresholdPercentage || 5
  );
  const [targetRateValue, setTargetRateValue] = useState<number>(
    existingSubscription?.targetRate || Math.ceil(currentRate * 1.1)
  );

  useEffect(() => {
    if (item) {
      setAlertType(
        existingSubscription?.targetRate
          ? 'target'
          : existingSubscription?.thresholdPercentage
          ? 'percentage'
          : 'any'
      );
      setThresholdPercent(existingSubscription?.thresholdPercentage || 5);
      setTargetRateValue(existingSubscription?.targetRate || Math.ceil(currentRate * 1.1));
    }
  }, [item, existingSubscription, currentRate]);

  if (!isOpen || !item) return null;

  const isSubscribed = Boolean(existingSubscription);

  const handleSave = () => {
    const newSub: PriceAlertSubscription = {
      itemId: item.id,
      itemName: item.name,
      category: item.category,
      subscribedRate: currentRate,
      direction: 'rise_only',
      thresholdPercentage: alertType === 'percentage' ? thresholdPercent : 3,
      targetRate: alertType === 'target' ? targetRateValue : undefined,
      subscribedAt: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      city: cityName,
    };

    onSaveSubscription(newSub);
    onClose();
  };

  const handleRemove = () => {
    onRemoveSubscription(item.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] rounded-2xl max-w-md w-full p-6 sm:p-7 border border-[#E2E8E5] dark:border-[#263630] shadow-2xl relative space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center shrink-0">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1B4332] dark:text-[#40916C]">
                Mandi Rate Alert
              </p>
              <h3 className="font-display text-lg font-bold leading-tight mt-0.5">
                {item.name}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close price alert dialog"
            className="min-h-[44px] min-w-[44px] rounded-lg text-[#52635C] dark:text-[#94A39E] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] flex items-center justify-between">
          <div>
            <span className="text-xs text-[#52635C] dark:text-[#94A39E] block">
              Current Rate ({cityName})
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-2xl font-bold text-[#D97706] dark:text-[#FBBF24] font-data">
                ₹{currentRate.toFixed(1)}
              </span>
              <span className="text-xs text-[#52635C] dark:text-[#94A39E]">/kg</span>
            </div>
          </div>

          <div className="text-right text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-[#16A34A] dark:text-[#4ADE80]">
              <TrendingUp className="h-3.5 w-3.5" />
              Live Benchmark
            </span>
            <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] block mt-0.5">
              Verified Mills
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E]">
            Alert Trigger Condition
          </label>

          <label
            className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
              alertType === 'any'
                ? 'border-[#1B4332] dark:border-[#40916C] bg-[#EEF4F0]/60 dark:bg-[#20302A]/60'
                : 'border-[#E2E8E5] dark:border-[#263630]'
            }`}
          >
            <input
              type="radio"
              name="alert-type"
              checked={alertType === 'any'}
              onChange={() => setAlertType('any')}
              className="mt-1 accent-[#1B4332] dark:accent-[#40916C] cursor-pointer"
            />
            <div className="text-xs">
              <span className="font-semibold block">Any Rate Increase (+₹0.50/kg or more)</span>
              <span className="text-[#52635C] dark:text-[#94A39E]">
                Instant alert whenever local recyclers raise prices.
              </span>
            </div>
          </label>

          <label
            className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
              alertType === 'percentage'
                ? 'border-[#1B4332] dark:border-[#40916C] bg-[#EEF4F0]/60 dark:bg-[#20302A]/60'
                : 'border-[#E2E8E5] dark:border-[#263630]'
            }`}
          >
            <input
              type="radio"
              name="alert-type"
              checked={alertType === 'percentage'}
              onChange={() => setAlertType('percentage')}
              className="mt-1 accent-[#1B4332] dark:accent-[#40916C] cursor-pointer"
            />
            <div className="text-xs flex-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Rate Surge (≥ {thresholdPercent}%)</span>
                <span className="font-data text-[#D97706] dark:text-[#FBBF24] font-semibold">
                  ~₹{(currentRate * (1 + thresholdPercent / 100)).toFixed(1)}/kg
                </span>
              </div>
              {alertType === 'percentage' && (
                <div className="flex items-center gap-2 pt-2">
                  {[3, 5, 8, 10].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setThresholdPercent(pct);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-data font-semibold cursor-pointer ${
                        thresholdPercent === pct
                          ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
                          : 'bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]'
                      }`}
                    >
                      +{pct}%
                    </button>
                  ))}
                </div>
              )}
            </div>
          </label>

          <label
            className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
              alertType === 'target'
                ? 'border-[#1B4332] dark:border-[#40916C] bg-[#EEF4F0]/60 dark:bg-[#20302A]/60'
                : 'border-[#E2E8E5] dark:border-[#263630]'
            }`}
          >
            <input
              type="radio"
              name="alert-type"
              checked={alertType === 'target'}
              onChange={() => setAlertType('target')}
              className="mt-1 accent-[#1B4332] dark:accent-[#40916C] cursor-pointer"
            />
            <div className="text-xs flex-1">
              <span className="font-semibold block">Target Price Milestone</span>
              {alertType === 'target' && (
                <div className="flex items-center gap-2 mt-2">
                  <span className="font-semibold">₹</span>
                  <input
                    type="number"
                    step="0.5"
                    min={currentRate}
                    value={targetRateValue}
                    onChange={(e) => setTargetRateValue(Number(e.target.value))}
                    className="w-28 bg-white dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] rounded-lg px-2.5 py-1 text-xs font-data font-bold focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                  />
                  <span className="text-[#52635C] dark:text-[#94A39E]">/kg</span>
                </div>
              )}
            </div>
          </label>
        </div>

        <div className="p-3 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] flex items-center gap-2.5 text-xs text-[#1B4332] dark:text-[#40916C]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>Notifications trigger live whenever city benchmark rates adjust.</span>
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            id="btn-save-price-alert"
            onClick={handleSave}
            className="w-full py-3 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Bell className="h-4 w-4" />
            <span>{isSubscribed ? 'Update Rate Alert' : 'Subscribe to Alert'}</span>
          </button>

          {isSubscribed && (
            <div className="flex items-center gap-2">
              {onTriggerTestAlert && (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerTestAlert(item, currentRate);
                    onClose();
                  }}
                  className="flex-1 py-2 px-3 rounded-xl border border-[#E2E8E5] dark:border-[#263630] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Zap className="h-3.5 w-3.5 text-[#D97706] dark:text-[#FBBF24]" />
                  <span>Test Alert</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleRemove}
                className="py-2 px-3 rounded-xl border border-[#E2E8E5] dark:border-[#263630] hover:bg-red-50 dark:hover:bg-red-950/30 text-[#DC2626] dark:text-[#F87171] font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
