import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import { motion, useScroll, useTransform, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Box,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  ArrowUpRight,
} from 'lucide-react';
import {
  Booking,
  CityProfile,
  ImpactStats,
  ScrapItem,
} from '../types';
import { SCRAP_ITEMS } from '../data/mockData';
import type { AppView } from './Header';
import { FoldCompareSlider, UnfoldReveal } from './FlagshipMotion';
import { CountUp, StickyChapterNav } from '../design-system/components';
import { PageFaqAndCta } from '../design-system/PageStory';
import { useLiteMode } from '../context/LiteModeContext';

const SmartScale3DModal = lazy(() =>
  import('./SmartScale3DModal').then((m) => ({ default: m.SmartScale3DModal }))
);

import heroImg from '../assets/images/hero_minimalist_recycling_1795609177860.webp';
import evPickupImg from '../assets/images/ev_doorstep_pickup_1795609178764.webp';
import circularBalesImg from '../assets/images/circular_paper_bales_1795609179018.webp';
import residentPortraitImg from '../assets/images/resident_portrait_editorial_1795609177754.webp';
import smartScaleImg from '../assets/images/quantum_smart_scale_1793800931433.webp';
import smartHubImg from '../assets/images/smart_recycling_hub_1793800916492.webp';
import seedNotebooksImg from '../assets/images/restore_seed_notebooks_1795437433347.webp';
import solarLampImg from '../assets/images/restore_solar_lamp_1795437433283.webp';
import petSleeveImg from '../assets/images/restore_pet_sleeve_1795437434026.webp';
import zeroWasteKitImg from '../assets/images/restore_zerowaste_kit_1795437433634.webp';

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

const CITY_MAP_NODES: {
  id: string;
  city: string;
  phase: 'metro' | 'rwa';
  x: number;
  y: number;
  dx: number;
  dy: number;
  tag: string;
}[] = [
  { id: 'del', city: 'Delhi NCR', phase: 'metro', x: 158, y: 128, dx: 95, dy: -22, tag: '54 EV Pods' },
  { id: 'mum', city: 'Mumbai', phase: 'metro', x: 112, y: 274, dx: -72, dy: -16, tag: '62 EV Pods' },
  { id: 'hyd', city: 'Hyderabad', phase: 'rwa', x: 174, y: 294, dx: 92, dy: -14, tag: '36 EV Pods' },
  { id: 'pun', city: 'Pune', phase: 'rwa', x: 132, y: 292, dx: -75, dy: 28, tag: 'Zero-Waste RWA' },
  { id: 'blr', city: 'Bengaluru', phase: 'metro', x: 158, y: 368, dx: -78, dy: 14, tag: '48 EV Pods' },
  { id: 'chn', city: 'Chennai', phase: 'rwa', x: 192, y: 368, dx: 76, dy: 22, tag: '33 EV Pods' },
];

const CYLINDER_SHOWCASE = [
  {
    id: 'scale',
    title: 'Calibrated Digital Scale',
    subtitle: 'BIS Legal Metrology · ±2g precision',
    image: smartScaleImg,
    action: 'collector' as AppView,
  },
  {
    id: 'hub',
    title: 'Neighborhood Drop-Box',
    subtitle: 'Instant QR weight & UPI cash',
    image: smartHubImg,
    action: 'rates' as AppView,
  },
  {
    id: 'notebooks',
    title: 'Seed-Paper Notebooks',
    subtitle: 'Made from household paper',
    image: seedNotebooksImg,
    action: 'rewards' as AppView,
  },
  {
    id: 'lamp',
    title: 'Upcycled Solar Desk Lamp',
    subtitle: 'Recovered alloy & PET housing',
    image: solarLampImg,
    action: 'rewards' as AppView,
  },
  {
    id: 'sleeve',
    title: 'Recycled PET Laptop Sleeve',
    subtitle: '14 diverted bottles per sleeve',
    image: petSleeveImg,
    action: 'rewards' as AppView,
  },
  {
    id: 'kit',
    title: 'Zero-Waste Home Kit',
    subtitle: 'Redeemable with Eco-Points',
    image: zeroWasteKitImg,
    action: 'rewards' as AppView,
  },
];

const RESIDENT_TESTIMONIALS = [
  {
    id: 1,
    name: 'Ananya Deshmukh',
    role: 'Homeowner · HSR Layout, Bengaluru',
    quote:
      'I booked in thirty seconds, followed our collector on the clean route view, and got ₹460 in my UPI account before he left our gate.',
    image: residentPortraitImg,
  },
  {
    id: 2,
    name: 'Rameshwar Kulkarni',
    role: 'RWA Secretary · Green Glen Heights',
    quote:
      'Moving our society weekend drives to ReScrap removed every weighing dispute. Families get crisp digital receipts and instant payouts.',
    image: evPickupImg,
  },
  {
    id: 3,
    name: 'Meera Nair',
    role: 'Architect · Bandra West, Mumbai',
    quote:
      'Uploading a photo of our old cartons gave an exact price range right away. Hygienic, polite staff, and zero soggy-paper cuts.',
    image: circularBalesImg,
  },
  {
    id: 4,
    name: 'Vikramaditya Rao',
    role: 'Product Lead · Jubilee Hills, Hyderabad',
    quote:
      'Turning old monitors and copper wires into instant bank cash feels effortless. Even my parents love the calm, simple booking steps.',
    image: smartScaleImg,
  },
];

