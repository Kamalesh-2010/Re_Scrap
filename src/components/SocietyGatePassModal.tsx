import React, { useState } from 'react';
import { X, ShieldCheck, Copy, Check, Phone, Truck, MessageSquare } from 'lucide-react';
import { CollectorProfile, Booking } from '../types';
import { PRIMARY_COLLECTOR } from '../data/mockData';

interface SocietyGatePassModalProps {
  isOpen: boolean;
  onClose: () => void;
  collector?: CollectorProfile | null;
  booking: Booking | null;
}

export const SocietyGatePassModal: React.FC<SocietyGatePassModalProps> = ({
  isOpen,
  onClose,
  collector,
  booking,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;
  const safeCollector = collector || PRIMARY_COLLECTOR;

  const otp = booking?.otp || '7842';
  const pickupId = booking?.id || 'RS-9428';
  const slotDate = booking?.pickupDate || 'Today';
  const slotTime = booking?.slot || '11:00 AM - 01:00 PM';
  const address = booking?.address || 'Flat 402, Green Glen Heights';

  const gatePassText = `ReScrap Doorstep Collector Entry Pass
Destination: ${address}
Collector: ${safeCollector.name} (ID: ${safeCollector.uniformId})
Vehicle: ${safeCollector.vehicleModel} (${safeCollector.vehiclePlate})
Contact: ${safeCollector.phone}
Security OTP: ${otp}
Booking ID: ${pickupId}
Window: ${slotDate}, ${slotTime}
Verified: Police & Aadhaar verified collector by ReScrap.`;

  const handleCopy = () => {
    void navigator.clipboard?.writeText(gatePassText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
            aria-label="Close gate pass modal"
            className="absolute top-3 right-3 min-h-[44px] min-w-[44px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FBBF24] mb-1">
            MyGate / ADDA / NoBrokerHood Pass
          </p>
          <h2 className="font-display text-xl font-bold tracking-tight">Society Gate Entry Pass</h2>
          <p className="text-xs text-white/75 mt-1">
            Share this verified visitor pass directly with apartment security or your gate app.
          </p>
        </div>

        <div className="p-6 space-y-4">
          <div className="p-4 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-dashed border-[#1B4332]/35 dark:border-[#40916C]/40 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E2E8E5] dark:border-[#263630] pb-3">
              <div className="flex items-center gap-3">
                <img
                  src={safeCollector.photoUrl}
                  alt={safeCollector.name}
                  className="w-12 h-12 rounded-xl object-cover border border-[#1B4332] dark:border-[#40916C]"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-bold">{safeCollector.name}</h3>
                    <ShieldCheck className="h-4 w-4 text-[#16A34A] dark:text-[#4ADE80]" />
                  </div>
                  <p className="text-xs text-[#52635C] dark:text-[#94A39E] font-data">
                    ID: {safeCollector.uniformId}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-[#52635C] dark:text-[#94A39E] block uppercase tracking-wider font-semibold">
                  Gate OTP
                </span>
                <span className="text-lg font-data font-bold text-[#D97706] dark:text-[#FBBF24] tracking-wider">
                  {otp}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-[#1B4332] dark:text-[#40916C] shrink-0" />
                <div className="truncate">
                  <span className="text-[10px] text-[#52635C] dark:text-[#94A39E] block">
                    Vehicle
                  </span>
                  <span className="font-data font-semibold">{safeCollector.vehiclePlate}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#1B4332] dark:text-[#40916C] shrink-0" />
                <div className="truncate">
                  <span className="text-[10px] text-[#52635C] dark:text-[#94A39E] block">
                    Contact
                  </span>
                  <span className="font-data font-semibold">{safeCollector.phone}</span>
                </div>
              </div>
            </div>

            <div className="text-xs text-[#1B4332] dark:text-[#40916C] bg-[#EEF4F0] dark:bg-[#20302A] p-3 rounded-xl flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Police &amp; UIDAI verified collector carrying calibrated digital scale.</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleCopy}
              className="w-full sm:flex-1 py-3 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <MessageSquare className="h-4 w-4" />
              <span>{copied ? 'Gate Pass Copied!' : 'Copy Pass for Guard / WhatsApp'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="w-full sm:w-auto px-4 py-3 rounded-xl border border-[#E2E8E5] dark:border-[#263630] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4 text-[#16A34A] dark:text-[#4ADE80]" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied' : 'Copy Text'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
