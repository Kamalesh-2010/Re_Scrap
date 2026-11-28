import React, { useState, useEffect, useMemo } from 'react';
import { X, Calendar, Clock, AlertTriangle, RefreshCw, XCircle, Crown, Lock } from 'lucide-react';
import { Booking } from '../types';
import {
  getUpcomingCollectionDates,
  isValidWeekdayName,
  PRIORITY_MORNING_SLOTS,
  isPrioritySlot,
  STANDARD_SOCIETY_SLOTS,
} from '../config/economicsConfig';

interface RescheduleCancelModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: Booking | null;
  mode: 'reschedule' | 'cancel';
  hasActiveSubscription?: boolean;
  onReschedule: (newDate: string, newSlot: string) => void;
  onCancel: (reason: string) => void;
}

export const RescheduleCancelModal: React.FC<RescheduleCancelModalProps> = ({
  isOpen,
  onClose,
  booking,
  mode: initialMode,
  hasActiveSubscription = false,
  onReschedule,
  onCancel,
}) => {
  const weeklyDayOptions = useMemo(() => {
    const day = booking?.collectionDay;
    if (isValidWeekdayName(day)) {
      return getUpcomingCollectionDates(day, 3);
    }
    return getUpcomingCollectionDates('Tuesday', 3);
  }, [booking?.collectionDay]);

  const [activeMode, setActiveMode] = useState<'reschedule' | 'cancel'>(initialMode);
  const [selectedDate, setSelectedDate] = useState(weeklyDayOptions[0] || 'Tuesday');
  const [selectedSlot, setSelectedSlot] = useState(STANDARD_SOCIETY_SLOTS[1]);
  const [cancelReason, setCancelReason] = useState('Not available at home during scheduled slot');
  const [otherReason, setOtherReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    setActiveMode(initialMode);
    if (weeklyDayOptions.length > 0) {
      setSelectedDate(weeklyDayOptions[0]);
    }
    if (!hasActiveSubscription && isPrioritySlot(selectedSlot)) {
      setSelectedSlot(STANDARD_SOCIETY_SLOTS[0]);
    }
  }, [initialMode, isOpen, weeklyDayOptions, hasActiveSubscription, selectedSlot]);

  if (!isOpen || !booking) return null;

  const handleRescheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasActiveSubscription && isPrioritySlot(selectedSlot)) return;
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      onReschedule(selectedDate, selectedSlot);
      onClose();
    }, 400);
  };

  const handleCancelSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    const finalReason = cancelReason === 'Other' ? otherReason || 'Other reason' : cancelReason;
    setTimeout(() => {
      setIsProcessing(false);
      onCancel(finalReason);
      onClose();
    }, 400);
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
        <div className="p-6 bg-[#1B4332] dark:bg-[#0F1714] text-white border-b border-[#143326] dark:border-[#263630] relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reschedule dialog"
            className="absolute top-3 right-3 min-h-[44px] min-w-[44px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2 text-xs text-[#FBBF24] font-data">
            <span>{booking.id}</span>
            <span>·</span>
            <span className="text-white/75">{booking.pickupDate} · {booking.slot}</span>
          </div>
          <h2 className="font-display text-xl font-bold tracking-tight mt-1">
            {activeMode === 'reschedule' ? 'Reschedule Pickup' : 'Cancel Pickup Request'}
          </h2>
          <p className="text-xs text-white/75 mt-1">
            Free changes anytime before your assigned collector arrives.
          </p>

          <div className="mt-4 flex bg-[#143326] dark:bg-[#182420] p-1 rounded-xl border border-white/15 text-xs">
            <button
              type="button"
              onClick={() => setActiveMode('reschedule')}
              className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer flex items-center justify-center gap-1.5 ${
                activeMode === 'reschedule'
                  ? 'bg-[#F59E0B] dark:bg-[#FBBF24] text-[#111827] dark:text-[#0F1714]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reschedule</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('cancel')}
              className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer flex items-center justify-center gap-1.5 ${
                activeMode === 'cancel'
                  ? 'bg-[#DC2626] text-white'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              <XCircle className="h-3.5 w-3.5" />
              <span>Cancel</span>
            </button>
          </div>
        </div>

        <div className="p-6">
          {activeMode === 'reschedule' ? (
            <form onSubmit={handleRescheduleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#52635C] dark:text-[#94A39E] uppercase tracking-wider mb-2">
                  Next Building Collection Days ({booking.collectionDay || 'Weekly Slot'})
                </label>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {weeklyDayOptions.map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDate(day)}
                      className={`p-3 rounded-xl border text-center font-semibold cursor-pointer ${
                        selectedDate === day
                          ? 'border-[#1B4332] dark:border-[#40916C] bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C]'
                          : 'border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714]'
                      }`}
                    >
                      <Calendar className="h-4 w-4 mx-auto mb-1" />
                      <span>{day}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#52635C] dark:text-[#94A39E] uppercase tracking-wider mb-2">
                  2-Hour Window
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {PRIORITY_MORNING_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      disabled={!hasActiveSubscription}
                      onClick={() => {
                        if (!hasActiveSubscription) return;
                        setSelectedSlot(slot);
                      }}
                      className={`col-span-2 p-2.5 rounded-xl border text-left font-medium flex items-center justify-between gap-2 ${
                        !hasActiveSubscription
                          ? 'border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] text-[#94A39E] opacity-70 cursor-not-allowed'
                          : selectedSlot === slot
                          ? 'border-[#D97706] dark:border-[#FBBF24] bg-[#FEF3C7]/60 dark:bg-[#262014] cursor-pointer'
                          : 'border-[#D97706]/35 dark:border-[#FBBF24]/35 bg-[#F7FAF8] dark:bg-[#0F1714] cursor-pointer'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        {hasActiveSubscription ? (
                          <Crown className="h-3.5 w-3.5 text-[#D97706] dark:text-[#FBBF24] shrink-0" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span className="text-[11px]">{slot}</span>
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider">
                        {hasActiveSubscription ? 'Priority' : 'Subscribers only'}
                      </span>
                    </button>
                  ))}

                  {STANDARD_SOCIETY_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setSelectedSlot(slot)}
                      className={`p-2.5 rounded-xl border text-left font-medium cursor-pointer flex items-center gap-2 ${
                        selectedSlot === slot
                          ? 'border-[#1B4332] dark:border-[#40916C] bg-[#EEF4F0] dark:bg-[#20302A]'
                          : 'border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714]'
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C] shrink-0" />
                      <span className="text-[11px]">{slot}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-[#E2E8E5] dark:border-[#263630] text-xs font-semibold cursor-pointer"
                >
                  Keep Existing
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-5 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
                  <span>Confirm Reschedule</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleCancelSubmit} className="space-y-4">
              <div className="p-3.5 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl flex items-start gap-2.5 text-xs text-[#DC2626] dark:text-[#F87171]">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  You can reschedule anytime with zero penalty if your plans changed today.
                </span>
              </div>

              <div className="space-y-2 text-xs">
                {[
                  'Not available at home during scheduled slot',
                  'Scrap quantity is less than expected',
                  'Collected by someone else',
                  'Need to reschedule for next week',
                  'Other',
                ].map((reason) => (
                  <label
                    key={reason}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer ${
                      cancelReason === reason
                        ? 'border-[#DC2626] dark:border-[#F87171] bg-red-50/50 dark:bg-red-950/20 font-medium'
                        : 'border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="cancelReason"
                      checked={cancelReason === reason}
                      onChange={() => setCancelReason(reason)}
                      className="accent-[#DC2626]"
                    />
                    <span>{reason}</span>
                  </label>
                ))}
              </div>

              {cancelReason === 'Other' && (
                <textarea
                  rows={2}
                  value={otherReason}
                  onChange={(e) => setOtherReason(e.target.value)}
                  placeholder="Optional details..."
                  className="w-full p-2.5 text-xs rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                />
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-[#E2E8E5] dark:border-[#263630] text-xs font-semibold cursor-pointer"
                >
                  Keep Booking
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-5 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  <span>Cancel Pickup</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