export const MinimalistHomepage: React.FC<MinimalistHomepageProps> = ({
  currentCity,
  impactStats,
  activeBooking,
  onNavigate,
  onQuickBookBundle,
  onSelectCity,
  onOpenCityModal,
  onOpenVoiceAssistant,
}) => {
  const { isLiteMode } = useLiteMode();
  const prefersReduced = useReducedMotion();
  const staticMode = Boolean(isLiteMode || prefersReduced);
  const [is3DOpen, setIs3DOpen] = useState(false);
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

  // Interactive Household Quick Estimate Bundle state
  const [selectedBundleId, setSelectedBundleId] = useState<'raddi' | 'kitchen' | 'ewaste'>('raddi');
  const [bundleWeightKg, setBundleWeightKg] = useState<number>(18);

  const BUNDLE_PRESETS = {
    raddi: {
      label: 'Monthly Paper & Boxes',
      desc: 'Newspapers, magazines & folded courier cartons',
      baseRate: 14.5,
      items: (kg: number) => ({
        'paper-newspaper': Math.max(1, Math.round(kg * 0.65)),
        'cardboard-carton': Math.max(1, Math.round(kg * 0.35)),
      }),
    },
    kitchen: {
      label: 'Bottles & Metal Utensils',
      desc: 'PET bottles, cans, iron & old aluminium',
      baseRate: 32.0,
      items: (kg: number) => ({
        'plastic-pet': Math.max(1, Math.round(kg * 0.45)),
        'metal-iron': Math.max(1, Math.round(kg * 0.35)),
        'metal-aluminium': Math.max(1, Math.round(kg * 0.2)),
      }),
    },
    ewaste: {
      label: 'Electronics & Copper Mix',
      desc: 'Old laptops, copper cables & small appliances',
      baseRate: 165.0,
      items: (kg: number) => ({
        'ewaste-misc': Math.max(1, Math.round(kg * 0.7)),
        'metal-copper': Math.max(1, Math.round(kg * 0.3)),
      }),
    },
  };

  const activeBundle = BUNDLE_PRESETS[selectedBundleId];
  const estimatedBundleCash = Math.round(bundleWeightKg * activeBundle.baseRate * currentCity.baseIndex);

  // Section 1: About Parallax (vertical-only inside clipped frame for grid stability)
  const aboutRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: aboutProgress } = useScroll({
    target: aboutRef,
    offset: ['start end', 'end start'],
  });
  const parallaxY = useTransform(aboutProgress, [0, 1], [18, -18]);
  const parallaxScale = useTransform(aboutProgress, [0, 0.5, 1], [1.04, 1, 1.03]);

  // Responsive matchMedia for Slot-Machine Drum row height
  const [isSmUp, setIsSmUp] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 640px)');
    const sync = () => setIsSmUp(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Section 2: Slot-Machine Drum Impact Counter
  const drumRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: drumProgress } = useScroll({
    target: drumRef,
    offset: ['start start', 'end end'],
  });
  const [drumIndex, setDrumIndex] = useState(0);

  useEffect(() => {
    return drumProgress.on('change', (v) => {
      const idx = Math.min(3, Math.max(0, Math.floor(v * 3.99)));
      setDrumIndex(idx);
    });
  }, [drumProgress]);

  const drumMetrics = [
    {
      step: '01',
      value: `${Math.round(impactStats.totalScrapRecycledKg)}+ kg`,
      label: 'Household Scrap Recycled',
    },
    {
      step: '02',
      value: `₹${impactStats.totalEarningsInr.toLocaleString('en-IN')}`,
      label: 'Instant Cash Settled',
    },
    {
      step: '03',
      value: '12 sec',
      label: 'Scale-to-UPI Payout',
    },
    {
      step: '04',
      value: `${currentCity.activeCollectors} vans`,
      label: `Clean EV Fleet in ${currentCity.name}`,
    },
  ];

  // Section 3: Rotating Orbital Dial + 4 Steps
  const orbitalRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: orbitalProgress } = useScroll({
    target: orbitalRef,
    offset: ['start start', 'end end'],
  });
  const dialRotate = useTransform(orbitalProgress, [0, 1], [0, 360]);
  const [activeBasket, setActiveBasket] = useState(0);

  useEffect(() => {
    return orbitalProgress.on('change', (v) => {
      const idx = Math.min(3, Math.max(0, Math.floor(v * 3.99)));
      setActiveBasket(idx);
    });
  }, [orbitalProgress]);

  const workflowSteps = [
    {
      num: '01',
      shortTitle: 'Book',
      title: 'Book in 3 taps or a photo',
      desc: 'Pick your scrap items and choose a 2-hour doorstep window. Or upload a photo to check value first.',
      cta: 'Book Pickup',
      action: () => onNavigate('home'),
    },
    {
      num: '02',
      shortTitle: 'Pickup',
      title: 'Pickup at your gate',
      desc: 'Track your verified collector arriving on time, and confirm with a simple 4-digit doorstep PIN.',
      cta: 'Track Pickup',
      action: () => onNavigate('collector'),
    },
    {
      num: '03',
      shortTitle: 'Weigh',
      title: 'Weigh on digital scale',
      desc: 'Watch every bag weighed openly on a Bluetooth digital scale with zero unfair deductions.',
      cta: 'See Smart Scale',
      action: () => onNavigate('collector'),
    },
    {
      num: '04',
      shortTitle: 'Get paid',
      title: 'Get paid via instant UPI',
      desc: 'Receive cash straight into GPay, PhonePe, or Paytm right away, plus Eco-Points for rewards.',
      cta: 'View Rewards',
      action: () => onNavigate('rewards'),
    },
  ];

  // Section 4: Sticky India Map Scroll Phases
  const mapRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: mapProgress } = useScroll({
    target: mapRef,
    offset: ['start start', 'end end'],
  });
  const [mapPhase, setMapPhase] = useState<'metro' | 'rwa'>('metro');

  useEffect(() => {
    return mapProgress.on('change', (v) => {
      setMapPhase(v >= 0.48 ? 'rwa' : 'metro');
    });
  }, [mapProgress]);

  // Section 5: Horizontal Gallery + Rolling Odometer
  const visionRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: visionProgress } = useScroll({
    target: visionRef,
    offset: ['start end', 'end start'],
  });
  const stripX = useTransform(visionProgress, [0, 1], ['0%', '-24%']);
  const [odometerRolled, setOdometerRolled] = useState(false);

  // Section 6: Spotlight Corner-Bracket Cards
  const [hoveredFeatureId, setHoveredFeatureId] = useState<string | null>(null);

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  };

  const capabilityCards = [
    {
      id: 'pickup',
      title: '3-Step Doorstep Booking',
      desc: 'Choose a convenient 2-hour window in under 30 seconds using saved home addresses.',
      cta: 'Schedule Pickup',
      onClick: () => onNavigate('home'),
    },
    {
      id: 'vision',
      title: 'AI Photo Estimator',
      desc: 'Upload or snap a photo of household scrap to preview weight and instant cash value.',
      cta: 'Estimate by Photo',
      onClick: () => onNavigate('vision'),
    },
    {
      id: 'rates',
      title: 'Live Transparent Rates',
      desc: 'Browse today’s verified rates across paper, plastics, metals, and e-waste with price alerts.',
      cta: 'View Rate Card',
      onClick: () => onNavigate('rates'),
    },
    {
      id: 'scale',
      title: 'Live Tracking & Smart Scale',
      desc: 'Verify your executive’s ID, watch live arrival, and see real-time digital scale weight.',
      cta: 'Track & Weigh',
      onClick: () => onNavigate('collector'),
    },
    {
      id: 'rewards',
      title: 'Eco-Rewards & ReStore',
      desc: 'Turn every ₹1 earned into Eco-Points redeemable for zero-waste home goods and vouchers.',
      cta: 'Open Rewards',
      onClick: () => onNavigate('rewards'),
    },
    {
      id: 'society',
      title: 'Apartment & RWA Drives',
      desc: 'Coordinate clean weekend recycling drives for your residential society with bonus payouts.',
      cta: 'View Society Hub',
      onClick: () => onNavigate('society'),
    },
  ];

  // Section 7: 3D Cylindrical Carousel (Kinetic Dampening, Viscous Friction & Critically Damped Snap Physics)
  const [cylAngle, setCylAngle] = useState(0);
  const [cylRadius, setCylRadius] = useState(310);
  const [isCylDragging, setIsCylDragging] = useState(false);
  const [isCylHovering, setIsCylHovering] = useState(false);
  const isDraggingCylRef = useRef(false);
  const isHoveringCylRef = useRef(false);
  const dragStartX = useRef(0);
  const dragStartAngle = useRef(0);
  const dragDistanceRef = useRef(0);
  const velocityRef = useRef(0); // angular velocity in deg/sec
  const currentAngleRef = useRef(0);
  const snapTargetRef = useRef<number | null>(null);
  const cylPhaseRef = useRef<'idle' | 'coasting'>('idle');
  const pointerSamplesRef = useRef<{ x: number; t: number }[]>([]);

  useEffect(() => {
    isHoveringCylRef.current = isCylHovering;
  }, [isCylHovering]);

  useEffect(() => {
    const updateRadius = () => {
      if (window.innerWidth < 480) setCylRadius(168);
      else if (window.innerWidth < 768) setCylRadius(235);
      else setCylRadius(315);
    };
    updateRadius();
    window.addEventListener('resize', updateRadius);
    return () => window.removeEventListener('resize', updateRadius);
  }, []);

  useEffect(() => {
    const handleWindowPointerMove = (e: PointerEvent) => {
      if (!isDraggingCylRef.current) return;
      const now = performance.now();
      const totalDelta = e.clientX - dragStartX.current;
      dragDistanceRef.current = Math.max(dragDistanceRef.current, Math.abs(totalDelta));

      const nextAngle = dragStartAngle.current + totalDelta * 0.42;
      currentAngleRef.current = nextAngle;
      setCylAngle(nextAngle);

      const samples = pointerSamplesRef.current;
      samples.push({ x: e.clientX, t: now });
      // Keep recent 100ms sliding window for clean, jitter-free release velocity
      while (samples.length > 2 && now - samples[0].t > 100) {
        samples.shift();
      }
    };

    const finishCylinderDrag = () => {
      if (!isDraggingCylRef.current) return;
      isDraggingCylRef.current = false;
      setIsCylDragging(false);

      const now = performance.now();
      const recent = pointerSamplesRef.current.filter((s) => now - s.t <= 115);
      if (recent.length >= 2) {
        const first = recent[0];
        const last = recent[recent.length - 1];
        const dtMs = last.t - first.t;
        if (dtMs >= 8) {
          const degDelta = (last.x - first.x) * 0.42;
          const degPerSec = (degDelta / dtMs) * 1000;
          // Cap max launch spin for natural physical weight
          velocityRef.current = Math.max(-520, Math.min(520, degPerSec));
        } else {
          velocityRef.current = 0;
        }
      } else {
        velocityRef.current = 0;
      }

      cylPhaseRef.current = Math.abs(velocityRef.current) > 1 ? 'coasting' : 'idle';
      pointerSamplesRef.current = [];
    };

    window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
    window.addEventListener('pointerup', finishCylinderDrag);
    window.addEventListener('pointercancel', finishCylinderDrag);
    window.addEventListener('blur', finishCylinderDrag);

    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', finishCylinderDrag);
      window.removeEventListener('pointercancel', finishCylinderDrag);
      window.removeEventListener('blur', finishCylinderDrag);
    };
  }, []);

  useEffect(() => {
    if (isLiteMode) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!isDraggingCylRef.current) {
        if (snapTargetRef.current !== null) {
          // Critically damped spring toward explicit card/arrow snap target
          const diff = snapTargetRef.current - currentAngleRef.current;
          const stiffness = 115;
          const damping = 21.5;
          const accel = diff * stiffness - velocityRef.current * damping;
          velocityRef.current += accel * dt;
          currentAngleRef.current += velocityRef.current * dt;

          if (Math.abs(diff) < 0.08 && Math.abs(velocityRef.current) < 0.6) {
            currentAngleRef.current = snapTargetRef.current;
            velocityRef.current = 0;
            snapTargetRef.current = null;
            cylPhaseRef.current = 'idle';
          }
          setCylAngle(currentAngleRef.current);
        } else if (cylPhaseRef.current === 'coasting') {
          let v = velocityRef.current;

          // 1. Quadratic aerodynamic dampening at high flick speeds
          const quadDrag = 0.0016 * v * v * dt;
          v -= Math.sign(v) * Math.min(Math.abs(v), quadDrag);

          // 2. Exponential viscous friction (firmer if hovering over a card)
          const baseFriction = isHoveringCylRef.current ? 4.2 : 2.65;
          // Extra gentle static friction near rest so deceleration finishes smoothly
          const lowSpeedExtra = Math.abs(v) < 22 ? 1.8 : 0;
          v *= Math.exp(-(baseFriction + lowSpeedExtra) * dt);

          if (Math.abs(v) <= 0.5) {
            v = 0;
            cylPhaseRef.current = 'idle';
          }

          velocityRef.current = v;
          currentAngleRef.current += v * dt;
          setCylAngle(currentAngleRef.current);
        } else {
          // Idle phase: smoothly ease into calm ambient drift when not hovering
          const targetDrift = isHoveringCylRef.current ? 0 : 6.8;
          let v = velocityRef.current;
          v += (targetDrift - v) * (1 - Math.exp(-2.0 * dt));
          if (isHoveringCylRef.current && Math.abs(v) < 0.05) {
            v = 0;
          }
          velocityRef.current = v;
          if (Math.abs(v) > 0.02) {
            currentAngleRef.current += v * dt;
            setCylAngle(currentAngleRef.current);
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isLiteMode]);

  const rotateCylinderByStep = (dir: -1 | 1) => {
    const stepDeg = 360 / CYLINDER_SHOWCASE.length;
    const base = snapTargetRef.current ?? currentAngleRef.current;
    snapTargetRef.current = Math.round(base / stepDeg) * stepDeg + dir * stepDeg;
  };

  // Section 8: 3D Fanned Testimonials
  const [activeTestimonial, setActiveTestimonial] = useState(0);

  useEffect(() => {
    if (staticMode) return;
    const timer = setInterval(() => {
      setActiveTestimonial((i) => (i + 1) % RESIDENT_TESTIMONIALS.length);
    }, 5200);
    return () => clearInterval(timer);
  }, [staticMode]);

  const marqueeRates = SCRAP_ITEMS.slice(0, 7).map((item: ScrapItem) => ({
    id: item.id,
    name: item.name.split(' (')[0],
    rate: Number((item.ratePerKg * currentCity.baseIndex).toFixed(1)),
  }));

  const currentStory = RESIDENT_TESTIMONIALS[activeTestimonial];

  return (
    <div className="w-full overflow-x-clip">
      {/* 1. HERO: 3 COUNT-UP STATS + ONE "BOOK A PICKUP" BUTTON */}
      <section
        id="overview"
        className="relative min-h-[84vh] flex flex-col justify-center items-center px-4 sm:px-6 lg:px-8 pt-24 pb-20 text-white bg-[#1B4332] dark:bg-[#0F1714]"
      >
        {!isLiteMode && (
          <img
            src={heroImg}
            alt="Sunlit modern Indian home entryway with neatly stacked paper and cartons ready for pickup"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#0F1714]/80 via-[#1B4332]/75 to-[#0F1714]/92"
        />

        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-8">
          <button
            type="button"
            onClick={onOpenCityModal}
            className="min-h-[44px] px-4 inline-flex items-center gap-2 text-sm font-medium text-white/90 hover:text-white transition-colors cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-[#95D5B2]" />
            <span>
              {currentCity.name} · {currentCity.activeCollectors} verified pickup vans nearby
            </span>
          </button>

          <h1
            className="font-display font-bold tracking-tight text-white leading-[1.06] text-4xl sm:text-6xl"
            style={{ textWrap: 'balance' }}
          >
            Turn household scrap into instant cash.
          </h1>

          <p className="text-base sm:text-lg text-white/85 max-w-2xl mx-auto leading-relaxed">
            Clean doorstep pickup on your building&apos;s scheduled day, live digital weighing, and instant UPI payout.
          </p>

          <div className="pt-2 flex justify-center">
            <button
              type="button"
              onClick={() => onNavigate(activeBooking ? 'collector' : 'home')}
              className="min-h-[48px] px-8 py-3.5 rounded-xl bg-white hover:bg-[#EEF4F0] text-[#1B4332] dark:bg-[#40916C] dark:hover:bg-[#52B788] dark:text-[#0F1714] font-semibold text-base transition-colors inline-flex items-center gap-2 cursor-pointer shadow-lg shadow-black/20"
            >
              <span>{activeBooking ? 'Track active pickup' : 'Book a pickup'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* 3 Count-Up Stats */}
          <div className="pt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto text-left">
            <div className="rounded-2xl bg-[#0F1714]/65 border border-white/15 p-6">
              <p className="text-sm font-medium text-white/80">Scrap Recycled</p>
              <div className="font-data text-3xl font-bold text-white mt-2 tabular-nums">
                <CountUp value={Math.round(impactStats.totalScrapRecycledKg + 42800)} suffix=" kg" startFromZero />
              </div>
            </div>
            <div className="rounded-2xl bg-[#0F1714]/65 border border-white/15 p-6">
              <p className="text-sm font-medium text-white/80">CO₂ Saved</p>
              <div className="font-data text-3xl font-bold text-white mt-2 tabular-nums">
                <CountUp value={Math.round(impactStats.co2FootprintSavedKg + 68400)} suffix=" kg" startFromZero />
              </div>
            </div>
            <div className="rounded-2xl bg-[#0F1714]/65 border border-white/15 p-6">
              <p className="text-sm font-medium text-white/80">Households Served</p>
              <div className="font-data text-3xl font-bold text-white mt-2 tabular-nums">
                <CountUp value={14820 + impactStats.completedPickupsCount} suffix="+" startFromZero />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. STICKY 4-STEP STORY (Book, Pickup, Weigh, Get paid) */}
      <section
        id="how-it-works"
        ref={orbitalRef}
        className={`scroll-mt-20 relative ${
          staticMode ? 'lg:h-auto lg:py-24' : 'lg:h-[175vh] lg:py-0'
        } bg-[#0F1714] text-white py-20 px-4 sm:px-6 lg:px-8`}
      >
        <div
          className={`max-w-5xl mx-auto ${
            staticMode ? '' : 'lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)]'
          } flex flex-col justify-center space-y-10`}
        >
          <div className="text-center space-y-3">
            <p className="text-sm font-semibold text-[#95D5B2]">
              Book · Pickup · Weigh · Get paid
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight">
              Four calm steps from clutter to cash
            </h2>
            <p className="text-base text-[#94A39E] max-w-xl mx-auto">
              Scroll to walk through each step, or tap any card to jump straight in.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {workflowSteps.map((step, idx) => {
              const isCurrent = activeBasket === idx;
              return (
                <motion.div
                  key={step.num}
                  onClick={() => setActiveBasket(idx)}
                  animate={
                    staticMode
                      ? { opacity: isCurrent ? 1 : 0.78 }
                      : {
                          opacity: isCurrent ? 1 : 0.52,
                          scale: isCurrent ? 1.02 : 0.98,
                        }
                  }
                  transition={{ duration: staticMode ? 0.15 : 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className={`p-6 rounded-2xl bg-[#182420] border cursor-pointer flex flex-col justify-between gap-4 ${
                    isCurrent ? 'border-[#40916C]' : 'border-[#263630]'
                  }`}
                >
                  <div className="space-y-3">
                    <span className="font-data text-sm font-semibold text-[#95D5B2]">
                      {step.num} · {step.shortTitle}
                    </span>
                    <h3 className="font-display text-lg font-bold text-[#F1F5F3]">
                      {step.title}
                    </h3>
                    <p className="text-sm text-[#94A39E] leading-relaxed">{step.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      step.action();
                    }}
                    className="min-h-[44px] text-sm font-semibold text-[#95D5B2] hover:underline inline-flex items-center gap-1.5 cursor-pointer self-start"
                  >
                    <span>{step.cta}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. LIVE RATES COMPARE WITH FOLDCOMPARESLIDER */}
      <section
        id="compare"
        className="scroll-mt-24 bg-[#F7FAF8] dark:bg-[#0F1714] py-20 sm:py-24 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-5xl mx-auto space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <p className="text-sm font-semibold text-[#1B4332] dark:text-[#40916C]">
                Live {currentCity.name} Rates
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#1E293B] dark:text-[#F1F5F3]">
                Fair prices, benchmarked daily.
              </h2>
              <p className="text-base text-[#52635C] dark:text-[#94A39E] leading-relaxed">
                Every rate tracks the city mandi (local wholesale recycling market), so you see the exact price per kilogram before we arrive.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('rates')}
              className="min-h-[44px] px-5 py-3 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] text-sm font-semibold text-[#1B4332] dark:text-[#40916C] inline-flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <span>See all city rates</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {marqueeRates.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 space-y-2"
              >
                <p className="text-sm text-[#52635C] dark:text-[#94A39E]">{item.name}</p>
                <p className="font-data text-2xl font-bold text-[#1B4332] dark:text-[#40916C] tabular-nums">
                  ₹{item.rate}/kg
                </p>
              </div>
            ))}
          </div>

          <FoldCompareSlider
            leftLabel="Local kabadiwala"
            leftTitle="Manual scales & guesswork"
            leftPoints={[
              'Unverified spring scales',
              'Unpredictable moisture cuts',
              'Haggling at your doorstep',
              'No receipt or weight log',
            ]}
            rightLabel="ReScrap Standard"
            rightTitle="Digital weighing & instant UPI"
            rightPoints={[
              'Calibrated Bluetooth scale',
              'Published mandi-linked rates',
              'Instant GPay, PhonePe, or Paytm',
              'Digital receipt for every kilo',
            ]}
          />
        </div>
      </section>

      {/* 4. IMPACT NUMBERS IN ONE ROW */}
      <section className="bg-white dark:bg-[#182420] border-y border-[#E2E8E5] dark:border-[#263630] py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#1B4332] dark:text-[#40916C]">
              Measured Household Impact
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
              Every kilogram weighed and traced to certified recyclers.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                label: 'Scrap recycled',
                value: `${(impactStats.totalScrapRecycledKg + 42800).toLocaleString('en-IN')} kg`,
              },
              {
                label: 'CO₂ prevented',
                value: `${(impactStats.co2FootprintSavedKg + 68400).toLocaleString('en-IN')} kg`,
              },
              {
                label: 'Households served',
                value: `${(14820 + impactStats.completedPickupsCount).toLocaleString('en-IN')}+`,
              },
              {
                label: 'Average UPI payout',
                value: '< 2 min',
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] p-6 space-y-2"
              >
                <p className="text-sm text-[#52635C] dark:text-[#94A39E]">{stat.label}</p>
                <p className="font-data text-2xl sm:text-3xl font-bold text-[#1B4332] dark:text-[#40916C] tabular-nums">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. ONE "SCAN YOUR SCRAP, GET A PRICE IN SECONDS" MOMENT LINKING TO AI SCAN */}
      <section className="bg-[#F7FAF8] dark:bg-[#0F1714] py-20 sm:py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <div className="rounded-3xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-4 max-w-2xl">
              <p className="text-sm font-semibold text-[#1B4332] dark:text-[#40916C]">
                Instant Photo Estimate
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#1E293B] dark:text-[#F1F5F3]">
                Scan your scrap, get a price in seconds.
              </h2>
              <p className="text-base text-[#52635C] dark:text-[#94A39E] leading-relaxed">
                Snap a quick photo of old cartons, appliances, wires, or newspapers. Our AI scanner identifies the material and estimates your payout right away.
              </p>
            </div>
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('vision')}
                className="min-h-[48px] px-7 py-3.5 rounded-xl bg-[#1B4332] hover:bg-[#143326] text-white dark:bg-[#40916C] dark:hover:bg-[#52B788] dark:text-[#0F1714] font-semibold text-base inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Camera className="w-5 h-5" />
                <span>Scan with AI</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Legacy extra homepage sections retained in source code per design requirement, not rendered */}
      {false && (<>
      {/* Sticky Chapter Nav */}
      <StickyChapterNav
        chapters={[
          { id: 'overview', label: 'Overview' },
          { id: 'compare', label: 'Estimate & Compare' },
          { id: 'how-it-works', label: 'How it works' },
          { id: 'cities', label: 'Cities & Proof' },
          { id: 'faq', label: 'FAQ' },
        ]}
      />

      {/* 2. SEAMLESS 2-TRACK INFINITE MARQUEE LIVE RATE TICKER */}
      <section
        ref={marqueeRef}
        aria-label="Live scrap rates ticker"
        className="marquee-group w-full bg-white dark:bg-[#182420] border-b border-[#E2E8E5] dark:border-[#263630] py-3 overflow-hidden select-none"
      >
        <div
          className={`flex w-max ${staticMode ? 'flex-wrap justify-center w-full gap-y-1 px-4' : 'animate-marquee-loop'}`}
          style={!staticMode && !isMarqueeInView ? { animationPlayState: 'paused' } : undefined}
        >
          {(staticMode ? [0] : [0, 1]).map((trackIdx) => (
            <div
              key={trackIdx}
              className={`flex items-center ${staticMode ? 'flex-wrap justify-center gap-x-6 gap-y-1' : 'gap-10 pr-10 shrink-0'}`}
            >
              {marqueeRates.map((item) => (
                <button
                  key={`${trackIdx}-${item.id}`}
                  type="button"
                  onClick={() => onNavigate('rates')}
                  className="min-h-[44px] inline-flex items-center gap-2.5 text-xs sm:text-sm text-[#1E293B] dark:text-[#F1F5F3] hover:text-[#1B4332] dark:hover:text-[#40916C] transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                >
                  <span className="font-medium">{item.name}</span>
                  <span className="font-data font-semibold text-[#D97706] dark:text-[#FBBF24]">
                    ₹{item.rate}/kg
                  </span>
                  <span className="text-[#E2E8E5] dark:text-[#263630] ml-2" aria-hidden="true">
                    ·
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* 3. SCROLL-LINKED PARALLAX STORY + FOLD COMPARISON */}
      <section
        id="compare"
        ref={aboutRef}
        className="scroll-mt-24 bg-[#F7FAF8] dark:bg-[#0F1714] py-20 sm:py-28 px-4 sm:px-6 lg:px-8 space-y-16"
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 space-y-6"
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
              Built For Families
            </p>
            <h2
              className="font-display font-bold text-[#1E293B] dark:text-[#F1F5F3] leading-tight"
              style={{ fontSize: 'clamp(1.85rem, 3.4vw, 3rem)', textWrap: 'balance' }}
            >
              Clean, courteous pickup without the haggling.
            </h2>
            <motion.div
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="h-0.5 w-20 bg-[#1B4332] dark:bg-[#40916C] origin-left"
            />
            <p className="text-base sm:text-lg text-[#52635C] dark:text-[#94A39E] leading-relaxed max-w-xl">
              Traditional scrap pickups leave homeowners guessing weights, negotiating at the door, and dealing with messy sorting. ReScrap sends uniformed, verified staff with digital Bluetooth scales and instant UPI cash payouts.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4 text-sm font-semibold">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] dark:text-[#0F1714] inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span>Schedule in 3 steps</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('vision')}
                className="min-h-[44px] px-3 text-[#1B4332] dark:text-[#40916C] hover:underline transition-colors cursor-pointer"
              >
                Estimate by photo
              </button>
            </div>
          </motion.div>

          <div className="lg:col-span-6 overflow-hidden rounded-2xl border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] shadow-sm aspect-16/10">
            {isLiteMode ? (
              <div className="w-full h-full p-8 bg-[#EEF4F0] dark:bg-[#14201C] flex flex-col justify-between">
                <span className="font-data text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
                  Lite mode · Zero-emission pickup
                </span>
                <div className="space-y-2">
                  <p className="font-display text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                    Calibrated doorstep weighing in {currentCity.name}
                  </p>
                  <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
                    Photos are hidden in Lite mode to save mobile data while keeping rates and instant UPI booking fast.
                  </p>
                </div>
              </div>
            ) : (
              <motion.div
                style={staticMode ? undefined : { y: parallaxY, scale: parallaxScale }}
                className="w-full h-full"
              >
                <img
                  src={evPickupImg}
                  alt="ReScrap electric pickup van arriving cleanly outside a residential apartment"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </motion.div>
            )}
          </div>
        </div>

        {/* Interactive Quick Household Cash Estimator */}
        <UnfoldReveal className="max-w-5xl mx-auto">
          <div className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 sm:p-7 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
                  Quick Payout Estimator · {currentCity.name}
                </p>
                <h3 className="font-display text-xl font-bold text-[#1E293B] dark:text-[#F1F5F3] mt-0.5">
                  See how much your household pile pays today
                </h3>
              </div>

              <div className="flex flex-wrap gap-2">
                {(['raddi', 'kitchen', 'ewaste'] as const).map((key) => {
                  const preset = BUNDLE_PRESETS[key];
                  const active = selectedBundleId === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedBundleId(key)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] border-[#1B4332] dark:border-[#40916C]'
                          : 'bg-[#F7FAF8] dark:bg-[#0F1714] text-[#52635C] dark:text-[#94A39E] border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332]'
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

              <div className="md:col-span-5 flex items-center justify-between gap-4 p-4 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]">
                <div>
                  <span className="text-xs text-[#52635C] dark:text-[#94A39E] block">
                    Estimated UPI Cash
                  </span>
                  <span className="font-display text-2xl sm:text-3xl font-bold text-[#D97706] dark:text-[#FBBF24] tabular-nums">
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
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] dark:text-[#0F1714] font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                >
                  <span>Book Bundle</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </UnfoldReveal>

        <UnfoldReveal className="max-w-5xl mx-auto">
          <FoldCompareSlider
            leftLabel="Traditional Pickup"
            leftTitle="Manual scales & guesswork"
            leftPoints={[
              'Unverified spring scales',
              'Subjective moisture deductions',
              'Waiting for loose cash change',
              'No receipt or tax trail',
            ]}
            rightLabel="ReScrap Standard"
            rightTitle="Digital accuracy & instant cash"
            rightPoints={[
              'BIS-calibrated Bluetooth scale',
              'Zero hidden moisture cuts',
              'Instant GPay / PhonePe / Paytm UPI',
              'Itemized digital memo & Eco-Points',
            ]}
          />
        </UnfoldReveal>
      </section>

      {/* 4. STICKY SLOT-MACHINE DRUM IMPACT COUNTER */}
      <section
        ref={drumRef}
        aria-label="Verified impact numbers"
        className={`relative ${
          staticMode ? 'h-auto py-16' : 'h-[180vh]'
        } bg-[#1B4332] dark:bg-[#182420] text-white border-y border-[#E2E8E5]/20 dark:border-[#263630]`}
      >
        <div
          className={`${
            staticMode
              ? 'py-6 space-y-10'
              : 'sticky top-0 h-screen flex flex-col justify-between py-20 sm:py-24'
          } px-4 sm:px-8 max-w-6xl mx-auto`}
        >
          <div className="text-center space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#FBBF24]">
              Transparent Proof
            </p>
            <h2
              className="font-display font-bold tracking-tight"
              style={{ fontSize: 'clamp(1.85rem, 3.6vw, 3.25rem)' }}
            >
              Every kilo accounted for.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-8 my-auto">
            <div className="md:col-span-3 flex flex-col items-center md:items-start">
              <span className="text-xs uppercase tracking-widest text-white/80 mb-2">Metric</span>
              <div className="h-9 overflow-hidden">
                <motion.div
                  animate={{ y: -drumIndex * 36 }}
                  transition={{ duration: staticMode ? 0.15 : 0.45, ease: [0.16, 1, 0.3, 1] }}
                >
                  {drumMetrics.map((m) => (
                    <div key={m.step} className="h-9 flex items-center font-data text-lg text-[#FBBF24]">
                      01 · {m.step}
                    </div>
                  ))}
                </motion.div>
              </div>
            </div>

            <div className="md:col-span-6 flex justify-center">
              <div className="w-full max-w-md h-36 sm:h-44 rounded-full bg-[#143326] dark:bg-[#0F1714] border border-white/15 overflow-hidden px-6">
                <motion.div
                  animate={{
                    y: -drumIndex * (isSmUp ? 176 : 144),
                  }}
                  transition={{ duration: staticMode ? 0.15 : 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col"
                >
                  {drumMetrics.map((m, i) => (
                    <div
                      key={m.step}
                      className={`h-36 sm:h-44 flex items-center justify-center font-display font-bold text-3xl sm:text-5xl tracking-tight tabular-nums ${
                        i === 1 ? 'text-[#FBBF24]' : 'text-white'
                      }`}
                    >
                      {m.value}
                    </div>
                  ))}
                </motion.div>
              </div>
            </div>

            <div className="md:col-span-3 flex flex-col items-center md:items-end text-center md:text-right">
              <div className="h-16 overflow-hidden">
                <motion.div
                  animate={{ y: -drumIndex * 64 }}
                  transition={{ duration: staticMode ? 0.15 : 0.45, ease: [0.16, 1, 0.3, 1] }}
                >
                  {drumMetrics.map((m) => (
                    <div
                      key={m.step}
                      className="h-16 flex items-center justify-center md:justify-end text-lg sm:text-xl font-medium text-white/95"
                    >
                      {m.label}
                    </div>
                  ))}
                </motion.div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-1">
            {drumMetrics.map((m, idx) => (
              <button
                key={m.step}
                type="button"
                aria-label={`View benchmark ${m.label}`}
                onClick={() => setDrumIndex(idx)}
                className="min-h-[44px] min-w-[36px] flex items-center justify-center cursor-pointer"
              >
                <span
                  className={`h-2 w-7 rounded-full transition-transform duration-200 origin-center ${
                    drumIndex === idx
                      ? 'scale-x-100 bg-[#FBBF24]'
                      : 'scale-x-[0.3] bg-white/35 hover:bg-white/65'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 5. STICKY ROTATING ORBITAL DIAL + 4-STEP SCROLL STORY (Book -> Pickup -> Weigh -> Get paid) */}
      <section
        id="how-it-works"
        ref={orbitalRef}
        className={`scroll-mt-20 relative ${
          staticMode ? 'lg:h-auto lg:py-20' : 'lg:h-[175vh] lg:py-0'
        } bg-[#0F1714] text-white py-20 px-4 sm:px-6 lg:px-8`}
      >
        <div
          className={`max-w-7xl mx-auto ${
            staticMode ? '' : 'lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)]'
          } flex flex-col justify-center`}
        >
          <div className="text-center mb-10 lg:mb-0 lg:absolute lg:top-6 lg:left-0 lg:right-0">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#FBBF24] mb-1">
              How It Works · Book · Pickup · Weigh · Get Paid
            </p>
            <h2
              className="font-display font-bold tracking-tight"
              style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.75rem)' }}
            >
              Four steps from clutter to cash
            </h2>
            <p className="text-sm sm:text-base text-[#94A39E] mt-2">
              Each step lights up as you scroll down the page.
            </p>
          </div>

          {/* Desktop Orbital Ring + 4 Corner Cards (Zero Overlap on 1024px+) */}
          <div className="hidden lg:flex relative h-[560px] max-w-6xl w-full mx-auto items-center justify-center mt-16">
            <div className="lg:col-span-5">
              <motion.svg
                width="270"
                height="270"
                viewBox="0 0 320 320"
                style={staticMode ? undefined : { rotate: dialRotate }}
                className="select-none"
                aria-hidden="true"
              >
                <circle
                  cx="160"
                  cy="160"
                  r="136"
                  fill="none"
                  stroke="rgba(64,145,108,0.45)"
                  strokeWidth="1.5"
                />
                <circle
                  cx="160"
                  cy="160"
                  r="106"
                  fill="none"
                  stroke="rgba(251,191,36,0.45)"
                  strokeWidth="1"
                  strokeDasharray="6 6"
                />
                <circle
                  cx="160"
                  cy="160"
                  r="72"
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="1"
                />
                <line x1="160" y1="24" x2="160" y2="54" stroke="#FBBF24" strokeWidth="2.5" />
                <line x1="296" y1="160" x2="266" y2="160" stroke="#40916C" strokeWidth="2" />
                <line x1="160" y1="296" x2="160" y2="266" stroke="#40916C" strokeWidth="2" />
                <line x1="24" y1="160" x2="54" y2="160" stroke="#40916C" strokeWidth="2" />
              </motion.svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="font-data text-xs text-[#FBBF24]">
                  {workflowSteps[activeBasket].shortTitle.toUpperCase()}
                </span>
                <span className="font-display text-3xl font-bold tabular-nums">
                  {workflowSteps[activeBasket].num}
                </span>
              </div>
            </div>

            {workflowSteps.map((step, idx) => {
              const positions = [
                'top-2 left-0',
                'top-2 right-0',
                'bottom-2 left-0',
                'bottom-2 right-0',
              ];
              const isCurrent = activeBasket === idx;
              return (
                <motion.div
                  key={step.num}
                  onClick={() => setActiveBasket(idx)}
                  animate={
                    staticMode
                      ? { opacity: isCurrent ? 1 : 0.72 }
                      : {
                          opacity: isCurrent ? 1 : 0.45,
                          scale: isCurrent ? 1.02 : 0.98,
                        }
                  }
                  transition={{ duration: staticMode ? 0.15 : 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className={`absolute ${positions[idx]} w-72 xl:w-80 p-5 rounded-2xl bg-[#182420] border cursor-pointer ${
                    isCurrent ? 'border-[#40916C] shadow-lg shadow-[#40916C]/15' : 'border-[#263630]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-data text-xs text-[#FBBF24]">
                      {step.num} · {step.shortTitle}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        step.action();
                      }}
                      className="min-h-[44px] px-2 text-xs font-medium text-[#40916C] hover:text-[#FBBF24] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{step.cta}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <h3 className="font-display text-base xl:text-lg font-bold text-[#F1F5F3] mb-1">
                    {step.title}
                  </h3>
                  <p className="text-xs xl:text-sm text-[#94A39E] leading-relaxed">{step.desc}</p>
                </motion.div>
              );
            })}
          </div>

          {/* Mobile Scroll-Revealed Stacked Steps */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:hidden">
            {workflowSteps.map((step, idx) => (
              <motion.div
                key={step.num}
                initial={staticMode ? { opacity: 0 } : { opacity: 0, y: 14 }}
                whileInView={staticMode ? { opacity: 1 } : { opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: staticMode ? 0.15 : 0.4, delay: staticMode ? 0 : idx * 0.06 }}
                className="p-5 rounded-2xl bg-[#182420] border border-[#263630] space-y-2"
              >
                <span className="font-data text-xs text-[#FBBF24]">
                  {step.num} · {step.shortTitle}
                </span>
                <h3 className="font-display text-lg font-bold text-[#F1F5F3]">{step.title}</h3>
                <p className="text-sm text-[#94A39E] leading-relaxed">{step.desc}</p>
                <button
                  type="button"
                  onClick={step.action}
                  className="min-h-[44px] pt-1 text-xs font-semibold text-[#FBBF24] inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{step.cta}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. STICKY INDIA FOOTPRINT WITH SCROLL-PHASED VECTOR CALLOUTS */}
      <section
        id="cities"
        ref={mapRef}
        className={`scroll-mt-20 relative ${
          staticMode ? 'h-auto py-16' : 'h-[165vh]'
        } bg-[#F7FAF8] dark:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3]`}
      >
        <div
          className={`${
            staticMode ? '' : 'sticky top-16 h-[calc(100vh-4rem)]'
          } max-w-6xl mx-auto px-4 sm:px-8 flex flex-col justify-center`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
                Cities We Serve
              </p>
              <div className="h-16 overflow-hidden">
                <motion.div
                  animate={{ y: mapPhase === 'rwa' ? -64 : 0 }}
                  transition={{ duration: staticMode ? 0.15 : 0.45, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h2 className="h-16 flex items-center font-display text-3xl sm:text-4xl font-bold">
                    Metro EV Hubs
                  </h2>
                  <h2 className="h-16 flex items-center font-display text-3xl sm:text-4xl font-bold">
                    Apartment Communities
                  </h2>
                </motion.div>
              </div>
              <p className="text-base text-[#52635C] dark:text-[#94A39E] leading-relaxed">
                Tap any city to update live scrap rates, local drop-box addresses, and verified collectors in your neighborhood.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                {CITY_MAP_NODES.filter((n) => n.id !== 'pun').map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => onSelectCity(node.id)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      currentCity.id === node.id
                        ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] border-[#1B4332] dark:border-[#40916C]'
                        : 'bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C]'
                    }`}
                  >
                    {node.city}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 flex justify-center">
              <div className="relative w-full max-w-[420px] aspect-[4/5] bg-white dark:bg-[#182420] rounded-3xl border border-[#E2E8E5] dark:border-[#263630] p-4 flex items-center justify-center">
                <svg
                  viewBox="0 0 360 440"
                  className="w-full h-full overflow-visible"
                  role="img"
                  aria-label="Cities served by ReScrap across India"
                >
                  <path
                    d="M158 34 L182 48 L196 76 L218 102 L248 118 L286 122 L316 142 L292 168 L266 172 L248 196 L236 232 L212 272 L198 320 L182 372 L162 414 L144 378 L128 328 L108 268 L94 218 L66 184 L82 152 L114 134 L126 98 L142 64 Z"
                    className="fill-[#EEF4F0] dark:fill-[#0F1714] stroke-[#C7D5CE] dark:stroke-[#263630]"
                    strokeWidth="1.5"
                  />

                  {CITY_MAP_NODES.map((node, i) => {
                    const isActivePhase = node.phase === mapPhase;
                    const isSelectedCity = currentCity.id === node.id;
                    const active = isActivePhase || isSelectedCity;
                    const x2 = node.x + node.dx;
                    const y2 = node.y + node.dy;

                    return (
                      <g
                        key={node.id}
                        className="cursor-pointer"
                        onClick={() => {
                          if (node.id !== 'pun') onSelectCity(node.id);
                        }}
                      >
                        <motion.line
                          x1={node.x}
                          y1={node.y}
                          x2={x2}
                          y2={y2}
                          stroke={isSelectedCity ? '#F59E0B' : '#40916C'}
                          strokeWidth={isSelectedCity ? 2 : 1.25}
                          initial={staticMode ? false : { pathLength: 0, opacity: 0 }}
                          animate={{
                            pathLength: active ? 1 : 0.25,
                            opacity: active ? 1 : 0.3,
                          }}
                          transition={{
                            duration: staticMode ? 0.1 : 0.45,
                            delay: staticMode ? 0 : i * 0.05,
                          }}
                        />
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={isSelectedCity ? 6 : 4}
                          fill={isSelectedCity ? '#F59E0B' : '#1B4332'}
                        />
                        <motion.g
                          initial={staticMode ? false : { opacity: 0, scale: 0.9 }}
                          animate={
                            staticMode
                              ? { opacity: active ? 1 : 0.45 }
                              : {
                                  opacity: active ? 1 : 0.4,
                                  scale: active ? 1 : 0.92,
                                }
                          }
                          transition={{ duration: staticMode ? 0.1 : 0.3 }}
                        >
                          <rect
                            x={node.dx < 0 ? x2 - 96 : x2}
                            y={y2 - 18}
                            width="96"
                            height="36"
                            rx="8"
                            fill={isSelectedCity ? '#1B4332' : '#1E293B'}
                          />
                          <text
                            x={node.dx < 0 ? x2 - 48 : x2 + 48}
                            y={y2 - 2}
                            textAnchor="middle"
                            fill="#FFFFFF"
                            fontSize="10"
                            fontWeight="600"
                          >
                            {node.city}
                          </text>
                          <text
                            x={node.dx < 0 ? x2 - 48 : x2 + 48}
                            y={y2 + 11}
                            textAnchor="middle"
                            fill="#FBBF24"
                            fontSize="8.5"
                          >
                            {node.tag}
                          </text>
                        </motion.g>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. HORIZONTAL GALLERY STRIP + ROLLING ODOMETER */}
      <section ref={visionRef} className="bg-[#1B4332] dark:bg-[#182420] text-white py-24 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#FBBF24]">
              Clean Recycling Process
            </p>
            <h2
              className="font-display font-bold"
              style={{ fontSize: 'clamp(1.85rem, 3.4vw, 3rem)' }}
            >
              From your home to certified mills.
            </h2>
          </div>

          <motion.div
            onViewportEnter={() => setOdometerRolled(true)}
            viewport={{ once: true, amount: 0.5 }}
            className="flex items-baseline gap-1 shrink-0"
          >
            <div className="h-16 overflow-hidden font-display font-bold text-6xl tabular-nums">
              <motion.div
                animate={{ y: odometerRolled ? -9 * 64 : 0 }}
                transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
              >
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <div key={n} className="h-16 leading-[64px]">
                    {n}
                  </div>
                ))}
              </motion.div>
            </div>
            <div className="h-16 overflow-hidden font-display font-bold text-6xl tabular-nums">
              <motion.div
                animate={{ y: odometerRolled ? -19 * 64 : 0 }}
                transition={{ duration: 1.7, ease: [0.16, 1, 0.3, 1] }}
              >
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n, idx) => (
                  <div key={idx} className="h-16 leading-[64px]">
                    {n}
                  </div>
                ))}
              </motion.div>
            </div>
            <span className="font-display font-bold text-5xl text-[#FBBF24]">%</span>
            <span className="ml-2 text-xs text-white/75 max-w-[115px] leading-tight">
              Scale accuracy &amp; landfill diversion
            </span>
          </motion.div>
        </div>

        {isLiteMode ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { caption: '01 · Neat Household Bundling', detail: 'Separate dry paper, cartons, plastics, and e-waste.' },
              { caption: '02 · Clean Electric Pickup Fleet', detail: 'On-time EV vans in 2-hour doorstep windows.' },
              { caption: '03 · Digital Bluetooth Scale', detail: 'Live ±2 g readings shown on your phone.' },
              { caption: '04 · Verified Paper & Fiber Mills', detail: '100% traceable recycling into new paper.' },
              { caption: '05 · 24/7 Smart Drop-Box Network', detail: 'Drop items anytime for extra UPI bonus.' },
            ].map((slide) => (
              <div
                key={slide.caption}
                className="rounded-2xl bg-[#143326] dark:bg-[#0F1714] border border-white/15 p-5 space-y-2"
              >
                <div className="text-sm font-semibold text-[#FBBF24]">{slide.caption}</div>
                <p className="text-xs text-white/80 leading-relaxed">{slide.detail}</p>
              </div>
            ))}
          </div>
        ) : (
          <motion.div
            style={staticMode ? undefined : { x: stripX }}
            className="flex gap-6 px-4 sm:px-8 w-max"
          >
            {[
              { img: heroImg, caption: '01 · Neat Household Bundling' },
              { img: evPickupImg, caption: '02 · Clean Electric Pickup Fleet' },
              { img: smartScaleImg, caption: '03 · Digital Bluetooth Scale' },
              { img: circularBalesImg, caption: '04 · Verified Paper & Fiber Mills' },
              { img: smartHubImg, caption: '05 · 24/7 Smart Drop-Box Network' },
            ].map((slide) => (
              <div
                key={slide.caption}
                className="w-72 sm:w-96 rounded-2xl overflow-hidden bg-[#143326] dark:bg-[#0F1714] border border-white/10 shrink-0"
              >
                <div className="aspect-4/3 overflow-hidden">
                  <img
                    src={slide.img}
                    alt={slide.caption}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="px-4 py-3 text-sm font-medium text-white/90">{slide.caption}</div>
              </div>
            ))}
          </motion.div>
        )}
      </section>

      {/* 8. SPOTLIGHT & EXPANDING CORNER-BRACKET ACTION CARDS */}
      <section className="bg-[#0F1714] text-white py-24 px-4 sm:px-6 lg:px-8 border-t border-[#263630]">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#FBBF24]">
              Every Feature Included
            </p>
            <h2
              className="font-display font-bold"
              style={{ fontSize: 'clamp(1.85rem, 3.4vw, 3rem)' }}
            >
              Built to feel effortless.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {capabilityCards.map((card) => {
              const hovered = !staticMode && hoveredFeatureId === card.id;
              return (
                <motion.div
                  key={card.id}
                  onMouseEnter={() => !staticMode && setHoveredFeatureId(card.id)}
                  onMouseLeave={() => setHoveredFeatureId(null)}
                  onMouseMove={(e) => {
                    if (!staticMode) handleCardMouseMove(e);
                  }}
                  whileHover={staticMode ? undefined : { y: -8 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  onClick={card.onClick}
                  className="relative rounded-2xl bg-[#182420] border border-[#263630] p-7 overflow-hidden cursor-pointer flex flex-col justify-between min-h-[225px]"
                >
                  {!staticMode && (
                    <>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                        style={{
                          opacity: hovered ? 1 : 0,
                          background:
                            'radial-gradient(420px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(64,145,108,0.18), transparent 45%)',
                        }}
                      />

                      <motion.div
                        aria-hidden="true"
                        animate={hovered ? { opacity: 1, scale: 1 } : { opacity: 0.22, scale: 0.85 }}
                        transition={{ duration: 0.25 }}
                        className="absolute top-3 left-3 w-6 h-6 border-l-2 border-t-2 border-[#40916C] rounded-tl-md origin-top-left pointer-events-none"
                      />
                      <motion.div
                        aria-hidden="true"
                        animate={hovered ? { opacity: 1, scale: 1 } : { opacity: 0.22, scale: 0.85 }}
                        transition={{ duration: 0.25 }}
                        className="absolute bottom-3 right-3 w-6 h-6 border-r-2 border-b-2 border-[#FBBF24] rounded-br-md origin-bottom-right pointer-events-none"
                      />
                    </>
                  )}

                  <div className="relative z-10 space-y-3">
                    <div
                      className={`h-1 w-16 origin-left rounded-full transition-transform duration-300 ${
                        hovered ? 'scale-x-100 bg-[#FBBF24]' : 'scale-x-[0.625] bg-white/25'
                      }`}
                    />
                    <h3 className="font-display text-xl font-bold text-[#F1F5F3]">{card.title}</h3>
                    <p className="text-sm text-[#94A39E] leading-relaxed">{card.desc}</p>
                  </div>

                  <div className="relative z-10 pt-5 flex items-center gap-1.5 text-sm font-semibold text-[#FBBF24]">
                    <span>{card.cta}</span>
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </motion.div>
              );
            })}
          </div>

          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={() => onNavigate('tools')}
              className="min-h-[44px] px-6 py-3 rounded-xl bg-[#182420] hover:bg-[#20302A] border border-[#263630] text-[#F1F5F3] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span>Open More Tools (AI Scanner, Voice Helper, Drop-Boxes &amp; Alerts)</span>
              <ArrowRight className="w-4 h-4 text-[#FBBF24]" />
            </button>
          </div>
        </div>
      </section>

      {/* 9. INTERACTIVE 3D CYLINDRICAL CAROUSEL (Simplified fast cards in Lite mode) */}
      <section className="bg-[#F7FAF8] dark:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3] py-24 overflow-hidden select-none">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-3 mb-10">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
            Smart Weighing &amp; Upcycled Goods
          </p>
          <h2
            className="font-display font-bold"
            style={{ fontSize: 'clamp(1.85rem, 3.4vw, 3rem)' }}
          >
            Designed for circular homes.
          </h2>
          <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
            {isLiteMode
              ? 'Tap any card below to explore smart weighing and eco-friendly goods.'
              : 'Drag horizontally, swipe, or use arrow keys to spin. Click the front card to open it.'}
          </p>
        </div>

        {isLiteMode ? (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {CYLINDER_SHOWCASE.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.action)}
                className="min-h-[112px] p-5 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] text-left flex flex-col justify-between gap-2 transition-colors cursor-pointer"
              >
                <div>
                  <h3 className="font-display font-bold text-base text-[#1E293B] dark:text-[#F1F5F3]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#52635C] dark:text-[#94A39E] mt-1">{item.subtitle}</p>
                </div>
                <span className="text-xs font-semibold text-[#1B4332] dark:text-[#40916C] inline-flex items-center gap-1">
                  Open <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <div
              role="region"
              aria-roledescription="carousel"
              aria-label="Smart weighing and upcycled goods showcase"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  rotateCylinderByStep(1);
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  rotateCylinderByStep(-1);
                }
              }}
              style={{ perspective: '2000px' }}
              onMouseEnter={() => setIsCylHovering(true)}
              onMouseLeave={() => setIsCylHovering(false)}
              onDragStart={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                e.preventDefault();
                snapTargetRef.current = null;
                isDraggingCylRef.current = true;
                setIsCylDragging(true);
                dragStartX.current = e.clientX;
                dragStartAngle.current = currentAngleRef.current;
                dragDistanceRef.current = 0;
                velocityRef.current = 0;
                pointerSamplesRef.current = [{ x: e.clientX, t: performance.now() }];
              }}
              className={`relative w-full h-[350px] sm:h-[410px] flex items-center justify-center touch-pan-y select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1B4332] dark:focus-visible:outline-[#40916C] ${
                isCylDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <div
                style={{
                  transformStyle: 'preserve-3d',
                  transform: `rotateY(${cylAngle}deg)`,
                  transition: 'none',
                }}
                className="relative w-full h-full"
              >
                {CYLINDER_SHOWCASE.map((item, idx) => {
                  const stepDeg = 360 / CYLINDER_SHOWCASE.length;
                  const itemDeg = idx * stepDeg;
                  const normalized = Math.abs((((cylAngle + itemDeg + 180) % 360) + 360) % 360 - 180);
                  const isFront = normalized < 32;
                  const isNear = normalized < 75;

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (dragDistanceRef.current > 8) return;
                        if (isFront) {
                          onNavigate(item.action);
                        } else {
                          velocityRef.current = 0;
                          const turns = Math.round((currentAngleRef.current + itemDeg) / 360);
                          snapTargetRef.current = turns * 360 - itemDeg;
                        }
                      }}
                      style={{
                        transform: `translate(-50%, -50%) rotateY(${itemDeg}deg) translateZ(${cylRadius}px) scale(${
                          isFront ? 1.12 : isNear ? 0.98 : 0.84
                        })`,
                        backfaceVisibility: 'hidden',
                        opacity: isNear ? 1 : 0.45,
                        zIndex: isFront ? 20 : isNear ? 10 : 1,
                        transition: isCylDragging
                          ? 'none'
                          : 'opacity 0.3s ease, box-shadow 0.3s ease, transform 0.35s ease',
                      }}
                      className="absolute left-1/2 top-1/2 w-48 sm:w-60 h-68 sm:h-76 rounded-2xl overflow-hidden bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] shadow-xl cursor-pointer"
                    >
                      <img
                        src={item.image}
                        alt={item.title}
                        loading="lazy"
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover pointer-events-none"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0F1714]/90 via-[#0F1714]/30 to-transparent" />
                      <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
                        <h3 className="font-display font-bold text-base leading-snug">{item.title}</h3>
                        <p className="text-xs text-white/80 mt-1">{item.subtitle}</p>
                      </div>
                      {isFront && !staticMode && (
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 pointer-events-none opacity-25 animate-shine-sweep"
                          style={{
                            background:
                              'linear-gradient(120deg, transparent 30%, rgba(255,255,255,0.65) 50%, transparent 70%)',
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Accessible Cylinder Navigation Controls */}
            <div className="max-w-md mx-auto mt-6 px-4 flex items-center justify-center gap-3">
              <button
                type="button"
                aria-label="Rotate showcase left"
                onClick={() => rotateCylinderByStep(1)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] text-[#1E293B] dark:text-[#F1F5F3] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1">
                {CYLINDER_SHOWCASE.map((item, idx) => {
                  const stepDeg = 360 / CYLINDER_SHOWCASE.length;
                  const itemDeg = idx * stepDeg;
                  const normalized = Math.abs((((cylAngle + itemDeg + 180) % 360) + 360) % 360 - 180);
                  const active = normalized < 32;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-label={`Focus ${item.title}`}
                      onClick={() => {
                        velocityRef.current = 0;
                        const turns = Math.round((currentAngleRef.current + itemDeg) / 360);
                        snapTargetRef.current = turns * 360 - itemDeg;
                      }}
                      className="min-h-[44px] min-w-[28px] flex items-center justify-center cursor-pointer"
                    >
                      <span
                        className={`h-2 w-7 rounded-full transition-transform duration-200 origin-center ${
                          active
                            ? 'scale-x-100 bg-[#1B4332] dark:bg-[#40916C]'
                            : 'scale-x-[0.3] bg-[#C7D5CE] dark:bg-[#263630]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                aria-label="Rotate showcase right"
                onClick={() => rotateCylinderByStep(-1)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] text-[#1E293B] dark:text-[#F1F5F3] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </section>

      {/* 10. 3D FANNED PORTRAIT STACK + ANIMATED QUOTE SWITCHER */}
      <section className="bg-white dark:bg-[#182420] border-t border-[#E2E8E5] dark:border-[#263630] py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
              Household Stories
            </p>
            <h2
              className="font-display font-bold text-[#1E293B] dark:text-[#F1F5F3]"
              style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.75rem)' }}
            >
              Trusted by everyday families &amp; apartments
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 flex justify-center">
              {isLiteMode ? (
                <div className="w-full max-w-sm rounded-2xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] p-6 space-y-3">
                  <span className="font-data text-xs font-semibold uppercase tracking-wider text-[#1B4332] dark:text-[#40916C]">
                    Story {activeTestimonial + 1} of {RESIDENT_TESTIMONIALS.length}
                  </span>
                  <div className="font-display text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                    {currentStory.name}
                  </div>
                  <p className="text-sm text-[#52635C] dark:text-[#94A39E]">{currentStory.role}</p>
                </div>
              ) : (
                <div className="relative w-64 h-72 sm:w-80 sm:h-88" style={{ perspective: '1200px' }}>
                  {RESIDENT_TESTIMONIALS.map((t, idx) => {
                    const isCurrent = idx === activeTestimonial;
                    const offset =
                      (idx - activeTestimonial + RESIDENT_TESTIMONIALS.length) %
                      RESIDENT_TESTIMONIALS.length;
                    return (
                      <motion.div
                        key={t.id}
                        animate={
                          staticMode
                            ? {
                                opacity: isCurrent ? 1 : 0,
                                zIndex: isCurrent ? 10 : 0,
                              }
                            : {
                                scale: isCurrent ? 1 : 0.88 - offset * 0.04,
                                opacity: isCurrent ? 1 : Math.max(0.35, 0.75 - offset * 0.16),
                                x: isCurrent ? 0 : -offset * 18,
                                y: isCurrent ? 0 : offset * 10,
                                rotateY: isCurrent ? 0 : -12,
                                zIndex: RESIDENT_TESTIMONIALS.length - offset,
                              }
                        }
                        transition={{ duration: staticMode ? 0.15 : 0.55, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute inset-0 rounded-2xl overflow-hidden border border-[#E2E8E5] dark:border-[#263630] bg-[#EEF4F0] dark:bg-[#0F1714] shadow-lg"
                      >
                        <img
                          src={t.image}
                          alt={t.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 space-y-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentStory.id}
                  initial={staticMode ? { opacity: 0 } : { opacity: 0, y: 16 }}
                  animate={staticMode ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  exit={staticMode ? { opacity: 0 } : { opacity: 0, y: -16 }}
                  transition={{ duration: staticMode ? 0.15 : 0.35, ease: 'easeInOut' }}
                  className="space-y-5"
                >
                  <p className="font-display text-xl sm:text-2xl text-[#1E293B] dark:text-[#F1F5F3] leading-relaxed">
                    “{currentStory.quote}”
                  </p>
                  <div className="pt-4 border-t border-[#E2E8E5] dark:border-[#263630]">
                    <div className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                      {currentStory.name}
                    </div>
                    <div className="text-sm text-[#52635C] dark:text-[#94A39E]">
                      {currentStory.role}
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  aria-label="Previous testimonial"
                  onClick={() =>
                    setActiveTestimonial(
                      (i) => (i - 1 + RESIDENT_TESTIMONIALS.length) % RESIDENT_TESTIMONIALS.length
                    )
                  }
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E2E8E5] dark:border-[#263630] hover:bg-[#F7FAF8] dark:hover:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next testimonial"
                  onClick={() =>
                    setActiveTestimonial((i) => (i + 1) % RESIDENT_TESTIMONIALS.length)
                  }
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E2E8E5] dark:border-[#263630] hover:bg-[#F7FAF8] dark:hover:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      </>)}

      {/* 6. FAQ & FINAL CALL TO ACTION */}
      <div className="bg-[#F7FAF8] dark:bg-[#0F1714] py-16 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-[#E2E8E5] dark:border-[#263630]">
        <div className="max-w-5xl mx-auto">
          <PageFaqAndCta
            faqId="faq"
            faqs={[
              {
                q: 'Is there any doorstep pickup fee?',
                a: 'Orders meeting the ₹250 minimum (or Priority Pass members) have zero pickup fee. For smaller orders, you can wait until you have more or pay a small ₹25 fee.',
              },
              {
                q: 'How is my scrap weighed?',
                a: 'Every collector brings a calibrated digital Bluetooth scale. You see the exact weight on your phone and on the scale screen before payment.',
              },
              {
                q: 'How fast do I receive my money?',
                a: 'Right after weighing is signed off, cash is transferred straight to your UPI app (GPay, PhonePe, Paytm, or BHIM) in seconds.',
              },
              {
                q: 'What does "mandi rate" mean?',
                a: 'A mandi is the city’s local wholesale recycling market. We link household prices to daily mandi rates so there is no guesswork or haggling.',
              },
            ]}
            cta={{
              kicker: 'Scheduled Doorstep Service',
              title: 'Ready to turn household clutter into instant cash?',
              copy: 'Pick your items in three simple steps and get your pickup PIN right away.',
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
