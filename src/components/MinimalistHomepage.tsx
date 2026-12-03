import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Camera,
  CheckCircle2,
  Cpu,
  MapPin,
  Scale,
  ShieldCheck,
  Truck,
  Zap,
} from 'lucide-react';
import { Booking, CityProfile, ImpactStats, ScrapItem } from '../types';
import { SCRAP_ITEMS } from '../data/mockData';
import { ECONOMICS_CONFIG } from '../config/economicsConfig';
import type { AppView } from './Header';
import { FoldCompareSlider, UnfoldReveal } from './FlagshipMotion';
import { CountUp, StickyChapterNav } from '../design-system/components';
import { PageFaqAndCta } from '../design-system/PageStory';
import { useLiteMode } from '../context/LiteModeContext';

import heroPickupImg from '../assets/images/hero_scrap_pickup_1796301411820.jpg';
import paperBundlesImg from '../assets/images/scrap_paper_bundles_1796301406963.jpg';
import plasticBottlesImg from '../assets/images/scrap_plastic_bottles_1796301406098.jpg';
import metalsCopperImg from '../assets/images/scrap_metals_copper_1796301409076.jpg';
import digitalWeighingImg from '../assets/images/scrap_digital_weighing_1796301407217.jpg';
import collectionVanImg from '../assets/images/scrap_collection_van_1796301409617.jpg';

const SmartScale3DModal = lazy(() =>
  import('./SmartScale3DModal').then((m) => ({ default: m.SmartScale3DModal }))
);

interface MinimalistHomepageProps {
  currentCity: CityProfile;
  impactStats: ImpactStats;
  activeBooking: Booking | null;
  onNavigate: (view: AppView) => void;
  onQuickBookBundle?: (items: { [itemId: string]: number }) => void;
  onSelectCity: (cityId: string) => void;
  onOpenCityModal: () => void;
  onOpenVoiceAssistant: () => void;
  onOpenEwasteDiagnostic: () => void;
  onOpenDropBoxLocator: () => void;
}

const COLLECTED_CATEGORIES = [
  {
    id: 'paper',
    span: 'lg:col-span-7',
    title: 'Paper & Cardboard',
    subtitle: 'Daily newspapers, school notebooks & flattened courier cartons',
    rateHint: 'From ₹11.5 – ₹16.5 / kg',
    image: paperBundlesImg,
    alt: 'Sorted twine-tied bundles of newspapers, notebooks, and flattened cardboard boxes in morning light',
    action: 'rates' as AppView,
  },
  {
    id: 'plastic',
    span: 'lg:col-span-5',
    title: 'Plastics & PET Bottles',
    subtitle: 'Rinsed water bottles, milk pouches & household HDPE containers',
    rateHint: 'From ₹18 – ₹28 / kg',
    image: plasticBottlesImg,
    alt: 'Clean rinsed PET water bottles and household plastic containers sorted in a collection crate',
    action: 'rates' as AppView,
  },
  {
    id: 'metals',
    span: 'lg:col-span-5',
    title: 'Copper, Brass & Aluminium',
    subtitle: 'Cans, kitchen steel utensils, brass fittings & electrical wire',
    rateHint: 'Up to ₹520 / kg',
    image: metalsCopperImg,
    alt: 'Sorted household aluminium cans, stainless steel cookware, brass fittings, and copper coils',
    action: 'rates' as AppView,
  },
  {
    id: 'weighing',
    span: 'lg:col-span-7',
    title: 'Open Digital Doorstep Weighing',
    subtitle: 'Calibrated portable platform scale readings shown live on your phone',
    rateHint: 'Zero bag or moisture cuts',
    image: digitalWeighingImg,
    alt: 'Stainless steel digital weighing scale displaying 12.45 kg for a bundled newspaper stack on a porch',
    action: 'collector' as AppView,
  },
];

