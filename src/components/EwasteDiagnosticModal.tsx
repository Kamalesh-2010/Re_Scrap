import React, { useState } from 'react';
import {
  X,
  Cpu,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Loader2,
  HardDrive,
  Laptop,
  Calculator,
  Truck,
} from 'lucide-react';
import { EwasteQuote } from '../types';
import { soundFx } from '../services/soundFx';
import { auth } from '../lib/firebase';
import { FoldSpecTabs } from './FlagshipMotion';
import { HowToUseSteps } from './HowToUseSteps';

interface EwasteDiagnosticModalProps {
  isOpen: boolean;
  onClose: () => void;
  cityName: string;
  onAddEwasteToBooking: (itemMap: { [itemId: string]: number }) => void;
  onRequireAuth?: () => void;
}

const DEVICE_PRESETS = [
  { id: 'laptop', name: 'Office / Gaming Laptop', itemId: 'ewaste-laptops', baseKg: 2.4, baseScrap: 650, baseRefurb: 4200 },
  { id: 'phone', name: 'Smartphone / Tablet', itemId: 'ewaste-misc', baseKg: 0.4, baseScrap: 280, baseRefurb: 2400 },
  { id: 'ac', name: 'Split AC Unit (1.5 Ton)', itemId: 'appliances-large', baseKg: 38.0, baseScrap: 3200, baseRefurb: 6800 },
  { id: 'fridge', name: 'Double-Door Refrigerator', itemId: 'appliances-large', baseKg: 46.0, baseScrap: 1850, baseRefurb: 4100 },
  { id: 'washer', name: 'Front-Load Washing Machine', itemId: 'appliances-large', baseKg: 54.0, baseScrap: 1650, baseRefurb: 3500 },
  { id: 'tv', name: '43" LED Smart TV', itemId: 'appliances-small', baseKg: 9.5, baseScrap: 720, baseRefurb: 2900 },
];

