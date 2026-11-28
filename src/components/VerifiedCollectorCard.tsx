import React, { useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Star,
  Phone,
  MessageSquare,
  Award,
  BadgeCheck,
  Truck,
  QrCode,
  Check,
} from 'lucide-react';
import { CollectorProfile } from '../types';
import { PRIMARY_COLLECTOR } from '../data/mockData';

interface VerifiedCollectorCardProps {
  collector?: CollectorProfile | null;
  compact?: boolean;
  onOpenIdCard?: () => void;
  title?: string;
}

export const VerifiedCollectorCard: React.FC<VerifiedCollectorCardProps> = ({
  collector,
  onOpenIdCard,
  title = 'Verified ReScrap Executive',
}) => {
  const activeCollector = collector || PRIMARY_COLLECTOR;
  const [showMessageBox, setShowMessageBox] = useState(false);
  const [messageSent, setMessageSent] = useState(false);
  const [quickMsg, setQuickMsg] = useState('');

  const calculatedTier: 'Platinum' | 'Silver' | 'Bronze' =
    activeCollector.tier ||
    (activeCollector.totalPickups >= 500 &&
    (activeCollector.averageRating || activeCollector.rating) >= 4.9
      ? 'Platinum'
      : activeCollector.totalPickups >= 150
      ? 'Silver'
      : 'Bronze');

  const handleSendQuickMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMsg.trim()) return;
    setMessageSent(true);
    setTimeout(() => {
      setMessageSent(false);
      setShowMessageBox(false);
      setQuickMsg('');
    }, 2000);
  };

  return (
    <div
      id={`collector-card-${activeCollector.id}`}
      className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] overflow-hidden text-[#1E293B] dark:text-[#F1F5F3]"
    >
      <div className="h-1 w-full bg-[#1B4332] dark:bg-[#40916C]" />

      <div className="p-5 sm:p-6 space-y-4">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8E5] dark:border-[#263630] pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#16A34A] dark:text-[#4ADE80]" />
            <span className="text-xs uppercase tracking-wider font-semibold text-[#52635C] dark:text-[#94A39E]">
              {title}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1 font-data text-[#16A34A] dark:text-[#4ADE80] font-semibold">
              <BadgeCheck className="h-3.5 w-3.5" />
              Since {activeCollector.verifiedSinceYear || 2024}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#D97706] dark:text-[#FBBF24]">
              <Award className="h-3.5 w-3.5" />
              {calculatedTier}
            </span>
          </div>
        </div>

        {/* Profile Row */}
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <img
              src={activeCollector.photoUrl}
              alt={activeCollector.name}
              className="h-18 w-18 rounded-2xl object-cover border border-[#E2E8E5] dark:border-[#263630]"
            />
            <div className="absolute -bottom-1 -right-1 bg-[#16A34A] dark:bg-[#4ADE80] text-white dark:text-[#0F1714] p-1 rounded-full">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="font-display text-xl font-bold tracking-tight text-[#1E293B] dark:text-[#F1F5F3] truncate">
              {activeCollector.name}
            </h3>

            <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs">
              <div className="flex items-center gap-1 text-[#D97706] dark:text-[#FBBF24] font-data font-bold">
                <Star className="h-3.5 w-3.5 fill-current" />
                <span>{(activeCollector.averageRating || activeCollector.rating).toFixed(1)}</span>
              </div>
              <span className="text-[#E2E8E5] dark:text-[#263630]">•</span>
              <span className="font-data text-[#52635C] dark:text-[#94A39E]">
                {activeCollector.totalPickups}+ pickups
              </span>
              <span className="text-[#E2E8E5] dark:text-[#263630]">•</span>
              <span className="font-data text-[#1B4332] dark:text-[#40916C] font-semibold">
                #{activeCollector.uniformId}
              </span>
            </div>

            <div className="mt-1.5 text-xs text-[#52635C] dark:text-[#94A39E] flex items-center gap-1.5 truncate">
              <Truck className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C] shrink-0" />
              <span className="truncate">
                {activeCollector.vehicleModel} ({activeCollector.vehiclePlate})
              </span>
            </div>
          </div>
        </div>

        {/* Credentials */}
        <div className="grid grid-cols-1 gap-2 p-3.5 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 font-medium text-[#1E293B] dark:text-[#F1F5F3]">
              <Check className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
              Police Background Check
            </span>
            <span className="font-data text-[11px] text-[#16A34A] dark:text-[#4ADE80]">
              Cleared {activeCollector.policeVerificationDate || '2024'}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 font-medium text-[#1E293B] dark:text-[#F1F5F3]">
              <Check className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
              BIS Scale Calibration
            </span>
            <span className="font-data text-[11px] text-[#16A34A] dark:text-[#4ADE80]">
              Class III Verified
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 font-medium text-[#1E293B] dark:text-[#F1F5F3]">
              <Check className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
              Government Photo ID
            </span>
            <span className="font-data text-[11px] text-[#16A34A] dark:text-[#4ADE80]">
              Aadhaar Verified
            </span>
          </div>
        </div>

        {/* Contact Actions */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <a
            href={`tel:${activeCollector.phone}`}
            id="btn-collector-call"
            className="flex-1 min-w-[120px] py-2.5 px-3 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#337A5A] text-white dark:text-[#0F1714] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Phone className="h-3.5 w-3.5" />
            <span>Call Executive</span>
          </a>

          <button
            type="button"
            id="btn-collector-message-toggle"
            onClick={() => setShowMessageBox(!showMessageBox)}
            className="flex-1 min-w-[120px] py-2.5 px-3 rounded-xl bg-[#EEF4F0] hover:bg-[#E2E8E5] dark:bg-[#0F1714] dark:hover:bg-[#263630] text-[#1E293B] dark:text-[#F1F5F3] font-semibold text-xs flex items-center justify-center gap-1.5 border border-[#E2E8E5] dark:border-[#263630] transition-colors cursor-pointer"
          >
            <MessageSquare className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
            <span>{showMessageBox ? 'Close Note' : 'Gate Note'}</span>
          </button>

          {onOpenIdCard && (
            <button
              type="button"
              id="btn-collector-digital-id"
              onClick={onOpenIdCard}
              className="py-2.5 px-3 rounded-xl bg-white dark:bg-[#182420] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3] font-semibold text-xs flex items-center justify-center gap-1.5 border border-[#E2E8E5] dark:border-[#263630] transition-colors cursor-pointer"
            >
              <QrCode className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
              <span>ID</span>
            </button>
          )}
        </div>

        {/* Gate Note Box */}
        {showMessageBox && (
          <form
            onSubmit={handleSendQuickMessage}
            className="p-3 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] space-y-2"
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={quickMsg}
                onChange={(e) => setQuickMsg(e.target.value)}
                placeholder="e.g. Ring bell at Flat 402, service lift active"
                className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] text-xs text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
              />
              <button
                type="submit"
                disabled={!quickMsg.trim()}
                className="px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] disabled:opacity-50 text-[#111827] dark:text-[#0F1714] font-semibold text-xs cursor-pointer transition-colors"
              >
                Send
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['Lift working', 'Packed in bags', 'Call at gate'].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setQuickMsg(chip)}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#182420] text-[#52635C] dark:text-[#94A39E] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>

            {messageSent && (
              <p className="text-xs text-[#16A34A] dark:text-[#4ADE80] flex items-center gap-1 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Note delivered to {activeCollector.name.split(' ')[0]}’s handset.
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
