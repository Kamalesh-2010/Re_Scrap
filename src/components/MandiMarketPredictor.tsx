import React, { useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Sparkles,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  ShieldAlert,
  Zap,
  ChevronRight,
  BarChart3
} from 'lucide-react';
import { SCRAP_ITEMS } from '../data/mockData';

interface PredictionItem {
  id: string;
  name: string;
  category: string;
  currentRate: number;
  projectedRate3d: number;
  recommendation: 'SELL_TODAY' | 'HOLD_3_DAYS' | 'NEUTRAL';
  confidence: number;
  rationale: string;
  historicalChange: number; // e.g., +4.2%
  trend: 'up' | 'down' | 'stable';
}

const MARKET_PREDICTIONS: PredictionItem[] = [
  {
    id: 'copper-heavy',
    name: 'Copper Heavy Wire & Armature',
    category: 'metal',
    currentRate: 745,
    projectedRate3d: 768,
    recommendation: 'HOLD_3_DAYS',
    confidence: 91,
    rationale: 'Domestic secondary smelter orders surging in Gujrat/Maharashtra. Hold scrap for 3-4 days to capture projected ₹23/kg upside.',
    historicalChange: 3.1,
    trend: 'up',
  },
  {
    id: 'metal-brass',
    name: 'Brass Utensils & Fittings (Peetal)',
    category: 'metal',
    currentRate: 485,
    projectedRate3d: 495,
    recommendation: 'HOLD_3_DAYS',
    confidence: 86,
    rationale: 'Upcoming festive season demand for copper-zinc alloys is driving export benchmarks up.',
    historicalChange: 2.1,
    trend: 'up',
  },
  {
    id: 'paper-newspaper',
    name: 'Old Newspapers (Raddi)',
    category: 'paper',
    currentRate: 15.5,
    projectedRate3d: 14.5,
    recommendation: 'SELL_TODAY',
    confidence: 94,
    rationale: 'Kraft paper mills reported surplus pulp reserves; local recycling mills reducing buying margins this weekend.',
    historicalChange: -6.5,
    trend: 'down',
  },
  {
    id: 'metal-iron',
    name: 'Iron & TMT Steel Scrap (Loha)',
    category: 'metal',
    currentRate: 31,
    projectedRate3d: 31.5,
    recommendation: 'SELL_TODAY',
    confidence: 88,
    rationale: 'Steady construction demand holding prices flat. Minimal arbitrage expected; sell now to avoid clutter.',
    historicalChange: 1.6,
    trend: 'stable',
  },
  {
    id: 'plastic-pet',
    name: 'PET Plastic Bottles (Sorted)',
    category: 'plastic',
    currentRate: 18.5,
    projectedRate3d: 20.0,
    recommendation: 'HOLD_3_DAYS',
    confidence: 84,
    rationale: 'Recycled polyester staple fiber (RPSF) textile demand rising. Clean sorted bottles command premium next week.',
    historicalChange: 8.1,
    trend: 'up',
  },
];

interface MandiMarketPredictorProps {
  onSelectScrapForPickup?: (itemId: string) => void;
  selectedCityName: string;
}

export const MandiMarketPredictor: React.FC<MandiMarketPredictorProps> = ({
  onSelectScrapForPickup,
  selectedCityName,
}) => {
  const [activeFilter, setActiveFilter] = useState<'all' | 'hold' | 'sell'>('all');
  const [selectedItem, setSelectedItem] = useState<PredictionItem>(MARKET_PREDICTIONS[0]);

  const filteredItems = MARKET_PREDICTIONS.filter((item) => {
    if (activeFilter === 'hold') return item.recommendation === 'HOLD_3_DAYS';
    if (activeFilter === 'sell') return item.recommendation === 'SELL_TODAY';
    return true;
  });

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <TrendingUp className="h-4 w-4" />
            </div>
            <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
              AI Scrap Mandi Arbitrage &amp; Best-Day-to-Sell
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Analyzing commodity futures, smelter intake &amp; seasonal demand in <strong>{selectedCityName}</strong>.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Items
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('hold')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeFilter === 'hold' ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Hold for Upside
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('sell')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeFilter === 'sell' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sell Today (Peak)
          </button>
        </div>
      </div>

      {/* Grid of Items */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredItems.map((item) => {
          const isHold = item.recommendation === 'HOLD_3_DAYS';
          return (
            <div
              key={item.id}
              className={`p-4 rounded-2xl border transition-all space-y-3 ${
                isHold
                  ? 'bg-amber-50/40 border-amber-200/80 hover:border-amber-300'
                  : 'bg-emerald-50/40 border-emerald-200/80 hover:border-emerald-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {item.category}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{item.name}</h3>
                </div>
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider border ${
                    isHold
                      ? 'bg-amber-100 text-amber-800 border-amber-300'
                      : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  }`}
                >
                  {isHold ? '⏳ HOLD 3-5 DAYS' : '🚀 SELL TODAY'}
                </span>
              </div>

              {/* Price comparison */}
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-slate-200/70 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block">Current Rate</span>
                  <span className="text-sm font-extrabold text-slate-900">₹{item.currentRate}/kg</span>
                </div>
                <div className="text-center">
                  <span className="text-[10px] text-slate-400 block">3-Day Forecast</span>
                  <span
                    className={`text-sm font-extrabold flex items-center justify-center gap-0.5 ${
                      item.projectedRate3d > item.currentRate ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    ₹{item.projectedRate3d}/kg
                    {item.projectedRate3d > item.currentRate ? (
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowDownRight className="h-3.5 w-3.5" />
                    )}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">AI Confidence</span>
                  <span className="text-xs font-bold text-slate-700">{item.confidence}%</span>
                </div>
              </div>

              {/* Rationale description */}
              <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                {item.rationale}
              </p>

              {/* Quick Book / Alert CTA */}
              <button
                type="button"
                onClick={() => onSelectScrapForPickup?.(item.id)}
                className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{isHold ? 'Set Price Alert Reminder' : 'Lock Price & Book Pickup'}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
