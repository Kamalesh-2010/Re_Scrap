import React, { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { TrendingUp, Activity, ShieldCheck, BarChart3 } from 'lucide-react';
import { soundFx } from '../services/soundFx';
import { Reveal } from '../design-system/components';
import { useLiteMode } from '../context/LiteModeContext';

interface CommodityTrend {
  id: string;
  name: string;
  currentRate: number;
  changePercent: number;
  history: number[];
  demandStatus: 'High Mill Demand' | 'Export Demand' | 'Steady Demand';
  kabadiwalaDiscount: number;
}

const COMMODITY_TRENDS: CommodityTrend[] = [
  {
    id: 'copper',
    name: 'Copper Wire & Pipe (Taamba)',
    currentRate: 520,
    changePercent: +3.8,
    history: [492, 498, 505, 510, 508, 516, 520],
    demandStatus: 'High Mill Demand',
    kabadiwalaDiscount: 420,
  },
  {
    id: 'brass',
    name: 'Brass Hardware (Peetal)',
    currentRate: 350,
    changePercent: +2.9,
    history: [332, 335, 338, 342, 340, 346, 350],
    demandStatus: 'Export Demand',
    kabadiwalaDiscount: 280,
  },
  {
    id: 'newspaper',
    name: 'Newspaper (Raddi / Akhbar)',
    currentRate: 15.5,
    changePercent: +4.2,
    history: [14.0, 14.2, 14.5, 14.8, 15.0, 15.2, 15.5],
    demandStatus: 'High Mill Demand',
    kabadiwalaDiscount: 11.0,
  },
  {
    id: 'cardboard',
    name: 'Cardboard Cartons (Gatta)',
    currentRate: 9.5,
    changePercent: +3.1,
    history: [8.2, 8.4, 8.6, 8.9, 9.0, 9.2, 9.5],
    demandStatus: 'Steady Demand',
    kabadiwalaDiscount: 6.5,
  },
  {
    id: 'pet',
    name: 'PET Plastic Bottles',
    currentRate: 20.0,
    changePercent: +5.2,
    history: [18.0, 18.2, 18.6, 19.0, 19.2, 19.6, 20.0],
    demandStatus: 'High Mill Demand',
    kabadiwalaDiscount: 13.0,
  },
];

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today'];

export const InteractiveCommodityChart: React.FC = () => {
  const { isLiteMode } = useLiteMode();
  const [selectedId, setSelectedId] = useState<string>('copper');

  const selectedItem = COMMODITY_TRENDS.find((c) => c.id === selectedId) || COMMODITY_TRENDS[0];

  const handleSelect = (id: string) => {
    soundFx.playClick();
    setSelectedId(id);
  };

  const chartData = selectedItem.history.map((val, idx) => ({
    day: DAYS[idx],
    rate: val,
  }));

  const valueDelta =
    ((selectedItem.currentRate - selectedItem.kabadiwalaDiscount) / selectedItem.kabadiwalaDiscount) *
    100;

  return (
    <Reveal>
      <div className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 sm:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8E5] dark:border-[#263630] pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C] flex items-center gap-1.5 mb-1">
              <Activity className="h-3.5 w-3.5" />
              <span>7-Day Market Trends</span>
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
              How scrap prices moved this week
            </h3>
            <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E] mt-1">
              Direct mill benchmark rates with zero hidden weight deductions.
            </p>
          </div>

          <div className="bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] px-4 py-3 rounded-xl text-right shrink-0">
            <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] uppercase font-semibold block">
              Today&apos;s Rate
            </span>
            <div className="text-2xl font-bold font-data tabular-nums text-[#D97706] dark:text-[#FBBF24] flex items-center justify-end gap-2">
              <span>₹{selectedItem.currentRate.toFixed(1)}/kg</span>
              <span className="text-xs text-[#16A34A] dark:text-[#4ADE80] font-semibold inline-flex items-center">
                <TrendingUp className="h-3.5 w-3.5 mr-0.5" />+{selectedItem.changePercent}%
              </span>
            </div>
          </div>
        </div>

        {/* Commodity Selector Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {COMMODITY_TRENDS.map((item) => {
            const isSelected = item.id === selectedId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-2 border ${
                  isSelected
                    ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] border-transparent'
                    : 'bg-[#F7FAF8] dark:bg-[#0F1714] border-[#E2E8E5] dark:border-[#263630] text-[#1E293B] dark:text-[#F1F5F3] hover:border-[#1B4332]'
                }`}
              >
                <span>{item.name.split(' (')[0]}</span>
                <span className="font-data opacity-80">₹{item.currentRate}/kg</span>
              </button>
            );
          })}
        </div>

        {/* Recharts AreaChart + Comparison Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3 text-xs text-[#52635C] dark:text-[#94A39E]">
              <span className="font-semibold text-[#1B4332] dark:text-[#40916C] flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5" />
                <span>{selectedItem.name}</span>
              </span>
              <span className="font-data">Last 7 days (₹/kg)</span>
            </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`chartGrad-${selectedItem.id}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1B4332" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#1B4332" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" stroke="#E2E8E5" vertical={false} />
                  <XAxis dataKey="day" stroke="#52635C" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis
                    domain={['dataMin - 2', 'dataMax + 2']}
                    stroke="#52635C"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] px-3 py-2 text-xs shadow-lg text-[#1E293B] dark:text-[#F1F5F3]">
                            <p className="font-semibold">{payload[0].payload.day}</p>
                            <p className="font-data font-bold text-[#D97706] dark:text-[#FBBF24]">
                              ₹{Number(payload[0].value).toFixed(1)}/kg
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="rate"
                    stroke="#1B4332"
                    strokeWidth={2.5}
                    fill={`url(#chartGrad-${selectedItem.id})`}
                    isAnimationActive={!isLiteMode}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Fair Price Advantage Card */}
          <div className="lg:col-span-4 rounded-2xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8E5] dark:border-[#263630] pb-2.5">
              <span className="text-xs font-semibold text-[#1B4332] dark:text-[#40916C] uppercase tracking-wider flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Fair Rate Advantage</span>
              </span>
              <span className="text-xs font-data font-bold text-[#16A34A] dark:text-[#4ADE80]">
                +{valueDelta.toFixed(0)}% more
              </span>
            </div>

            <div className="space-y-3">
              <div className="bg-white dark:bg-[#182420] p-3.5 rounded-xl border border-[#E2E8E5] dark:border-[#263630]">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">ReScrap Verified Rate</span>
                  <span className="font-data text-base font-bold text-[#16A34A] dark:text-[#4ADE80]">
                    ₹{selectedItem.currentRate.toFixed(1)}/kg
                  </span>
                </div>
                <p className="text-[11px] text-[#52635C] dark:text-[#94A39E] mt-1">
                  Exact digital scale weight · Zero cuts
                </p>
              </div>

              <div className="bg-white/70 dark:bg-[#182420]/60 p-3.5 rounded-xl border border-[#E2E8E5] dark:border-[#263630]">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-[#52635C] dark:text-[#94A39E] font-medium">Local Street Buyer</span>
                  <span className="font-data text-sm font-bold text-[#52635C] dark:text-[#94A39E] line-through">
                    ₹{selectedItem.kabadiwalaDiscount.toFixed(1)}/kg
                  </span>
                </div>
                <p className="text-[11px] text-[#DC2626] dark:text-[#F87171] mt-1">
                  Typical spring scale &amp; moisture cuts
                </p>
              </div>
            </div>

            <div className="text-xs text-[#52635C] dark:text-[#94A39E] flex items-center justify-between pt-2 border-t border-[#E2E8E5] dark:border-[#263630]">
              <span>Market Demand</span>
              <span className="font-semibold text-[#1B4332] dark:text-[#40916C]">
                {selectedItem.demandStatus}
              </span>
            </div>
          </div>
        </div>
      </div>
    </Reveal>
  );
};
