import React, { useState } from 'react';
import { Sparkles, CheckCircle2, ArrowRight, Wrench, TrendingUp } from 'lucide-react';
import { soundFx } from '../services/soundFx';

interface DiyPrepBoosterProps {
  onApplyPreppedMix: (items: { [itemId: string]: number }) => void;
}

const PREP_STEPS = [
  {
    id: 'copper-strip',
    title: 'Strip PVC Insulation from Copper Wire',
    desc: 'Turns mixed insulated wire (₹390/kg) into Bright Mill Copper (₹455/kg)',
    bonusInr: 130,
    itemId: 'metal-copper',
    weightKg: 2,
    tag: '+₹65/kg',
  },
  {
    id: 'cardboard-flatten',
    title: 'Flatten & De-Tape Gatta Cartons',
    desc: 'Removes plastic tape & cuts tare moisture deduction to zero',
    bonusInr: 45,
    itemId: 'cardboard-carton',
    weightKg: 12,
    tag: '+12% Grade-A',
  },
  {
    id: 'pet-decap',
    title: 'Rinse, Crush & De-Cap PET Bottles',
    desc: 'Clean uncrushed capless PET qualifies for Clear Flake Grade',
    bonusInr: 36,
    itemId: 'plastic-pet',
    weightKg: 6,
    tag: '+₹4/kg',
  },
  {
    id: 'paper-dry',
    title: 'Separate White Ledger from Raddi',
    desc: 'Prevents mixed pulp downgrade and boosts notebook rate',
    bonusInr: 60,
    itemId: 'paper-books',
    weightKg: 15,
    tag: '+₹2/kg',
  },
];

export const DiyPrepBooster: React.FC<DiyPrepBoosterProps> = ({ onApplyPreppedMix }) => {
  const [enabledIds, setEnabledIds] = useState<Record<string, boolean>>({
    'copper-strip': true,
    'cardboard-flatten': true,
    'pet-decap': false,
    'paper-dry': false,
  });

  const basePayout = 1120;
  const totalUplift = PREP_STEPS.reduce(
    (sum, step) => (enabledIds[step.id] ? sum + step.bonusInr : sum),
    0
  );
  const boostedPayout = basePayout + totalUplift;
  const boostPct = Math.round((totalUplift / basePayout) * 100);

  const toggleStep = (id: string) => {
    soundFx.playClick();
    setEnabledIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleApply = () => {
    soundFx.playHologramChime();
    const map: { [id: string]: number } = {};
    PREP_STEPS.forEach((step) => {
      if (enabledIds[step.id]) {
        map[step.itemId] = step.weightKg;
      }
    });
    if (Object.keys(map).length === 0) {
      map['paper-newspaper'] = 12;
    }
    onApplyPreppedMix(map);
  };

  return (
    <div className="rounded-3xl bg-slate-900/95 border border-emerald-500/30 p-6 sm:p-7 text-white shadow-xl space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
            <Wrench className="h-3.5 w-3.5" />
            <span>DIY Scrap Prep & Value-Booster Simulator</span>
          </div>
          <h3 className="text-lg sm:text-xl font-black tracking-tight">
            Boost Doorstep Payout by Prepping Your Scrap Lot
          </h3>
          <p className="text-xs text-slate-400">
            Toggle preparation habits to preview pure Mandi grade upgrades before booking.
          </p>
        </div>

        {/* Before vs After Summary */}
        <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-slate-950 border border-slate-800 shrink-0">
          <div>
            <span className="text-[10px] font-mono text-slate-400 block">UNSORTED BASE</span>
            <span className="text-base font-bold font-mono text-slate-400 line-through tabular-nums">
              ₹{basePayout}
            </span>
          </div>
          <ArrowRight className="h-4 w-4 text-emerald-400" />
          <div>
            <span className="text-[10px] font-mono text-emerald-400 block">
              SORTED PAYOUT (+{boostPct}%)
            </span>
            <span className="text-2xl font-black font-mono text-emerald-400 tabular-nums">
              ₹{boostedPayout}
            </span>
          </div>
        </div>
      </div>

      {/* Live Bar Comparison */}
      <div className="space-y-1.5">
        <div className="h-3 w-full rounded-full bg-slate-950 overflow-hidden flex border border-slate-800">
          <div
            className="h-full bg-slate-600 transition-all duration-300"
            style={{ width: `${Math.round((basePayout / Math.max(boostedPayout, 1)) * 100)}%` }}
          />
          <div
            className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
            style={{ width: `${Math.round((totalUplift / Math.max(boostedPayout, 1)) * 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-[11px] font-mono text-slate-400">
          <span>Base Lot Value</span>
          <span className="text-emerald-400 font-bold">+₹{totalUplift} Prep Uplift</span>
        </div>
      </div>

      {/* Interactive Toggle Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {PREP_STEPS.map((step) => {
          const active = Boolean(enabledIds[step.id]);
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => toggleStep(step.id)}
              className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 cursor-pointer ${
                active
                  ? 'bg-emerald-950/60 border-emerald-500/50 shadow-md'
                  : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div
                className={`mt-0.5 h-5 w-5 rounded-md flex items-center justify-center shrink-0 ${
                  active ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-500'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white truncate">{step.title}</span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 shrink-0">
                    {step.tag}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{step.desc}</p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-slate-800">
        <div className="flex items-center gap-1.5 text-xs text-slate-300">
          <TrendingUp className="h-4 w-4 text-emerald-400" />
          <span>Collectors verify Grade-A prep right at doorstep BLE scale</span>
        </div>
        <button
          type="button"
          onClick={handleApply}
          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Apply Prepped Mix</span>
        </button>
      </div>
    </div>
  );
};