const APP_PREVIEW_TABS = [
  {
    id: 'book',
    tabLabel: '01. Book Pickup',
    title: 'Pick scrap categories and your weekly apartment slot in seconds',
    summary:
      'Add newspapers, cartons, metals, or appliances, see upfront convenience fee rules before confirming, and get a 4-digit doorstep verification PIN.',
    ctaLabel: 'Open Book Pickup',
    action: 'home' as AppView,
  },
  {
    id: 'rates',
    tabLabel: '02. Live Rates',
    title: 'Compare daily per-kg prices indexed to your local city mandi',
    summary:
      'Every household material has a fixed transparent range published daily, with free price alerts when copper, paper, or metal rates rise.',
    ctaLabel: 'Explore Live Rates',
    action: 'rates' as AppView,
  },
  {
    id: 'weighing',
    tabLabel: '03. Scale & Instant UPI',
    title: 'Verify weight batch-by-batch and receive cash straight to UPI',
    summary:
      'Each item batch is weighed on a digital Bluetooth scale with timestamped photo evidence and settled instantly to GPay, PhonePe, or Paytm.',
    ctaLabel: 'Track Collector & Scale',
    action: 'collector' as AppView,
  },
] as const;

export const MinimalistHomepage: React.FC<MinimalistHomepageProps> = ({
  currentCity,
  impactStats,
  activeBooking,
  onNavigate,
  onQuickBookBundle,
  onOpenCityModal,
}) => {
  const { isLiteMode } = useLiteMode();
  const prefersReduced = useReducedMotion();
  const staticMode = Boolean(isLiteMode || prefersReduced);

  const [is3DOpen, setIs3DOpen] = useState(false);
  const [selectedBundleId, setSelectedBundleId] = useState<'raddi' | 'kitchen' | 'ewaste'>('raddi');
  const [bundleWeightKg, setBundleWeightKg] = useState<number>(18);
  const [activePreviewId, setActivePreviewId] = useState<'book' | 'rates' | 'weighing'>('book');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [vanImgFailed, setVanImgFailed] = useState(false);

  const marqueeRef = useRef<HTMLElement>(null);
  const [isMarqueeInView, setIsMarqueeInView] = useState(true);

  useEffect(() => {
    const el = marqueeRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => setIsMarqueeInView(entry.isIntersecting),
      { threshold: 0.01 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const BUNDLE_PRESETS = {
    raddi: {
      label: 'Paper & Cartons',
      desc: 'Newspapers, notebooks & folded courier boxes',
      baseRate: 14.5,
      items: (kg: number) => ({
        'paper-newspaper': Math.max(1, Math.round(kg * 0.65)),
        'cardboard-carton': Math.max(1, Math.round(kg * 0.35)),
      }),
    },
    kitchen: {
      label: 'Plastics & Metals',
      desc: 'PET bottles, cans, iron & old aluminium utensils',
      baseRate: 32.0,
      items: (kg: number) => ({
        'plastic-pet': Math.max(1, Math.round(kg * 0.45)),
        'metal-iron': Math.max(1, Math.round(kg * 0.35)),
        'metal-aluminium': Math.max(1, Math.round(kg * 0.2)),
      }),
    },
    ewaste: {
      label: 'E-Waste & Copper',
      desc: 'Old laptops, copper cables & small appliances',
      baseRate: 165.0,
      items: (kg: number) => ({
        'ewaste-misc': Math.max(1, Math.round(kg * 0.7)),
        'metal-copper': Math.max(1, Math.round(kg * 0.3)),
      }),
    },
  };

  const activeBundle = BUNDLE_PRESETS[selectedBundleId];
  const estimatedBundleCash = Math.round(
    bundleWeightKg * activeBundle.baseRate * currentCity.baseIndex
  );

  const workflowSteps = [
    {
      num: '01',
      title: 'Pick your items & society slot',
      desc: 'Choose newspapers, plastics, metals, or electronics in under 30 seconds or scan a photo to preview value.',
      cta: 'Book Pickup',
      action: () => onNavigate('home'),
    },
    {
      num: '02',
      title: 'Clean doorstep arrival on schedule',
      desc: 'Follow your police-verified collector on the way to your gate and share a 4-digit confirmation PIN.',
      cta: 'Track Pickup',
      action: () => onNavigate('collector'),
    },
    {
      num: '03',
      title: 'Open digital weighing on screen',
      desc: 'Every bag is weighed in front of you on a certified Bluetooth scale with zero moisture or box cuts.',
      cta: 'See Digital Scale',
      action: () => onNavigate('collector'),
    },
    {
      num: '04',
      title: 'Instant UPI payout & receipt',
      desc: 'Money lands directly in GPay, PhonePe, or Paytm alongside an itemized digital receipt and Eco-Points.',
      cta: 'View Impact',
      action: () => onNavigate('impact'),
    },
  ];

  const marqueeRates = SCRAP_ITEMS.slice(0, 7).map((item: ScrapItem) => ({
    id: item.id,
    name: item.name.split(' (')[0],
    rate: Number((item.ratePerKg * currentCity.baseIndex).toFixed(1)),
  }));

  const currentPreviewTab =
    APP_PREVIEW_TABS.find((t) => t.id === activePreviewId) || APP_PREVIEW_TABS[0];

  return (
    <div className="w-full overflow-x-clip">
      {/* 1. SPLIT EDITORIAL HERO */}
      <section
        id="overview"
        className="bg-[#F7FAF8] dark:bg-[#0F1714] pt-24 pb-16 lg:pt-28 lg:pb-20 px-4 sm:px-6 lg:px-8 border-b border-[#E2E8E5] dark:border-[#263630]"
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Column: Value Proposition & Action */}
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
            <div className="space-y-6">
              <button
                type="button"
                onClick={onOpenCityModal}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#52635C] dark:text-[#94A39E] hover:text-[#1B4332] dark:hover:text-[#40916C] transition-colors cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-[#1B4332] dark:text-[#40916C] shrink-0" />
                <span>{currentCity.name}</span>
                <span aria-hidden="true">·</span>
                <span>{currentCity.activeCollectors} verified pickup vans</span>
                <span aria-hidden="true">·</span>
                <span className="underline underline-offset-4">Change city</span>
              </button>

              <h1
                className="font-display font-bold tracking-tight text-[#1E293B] dark:text-[#F1F5F3] leading-[1.06]"
                style={{ fontSize: 'clamp(2.3rem, 4.4vw, 3.85rem)', textWrap: 'balance' }}
              >
                Turn household scrap into instant UPI cash.
              </h1>

              <p className="text-base sm:text-lg text-[#52635C] dark:text-[#94A39E] max-w-xl leading-relaxed">
                Doorstep collection on your building’s scheduled day, live BIS-certified digital weighing at your door, and instant payout via GPay, PhonePe, or Paytm.
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  id="hero-primary-book-cta"
                  onClick={() => onNavigate(activeBooking ? 'collector' : 'home')}
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] dark:text-[#0F1714] font-semibold text-sm sm:text-base transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <span>{activeBooking ? 'Track active pickup' : 'Book a pickup'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('vision')}
                  className="min-h-[48px] px-5 py-3 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] text-[#1E293B] dark:text-[#F1F5F3] font-semibold text-sm sm:text-base transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                  <span>Estimate by photo</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('rates')}
                  className="min-h-[48px] px-4 py-3 text-sm sm:text-base font-semibold text-[#1B4332] dark:text-[#40916C] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Live Rates
                </button>
              </div>
            </div>

            {/* Quiet Unboxed Key Metrics (Real / Sample-Labelled Only) */}
            <div className="pt-6 border-t border-[#E2E8E5] dark:border-[#263630] grid grid-cols-3 gap-4 sm:gap-6">
              <div>
                <div className="font-data text-xl sm:text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3] tabular-nums">
                  <CountUp value={Math.round(impactStats.totalScrapRecycledKg)} suffix=" kg" startFromZero />
                </div>
                <p className="text-xs text-[#52635C] dark:text-[#94A39E] mt-1">
                  Sample account recycled
                </p>
              </div>
              <div>
                <div className="font-data text-xl sm:text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3] tabular-nums">
                  <CountUp value={SCRAP_ITEMS.length} suffix=" types" startFromZero />
                </div>
                <p className="text-xs text-[#52635C] dark:text-[#94A39E] mt-1">
                  Scrap rates updated daily
                </p>
              </div>
              <div>
                <div className="font-data text-xl sm:text-2xl font-bold text-[#1B4332] dark:text-[#40916C] tabular-nums">
                  ₹{ECONOMICS_CONFIG.minPickupValueInr}+
                </div>
                <p className="text-xs text-[#52635C] dark:text-[#94A39E] mt-1">
                  Free doorstep pickup
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Warm Editorial Photograph */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-3">
            <div className="relative flex-1 min-h-[280px] sm:min-h-[380px] lg:min-h-[440px] rounded-2xl overflow-hidden border border-[#E2E8E5] dark:border-[#263630] bg-[#EEF4F0] dark:bg-[#182420]">
              {!heroImgFailed && !isLiteMode ? (
                <img
                  src={heroPickupImg}
                  alt="Sorted newspapers, flattened cardboard boxes, and rinsed PET bottles packed neatly inside canvas totes in an apartment foyer"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full p-8 flex flex-col justify-end bg-gradient-to-br from-[#EEF4F0] to-[#DCE8E0] dark:from-[#182420] dark:to-[#121D19]">
                  <Scale className="w-10 h-10 text-[#1B4332] dark:text-[#40916C] mb-3" />
                  <p className="font-display text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                    Sorted, weighed &amp; settled at your door
                  </p>
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent"
              />
              <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6 flex items-end justify-between gap-4 text-white">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-white/85">
                    Doorstep Collection · Verified Digital Scale
                  </p>
                  <p className="font-display text-base sm:text-lg font-semibold leading-snug">
                    Clean paper, plastics, metals &amp; e-waste picked up without haggling
                  </p>
                </div>
                {!isLiteMode && (
                  <button
                    type="button"
                    onClick={() => setIs3DOpen(true)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/25 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <Box className="w-3.5 h-3.5 text-[#FBBF24]" />
                    <span>3D Scale</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sticky Chapter Nav */}
      <StickyChapterNav
        chapters={[
          { id: 'overview', label: 'Overview' },
          { id: 'materials', label: 'What we collect' },
          { id: 'compare', label: 'Cash estimator' },
          { id: 'how-it-works', label: 'How it works' },
          { id: 'faq', label: 'FAQ' },
        ]}
      />

      {/* 2. LIVE SCRAP RATE MARQUEE STRIP */}
      <section
        ref={marqueeRef}
        aria-label="Live scrap rates ticker"
        className="marquee-group w-full bg-white dark:bg-[#182420] border-b border-[#E2E8E5] dark:border-[#263630] py-3 overflow-hidden select-none"
      >
        <div
          className={`flex w-max ${
            staticMode ? 'flex-wrap justify-center w-full gap-y-1 px-4' : 'animate-marquee-loop'
          }`}
          style={{ animationPlayState: isMarqueeInView ? 'running' : 'paused' }}
        >
          {(staticMode ? [0] : [0, 1]).map((trackIdx) => (
            <div key={trackIdx} className="flex items-center gap-7 pr-7 shrink-0">
              <span className="font-data text-xs font-semibold uppercase tracking-wider text-[#1B4332] dark:text-[#40916C] whitespace-nowrap">
                {currentCity.name} Rates Today
              </span>
              {marqueeRates.map((item) => (
                <button
                  key={`${trackIdx}-${item.id}`}
                  type="button"
                  onClick={() => onNavigate('rates')}
                  className="flex items-center gap-2 text-xs text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{item.name}</span>
                  <span className="font-data font-bold text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                    ₹{item.rate}/kg
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* 3. WHAT WE COLLECT — ASYMMETRIC PHOTOGRAPHY BENTO */}
      <section
        id="materials"
        className="scroll-mt-24 py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-white dark:bg-[#182420]"
      >
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
                What We Collect
              </p>
              <h2
                className="font-display font-bold tracking-tight text-[#1E293B] dark:text-[#F1F5F3]"
                style={{ fontSize: 'clamp(1.8rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}
              >
                Sorted household recyclables weighed cleanly at your door.
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('rates')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3] inline-flex items-center gap-2 self-start md:self-auto whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>View all {SCRAP_ITEMS.length} material rates</span>
              <ArrowRight className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
            </button>
          </div>

          {/* 4-Photo Editorial Bento Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {COLLECTED_CATEGORIES.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.action)}
                className={`${card.span} group relative rounded-2xl overflow-hidden border border-[#E2E8E5] dark:border-[#263630] bg-[#EEF4F0] dark:bg-[#0F1714] aspect-4/3 lg:aspect-auto lg:h-[340px] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B4332]`}
              >
                <img
                  src={card.image}
                  alt={card.alt}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"
                />
                <div className="absolute bottom-0 left-0 right-0 p-6 flex items-end justify-between gap-4 text-white">
                  <div className="space-y-1.5 max-w-lg">
                    <div className="font-data text-xs font-semibold text-[#FBBF24]">
                      {card.rateHint}
                    </div>
                    <h3 className="font-display text-xl sm:text-2xl font-bold leading-snug">
                      {card.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                      {card.subtitle}
                    </p>
                  </div>
                  <span className="w-10 h-10 rounded-xl bg-white/15 group-hover:bg-[#F59E0B] group-hover:text-[#111827] border border-white/25 flex items-center justify-center shrink-0 transition-colors">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Clean Secondary Categories Strip (Zero Pill Spam) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <button
              type="button"
              onClick={() => onNavigate('rates')}
              className="p-6 rounded-2xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-[#EEF4F0] dark:bg-[#182420] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center shrink-0">
                  <Cpu className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                    E-Waste &amp; Old Appliances
                  </h3>
                  <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
                    Laptops, monitors, tangled chargers, microwaves &amp; CPCB-compliant recycling.
                  </p>
                </div>
              </div>
              <ArrowUpRight className="w-5 h-5 text-[#52635C] dark:text-[#94A39E] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('society')}
              className="p-6 rounded-2xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-[#EEF4F0] dark:bg-[#182420] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                    Apartment &amp; Society Drives
                  </h3>
                  <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
                    Coordinated weekend collection vans with shared ESG reports for RWA committees.
                  </p>
                </div>
              </div>
              <ArrowUpRight className="w-5 h-5 text-[#52635C] dark:text-[#94A39E] shrink-0" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. QUICK CASH ESTIMATOR & SIDE-BY-SIDE STANDARD COMPARISON */}
      <section
        id="compare"
        className="scroll-mt-24 py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#F7FAF8] dark:bg-[#0F1714] border-y border-[#E2E8E5] dark:border-[#263630]"
      >
        <div className="max-w-6xl mx-auto space-y-10">
          <UnfoldReveal>
            <div className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 sm:p-8 space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
                    Quick Payout Estimator · {currentCity.name}
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1E293B] dark:text-[#F1F5F3] mt-1">
                    See what your scrap bundle pays today
                  </h2>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] self-start md:self-auto">
                  {(['raddi', 'kitchen', 'ewaste'] as const).map((key) => {
                    const preset = BUNDLE_PRESETS[key];
                    const active = selectedBundleId === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedBundleId(key)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-white dark:bg-[#182420] text-[#1B4332] dark:text-[#40916C] shadow-xs'
                            : 'text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center pt-1">
                <div className="md:col-span-7 space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#52635C] dark:text-[#94A39E]">{activeBundle.desc}</span>
                    <span className="font-data font-bold text-[#1E293B] dark:text-[#F1F5F3] tabular-nums">
                      {bundleWeightKg} kg
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={60}
                    step={1}
                    value={bundleWeightKg}
                    aria-label="Estimated bundle weight in kilograms"
                    onChange={(e) => setBundleWeightKg(Number(e.target.value))}
                    style={{
                      background: `linear-gradient(to right, var(--brand-primary) 0%, var(--brand-primary) ${
                        ((bundleWeightKg - 5) / 55) * 100
                      }%, var(--border-subtle) ${((bundleWeightKg - 5) / 55) * 100}%, var(--border-subtle) 100%)`,
                    }}
                    className="rescrap-slider"
                  />
                  <div className="flex justify-between font-data text-[11px] text-[#52635C] dark:text-[#94A39E]">
                    <span>5 kg Light</span>
                    <span>30 kg Standard</span>
                    <span>60 kg Spring Cleanout</span>
                  </div>
                </div>

                <div className="md:col-span-5 flex items-center justify-between gap-4 p-5 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]">
                  <div>
                    <span className="text-xs text-[#52635C] dark:text-[#94A39E] block">
                      Estimated UPI Cash
                    </span>
                    <span className="font-display text-3xl font-bold text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                      ₹{estimatedBundleCash.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (onQuickBookBundle) {
                        onQuickBookBundle(activeBundle.items(bundleWeightKg));
                      } else {
                        onNavigate('home');
                      }
                    }}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] dark:text-[#0F1714] font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <span>Book Bundle</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </UnfoldReveal>

          <UnfoldReveal>
            <FoldCompareSlider
              leftLabel="Roadside Pickup"
              leftTitle="Manual scales & guesswork"
              leftPoints={[
                'Unverified handheld spring balances',
                'Arbitrary bag or moisture cuts',
                'Haggling over rates at the door',
                'No digital receipt or weight log',
              ]}
              rightLabel="ReScrap Standard"
              rightTitle="Digital accuracy & instant cash"
              rightPoints={[
                'BIS-calibrated Bluetooth platform scale',
                'Zero hidden moisture or carton cuts',
                'Instant GPay / PhonePe / Paytm payout',
                'Itemized receipt & Eco-Points credit',
              ]}
            />
          </UnfoldReveal>
        </div>
      </section>

      {/* 5. HOW IT WORKS — 4 EDITORIAL STEPS + ELECTRIC FLEET PHOTO */}
      <section
        id="how-it-works"
        className="scroll-mt-24 py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-white dark:bg-[#182420]"
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left: Clean Editorial Numbered Steps */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
                How It Works
              </p>
              <h2
                className="font-display font-bold tracking-tight text-[#1E293B] dark:text-[#F1F5F3]"
                style={{ fontSize: 'clamp(1.8rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}
              >
                Four clean steps from clutter to cash.
              </h2>
            </div>

            <div className="divide-y divide-[#E2E8E5] dark:divide-[#263630]">
              {workflowSteps.map((step) => (
                <div key={step.num} className="py-5 first:pt-2 last:pb-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-data text-xs font-semibold text-[#1B4332] dark:text-[#40916C]">
                      {step.num}. {step.title}
                    </span>
                    <button
                      type="button"
                      onClick={step.action}
                      className="text-xs font-semibold text-[#1B4332] dark:text-[#40916C] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{step.cta}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-sm text-[#52635C] dark:text-[#94A39E] leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Documentary EV Pickup Scene + Concrete Benchmarks */}
          <div className="lg:col-span-7 space-y-5">
            <div className="relative aspect-16/10 rounded-2xl overflow-hidden border border-[#E2E8E5] dark:border-[#263630] bg-[#EEF4F0] dark:bg-[#0F1714]">
              {!vanImgFailed && !isLiteMode ? (
                <img
                  src={collectionVanImg}
                  alt="Electric three-wheeler recycling collection van parked neatly outside an apartment gate in morning daylight"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setVanImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full p-8 flex flex-col justify-end bg-[#EEF4F0] dark:bg-[#0F1714]">
                  <Truck className="w-8 h-8 text-[#1B4332] dark:text-[#40916C] mb-2" />
                  <p className="font-display text-xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                    Scheduled electric collection vans
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]">
                <div className="font-data text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3] tabular-nums">
                  ±0.005 kg
                </div>
                <p className="text-xs text-[#52635C] dark:text-[#94A39E] mt-0.5">
                  Digital platform scale accuracy
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]">
                <div className="font-data text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3] tabular-nums">
                  0.0 kg
                </div>
                <p className="text-xs text-[#52635C] dark:text-[#94A39E] mt-0.5">
                  Hidden carton or moisture cuts
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]">
                <div className="font-data text-lg font-bold text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                  Instant UPI
                </div>
                <p className="text-xs text-[#52635C] dark:text-[#94A39E] mt-0.5">
                  Direct payout with UTR receipt
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. INSIDE THE APP — LIVE INTERACTIVE WORKFLOW PREVIEW */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#F7FAF8] dark:bg-[#0F1714] border-t border-[#E2E8E5] dark:border-[#263630]">
        <div className="max-w-6xl mx-auto space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
                Inside the App
              </p>
              <h2
                className="font-display font-bold tracking-tight text-[#1E293B] dark:text-[#F1F5F3]"
                style={{ fontSize: 'clamp(1.8rem, 3.2vw, 2.65rem)', textWrap: 'balance' }}
              >
                Built for calm, transparent doorstep pickups.
              </h2>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#EEF4F0] dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] self-start md:self-auto overflow-x-auto max-w-full">
              {APP_PREVIEW_TABS.map((tab) => {
                const active = activePreviewId === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActivePreviewId(tab.id)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#0F1714] text-[#1B4332] dark:text-[#40916C] shadow-xs'
                        : 'text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3]'
                    }`}
                  >
                    {tab.tabLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 sm:p-8">
            {/* Live Interactive UI Screen Preview Card */}
            <div className="lg:col-span-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activePreviewId}
                  initial={staticMode ? { opacity: 0 } : { opacity: 0, y: 10 }}
                  animate={staticMode ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  exit={staticMode ? { opacity: 0 } : { opacity: 0, y: -10 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="rounded-2xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] p-5 space-y-4"
                >
                  {activePreviewId === 'book' && (
                    <>
                      <div className="flex items-center justify-between border-b border-[#E2E8E5] dark:border-[#263630] pb-3">
                        <span className="text-xs font-semibold text-[#1B4332] dark:text-[#40916C]">
                          Step 1 of 3 · Select Household Scrap
                        </span>
                        <span className="font-data text-xs text-[#52635C] dark:text-[#94A39E]">
                          {currentCity.name}
                        </span>
                      </div>
                      <div className="space-y-2.5">
                        <div className="p-3 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] flex items-center justify-between text-xs">
                          <div>
                            <p className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                              Old Newspaper (Raddi)
                            </p>
                            <p className="font-data text-[#52635C] dark:text-[#94A39E]">
                              14 kg × ₹15.5/kg
                            </p>
                          </div>
                          <span className="font-data font-bold text-[#1E293B] dark:text-[#F1F5F3] tabular-nums">
                            ₹217
                          </span>
                        </div>
                        <div className="p-3 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] flex items-center justify-between text-xs">
                          <div>
                            <p className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                              Cardboard Boxes (Gatta)
                            </p>
                            <p className="font-data text-[#52635C] dark:text-[#94A39E]">
                              10 kg × ₹11.5/kg
                            </p>
                          </div>
                          <span className="font-data font-bold text-[#1E293B] dark:text-[#F1F5F3] tabular-nums">
                            ₹115
                          </span>
                        </div>
                        <div className="p-3 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] flex items-center justify-between text-xs">
                          <div>
                            <p className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                              Copper &amp; Brass Mix
                            </p>
                            <p className="font-data text-[#52635C] dark:text-[#94A39E]">
                              1 kg × ₹520/kg
                            </p>
                          </div>
                          <span className="font-data font-bold text-[#1E293B] dark:text-[#F1F5F3] tabular-nums">
                            ₹520
                          </span>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-[#E2E8E5] dark:border-[#263630] flex items-center justify-between text-xs">
                        <span className="text-[#52635C] dark:text-[#94A39E]">
                          Pickup Fee: Free (₹500+ order)
                        </span>
                        <span className="font-data font-bold text-base text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                          Est. ₹852
                        </span>
                      </div>
                    </>
                  )}

                  {activePreviewId === 'rates' && (
                    <>
                      <div className="flex items-center justify-between border-b border-[#E2E8E5] dark:border-[#263630] pb-3">
                        <span className="text-xs font-semibold text-[#1B4332] dark:text-[#40916C]">
                          Daily Household Rate Card
                        </span>
                        <span className="font-data text-xs text-[#52635C] dark:text-[#94A39E]">
                          {currentCity.name} Mandi Index
                        </span>
                      </div>
                      <div className="divide-y divide-[#E2E8E5] dark:divide-[#263630] text-xs">
                        {SCRAP_ITEMS.slice(0, 5).map((item) => (
                          <div
                            key={item.id}
                            className="py-2.5 flex items-center justify-between gap-2"
                          >
                            <span className="font-medium text-[#1E293B] dark:text-[#F1F5F3] truncate">
                              {item.name}
                            </span>
                            <span className="font-data font-bold text-[#1B4332] dark:text-[#40916C] shrink-0 tabular-nums">
                              ₹{(item.ratePerKg * currentCity.baseIndex).toFixed(1)}/{item.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {activePreviewId === 'weighing' && (
                    <>
                      <div className="flex items-center justify-between border-b border-[#E2E8E5] dark:border-[#263630] pb-3">
                        <span className="text-xs font-semibold text-[#1B4332] dark:text-[#40916C] flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" />
                          <span>Live Digital Scale Sync</span>
                        </span>
                        <span className="font-data text-xs text-[#16A34A] dark:text-[#4ADE80] font-semibold">
                          0.0 kg Deduction
                        </span>
                      </div>
                      <div className="p-4 rounded-xl bg-[#1B4332] dark:bg-[#14201C] text-white flex items-center justify-between">
                        <div>
                          <span className="text-[11px] text-white/75 block">
                            Verified Scale Weight
                          </span>
                          <span className="font-data text-2xl sm:text-3xl font-bold tabular-nums">
                            12.45 kg
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[11px] text-white/75 block">
                            Instant UPI Settlement
                          </span>
                          <span className="font-data text-xl font-bold text-[#FBBF24] tabular-nums">
                            ₹380.25
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80] shrink-0" />
                          <span className="font-medium text-[#1E293B] dark:text-[#F1F5F3]">
                            Photo Proof Attached
                          </span>
                        </div>
                        <div className="p-3 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] flex items-center gap-2">
                          <Zap className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24] shrink-0" />
                          <span className="font-medium text-[#1E293B] dark:text-[#F1F5F3]">
                            UTR Receipt Issued
                          </span>
                        </div>
                      </div>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Right: Description & Action */}
            <div className="lg:col-span-6 space-y-5">
              <span className="font-data text-xs font-semibold uppercase tracking-wider text-[#1B4332] dark:text-[#40916C] block">
                {currentPreviewTab.tabLabel}
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#1E293B] dark:text-[#F1F5F3] leading-snug">
                {currentPreviewTab.title}
              </h3>
              <p className="text-sm sm:text-base text-[#52635C] dark:text-[#94A39E] leading-relaxed">
                {currentPreviewTab.summary}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate(currentPreviewTab.action)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#52B788] text-white dark:text-[#0F1714] font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <span>{currentPreviewTab.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. FAQ & FINAL CALL TO ACTION */}
      <div className="bg-white dark:bg-[#182420] py-16 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-[#E2E8E5] dark:border-[#263630]">
        <div className="max-w-7xl mx-auto">
          <PageFaqAndCta
            faqId="faq"
            faqs={[
              {
                q: 'Is there any doorstep pickup fee?',
                a: `Doorstep pickup starts at ₹${ECONOMICS_CONFIG.hardMinBookingValueInr}. Orders of ₹${ECONOMICS_CONFIG.minPickupValueInr}+ have zero pickup fee; smaller orders between ₹${ECONOMICS_CONFIG.hardMinBookingValueInr} and ₹${ECONOMICS_CONFIG.minPickupValueInr - 1} carry a ₹${ECONOMICS_CONFIG.smallPickupFeeInr} convenience fee.`,
              },
              {
                q: 'How is my scrap weighed?',
                a: 'Every collector brings a calibrated digital Bluetooth scale. You see the exact weight on your phone and on the scale screen before payment.',
              },
              {
                q: 'How fast do I receive my money?',
                a: 'Right after weighing is confirmed, cash is transferred straight to your UPI app (GPay, PhonePe, Paytm, or BHIM) in seconds.',
              },
              {
                q: 'What does "mandi rate" mean?',
                a: 'A mandi is the city’s local wholesale recycling market. We index household prices to daily mandi rates so there is no guesswork or haggling.',
              },
            ]}
            cta={{
              kicker: 'Scheduled Doorstep Service',
              title: 'Ready to clear your home clutter for instant cash?',
              copy: 'Select your items in three quick steps and get your doorstep pickup PIN immediately.',
              buttonLabel: activeBooking ? 'Track active pickup' : 'Book a pickup',
              onAction: () => onNavigate(activeBooking ? 'collector' : 'home'),
            }}
          />
        </div>
      </div>

      {!isLiteMode && is3DOpen && (
        <Suspense fallback={null}>
          <SmartScale3DModal
            isOpen={is3DOpen}
            onClose={() => setIs3DOpen(false)}
            weightKg={bundleWeightKg}
            estimatedInr={estimatedBundleCash}
          />
        </Suspense>
      )}
    </div>
  );
};
