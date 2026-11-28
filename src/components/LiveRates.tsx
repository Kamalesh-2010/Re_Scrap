import React, { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Search,
  Bell,
  BellRing,
  Cpu,
  Compass,
  ArrowRight,
  RefreshCw,
  ChevronDown,
  Plus,
  Sparkles,
  ArrowLeftRight,
} from 'lucide-react';
import { ScrapItem, ScrapCategory, PriceAlertSubscription } from '../types';
import { SCRAP_ITEMS, CITIES } from '../data/mockData';
import { soundFx } from '../services/soundFx';
import { CountUp } from '../design-system/components';
import { PageHero, StoryChapter, PageFaqAndCta } from '../design-system/PageStory';
import { MOTION_CONFIG, SURFACE } from '../design-system/tokens';
import { useLiteMode } from '../context/LiteModeContext';
import { InteractiveCommodityChart } from './InteractiveCommodityChart';
import {
  AnimatedCounter,
  FoldSpecTabs,
  SpotlightSpecCard,
} from './FlagshipMotion';

interface LiveRatesProps {
  selectedCityId: string;
  onBookItem: (item: ScrapItem) => void;
  subscriptions?: PriceAlertSubscription[];
  onToggleAlertModal?: (item: ScrapItem) => void;
  onOpenAlertsDrawer?: () => void;
  currentRatesMap?: { [itemId: string]: number };
  onSimulateFluctuation?: () => void;
  onOpenEwasteModal?: () => void;
  onOpenDropBoxModal?: () => void;
  onApplyItemsToBooking?: (items: { [itemId: string]: number }) => void;
}

const RATES_FAQS = [
  {
    q: 'What does "mandi rate" mean?',
    a: 'A mandi is the local wholesale recycling market in your city. We link household prices to daily mandi rates so every kilogram is priced transparently.',
  },
  {
    q: 'What is the Clean & Sorted +12% bonus?',
    a: 'Keeping paper dry and separating clean bottles or metals earns an instant +12% higher rate at pickup.',
  },
  {
    q: 'How do price alerts work?',
    a: 'Tap the bell icon on any item to get a notice whenever that material rate rises in your city.',
  },
];

