import React, { useState } from 'react';
import {
  ScanLine,
  Truck,
  Scale,
  Zap,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Leaf,
  Layers,
  ChevronRight,
  Activity,
  Cpu,
} from 'lucide-react';
import { soundFx } from '../services/soundFx';

import recyclingHubImg from '../assets/images/scrap_collection_van_1796301409617.jpg';
import smartScaleImg from '../assets/images/scrap_digital_weighing_1796301407217.jpg';

interface StepDetail {
  id: string;
  stepNumber: string;
  title: string;
  subtitle: string;
  icon: React.ElementType;
  badge: string;
  image?: string;
  description: string;
  features: string[];
  metrics: { label: string; value: string; color: string }[];
  accentGradient: string;
}

const CYCLE_STEPS: StepDetail[] = [
  {
    id: 'ai-vision',
    stepNumber: '01',
    title: 'AI Scrap Vision Identification',
    subtitle: 'Instant scrap item grading & live market benchmarking',
    icon: ScanLine,
    badge: 'Gemini Multimodal AI',
    description:
      'Snap a photo or select your domestic scrap. Our computer vision neural network classifies mixed plastics, cardboard, and brass/copper in milliseconds, benchmarking real-time city Mandi rates without haggle.',
    features: [
      'Sub-second image categorization (98.4% accuracy)',
      'Live benchmarked rates mapped to your local city index',
      'Automated batch weight estimation and EV pod sizing',
    ],
    metrics: [
      { label: 'AI Detection Speed', value: '0.42s', color: 'text-emerald-400' },
      { label: 'Item Categories', value: '42+ Types', color: 'text-cyan-400' },
      { label: 'Price Guarantee', value: '100% Fixed', color: 'text-amber-400' },
    ],
    accentGradient: 'from-emerald-500/20 to-teal-950/40 border-emerald-500/40',
  },
  {
    id: 'ev-dispatch',
    stepNumber: '02',
    title: 'Autonomous Clean EV Pod Dispatch',
    subtitle: 'Zero tailpipe emissions & police-verified doorstep executive',
    icon: Truck,
    badge: '100% Electric Fleet',
    image: recyclingHubImg,
    description:
      'A dedicated electric collection pod arrives at your doorstep or apartment society gate at your selected 2-hour slot. Every executive wears a certified uniform, carries digital police verification, and auto-generates MyGate security passes.',
    features: [
      'Zero-emission urban electric three-wheelers and pods',
      'Aadhaar & Police-cleared collection partners',
      '1-tap society gate pass (MyGate, ADDA, NoBrokerHood)',
    ],
    metrics: [
      { label: 'Avg Arrival ETA', value: '7 Mins', color: 'text-emerald-400' },
      { label: 'Carbon Avoided', value: '1.4 kg / Run', color: 'text-teal-400' },
      { label: 'Verification', value: '100% Police ID', color: 'text-cyan-400' },
    ],
    accentGradient: 'from-teal-500/20 to-slate-900/40 border-teal-500/40',
  },
  {
    id: 'quantum-weighing',
    stepNumber: '03',
    title: 'Bluetooth Electronic Weighing',
    subtitle: 'Zero analog tampering, zero gatta cut, certified to 5 grams',
    icon: Scale,
    badge: 'BIS Metrology Grade III',
    image: smartScaleImg,
    description:
      'The executive pairs the portable digital scale via encrypted Bluetooth directly to your phone screen. You watch the weight register in real-time with photo timestamp proof. No tilted analog needles or deduction scams.',
    features: [
      'Government Weights & Measures calibrated load cells',
      'Encrypted live BLE telemetry directly into user app',
      'Zero deduction (no arbitrary 1-2kg bag or moisture cuts)',
    ],
    metrics: [
      { label: 'Precision Rating', value: '±0.005 kg', color: 'text-emerald-400' },
      { label: 'Deductions Taken', value: '0.00 kg', color: 'text-emerald-400' },
      { label: 'Sync Latency', value: '45 ms', color: 'text-cyan-400' },
    ],
    accentGradient: 'from-cyan-500/20 to-emerald-950/40 border-cyan-500/40',
  },
  {
    id: 'instant-upi',
    stepNumber: '04',
    title: 'Instant Sub-3-Second UPI Settlement',
    subtitle: 'Direct NPCI payout to GPay, PhonePe, Paytm with official receipt',
    icon: Zap,
    badge: 'NPCI Direct Payout',
    description:
      'As soon as the last scrap batch is confirmed, money is transferred directly to your bank account via UPI. You receive an official digital tax-compliant recycling receipt and automated ESG carbon offset certificate.',
    features: [
      'Instant bank credit with real NPCI UTR reference number',
      'Earn ReScrap Green Points redeemable on partner brands',
      'Downloadable ESG impact passbook for housing societies',
    ],
    metrics: [
      { label: 'Payout Latency', value: '< 2.4s', color: 'text-emerald-400' },
      { label: 'Success Rate', value: '99.98%', color: 'text-teal-400' },
      { label: 'Paperless Receipt', value: 'Instant PDF', color: 'text-amber-400' },
    ],
    accentGradient: 'from-amber-500/20 to-emerald-950/40 border-amber-500/40',
  },
];

interface InteractiveVisualCycleProps {
  onBookNow?: () => void;
  onOpenVision?: () => void;
}