export const EwasteDiagnosticModal: React.FC<EwasteDiagnosticModalProps> = ({
  isOpen,
  onClose,
  cityName,
  onAddEwasteToBooking,
  onRequireAuth,
}) => {
  const [modalTab, setModalTab] = useState<'use' | 'guide'>('use');
  const [selectedDevice, setSelectedDevice] = useState(DEVICE_PRESETS[0]);
  const [brandTier, setBrandTier] = useState<'Tier-1 Global' | 'Mainstream' | 'Budget'>('Tier-1 Global');
  const [ageYears, setAgeYears] = useState<number>(4);
  const [condition, setCondition] = useState<'Working' | 'Minor Fault' | 'Dead Board'>('Minor Fault');
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [quote, setQuote] = useState<EwasteQuote | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const computeFallbackQuote = (): EwasteQuote => {
    const tierMult = brandTier === 'Tier-1 Global' ? 1.2 : brandTier === 'Mainstream' ? 1.0 : 0.85;
    const ageDecay = Math.max(0.45, 1 - ageYears * 0.06);
    const condMult = condition === 'Working' ? 1.35 : condition === 'Minor Fault' ? 0.95 : 0.6;
    const scrapVal = Math.round(selectedDevice.baseScrap * tierMult);
    const refurbVal = Math.round(selectedDevice.baseRefurb * tierMult * ageDecay * condMult);
    const recommendedTrack =
      refurbVal > scrapVal * 1.4 && condition !== 'Dead Board'
        ? 'Circular Refurbish'
        : 'Certified Component Recovery';

    return {
      estimatedScrapValueInr: scrapVal,
      refurbishValueInr: refurbVal,
      recommendedTrack,
      wipeCertificateLevel:
        selectedDevice.id === 'laptop' || selectedDevice.id === 'phone'
          ? 'NIST SP 800-88 Rev. 1 Cryptographic Wipe Certificate'
          : 'CPCB Refrigerant & Motor Eco-Recovery Pass',
      recoverableMetals: [
        { metal: 'Copper Coils', grams: Math.round(selectedDevice.baseKg * 140), valueInr: Math.round(scrapVal * 0.45) },
        { metal: 'Aluminium Chassis', grams: Math.round(selectedDevice.baseKg * 220), valueInr: Math.round(scrapVal * 0.3) },
        { metal: 'PCB Gold Traces', grams: Number((selectedDevice.baseKg * 1.2).toFixed(1)), valueInr: Math.round(scrapVal * 0.25) },
      ],
      auditSummary: `${selectedDevice.name} (${brandTier}, ${ageYears}y old) yields highest circular return via ${recommendedTrack} under E-Waste Rules 2022.`,
      safetyNote: 'Collector carries anti-static ESD pouch and issues stamped Data-Wipe QR receipt on doorstep pickup.',
    };
  };

  const handleRunDiagnostic = async () => {
    const fbUser = auth.currentUser;
    if (!fbUser) {
      setErrorMsg('Please sign in to run AI e-waste valuation.');
      onRequireAuth?.();
      return;
    }

    setIsDiagnosing(true);
    setErrorMsg(null);
    soundFx.playClick();
    try {
      const idToken = await fbUser.getIdToken();
      const res = await fetch('/api/ewaste-diagnostic', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          deviceType: selectedDevice.name,
          brandTier,
          ageYears,
          condition,
          cityName,
        }),
      });
      if (res.status === 401) {
        setErrorMsg('Your session expired. Please sign in again.');
        onRequireAuth?.();
        return;
      }
      if (res.status === 429) {
        const errData = await res.json().catch(() => ({}));
        setErrorMsg(errData.message || 'Too many AI requests right now. Please wait a minute and try again.');
        return;
      }
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.quote) {
          setQuote(json.quote);
          soundFx.playHologramChime();
          return;
        }
      }
      throw new Error('Fallback diagnostic');
    } catch {
      setQuote(computeFallbackQuote());
      soundFx.playHologramChime();
    } finally {
      setIsDiagnosing(false);
    }
  };

  const handleAdd = () => {
    soundFx.playClick();
    onAddEwasteToBooking({ [selectedDevice.itemId]: selectedDevice.baseKg });
    onClose();
  };

  const agePercent = ((ageYears - 1) / 11) * 100;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/65 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl max-w-2xl w-full p-6 sm:p-7 space-y-5 shadow-2xl relative my-6"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close e-waste pricer modal"
          className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-lg text-[#52635C] dark:text-[#94A39E] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="space-y-3 pr-8">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C] flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5" />
              <span>Appliance &amp; E-Waste Pricer · CPCB Authorized</span>
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
              Instant Electronics &amp; Appliance Quote
            </h2>
            <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
              Compare Certified Scrap Recovery vs. Refurbish Buyback + NIST-800-88 Data-Wipe Protection.
            </p>
          </div>

          <FoldSpecTabs
            layoutGroupId="ewaste-modal-tabs"
            value={modalTab}
            onChange={(val) => {
              soundFx.playClick();
              setModalTab(val);
            }}
            options={[
              { id: 'use', label: 'Use Tool' },
              { id: 'guide', label: 'How to use' },
            ]}
          />
        </div>

        {modalTab === 'guide' ? (
          <HowToUseSteps
            title="How E-Waste Valuation Works"
            subtitle="Get an instant buyback or certified recovery quote in three quick steps."
            steps={[
              {
                number: '01',
                title: 'Pick your appliance',
                description: 'Choose your laptop, phone, AC, fridge, or TV and set its age and working state.',
                icon: Laptop,
                animationType: 'pulse-scale',
              },
              {
                number: '02',
                title: 'Compare dual quotes',
                description: 'See recoverable copper/gold scrap payout alongside working refurbish value.',
                icon: Calculator,
                animationType: 'float',
              },
              {
                number: '03',
                title: 'Book with Data-Wipe',
                description: 'Add the weight straight to pickup and receive a NIST data-wipe QR receipt.',
                icon: Truck,
                animationType: 'tilt',
              },
            ]}
            onActionLabel="Start using tool"
            onAction={() => setModalTab('use')}
          />
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {DEVICE_PRESETS.map((dev) => (
                <button
                  key={dev.id}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setSelectedDevice(dev);
                    setQuote(null);
                  }}
                  className={`min-h-[52px] p-3 rounded-xl text-left border text-xs transition-colors cursor-pointer ${
                    selectedDevice.id === dev.id
                      ? 'bg-[#EEF4F0] dark:bg-[#20302A] border-[#1B4332] dark:border-[#40916C] font-semibold'
                      : 'bg-[#F7FAF8] dark:bg-[#0F1714] border-[#E2E8E5] dark:border-[#263630]'
                  }`}
                >
                  <div className="truncate font-semibold">{dev.name}</div>
                  <div className="text-[11px] font-data text-[#1B4332] dark:text-[#40916C] mt-0.5">
                    ~{dev.baseKg} kg avg
                  </div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]">
              <div>
                <label className="block text-xs font-medium text-[#52635C] dark:text-[#94A39E] mb-1.5">
                  Brand Tier
                </label>
                <select
                  value={brandTier}
                  onChange={(e) => setBrandTier(e.target.value as 'Tier-1 Global' | 'Mainstream' | 'Budget')}
                  className="w-full min-h-[44px] rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] px-3 py-2 text-xs focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                >
                  <option value="Tier-1 Global">Tier-1 Global (Apple, LG, Daikin)</option>
                  <option value="Mainstream">Mainstream (Samsung, Dell, IFB)</option>
                  <option value="Budget">Budget / Local OEM</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs text-[#52635C] dark:text-[#94A39E] mb-2">
                  <span>Device Age</span>
                  <span className="font-data font-bold text-[#D97706] dark:text-[#FBBF24]">
                    {ageYears} yrs
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  value={ageYears}
                  onChange={(e) => setAgeYears(Number(e.target.value))}
                  style={{
                    background: `linear-gradient(to right, var(--brand-primary) ${agePercent}%, var(--border-subtle) ${agePercent}%)`,
                  }}
                  className="rescrap-slider mt-1"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52635C] dark:text-[#94A39E] mb-1.5">
                  Functional State
                </label>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as 'Working' | 'Minor Fault' | 'Dead Board')}
                  className="w-full min-h-[44px] rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] px-3 py-2 text-xs focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                >
                  <option value="Working">Powers On &amp; Working</option>
                  <option value="Minor Fault">Minor Fault / Battery Dead</option>
                  <option value="Dead Board">Non-Working / Dead Board</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-xs">
              <HardDrive className="h-5 w-5 text-[#1B4332] dark:text-[#40916C] shrink-0" />
              <div>
                <span className="font-semibold text-[#1B4332] dark:text-[#40916C]">
                  NIST 800-88 Data-Wipe Guarantee:{' '}
                </span>
                <span className="text-[#52635C] dark:text-[#94A39E]">
                  Laptops and phones receive certified cryptographic erasure before component recovery.
                </span>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-[#FEF3C7] dark:bg-[#263630] border border-[#F59E0B]/40 text-[#B45309] dark:text-[#FBBF24] text-xs font-medium">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={handleRunDiagnostic}
              disabled={isDiagnosing}
              className="min-h-[44px] w-full py-3 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] disabled:opacity-50 text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {isDiagnosing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Calculating Recovery &amp; Refurbish Value...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Run Instant E-Waste Quote</span>
                </>
              )}
            </button>

            {quote && (
              <div className="p-4 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]">
                    <span className="text-xs text-[#52635C] dark:text-[#94A39E]">Component Scrap Value</span>
                    <div className="text-2xl font-bold font-data mt-0.5">
                      ₹{quote.estimatedScrapValueInr.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] border border-[#1B4332]/25 dark:border-[#40916C]/30">
                    <span className="text-xs text-[#1B4332] dark:text-[#40916C]">Circular Refurbish Track</span>
                    <div className="text-2xl font-bold font-data text-[#D97706] dark:text-[#FBBF24] mt-0.5">
                      ₹{quote.refurbishValueInr.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {quote.recoverableMetals.map((m) => (
                    <div
                      key={m.metal}
                      className="p-2.5 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] text-xs"
                    >
                      <div className="font-semibold truncate">{m.metal}</div>
                      <div className="text-xs font-data text-[#16A34A] dark:text-[#4ADE80]">
                        {m.grams} g · ₹{m.valueInr}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="text-xs text-[#52635C] dark:text-[#94A39E] leading-relaxed flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#1B4332] dark:text-[#40916C] shrink-0 mt-0.5" />
                  <div>
                    <p>{quote.auditSummary}</p>
                    <p className="text-[11px] text-[#1B4332] dark:text-[#40916C] mt-1 font-data">
                      {quote.wipeCertificateLevel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#E2E8E5] dark:border-[#263630] gap-3">
                  <span className="text-xs font-semibold text-[#16A34A] dark:text-[#4ADE80] flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4" />
                    {quote.recommendedTrack}
                  </span>
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Add {selectedDevice.baseKg} kg to Pickup</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
