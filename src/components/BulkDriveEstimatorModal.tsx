import React, { useState } from 'react';
import { X, Truck, Building2, Percent, FileSpreadsheet } from 'lucide-react';

interface BulkDriveEstimatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBookBulkPickup: (items: { [id: string]: number }) => void;
}

export const BulkDriveEstimatorModal: React.FC<BulkDriveEstimatorModalProps> = ({
  isOpen,
  onClose,
  onBookBulkPickup,
}) => {
  const [societyName, setSocietyName] = useState('Prestige Lakeside Habitat');
  const [flatsCount, setFlatsCount] = useState(120);
  const [estPaperKg, setEstPaperKg] = useState(80);
  const [estCardboardKg, setEstCardboardKg] = useState(60);
  const [estEwasteKg, setEstEwasteKg] = useState(25);
  const [estMetalKg, setEstMetalKg] = useState(40);

  if (!isOpen) return null;

  const totalWeight = estPaperKg + estCardboardKg + estEwasteKg + estMetalKg;

  let volumeBonusPct = 0;
  if (totalWeight >= 250) volumeBonusPct = 15;
  else if (totalWeight >= 100) volumeBonusPct = 10;
  else if (totalWeight >= 50) volumeBonusPct = 5;

  const baseTotalPayout =
    estPaperKg * 15.5 + estCardboardKg * 11.5 + estEwasteKg * 42.0 + estMetalKg * 31.0;
  const bonusPayout = (baseTotalPayout * volumeBonusPct) / 100;
  const totalEstimatedPayout = Math.round(baseTotalPayout + bonusPayout);

  const handleBook = () => {
    onBookBulkPickup({
      'paper-newspaper': estPaperKg,
      'cardboard-carton': estCardboardKg,
      'metal-iron': estMetalKg,
      'ewaste-misc': estEwasteKg,
    });
    onClose();
  };

  const sliderStyle = (val: number, max: number) => ({
    background: `linear-gradient(to right, var(--brand-primary) ${(val / max) * 100}%, var(--border-subtle) ${(val / max) * 100}%)`,
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/65 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl border border-[#E2E8E5] dark:border-[#263630] my-8"
      >
        <div className="p-6 bg-[#1B4332] dark:bg-[#0F1714] text-white border-b border-[#143326] dark:border-[#263630] relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bulk drive estimator modal"
            className="absolute top-3 right-3 min-h-[44px] min-w-[44px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FBBF24] flex items-center gap-1.5 mb-1">
            <Building2 className="h-3.5 w-3.5" />
            <span>RWA &amp; Gated Society Drive</span>
          </p>
          <h2 className="font-display text-xl font-bold tracking-tight">
            Bulk Cleanout Drive Estimator
          </h2>
          <p className="text-xs text-white/75 mt-1">
            Societies &amp; bulk pickups receive up to +15% volume bonus and dedicated EV truck dispatch.
          </p>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#52635C] dark:text-[#94A39E] mb-1">
                Society / Campus Name
              </label>
              <input
                type="text"
                value={societyName}
                onChange={(e) => setSocietyName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52635C] dark:text-[#94A39E] mb-1">
                Participating Flats
              </label>
              <input
                type="number"
                min={5}
                max={2000}
                value={flatsCount}
                onChange={(e) => setFlatsCount(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-data rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
              />
            </div>
          </div>

          <div className="space-y-3 bg-[#F7FAF8] dark:bg-[#0F1714] p-4 rounded-xl border border-[#E2E8E5] dark:border-[#263630]">
            <h4 className="text-xs font-semibold flex items-center justify-between">
              <span>Estimated Weight Breakdown</span>
              <span className="text-[#1B4332] dark:text-[#40916C] font-bold font-data">
                {totalWeight} kg Total
              </span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="flex justify-between text-[#52635C] dark:text-[#94A39E] mb-1.5">
                  <span>Newspapers</span>
                  <span className="font-data font-semibold">{estPaperKg} kg</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={300}
                  step={5}
                  value={estPaperKg}
                  onChange={(e) => setEstPaperKg(Number(e.target.value))}
                  style={sliderStyle(estPaperKg, 300)}
                  className="rescrap-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-[#52635C] dark:text-[#94A39E] mb-1.5">
                  <span>Cardboard</span>
                  <span className="font-data font-semibold">{estCardboardKg} kg</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={300}
                  step={5}
                  value={estCardboardKg}
                  onChange={(e) => setEstCardboardKg(Number(e.target.value))}
                  style={sliderStyle(estCardboardKg, 300)}
                  className="rescrap-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-[#52635C] dark:text-[#94A39E] mb-1.5">
                  <span>Metals &amp; Steel</span>
                  <span className="font-data font-semibold">{estMetalKg} kg</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={300}
                  step={5}
                  value={estMetalKg}
                  onChange={(e) => setEstMetalKg(Number(e.target.value))}
                  style={sliderStyle(estMetalKg, 300)}
                  className="rescrap-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-[#52635C] dark:text-[#94A39E] mb-1.5">
                  <span>E-Waste &amp; Devices</span>
                  <span className="font-data font-semibold">{estEwasteKg} kg</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={200}
                  step={5}
                  value={estEwasteKg}
                  onChange={(e) => setEstEwasteKg(Number(e.target.value))}
                  style={sliderStyle(estEwasteKg, 200)}
                  className="rescrap-slider"
                />
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] border border-[#E2E8E5] dark:border-[#263630] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#52635C] dark:text-[#94A39E]">Base Rate Value</span>
              <span className="font-data font-semibold">₹{Math.round(baseTotalPayout).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-[#1B4332] dark:text-[#40916C] font-medium">
                <Percent className="h-3.5 w-3.5" />
                <span>Volume Bonus ({volumeBonusPct}%)</span>
              </span>
              <span className="font-data font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                +₹{Math.round(bonusPayout).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="border-t border-[#E2E8E5] dark:border-[#263630] pt-2 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold block">Total Society Payout</span>
                <span className="text-[11px] text-[#52635C] dark:text-[#94A39E]">
                  Settled to RWA account via UPI / NEFT
                </span>
              </div>
              <span className="text-2xl font-bold text-[#D97706] dark:text-[#FBBF24] font-data">
                ₹{totalEstimatedPayout.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-3 rounded-xl border border-[#E2E8E5] dark:border-[#263630] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Print Quote</span>
            </button>
            <button
              type="button"
              onClick={handleBook}
              className="flex-1 py-3 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Truck className="h-4 w-4" />
              <span>Schedule Society EV Truck</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