export const InteractiveVisualCycle: React.FC<InteractiveVisualCycleProps> = ({
  onBookNow,
  onOpenVision,
}) => {
  const [activeStepId, setActiveStepId] = useState<string>('ai-vision');
  const activeStep = CYCLE_STEPS.find((s) => s.id === activeStepId) || CYCLE_STEPS[0];

  const handleSelectStep = (id: string) => {
    soundFx.playClick();
    setActiveStepId(id);
  };

  return (
    <div className="rounded-3xl bg-slate-950 border border-emerald-500/30 p-6 sm:p-8 space-y-8 relative overflow-hidden shadow-2xl">
      {/* Background ambient lighting */}
      <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-10 right-10 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 relative z-10 border-b border-slate-800 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-bold uppercase tracking-wider mb-2">
            <Activity className="h-3.5 w-3.5 text-emerald-400" />
            <span>Interactive Operational Matrix</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            How ReScrap High-Tech Recycling Operates
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
            Explore the 4-stage transparent circular pipeline from your doorstep scrap basket to recycled raw materials.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              soundFx.playHologramChime();
              if (onOpenVision) onOpenVision();
            }}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-emerald-500/50 text-slate-200 hover:text-white text-xs font-bold transition-all cursor-pointer"
          >
            <ScanLine className="h-3.5 w-3.5 text-emerald-400" />
            <span>Try AI Scanner</span>
          </button>
          {onBookNow && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onBookNow();
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-black transition-all cursor-pointer shadow-md shadow-emerald-500/25"
            >
              <span>Book Pickup</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Interactive Step Navigator Pills */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 relative z-10">
        {CYCLE_STEPS.map((step) => {
          const Icon = step.icon;
          const isActive = step.id === activeStepId;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => handleSelectStep(step.id)}
              className={`text-left p-4 rounded-2xl border transition-all duration-200 cursor-pointer relative overflow-hidden group ${
                isActive
                  ? 'bg-slate-900 border-emerald-400/80 shadow-lg shadow-emerald-500/20'
                  : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900/80'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span
                  className={`text-xs font-mono font-black ${
                    isActive ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  STEP {step.stepNumber}
                </span>
                <div
                  className={`p-2 rounded-xl ${
                    isActive
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/30'
                      : 'bg-slate-800 text-slate-400 group-hover:text-emerald-400'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>

              <h4 className="text-sm font-bold text-white leading-snug line-clamp-1">{step.title}</h4>
              <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">{step.subtitle}</p>

              {isActive && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-400" />
              )}
            </button>
          );
        })}
      </div>

      {/* Active Step Detailed Showcase Canvas */}
      <div
        className={`rounded-3xl border bg-slate-900/80 backdrop-blur-md p-6 sm:p-8 relative z-10 transition-all duration-300 ${activeStep.accentGradient}`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left: Visual Asset / Illustration Frame */}
          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-emerald-500/30 group">
            {activeStep.image ? (
              <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
                <img
                  src={activeStep.image}
                  alt={activeStep.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white">
                  <span className="font-mono bg-slate-900/90 border border-emerald-500/40 px-2.5 py-1 rounded-lg">
                    {activeStep.badge}
                  </span>
                  <span className="font-mono text-emerald-400 font-bold">RE.SCRAP ARCHITECTURE</span>
                </div>
              </div>
            ) : (
              /* Custom Interactive Holographic Schematic for AI Vision */
              <div className="relative aspect-video w-full bg-radial from-emerald-950/80 via-slate-950 to-slate-950 p-6 flex flex-col justify-between">
                <div className="flex items-center justify-between border-b border-emerald-500/30 pb-3">
                  <span className="text-xs font-mono font-bold text-emerald-400 flex items-center gap-1.5">
                    <Cpu className="h-4 w-4" />
                    <span>GEMINI MULTIMODAL NEURAL CLASSIFIER</span>
                  </span>
                  <span className="text-[10px] font-mono text-cyan-400 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-500/30">
                    LATENCY 0.42s
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 my-4">
                  <div className="bg-slate-900/90 border border-emerald-500/30 p-3 rounded-xl text-center">
                    <span className="text-[10px] text-slate-400 block font-mono">OBJECT ID</span>
                    <span className="text-xs font-bold text-white mt-1 block">Copper Stator</span>
                    <span className="text-[10px] font-mono text-emerald-400">99.2% Conf</span>
                  </div>
                  <div className="bg-slate-900/90 border border-emerald-500/30 p-3 rounded-xl text-center">
                    <span className="text-[10px] text-slate-400 block font-mono">ALLOY SPEC</span>
                    <span className="text-xs font-bold text-amber-300 mt-1 block">Electrolytic Cu</span>
                    <span className="text-[10px] font-mono text-slate-400">ASTM B49</span>
                  </div>
                  <div className="bg-slate-900/90 border border-emerald-500/30 p-3 rounded-xl text-center">
                    <span className="text-[10px] text-slate-400 block font-mono">BENCHMARK</span>
                    <span className="text-xs font-bold text-emerald-400 mt-1 block">₹520 / kg</span>
                    <span className="text-[10px] font-mono text-emerald-300">+3.5% Surge</span>
                  </div>
                </div>

                <div className="text-[11px] text-slate-300 flex items-center justify-between border-t border-slate-800 pt-3">
                  <span>Tamper-proof encrypted verification hash</span>
                  <span className="font-mono text-emerald-400">#RE-VISION-2026</span>
                </div>
              </div>
            )}
          </div>

          {/* Right: Detailed Narrative & Real Telemetry Metrics */}
          <div className="lg:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/90 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
              <Sparkles className="h-3 w-3" />
              <span>{activeStep.badge}</span>
            </div>

            <h3 className="text-xl sm:text-2xl font-black text-white">{activeStep.title}</h3>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {activeStep.description}
            </p>

            {/* Bullet Highlights */}
            <div className="space-y-2 py-1">
              {activeStep.features.map((feat, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-200">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>

            {/* 3 Metric Cards */}
            <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-800/80">
              {activeStep.metrics.map((m, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-mono truncate">{m.label}</span>
                  <span className={`text-sm sm:text-base font-black font-mono mt-0.5 block ${m.color}`}>
                    {m.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