export const LiveRates: React.FC<LiveRatesProps> = ({
  selectedCityId,
  onBookItem,
  subscriptions = [],
  onToggleAlertModal,
  onOpenAlertsDrawer,
  currentRatesMap,
  onSimulateFluctuation,
  onOpenEwasteModal,
  onOpenDropBoxModal,
  onApplyItemsToBooking,
}) => {
  const { isLiteMode } = useLiteMode();
  const prefersReduced = useReducedMotion();
  const staticMode = Boolean(isLiteMode || prefersReduced);

  const [activeCategory, setActiveCategory] = useState<ScrapCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [calcItemId, setCalcItemId] = useState<string>('paper-newspaper');
  const [calcWeight, setCalcWeight] = useState<number>(20);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [cleanSortedBonus, setCleanSortedBonus] = useState<boolean>(false);
  const [rateCart, setRateCart] = useState<{ [itemId: string]: number }>({});

  const [compareFromId, setCompareFromId] = useState<string>(selectedCityId || CITIES[0].id);
  const [compareToId, setCompareToId] = useState<string>(() =>
    selectedCityId === 'mum' ? 'del' : 'mum'
  );

  const currentCity = CITIES.find((c) => c.id === selectedCityId) || CITIES[0];
  const fromCity = CITIES.find((c) => c.id === compareFromId) || currentCity;
  const toCity = CITIES.find((c) => c.id === compareToId) || CITIES[1] || CITIES[0];

  const cityMultiplier = currentCity.baseIndex;
  const bonusMult = cleanSortedBonus ? 1.12 : 1;

  const getCityAdjustedRate = (item: ScrapItem, multiplier = cityMultiplier) => {
    const base =
      currentRatesMap && currentRatesMap[item.id] !== undefined && multiplier === cityMultiplier
        ? currentRatesMap[item.id]
        : item.ratePerKg * multiplier;
    return Number((base * bonusMult).toFixed(1));
  };

  const copperItem = SCRAP_ITEMS.find((i) => i.category === 'metal' && i.id.includes('copper')) || SCRAP_ITEMS[0];
  const topCopperRate = getCityAdjustedRate(copperItem);

  const filteredItems = SCRAP_ITEMS.filter((item) => {
    const matchesCat = activeCategory === 'all' || item.category === activeCategory;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      item.name.toLowerCase().includes(q) ||
      (item.localName && item.localName.toLowerCase().includes(q)) ||
      item.description.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const activeCalcItem = SCRAP_ITEMS.find((i) => i.id === calcItemId) || SCRAP_ITEMS[0];
  const activeCalcRate = getCityAdjustedRate(activeCalcItem);
  const calculatedPayout = activeCalcRate * calcWeight;
  const calculatedCo2 = Number((activeCalcItem.co2Factor * calcWeight).toFixed(1));

  const cartEntries = Object.entries<number>(rateCart).filter(([, kg]) => kg > 0);
  const cartTotalWeight = cartEntries.reduce((sum, [, kg]) => sum + kg, 0);
  const cartTotalCash = cartEntries.reduce((sum, [id, kg]) => {
    const found = SCRAP_ITEMS.find((i) => i.id === id);
    return sum + (found ? getCityAdjustedRate(found) * kg : 0);
  }, 0);

  const adjustCartItem = (itemId: string, delta: number) => {
    soundFx.playClick();
    setRateCart((prev) => {
      const next = Math.max(0, (prev[itemId] || 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: next };
    });
  };

  const subscribedIds = new Set(subscriptions.map((s) => s.itemId));

  const categories: { id: ScrapCategory; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'paper', label: 'Paper' },
    { id: 'cardboard', label: 'Cardboard' },
    { id: 'plastic', label: 'Plastic' },
    { id: 'metal', label: 'Metals' },
    { id: 'ewaste', label: 'E-Waste' },
    { id: 'glass', label: 'Glass' },
  ];

  const comparisonItems = [
    SCRAP_ITEMS.find((i) => i.id === 'paper-newspaper') || SCRAP_ITEMS[0],
    SCRAP_ITEMS.find((i) => i.id === 'cardboard-carton') || SCRAP_ITEMS[1],
    SCRAP_ITEMS.find((i) => i.id === 'plastic-pet') || SCRAP_ITEMS[2],
    copperItem,
  ];

  return (
    <div className="max-w-7xl mx-auto pt-4 pb-28 lg:pb-16 space-y-12">
      {/* Page Hero */}
      <PageHero
        id="overview"
        eyebrow={`${currentCity.name} Verified Rates`}
        title="Today’s live scrap rates"
        supportText="Daily prices linked to your city mandi (local wholesale recycling market). Lock rates before we weigh at your door."
        stat={{
          label: `Copper Wire (${currentCity.name})`,
          value: topCopperRate,
          prefix: '₹',
          suffix: '/kg',
          decimals: 1,
          note: cleanSortedBonus ? 'Includes +12% clean & sorted bonus' : 'Standard doorstep rate',
        }}
        actions={
          <button
            type="button"
            onClick={() => {
              if (cartEntries.length > 0 && onApplyItemsToBooking) {
                onApplyItemsToBooking(rateCart);
              } else {
                onBookItem(SCRAP_ITEMS[0]);
              }
            }}
            className={SURFACE.primaryCta}
          >
            <span>Book at these rates</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        }
        moreActions={
          <>
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setCleanSortedBonus((b) => !b);
              }}
              aria-pressed={cleanSortedBonus}
              className={cleanSortedBonus ? SURFACE.primaryCta : SURFACE.outlineCta}
            >
              <Sparkles className="w-4 h-4" />
              <span>Clean &amp; Sorted (+12%)</span>
            </button>
            {onOpenAlertsDrawer && (
              <button
                type="button"
                onClick={onOpenAlertsDrawer}
                className={SURFACE.outlineCta}
              >
                <Bell className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                <span>Price Alerts ({subscriptions.length})</span>
              </button>
            )}
            {onSimulateFluctuation && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onSimulateFluctuation();
                }}
                className={SURFACE.outlineCta}
              >
                <RefreshCw className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                <span>Refresh Rates</span>
              </button>
            )}
            {onOpenEwasteModal && (
              <button
                type="button"
                onClick={onOpenEwasteModal}
                className={SURFACE.outlineCta}
              >
                <Cpu className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                <span>E-waste Check</span>
              </button>
            )}
            {onOpenDropBoxModal && (
              <button
                type="button"
                onClick={onOpenDropBoxModal}
                className={SURFACE.outlineCta}
              >
                <Compass className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                <span>Drop-Box Finder</span>
              </button>
            )}
          </>
        }
      />

      {/* Section 1: Estimator & Live Rate Tiles */}
      <StoryChapter
        id="rate-tiles"
        label="Live Rate Card"
        title="Estimate and add items to your pickup"
        copy="Calculate any single material quickly, or tap +5 kg on items below to build your pickup estimate."
      >
        <div className="space-y-8">
          {/* Quick Cash Estimator */}
          <div className="bg-[#1B4332] dark:bg-[#14201C] border border-[#1B4332] dark:border-[#263630] text-white rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h3 className="font-display text-xl font-bold text-white">
                  Quick cash estimator
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setCleanSortedBonus((b) => !b);
                  }}
                  aria-pressed={cleanSortedBonus}
                  className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                    cleanSortedBonus
                      ? 'bg-white text-[#1B4332] border-white'
                      : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Clean &amp; Sorted (+12%)</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm text-white/80 mb-2">Select Material</label>
                  <select
                    id="calc-item-select"
                    value={calcItemId}
                    onChange={(e) => setCalcItemId(e.target.value)}
                    className="w-full min-h-[44px] bg-[#143326] dark:bg-[#0F1714] border border-white/20 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white"
                  >
                    {SCRAP_ITEMS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} — ₹{getCityAdjustedRate(item)}/kg
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex justify-between text-sm text-white/80 mb-2">
                    <span>Estimated Weight</span>
                    <span className="font-data text-white font-semibold">{calcWeight} kg</span>
                  </div>
                  <input
                    type="range"
                    id="calc-weight-slider"
                    min={1}
                    max={100}
                    value={calcWeight}
                    onChange={(e) => setCalcWeight(Number(e.target.value))}
                    style={{
                      background: `linear-gradient(to right, #95D5B2 ${calcWeight}%, rgba(255,255,255,0.2) ${calcWeight}%)`,
                    }}
                    className="rescrap-slider mt-2"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 bg-[#143326] dark:bg-[#0F1714] border border-white/15 rounded-xl p-6 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-wider text-white/75">
                  Instant Value{cleanSortedBonus ? ' (+12%)' : ''}
                </div>
                <div className="font-data text-3xl font-bold text-[#FBBF24] mt-1">
                  <AnimatedCounter value={Math.round(calculatedPayout)} prefix="₹" />
                </div>
                <div className="text-xs text-white/75 mt-1">
                  <AnimatedCounter value={calculatedCo2} decimals={1} suffix=" kg CO₂" />
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (onApplyItemsToBooking) {
                    onApplyItemsToBooking({ [activeCalcItem.id]: calcWeight });
                  } else {
                    onBookItem(activeCalcItem);
                  }
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] text-sm font-semibold shrink-0 cursor-pointer"
              >
                Book
              </button>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-stretch sm:items-center">
            <FoldSpecTabs
              layoutGroupId="rates-cat-filter"
              value={activeCategory}
              onChange={(cat) => {
                soundFx.playClick();
                setActiveCategory(cat);
              }}
              options={categories}
            />

            <div className="relative sm:w-72">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#52635C] dark:text-[#94A39E]" />
              <input
                type="text"
                id="rates-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search material..."
                className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
              />
            </div>
          </div>

          {/* Rate Tiles Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredItems.map((item) => {
              const rate = getCityAdjustedRate(item);
              const hasAlert = subscribedIds.has(item.id);
              const isExpanded = expandedItemId === item.id;
              const cartKg = rateCart[item.id] || 0;
              return (
                <SpotlightSpecCard
                  key={item.id}
                  className="p-6 space-y-4 h-full flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setExpandedItemId(isExpanded ? null : item.id);
                      }}
                      className="space-y-1.5 min-w-0 text-left flex-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-base text-[#1E293B] dark:text-[#F1F5F3]">
                          {item.name}
                        </h3>
                        {item.trend === 'up' && (
                          <span className="inline-flex items-center gap-1 text-sm font-medium text-[#1B4332] dark:text-[#40916C]">
                            <TrendingUp className="w-4 h-4" />
                            Rising
                          </span>
                        )}
                        {item.trend === 'down' && (
                          <span className="inline-flex items-center gap-1 text-sm font-medium text-[#52635C] dark:text-[#94A39E]">
                            <TrendingDown className="w-4 h-4" />
                            Dip
                          </span>
                        )}
                        {item.trend === 'stable' && (
                          <span className="inline-flex items-center gap-1 text-sm text-[#52635C] dark:text-[#94A39E]">
                            <Minus className="w-3.5 h-3.5" />
                            Steady
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-[#52635C] dark:text-[#94A39E] line-clamp-2">
                        {item.description}
                      </p>
                    </button>

                    <div className="text-right shrink-0">
                      <div className="font-data tabular-nums text-2xl font-bold text-[#D97706] dark:text-[#FBBF24]">
                        ₹{rate}
                        <span className="text-sm font-normal text-[#52635C] dark:text-[#94A39E]">
                          /{item.unit}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          setExpandedItemId(isExpanded ? null : item.id);
                        }}
                        className="min-h-[44px] text-sm font-medium text-[#52635C] dark:text-[#94A39E] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Details</span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#E2E8E5] dark:border-[#263630] flex-wrap">
                    <div className="inline-flex items-center rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] p-1">
                      {cartKg > 0 && (
                        <>
                          <button
                            type="button"
                            aria-label={`Remove 5 kg of ${item.name}`}
                            onClick={() => adjustCartItem(item.id, -5)}
                            className="w-11 h-11 rounded-lg hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center text-[#1E293B] dark:text-[#F1F5F3] cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="px-2 font-data text-sm font-semibold text-[#1B4332] dark:text-[#40916C]">
                            {cartKg} kg
                          </span>
                        </>
                      )}
                      <button
                        type="button"
                        aria-label={`Add 5 kg of ${item.name} to estimate`}
                        onClick={() => adjustCartItem(item.id, 5)}
                        className="px-3 min-h-[44px] rounded-lg hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center gap-1 text-sm font-semibold text-[#1B4332] dark:text-[#40916C] cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{cartKg > 0 ? '5 kg' : 'Add'}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {onToggleAlertModal && (
                        <button
                          type="button"
                          onClick={() => onToggleAlertModal(item)}
                          aria-label={`Set price alert for ${item.name}`}
                          className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                            hasAlert
                              ? 'bg-[#EEF4F0] dark:bg-[#20302A] border-[#1B4332] dark:border-[#40916C] text-[#1B4332] dark:text-[#40916C]'
                              : 'bg-white dark:bg-[#0F1714] border-[#E2E8E5] dark:border-[#263630] text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3]'
                          }`}
                        >
                          {hasAlert ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onBookItem(item)}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] dark:text-[#0F1714] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Sell</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="pt-4 border-t border-[#E2E8E5] dark:border-[#263630] grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm"
                      >
                        <div>
                          <span className="text-[#52635C] dark:text-[#94A39E] block">10 kg Payout</span>
                          <span className="font-data font-bold text-[#1B4332] dark:text-[#40916C]">
                            ₹{(rate * 10).toFixed(0)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#52635C] dark:text-[#94A39E] block">CO₂ Saved / kg</span>
                          <span className="font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                            {item.co2Factor} kg
                          </span>
                        </div>
                        <div>
                          <span className="text-[#52635C] dark:text-[#94A39E] block">Demand</span>
                          <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                            {item.demandLevel}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#52635C] dark:text-[#94A39E] block">Local Term</span>
                          <span className="font-medium text-[#1E293B] dark:text-[#F1F5F3]">
                            {item.localName || item.category}
                          </span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </SpotlightSpecCard>
              );
            })}
          </div>
        </div>
      </StoryChapter>

      {/* Section 2: Compare Cities & Weekly Price Trends */}
      <StoryChapter
        id="compare-cities"
        label="Compare Cities & Trends"
        title="City rate comparison and 7-day history"
        copy="Compare live mandi-linked rates between any two Indian metros and inspect weekly price movement."
        visual={
          <div className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-[#52635C] dark:text-[#94A39E] mb-2">
                  Your city
                </label>
                <select
                  aria-label="Primary city to compare"
                  value={fromCity.id}
                  onChange={(e) => setCompareFromId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] px-3 text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3]"
                >
                  {CITIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#52635C] dark:text-[#94A39E] mb-2">
                  Compare against
                </label>
                <select
                  aria-label="Comparison city"
                  value={toCity.id}
                  onChange={(e) => setCompareToId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] px-3 text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3]"
                >
                  {CITIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-[#52635C] dark:text-[#94A39E]">
              <ArrowLeftRight className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
              <span>
                Comparing <strong>{fromCity.name}</strong> vs <strong>{toCity.name}</strong>
              </span>
            </div>
          </div>
        }
      >
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {comparisonItems.map((item) => {
              const fromRate = Number((item.ratePerKg * fromCity.baseIndex * bonusMult).toFixed(1));
              const toRate = Number((item.ratePerKg * toCity.baseIndex * bonusMult).toFixed(1));
              const diff = Number((fromRate - toRate).toFixed(1));
              const absDiff = Math.abs(diff);

              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 space-y-2"
                >
                  <div className="text-sm font-semibold text-[#52635C] dark:text-[#94A39E] truncate">
                    {item.name.split(' (')[0]}
                  </div>
                  <div className="font-data tabular-nums text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                    <CountUp value={fromRate} prefix="₹" suffix="/kg" decimals={1} />
                  </div>
                  <div className="text-sm font-data font-semibold text-[#1B4332] dark:text-[#40916C]">
                    {diff === 0 ? (
                      <span>Same as {toCity.name}</span>
                    ) : (
                      <span>
                        {diff > 0 ? '+' : '-'}₹<CountUp value={absDiff} decimals={1} />/kg vs{' '}
                        {toCity.name}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <InteractiveCommodityChart />
        </div>
      </StoryChapter>

      {/* Section 3: FAQ & Final CTA */}
      <PageFaqAndCta
        faqId="faq"
        faqs={RATES_FAQS}
        cta={{
          kicker: 'Guaranteed for today',
          title: 'Lock these city rates with a scheduled pickup',
          copy: 'Select your items now and our electric van will arrive on your building’s next collection slot.',
          buttonLabel: 'Book a pickup at these rates',
          onAction: () => {
            if (cartEntries.length > 0 && onApplyItemsToBooking) {
              onApplyItemsToBooking(rateCart);
            } else {
              onBookItem(SCRAP_ITEMS[0]);
            }
          },
        }}
      />

      {/* Sticky Multi-Item Estimate Action Bar */}
      <AnimatePresence>
        {cartTotalWeight > 0 && (
          <motion.div
            initial={staticMode ? { opacity: 0 } : { y: 40, opacity: 0 }}
            animate={staticMode ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={staticMode ? { opacity: 0 } : { y: 40, opacity: 0 }}
            transition={{ duration: 0.25, ease: MOTION_CONFIG.ease }}
            className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-1/2 sm:-translate-x-1/2 sm:max-w-xl z-30 bg-[#1B4332] dark:bg-[#182420] text-white border border-[#143326] dark:border-[#40916C]/40 rounded-2xl p-4 shadow-2xl flex items-center justify-between gap-4"
          >
            <div>
              <div className="text-sm text-white/80">
                {cartEntries.length} {cartEntries.length === 1 ? 'material' : 'materials'} ·{' '}
                <span className="font-data font-semibold text-white">{cartTotalWeight} kg</span>
              </div>
              <div className="font-data tabular-nums text-xl font-bold text-[#FBBF24]">
                Est. ₹{Math.round(cartTotalCash).toLocaleString('en-IN')}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setRateCart({})}
                className="min-h-[44px] px-3 py-2 rounded-xl text-sm font-medium text-white/80 hover:text-white cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.playPayoutSuccess();
                  if (onApplyItemsToBooking) {
                    onApplyItemsToBooking(rateCart);
                  }
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Book Selected</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
