import React, { Suspense, lazy, useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ShieldCheck,
  QrCode,
  CheckCircle,
  Truck,
  Scale,
  Bluetooth,
  RefreshCw,
  Trash2,
  Lock,
  ArrowRight,
  AlertTriangle,
  MapPin,
  FileCheck,
  CheckSquare,
  Key,
  Activity,
  Volume2,
  VolumeX,
  Camera,
  Navigation,
  ChevronDown,
  Box,
} from 'lucide-react';
import {
  CollectorProfile,
  Booking,
  WeighedBatch,
  CityProfile,
  BleTelemetryPacket,
  PortalRole,
  PickupQueueStop,
  DisputeShieldSignature,
  BatchedSocietyRoute,
} from '../types';
import {
  ECONOMICS_CONFIG,
  calculatePartnerPay,
  PartnerPayModel,
} from '../config/economicsConfig';
import { SCRAP_ITEMS, PRIMARY_COLLECTOR } from '../data/mockData';
import { VerifiedCollectorCard } from './VerifiedCollectorCard';
import { BatchCameraCaptureModal } from './BatchCameraCaptureModal';
import { BatchPhotoLightboxModal } from './BatchPhotoLightboxModal';
import { DisputeShieldSignPanel } from './DisputeShieldSignPanel';
import { CountUp, StickyChapterNav } from '../design-system/components';
import { PageHero, StoryChapter, PageFaqAndCta } from '../design-system/PageStory';
import { MOTION_CONFIG } from '../design-system/tokens';
import { useLiteMode } from '../context/LiteModeContext';
import {
  UnfoldReveal,
  AnimatedCounter,
  SpotlightSpecCard,
  FoldSpecTabs,
} from './FlagshipMotion';

const SmartScale3DModal = lazy(() =>
  import('./SmartScale3DModal').then((m) => ({ default: m.SmartScale3DModal }))
);
const LiveTrackingMap = lazy(() =>
  import('./LiveTrackingMap').then((m) => ({ default: m.LiveTrackingMap }))
);

interface CollectorStatusWeighingProps {
  collector: CollectorProfile;
  cityProfile?: CityProfile;
  booking: Booking | null;
  weighedBatches: WeighedBatch[];
  onAddBatch: (batch: WeighedBatch) => void;
  onRemoveBatch: (batchId: string) => void;
  onClearBatches: () => void;
  onOpenUpiModal: () => void;
  onOpenIdCard: () => void;
  onVerifyBooking?: () => void;
  portalRole?: PortalRole;
  onSwitchRole?: (role: PortalRole) => void;
  onUpdateBookingStatus?: (status: Booking['status']) => void;
  routeQueue?: PickupQueueStop[];
  activeStopIndex?: number;
  onSelectRouteStop?: (index: number) => void;
  onCompleteAndAdvanceStop?: () => void;
  disputeShield?: DisputeShieldSignature;
  onUpdateDisputeShield?: (shield: DisputeShieldSignature) => void;
  partnerPayModel?: PartnerPayModel;
  onChangePartnerPayModel?: (model: PartnerPayModel) => void;
  routeQueueSource?: 'firestore_all' | 'firestore_own' | 'demo';
  isDemoRouteData?: boolean;
}

const COLLECTOR_CHAPTERS = [
  { id: 'overview', label: 'Overview' },
  { id: 'live-timeline', label: 'Live timeline' },
  { id: 'digital-scale', label: 'Digital scale' },
  { id: 'weighing-slip', label: 'Weighing slip' },
  { id: 'faq', label: 'FAQ' },
];

const COLLECTOR_FAQS = [
  {
    q: 'Why do I need a 4-digit OTP at my door?',
    a: 'Your OTP unlocks weighing only when you are present, so no batch can ever be recorded without your approval.',
  },
  {
    q: 'How do I check the digital scale accuracy?',
    a: 'Tap Tare / Zero before placing items on the scale. Every kilogram streams live over Bluetooth with photo proof.',
  },
  {
    q: 'What happens after I sign the weighing slip?',
    a: 'Your instant UPI payout button unlocks right away so money reaches your bank before our van leaves.',
  },
];

export const CollectorStatusWeighing: React.FC<CollectorStatusWeighingProps> = ({
  collector,
  cityProfile,
  booking,
  weighedBatches,
  onAddBatch,
  onRemoveBatch,
  onClearBatches,
  onOpenUpiModal,
  onOpenIdCard,
  onVerifyBooking,
  portalRole = 'resident',
  onSwitchRole,
  onUpdateBookingStatus,
  routeQueue = [],
  activeStopIndex = 0,
  onSelectRouteStop,
  onCompleteAndAdvanceStop,
  disputeShield,
  onUpdateDisputeShield,
  partnerPayModel: controlledPartnerPayModel,
  onChangePartnerPayModel,
  routeQueueSource = 'demo',
  isDemoRouteData = false,
}) => {
  const { isLiteMode } = useLiteMode();
  const prefersReduced = useReducedMotion();
  const staticMode = Boolean(isLiteMode || prefersReduced);

  const [is3DOpen, setIs3DOpen] = useState(false);
  const [allowLiteMap, setAllowLiteMap] = useState(false);

  const [localShield, setLocalShield] = useState<DisputeShieldSignature>({
    disputeStatus: 'pending_sign',
  });
  const activeShield = disputeShield || localShield;
  const handleShieldChange = (next: DisputeShieldSignature) => {
    setLocalShield(next);
    if (onUpdateDisputeShield) onUpdateDisputeShield(next);
  };

  const [isBluetoothConnected] = useState(true);
  const [scaleBattery] = useState(94);
  const [liveScaleWeight, setLiveScaleWeight] = useState<number>(0.0);
  const [isStable, setIsStable] = useState(true);
  const [selectedScrapItemId, setSelectedScrapItemId] = useState<string>('paper-newspaper');
  const [isWeighingAnimation, setIsWeighingAnimation] = useState(false);
  const [isTareActive, setIsTareActive] = useState(false);
  const [otpUnlocked, setOtpUnlocked] = useState(true);
  const [enteredOtp, setEnteredOtp] = useState(booking?.otp || '7842');
  const [scaleWarning, setScaleWarning] = useState<string | null>(null);
  const [localPortalMode, setLocalPortalMode] = useState<'resident' | 'collector'>(
    portalRole === 'collector' ? 'collector' : 'resident'
  );
  const [localPartnerPayModel, setLocalPartnerPayModel] = useState<PartnerPayModel>(
    controlledPartnerPayModel || ECONOMICS_CONFIG.defaultPartnerPayModel
  );
  const activePartnerPayModel = controlledPartnerPayModel ?? localPartnerPayModel;

  const handleChangePartnerPayModel = (nextModel: PartnerPayModel) => {
    setLocalPartnerPayModel(nextModel);
    if (onChangePartnerPayModel) onChangePartnerPayModel(nextModel);
  };

  useEffect(() => {
    setLocalPortalMode(portalRole === 'collector' ? 'collector' : 'resident');
  }, [portalRole]);

  useEffect(() => {
    if (booking?.otp) {
      setEnteredOtp(booking.otp);
    }
  }, [booking?.otp]);

  const [isSyncingBle, setIsSyncingBle] = useState<boolean>(false);
  const [syncStage, setSyncStage] = useState<
    'idle' | 'scanning' | 'handshake' | 'calibrating' | 'locked'
  >('idle');
  const [bleRssi, setBleRssi] = useState<number>(-54);
  const [blePacketsCount, setBlePacketsCount] = useState<number>(48);
  const [isSoundMuted, setIsSoundMuted] = useState<boolean>(false);
  const [showBleInspector, setShowBleInspector] = useState<boolean>(false);
  const [bleTelemetryHistory, setBleTelemetryHistory] = useState<BleTelemetryPacket[]>([
    {
      packetId: 1048,
      timestamp: '11:42:01 AM',
      hexData: '0xAA 0x14 0x00 0x00 0x01 0x4F',
      weightKg: 0.0,
      isStable: true,
      rssi: -54,
      batteryPct: 94,
      adcCounts: 839210,
    },
  ]);

  const [showLiveMap, setShowLiveMap] = useState<boolean>(true);
  const [isVerifiedByCollector, setIsVerifiedByCollector] = useState<boolean>(
    booking?.collectorVerified ?? false
  );
  const [isVerifyingProcess, setIsVerifyingProcess] = useState(false);
  const [verificationCode] = useState<string>(
    booking?.collectorVerificationCode || 'VER-RS-8492'
  );

  const effectiveCollector = cityProfile?.defaultCollector || collector || PRIMARY_COLLECTOR;

  const [isCameraCaptureOpen, setIsCameraCaptureOpen] = useState<boolean>(false);
  const [lightboxBatch, setLightboxBatch] = useState<WeighedBatch | null>(null);
  const [requirePhotoProof, setRequirePhotoProof] = useState<boolean>(true);

  useEffect(() => {
    if (booking?.collectorVerified) {
      setIsVerifiedByCollector(true);
    }
  }, [booking?.collectorVerified]);

  const handleCollectorVerification = () => {
    setIsVerifyingProcess(true);
    setTimeout(() => {
      setIsVerifiedByCollector(true);
      setIsVerifyingProcess(false);
      if (onVerifyBooking) onVerifyBooking();
    }, 650);
  };

  const playBleChime = () => {
    if (isSoundMuted) return;
    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1318.5, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.22);
    } catch {
      // ignore
    }
  };

  const triggerBleSync = (targetWeight?: number) => {
    if (!isBluetoothConnected) return;
    const finalWeight =
      targetWeight !== undefined ? targetWeight : liveScaleWeight > 0 ? liveScaleWeight : 14.5;

    setIsSyncingBle(true);
    setIsStable(false);
    setIsWeighingAnimation(true);
    setSyncStage('scanning');

    setTimeout(() => {
      setSyncStage('handshake');
      setBleRssi(Math.floor(-50 - Math.random() * 8));
    }, 220);

    let ticks = 0;
    const interval = setInterval(() => {
      ticks++;
      const jitter = (Math.random() - 0.5) * 0.45;
      const progressWeight = finalWeight * (ticks / 4) + jitter;
      setLiveScaleWeight(Number(Math.max(0, progressWeight).toFixed(2)));

      if (ticks >= 4) {
        clearInterval(interval);
        setSyncStage('calibrating');

        setTimeout(() => {
          setLiveScaleWeight(finalWeight);
          setIsStable(true);
          setIsWeighingAnimation(false);
          setIsSyncingBle(false);
          setSyncStage('locked');
          setBlePacketsCount((prev) => prev + 1);

          playBleChime();

          setBleTelemetryHistory((prev) => [
            {
              packetId: prev.length ? prev[0].packetId + 1 : 1050,
              timestamp: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              }),
              hexData: `0xAA 0x14 0x${Math.floor(finalWeight * 10)
                .toString(16)
                .padStart(2, '0')} 0x01 0x5E`,
              weightKg: finalWeight,
              isStable: true,
              rssi: -52,
              batteryPct: scaleBattery,
              adcCounts: Math.floor(839000 + finalWeight * 1240),
            },
            ...prev.slice(0, 5),
          ]);
        }, 280);
      }
    }, 100);
  };

  const activeScrapItem =
    SCRAP_ITEMS.find((item) => item.id === selectedScrapItemId) || SCRAP_ITEMS[0];

  const totalWeighedWeight = weighedBatches.reduce((acc, b) => acc + b.weightKg, 0);
  const totalWeighedPayout = weighedBatches.reduce((acc, b) => acc + b.subtotal, 0);
  // Deduct the saved small-pickup fee only if actual weighed scrap stays below the minimum threshold
  const effectivePickupFeeInr =
    booking?.pickupFeeInr &&
    booking.pickupFeeInr > 0 &&
    totalWeighedPayout < ECONOMICS_CONFIG.minPickupValueInr
      ? booking.pickupFeeInr
      : 0;
  const netWeighedPayout = Math.max(
    0,
    Number((totalWeighedPayout - effectivePickupFeeInr).toFixed(2))
  );

  // Group pending & active route stops by society + slot into batched collection routes
  const batchedSocietyRoutes: BatchedSocietyRoute[] = React.useMemo(() => {
    const groups = new Map<string, BatchedSocietyRoute>();

    routeQueue.forEach((stop, queueIndex) => {
      const societyId = stop.societyId || stop.societyName || stop.city;
      const societyName = stop.societyName || `${stop.city} Cluster Route`;
      const collectionDay = stop.collectionDay || 'Scheduled Day';
      const batchKey = `${societyId}::${stop.slot}`;

      const existing = groups.get(batchKey);
      if (!existing) {
        groups.set(batchKey, {
          batchKey,
          societyId,
          societyName,
          collectionDay,
          slot: stop.slot,
          stops: [{ stop, queueIndex }],
          pendingStopsCount: stop.status === 'completed' ? 0 : 1,
          totalStopsCount: 1,
          totalEstimatedKg: Number(stop.estimatedKg || 0),
          totalExpectedValueInr: Number(stop.estimatedInr || 0),
          totalPickupFeesInr: Number(stop.pickupFeeInr || 0),
          partnerPayInr: 0,
        });
      } else {
        existing.stops.push({ stop, queueIndex });
        if (stop.status !== 'completed') existing.pendingStopsCount += 1;
        existing.totalStopsCount += 1;
        existing.totalEstimatedKg = Number(
          (existing.totalEstimatedKg + (stop.estimatedKg || 0)).toFixed(1)
        );
        existing.totalExpectedValueInr = Math.round(
          existing.totalExpectedValueInr + (stop.estimatedInr || 0)
        );
        existing.totalPickupFeesInr = Math.round(
          existing.totalPickupFeesInr + (stop.pickupFeeInr || 0)
        );
      }
    });

    return Array.from(groups.values()).map((batch) => ({
      ...batch,
      partnerPayInr: calculatePartnerPay(
        batch.totalEstimatedKg,
        batch.totalStopsCount,
        activePartnerPayModel
      ),
    }));
  }, [routeQueue, activePartnerPayModel]);

  const activeStopPartnerPayInr = calculatePartnerPay(
    totalWeighedWeight > 0 ? totalWeighedWeight : booking?.estimatedWeightTotal || 0,
    1,
    activePartnerPayModel
  );

  const simulatePlacingWeight = (weight: number) => {
    triggerBleSync(weight);
  };

  const handleAddToWeighingSlip = () => {
    if (liveScaleWeight <= 0) {
      setScaleWarning(
        'Scale reads 0.00 kg. Tap one of the sample scrap weights below to weigh a batch.'
      );
      setTimeout(() => setScaleWarning(null), 4000);
      return;
    }
    setScaleWarning(null);

    if (requirePhotoProof) {
      setIsCameraCaptureOpen(true);
    } else {
      handleFinalizeBatch(undefined);
    }
  };

  const handleFinalizeBatch = (photoDataUrl?: string) => {
    const timestampStr = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const newBatch: WeighedBatch = {
      id: `BATCH-${Date.now().toString().slice(-4)}`,
      itemId: activeScrapItem.id,
      itemName: activeScrapItem.name,
      category: activeScrapItem.category,
      ratePerKg: activeScrapItem.ratePerKg,
      weightKg: liveScaleWeight,
      subtotal: Number((liveScaleWeight * activeScrapItem.ratePerKg).toFixed(2)),
      timestamp: timestampStr,
      photoUrl: photoDataUrl,
      photoTimestamp: photoDataUrl ? timestampStr : undefined,
      photoAuditStatus: photoDataUrl ? 'camera_verified' : 'skipped',
    };

    onAddBatch(newBatch);
    setLiveScaleWeight(0.0);
    setIsStable(true);
  };

  const handleTare = () => {
    setLiveScaleWeight(0.0);
    setIsTareActive(true);
    setTimeout(() => setIsTareActive(false), 750);
  };

  const isPaid = booking?.status === 'paid_completed';
  const activeTimelineIndex = isPaid
    ? 4
    : isVerifiedByCollector || booking?.status === 'verified_by_collector'
    ? 3
    : booking?.status === 'weighing' || weighedBatches.length > 0 || liveScaleWeight > 0
    ? 2
    : booking?.status === 'assigned'
    ? 0
    : 1;

  const timelineSteps = [
    {
      label: 'Assigned',
      detail: `${effectiveCollector.name} assigned · ${effectiveCollector.vehiclePlate}`,
    },
    {
      label: 'En route',
      detail: `Arriving in ~${booking?.etaMinutes || 7} mins · ${booking?.distanceKm || 1.4} km away`,
    },
    {
      label: 'Weighing',
      detail: `BIS Bluetooth Scale live · ${totalWeighedWeight.toFixed(1)} kg logged`,
    },
    {
      label: 'Verified',
      detail: isVerifiedByCollector
        ? `Quality & moisture check signed (${verificationCode})`
        : 'Collector & homeowner confirm dry weight',
    },
    {
      label: 'Paid',
      detail: isPaid
        ? `₹${netWeighedPayout.toFixed(0)} settled via Instant UPI`
        : 'Instant UPI transfer unlocks once verified',
    },
  ];

  const platformPressPx = Math.min(10, Math.round(liveScaleWeight * 0.45));

  return (
    <div className="max-w-6xl mx-auto pt-4 pb-24 lg:pb-16 space-y-12">

      {/* (a) Hero */}
      <PageHero
        id="overview"
        eyebrow={`Live Pickup · ${cityProfile?.name || 'Bengaluru'} · #${booking?.id || 'BK-2026-9841'}`}
        title="Track your pickup & watch live weighing"
        supportText="Follow your collector to your gate, verify batches on a digital Bluetooth scale, and unlock instant UPI payment."
        stat={{
          label: 'Live Weighed Payout',
          value: Math.round(netWeighedPayout),
          prefix: '₹',
          note: `${totalWeighedWeight.toFixed(2)} kg weighed · ${weighedBatches.length} batches${
            effectivePickupFeeInr > 0 ? ` · -₹${effectivePickupFeeInr} fee` : ''
          }`,
        }}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <FoldSpecTabs
              layoutGroupId="collector-portal-tabs"
              value={localPortalMode}
              onChange={(mode) => {
                setLocalPortalMode(mode);
                if (onSwitchRole) onSwitchRole(mode);
              }}
              options={[
                { id: 'resident', label: 'Homeowner View' },
                { id: 'collector', label: 'Collector Crew View' },
              ]}
            />

            <button
              type="button"
              onClick={() => setShowLiveMap(!showLiveMap)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] text-xs font-semibold text-[#1E293B] dark:text-[#F1F5F3] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
              <span>{showLiveMap ? 'Hide Street Map' : 'Show Street Map'}</span>
            </button>

            <button
              type="button"
              id="btn-view-digital-id"
              onClick={onOpenIdCard}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] text-xs font-semibold text-[#1E293B] dark:text-[#F1F5F3] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
              <span>Digital ID</span>
            </button>

            {!isLiteMode && (
              <button
                type="button"
                onClick={() => setIs3DOpen(true)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] hover:bg-[#E2E8E5] dark:hover:bg-[#263630] text-xs font-semibold text-[#1B4332] dark:text-[#F1F5F3] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Box className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
                <span>View Scale in 3D</span>
              </button>
            )}
          </div>
        }
      />

      {/* (b) Sticky Chapter Nav */}
      <StickyChapterNav chapters={COLLECTOR_CHAPTERS} ariaLabel="Live pickup sections" />

      {scaleWarning && (
        <div className="p-3.5 rounded-xl bg-[#FEF3C7] dark:bg-[#263630] border border-[#D97706]/30 text-[#B45309] dark:text-[#FBBF24] text-xs font-medium flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{scaleWarning}</span>
        </div>
      )}

      {/* Chapter 1: Vertical Animated Timeline + Live Map */}
      <StoryChapter
        id="live-timeline"
        label="Live Timeline"
        title="Five verified checkpoints from dispatch to UPI"
        copy="Every pickup moves cleanly through five live steps. Tap Collector Crew View above to test advancing any stage."
        visual={
          <div className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-5 sm:p-6">
            <div className="relative pl-8 space-y-5">
              {/* Background vertical track */}
              <div
                aria-hidden="true"
                className="absolute left-3 top-2 bottom-2 w-0.5 bg-[#E2E8E5] dark:bg-[#263630]"
              />
              {/* Animated vertical fill */}
              <motion.div
                aria-hidden="true"
                initial={{ scaleY: 0 }}
                animate={{ scaleY: activeTimelineIndex / 4 }}
                transition={{ duration: staticMode ? 0.15 : 0.65, ease: MOTION_CONFIG.ease }}
                className="absolute left-3 top-2 bottom-2 w-0.5 origin-top bg-[#1B4332] dark:bg-[#40916C]"
              />

              {timelineSteps.map((stepItem, idx) => {
                const isComplete = idx < activeTimelineIndex;
                const isCurrent = idx === activeTimelineIndex;
                return (
                  <div key={stepItem.label} className="relative flex items-start justify-between gap-3">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-8 top-0.5 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-data font-bold transition-shadow ${
                        isCurrent
                          ? 'bg-[#F59E0B] dark:bg-[#FBBF24] text-[#111827] ring-4 ring-[#F59E0B]/25 dark:ring-[#FBBF24]/25'
                          : isComplete
                          ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
                          : 'bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] text-[#52635C] dark:text-[#94A39E]'
                      }`}
                    >
                      {isComplete ? '✓' : idx + 1}
                    </span>

                    <div>
                      <p
                        className={`text-sm font-bold ${
                          isCurrent || isComplete
                            ? 'text-[#1E293B] dark:text-[#F1F5F3]'
                            : 'text-[#52635C] dark:text-[#94A39E]'
                        }`}
                      >
                        {stepItem.label}
                      </p>
                      <p className="text-xs text-[#52635C] dark:text-[#94A39E] mt-0.5">
                        {stepItem.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        }
      >
        {/* Collector Crew Workbench */}
        <AnimatePresence>
          {localPortalMode === 'collector' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mb-6"
            >
              <div className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-data font-semibold text-[#D97706] dark:text-[#FBBF24] uppercase tracking-wider">
                      CREW DISPATCH · {effectiveCollector.uniformId}
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                      Job #{booking?.id || 'BK-2026-9841'} — {booking?.customerName || 'Resident'}
                    </h3>
                    <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
                      {booking?.address || 'Flat 402, Green Glen Heights, HSR Layout'}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        'assigned',
                        'collector_en_route',
                        'weighing',
                        'verified_by_collector',
                      ] as Booking['status'][]
                    ).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          if (onUpdateBookingStatus) onUpdateBookingStatus(st);
                          if (st === 'verified_by_collector') {
                            setIsVerifiedByCollector(true);
                            if (onVerifyBooking) onVerifyBooking();
                          }
                        }}
                        className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-semibold capitalize cursor-pointer border ${
                          booking?.status === st
                            ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] border-transparent'
                            : 'bg-[#EEF4F0] dark:bg-[#0F1714] text-[#52635C] dark:text-[#94A39E] border-[#E2E8E5] dark:border-[#263630]'
                        }`}
                      >
                        {st.replace(/_/g, ' ')}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#E2E8E5] dark:border-[#263630]">
                  <div className="flex items-center gap-2 text-xs text-[#52635C] dark:text-[#94A39E]">
                    <Key className="h-4 w-4 text-[#D97706] dark:text-[#FBBF24]" />
                    <span>Verify 4-Digit Customer OTP:</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={4}
                      value={enteredOtp}
                      onChange={(e) => setEnteredOtp(e.target.value)}
                      className="w-24 min-h-[44px] px-3 py-1.5 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] text-center font-data font-bold text-[#1E293B] dark:text-[#F1F5F3] text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const targetOtp = booking?.otp || '7842';
                        if (enteredOtp === targetOtp) {
                          setOtpUnlocked(true);
                          if (onUpdateBookingStatus) onUpdateBookingStatus('weighing');
                        } else {
                          setScaleWarning(
                            `Invalid OTP entered. Ask resident for 4-digit OTP (${targetOtp}).`
                          );
                        }
                      }}
                      className="min-h-[44px] px-4 py-1.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] text-[#111827] dark:text-[#0F1714] font-semibold text-xs cursor-pointer"
                    >
                      {otpUnlocked ? 'OTP Verified' : 'Unlock Scale'}
                    </button>
                  </div>
                </div>

                {routeQueue.length > 0 && (
                  <div className="pt-3 border-t border-[#E2E8E5] dark:border-[#263630] space-y-4">
                    {/* Partner Pay Model Switcher + Active Stop Payout */}
                    <div className="p-3.5 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#1B4332]/15 dark:border-[#40916C]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1B4332] dark:text-[#4ADE80]">
                          Configurable Partner Pay · Active Stop ₹{activeStopPartnerPayInr}
                        </div>
                        <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
                          {activePartnerPayModel === 'per_kg'
                            ? `₹${ECONOMICS_CONFIG.partnerRatePerKgInr}/kg weighed (min ₹${ECONOMICS_CONFIG.partnerMinGuaranteePerStopInr}/stop)`
                            : `Flat ₹${ECONOMICS_CONFIG.partnerRatePerStopInr}/stop completed`}
                        </p>
                        {isPaid && typeof booking?.partnerPayInr === 'number' && booking.partnerPayInr > 0 && (
                          <p className="text-[11px] font-data font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                            Saved on completed booking: ₹{booking.partnerPayInr} (
                            {booking.partnerPayModel === 'per_stop' ? 'per stop' : 'per kg'})
                          </p>
                        )}
                      </div>

                      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] self-start sm:self-auto">
                        {(
                          [
                            {
                              id: 'per_kg' as const,
                              label: `₹${ECONOMICS_CONFIG.partnerRatePerKgInr}/kg`,
                            },
                            {
                              id: 'per_stop' as const,
                              label: `₹${ECONOMICS_CONFIG.partnerRatePerStopInr}/stop`,
                            },
                          ]
                        ).map((modeOption) => (
                          <button
                            key={modeOption.id}
                            type="button"
                            onClick={() => handleChangePartnerPayModel(modeOption.id)}
                            className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                              activePartnerPayModel === modeOption.id
                                ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
                                : 'text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3]'
                            }`}
                          >
                            {modeOption.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Batched Society Routes Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                          <Navigation className="h-4 w-4 text-[#1B4332] dark:text-[#40916C]" />
                          <span>
                            Batched Society Routes ({batchedSocietyRoutes.length} batches ·{' '}
                            {routeQueue.filter((s) => s.status !== 'completed').length} stops left)
                          </span>
                          {isDemoRouteData || routeQueueSource === 'demo' ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[#FEF3C7] dark:bg-[#263630] text-[#B45309] dark:text-[#FBBF24] border border-[#D97706]/30">
                              Demo data
                            </span>
                          ) : routeQueueSource === 'firestore_all' ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[#DCFCE7] dark:bg-[#1B4332]/40 text-[#15803D] dark:text-[#4ADE80]">
                              Live Firestore · All Bookings
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#94A39E]">
                              Live Firestore · Your Bookings
                            </span>
                          )}
                        </div>
                        {(isDemoRouteData || routeQueueSource === 'demo') && (
                          <p className="text-[11px] text-[#52635C] dark:text-[#94A39E]">
                            Demo data shown because no live Firestore bookings are queued yet. Book a pickup to see real batches.
                          </p>
                        )}
                        {routeQueueSource === 'firestore_own' && (
                          <p className="text-[11px] text-[#52635C] dark:text-[#94A39E]">
                            Showing your Firestore bookings. Partner or Admin accounts batch bookings across all residents.
                          </p>
                        )}
                      </div>
                      {onCompleteAndAdvanceStop && (
                        <button
                          type="button"
                          id="btn-advance-route-stop"
                          onClick={onCompleteAndAdvanceStop}
                          className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#337A5A] text-white dark:text-[#0F1714] font-semibold text-xs flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0"
                        >
                          <span>Complete Stop &amp; Advance</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Grouped Society + Slot Batches */}
                    <div className="space-y-3">
                      {batchedSocietyRoutes.map((batch) => (
                        <div
                          key={batch.batchKey}
                          className="rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714]/70 p-3.5 space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[#E2E8E5] dark:border-[#263630]">
                            <div>
                              <div className="text-xs font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                                {batch.societyName}
                              </div>
                              <div className="text-[11px] text-[#52635C] dark:text-[#94A39E]">
                                {batch.collectionDay} · {batch.slot}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-3 text-xs font-data">
                              <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] font-semibold text-[#1B4332] dark:text-[#4ADE80]">
                                {batch.totalStopsCount} stops ({batch.pendingStopsCount} pending)
                              </span>
                              <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                                {batch.totalEstimatedKg} kg · ₹
                                {batch.totalExpectedValueInr.toLocaleString('en-IN')}
                                {batch.totalPickupFeesInr > 0
                                  ? ` (+₹${batch.totalPickupFeesInr} fees)`
                                  : ''}
                              </span>
                              <span className="font-bold text-[#D97706] dark:text-[#FBBF24]">
                                Partner Pay: ₹{batch.partnerPayInr}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                            {batch.stops.map(({ stop, queueIndex }) => {
                              const isActiveStop = queueIndex === activeStopIndex;
                              const isDone = stop.status === 'completed';
                              return (
                                <button
                                  key={stop.id}
                                  type="button"
                                  onClick={() => onSelectRouteStop && onSelectRouteStop(queueIndex)}
                                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                                    isActiveStop
                                      ? 'bg-[#EEF4F0] dark:bg-[#182420] border-[#1B4332] dark:border-[#40916C]'
                                      : isDone
                                      ? 'bg-white/60 dark:bg-[#0F1714]/50 border-[#E2E8E5] dark:border-[#263630] opacity-60'
                                      : 'bg-white dark:bg-[#182420] border-[#E2E8E5] dark:border-[#263630]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between text-[11px] font-data mb-1">
                                    <span className="text-[#52635C] dark:text-[#94A39E]">
                                      Stop #{queueIndex + 1} · {stop.bookingId}
                                    </span>
                                    <span
                                      className={`font-semibold ${
                                        isDone
                                          ? 'text-[#16A34A] dark:text-[#4ADE80]'
                                          : isActiveStop
                                          ? 'text-[#D97706] dark:text-[#FBBF24]'
                                          : 'text-[#52635C] dark:text-[#94A39E]'
                                      }`}
                                    >
                                      {isDone ? 'Completed' : `${stop.etaMinutes} min`}
                                    </span>
                                  </div>
                                  <div className="text-xs font-semibold text-[#1E293B] dark:text-[#F1F5F3] truncate">
                                    {stop.customerName} · {stop.flatUnit}
                                  </div>
                                  <div className="text-[11px] text-[#52635C] dark:text-[#94A39E] truncate mt-0.5">
                                    {stop.estimatedKg} kg (₹{stop.estimatedInr})
                                    {stop.pickupFeeInr && stop.pickupFeeInr > 0
                                      ? ` + ₹${stop.pickupFeeInr} fee`
                                      : ''}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Live Street Map (Lazy-loaded Leaflet; opt-in in Lite mode) */}
        <AnimatePresence>
          {showLiveMap && (
            <motion.div
              initial={{ opacity: 0, y: staticMode ? 0 : 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: staticMode ? 0 : -8 }}
            >
              {isLiteMode && !allowLiteMap ? (
                <div className="rounded-2xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#1B4332] dark:text-[#40916C]">
                      Lite mode active · Route ETA ~{booking?.etaMinutes || 7} mins
                    </p>
                    <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
                      Street map tiles are paused to save data. Your collector{' '}
                      <strong className="text-[#1E293B] dark:text-[#F1F5F3]">
                        {effectiveCollector?.name || 'Assigned Collector'}
                      </strong>{' '}
                      is {booking?.distanceKm || 1.4} km away.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAllowLiteMap(true)}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    Load interactive map
                  </button>
                </div>
              ) : (
                <Suspense
                  fallback={
                    <div className="p-8 rounded-2xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] text-sm text-[#52635C] dark:text-[#94A39E]">
                      Loading street map...
                    </div>
                  }
                >
                  <LiveTrackingMap
                    collector={effectiveCollector}
                    cityProfile={cityProfile}
                    booking={booking}
                    collectorName={effectiveCollector?.name || 'Assigned Collector'}
                    collectorPhone={effectiveCollector?.phone || '+91 98450 12345'}
                    etaMinutes={booking?.etaMinutes || 7}
                    collectorCoordinates={booking?.collectorCoordinates}
                    destinationCoordinates={booking?.destinationCoordinates}
                    onClose={() => setShowLiveMap(false)}
                  />
                </Suspense>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </StoryChapter>

      {/* Chapter 2 & 3: Digital Scale + Weighing Slip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 4 Cols: Collector Profile & Pickup OTP */}
        <div className="lg:col-span-4 space-y-6">
          <VerifiedCollectorCard
            collector={effectiveCollector}
            onOpenIdCard={onOpenIdCard}
            title="Assigned ReScrap Executive"
          />

          <SpotlightSpecCard className="p-6 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#1B4332] dark:text-[#40916C] font-semibold uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="h-4 w-4" />
                <span>Pickup Security OTP</span>
              </span>
              <span className="text-xs font-medium text-[#16A34A] dark:text-[#4ADE80]">
                Verified Lock
              </span>
            </div>
            <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
              Share this 4-digit code with{' '}
              {(effectiveCollector?.name || 'Collector').split(' ')[0]} only at your doorstep:
            </p>
            <div className="text-center py-3 bg-[#EEF4F0] dark:bg-[#0F1714] rounded-xl border border-[#E2E8E5] dark:border-[#263630]">
              <span className="text-3xl font-bold font-data tracking-widest text-[#1B4332] dark:text-[#40916C]">
                {booking?.otp || '7842'}
              </span>
            </div>
          </SpotlightSpecCard>
        </div>

        {/* Right 8 Cols: Hygienic Smart Weighing Scale & Slip */}
        <div className="lg:col-span-8 space-y-8">
          <section id="digital-scale" className="scroll-mt-32">
            <UnfoldReveal className="bg-white dark:bg-[#182420] rounded-2xl p-6 sm:p-8 border border-[#E2E8E5] dark:border-[#263630] space-y-6">
              {/* Scale Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#E2E8E5] dark:border-[#263630]">
                <div className="flex items-center gap-3">
                  <div
                    className={`h-10 w-10 rounded-xl flex items-center justify-center transition-colors ${
                      isSyncingBle
                        ? 'bg-[#FEF3C7] text-[#D97706] dark:bg-[#263630] dark:text-[#FBBF24]'
                        : 'bg-[#EEF4F0] text-[#1B4332] dark:bg-[#0F1714] dark:text-[#40916C]'
                    }`}
                  >
                    <Bluetooth className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-base text-[#1E293B] dark:text-[#F1F5F3]">
                        BIS Smart Scale Pro
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          isSyncingBle
                            ? 'text-[#D97706] dark:text-[#FBBF24]'
                            : 'text-[#16A34A] dark:text-[#4ADE80]'
                        }`}
                      >
                        {isSyncingBle ? `Syncing (${syncStage})...` : 'Bluetooth Paired'}
                      </span>
                    </div>
                    <p className="text-xs text-[#52635C] dark:text-[#94A39E] font-data">
                      Calibration: BIS-LM-2026 · Battery {scaleBattery}%
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    id="btn-sync-scale-ble"
                    onClick={() => triggerBleSync()}
                    disabled={isSyncingBle}
                    className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#337A5A] text-white dark:text-[#0F1714] text-xs font-semibold cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isSyncingBle ? 'animate-spin' : ''}`} />
                    <span>{isSyncingBle ? 'Syncing' : 'Sync Scale'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsSoundMuted(!isSoundMuted)}
                    className="w-11 h-11 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3] border border-[#E2E8E5] dark:border-[#263630] flex items-center justify-center cursor-pointer"
                    title={isSoundMuted ? 'Unmute Chime' : 'Mute Chime'}
                  >
                    {isSoundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>

                  <button
                    type="button"
                    id="btn-scale-tare"
                    onClick={handleTare}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] hover:bg-[#E2E8E5] dark:hover:bg-[#20302A] text-[#1E293B] dark:text-[#F1F5F3] text-xs font-semibold border border-[#E2E8E5] dark:border-[#263630] cursor-pointer"
                  >
                    {isTareActive ? 'Zeroed [0.00]' : 'Tare / Zero'}
                  </button>
                </div>
              </div>

              {/* Digital Scale Visual Deck + Readout */}
              <div className="rounded-2xl bg-[#EEF4F0] dark:bg-[#0F1714] p-6 sm:p-8 border border-[#E2E8E5] dark:border-[#263630] text-center space-y-4">
                <div className="flex items-center justify-between text-xs text-[#52635C] dark:text-[#94A39E]">
                  <span className="font-medium flex items-center gap-1.5">
                    <Scale className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
                    {isSyncingBle
                      ? 'Reading load cells...'
                      : isStable
                      ? 'Weight Locked & Tamper-Free'
                      : 'Stabilizing...'}
                  </span>
                  <span className="font-data hidden sm:inline">Max 200 kg · ±0.05 kg</span>
                </div>

                {/* Animated Weighing Platter Deck (transform-only) */}
                <div className="max-w-sm mx-auto pt-2">
                  <motion.div
                    animate={staticMode ? undefined : { y: platformPressPx }}
                    transition={MOTION_CONFIG.spring}
                    className="h-3 rounded-t-xl bg-[#1B4332] dark:bg-[#40916C] mx-4"
                  />
                  <div className="h-2 rounded-b-lg bg-[#CBD5D0] dark:bg-[#263630]" />
                </div>

                <div className="py-1 flex items-baseline justify-center gap-2">
                  <span
                    id="live-scale-display"
                    className={`font-data tabular-nums text-5xl sm:text-7xl font-bold tracking-tight ${
                      isSyncingBle
                        ? 'text-[#D97706] dark:text-[#FBBF24]'
                        : 'text-[#1B4332] dark:text-[#40916C]'
                    }`}
                  >
                    <AnimatedCounter value={liveScaleWeight} decimals={2} locale={false} />
                  </span>
                  <span className="font-data text-xl sm:text-2xl font-semibold text-[#52635C] dark:text-[#94A39E]">
                    kg
                  </span>
                </div>

                <div className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E] flex flex-wrap items-center justify-center gap-3">
                  <span>Selected: {activeScrapItem.name}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-data font-bold text-[#D97706] dark:text-[#FBBF24]">
                    ₹{activeScrapItem.ratePerKg}/kg = ₹
                    {(liveScaleWeight * activeScrapItem.ratePerKg).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Optional Expandable BLE Sensor Details */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowBleInspector(!showBleInspector)}
                  className="min-h-[44px] flex items-center gap-1.5 text-xs font-medium text-[#52635C] dark:text-[#94A39E] hover:text-[#1B4332] dark:hover:text-[#40916C] cursor-pointer"
                >
                  <Activity className="h-3.5 w-3.5" />
                  <span>Scale Calibration &amp; Bluetooth Details ({blePacketsCount} packets)</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      showBleInspector ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {showBleInspector && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-3 p-4 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] text-xs space-y-3">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div className="p-2.5 rounded-lg bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]">
                            <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] block">
                              Load Cells
                            </span>
                            <span className="font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                              4x 50kg Bridge
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]">
                            <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] block">
                              Precision
                            </span>
                            <span className="font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                              24-Bit ADC
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]">
                            <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] block">
                              Signal
                            </span>
                            <span className="font-data font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                              {bleRssi} dBm
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]">
                            <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] block">
                              Stamp
                            </span>
                            <span className="font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                              BIS-LM-2026
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1 max-h-24 overflow-y-auto">
                          {bleTelemetryHistory.map((packet) => (
                            <div
                              key={packet.packetId}
                              className="flex items-center justify-between text-[11px] font-data text-[#52635C] dark:text-[#94A39E] bg-white dark:bg-[#182420] px-2.5 py-1.5 rounded-lg border border-[#E2E8E5] dark:border-[#263630]"
                            >
                              <span>
                                #{packet.packetId} · {packet.timestamp}
                              </span>
                              <span className="font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                                {packet.weightKg.toFixed(2)} kg Verified
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Category Selector & Add to Slip */}
              <div className="space-y-4 pt-4 border-t border-[#E2E8E5] dark:border-[#263630]">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-[#1E293B] dark:text-[#F1F5F3] mb-1.5">
                      Material Placed on Scale
                    </label>
                    <select
                      id="select-weighing-item"
                      value={selectedScrapItemId}
                      onChange={(e) => setSelectedScrapItemId(e.target.value)}
                      className="w-full min-h-[44px] bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C] cursor-pointer"
                    >
                      {SCRAP_ITEMS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} — ₹{item.ratePerKg}/kg
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      id="btn-add-weighed-batch"
                      onClick={handleAddToWeighingSlip}
                      disabled={liveScaleWeight <= 0 || isWeighingAnimation || isSyncingBle}
                      className="min-h-[44px] py-2.5 px-5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] disabled:opacity-45 text-[#111827] dark:text-[#0F1714] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <Camera className="h-4 w-4" />
                      <span>{requirePhotoProof ? 'Snap Photo & Add' : 'Add to Slip'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRequirePhotoProof(!requirePhotoProof)}
                      className="min-h-[44px] py-2.5 px-3 rounded-xl text-xs font-medium bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] text-[#52635C] dark:text-[#94A39E] cursor-pointer"
                    >
                      {requirePhotoProof ? 'Photo On' : 'Photo Off'}
                    </button>
                  </div>
                </div>

                {/* Quick Sample Weight Simulation Chips */}
                <div className="p-3.5 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] space-y-2">
                  <span className="text-[11px] font-semibold text-[#52635C] dark:text-[#94A39E] uppercase tracking-wider block">
                    Test Scale Reading with Sample Household Bundles
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { w: 14.5, label: '+14.5 kg Newspaper' },
                      { w: 8.2, label: '+8.2 kg Cardboard' },
                      { w: 3.4, label: '+3.4 kg PET Bottles' },
                      { w: 1.8, label: '+1.8 kg Copper' },
                      { w: 6.5, label: '+6.5 kg Iron' },
                    ].map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => simulatePlacingWeight(s.w)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#182420] hover:border-[#1B4332] dark:hover:border-[#40916C] border border-[#E2E8E5] dark:border-[#263630] text-xs font-data font-medium text-[#1E293B] dark:text-[#F1F5F3] transition-colors cursor-pointer"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </UnfoldReveal>
          </section>

          {/* Tamper-Proof Weighing Slip */}
          <section id="weighing-slip" className="scroll-mt-32">
            <UnfoldReveal
              delay={0.08}
              className="bg-white dark:bg-[#182420] rounded-2xl p-6 sm:p-8 border border-[#E2E8E5] dark:border-[#263630] space-y-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-lg text-[#1E293B] dark:text-[#F1F5F3] flex items-center gap-2">
                    <Scale className="h-5 w-5 text-[#1B4332] dark:text-[#40916C]" />
                    <span>Digital Weighing Slip</span>
                  </h3>
                  <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
                    Certified Legal Metrology readout with 0% hidden deductions.
                  </p>
                </div>

                {weighedBatches.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearBatches}
                    className="min-h-[44px] px-2 text-xs text-[#DC2626] dark:text-[#F87171] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear All</span>
                  </button>
                )}
              </div>

              {weighedBatches.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-[#E2E8E5] dark:border-[#263630] rounded-xl p-6">
                  <Scale className="h-8 w-8 text-[#52635C] dark:text-[#94A39E] mx-auto mb-2 opacity-60" />
                  <p className="text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                    No items weighed yet
                  </p>
                  <p className="text-xs text-[#52635C] dark:text-[#94A39E] max-w-sm mx-auto mt-1">
                    Tap a sample scrap bundle above and add it to record your first batch.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="text-[11px] text-[#52635C] dark:text-[#94A39E] uppercase bg-[#EEF4F0] dark:bg-[#0F1714] border-y border-[#E2E8E5] dark:border-[#263630]">
                      <tr>
                        <th className="py-2.5 px-3">Batch</th>
                        <th className="py-2.5 px-3">Item</th>
                        <th className="py-2.5 px-3 text-center">Photo</th>
                        <th className="py-2.5 px-3 text-right">Weight</th>
                        <th className="py-2.5 px-3 text-right">Rate</th>
                        <th className="py-2.5 px-3 text-right">Subtotal</th>
                        <th className="py-2.5 px-2 text-center">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8E5] dark:divide-[#263630]">
                      {weighedBatches.map((batch, idx) => (
                        <tr key={batch.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#0F1714]/50">
                          <td className="py-3 px-3 font-data text-[#52635C] dark:text-[#94A39E]">
                            #{idx + 1}
                          </td>
                          <td className="py-3 px-3">
                            <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F3] block">
                              {batch.itemName}
                            </span>
                            <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] font-data">
                              {batch.timestamp}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            {batch.photoUrl ? (
                              <button
                                type="button"
                                onClick={() => setLightboxBatch(batch)}
                                className="inline-flex items-center gap-1.5 p-1 rounded-lg hover:bg-[#EEF4F0] dark:hover:bg-[#0F1714] cursor-pointer"
                              >
                                <img
                                  src={batch.photoUrl}
                                  alt={batch.itemName}
                                  loading="lazy"
                                  className="h-8 w-8 rounded-md object-cover border border-[#E2E8E5] dark:border-[#263630]"
                                />
                                <span className="text-[11px] font-medium text-[#16A34A] dark:text-[#4ADE80] hidden sm:inline">
                                  Verified
                                </span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-[#52635C] dark:text-[#94A39E]">
                                —
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3] tabular-nums">
                            {batch.weightKg.toFixed(2)} kg
                          </td>
                          <td className="py-3 px-3 text-right font-data text-[#52635C] dark:text-[#94A39E] tabular-nums">
                            ₹{batch.ratePerKg.toFixed(1)}
                          </td>
                          <td className="py-3 px-3 text-right font-data font-bold text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                            ₹{batch.subtotal.toFixed(2)}
                          </td>
                          <td className="py-3 px-2 text-center">
                            <button
                              type="button"
                              aria-label={`Remove batch ${idx + 1}`}
                              onClick={() => onRemoveBatch(batch.id)}
                              className="w-10 h-10 rounded text-[#52635C] dark:text-[#94A39E] hover:text-[#DC2626] dark:hover:text-[#F87171] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {weighedBatches.length > 0 && (
                <div className="pt-4 border-t border-[#E2E8E5] dark:border-[#263630] space-y-5">
                  <div className="p-4 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                            isVerifiedByCollector
                              ? 'bg-[#16A34A] dark:bg-[#4ADE80] text-white dark:text-[#0F1714]'
                              : 'bg-[#D97706] dark:bg-[#FBBF24] text-white dark:text-[#0F1714]'
                          }`}
                        >
                          {isVerifiedByCollector ? (
                            <ShieldCheck className="h-5 w-5" />
                          ) : (
                            <FileCheck className="h-5 w-5" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-semibold text-sm text-[#1E293B] dark:text-[#F1F5F3]">
                              Executive Material Verification
                            </h4>
                            <span
                              className={`text-xs font-semibold ${
                                isVerifiedByCollector
                                  ? 'text-[#16A34A] dark:text-[#4ADE80]'
                                  : 'text-[#D97706] dark:text-[#FBBF24]'
                              }`}
                            >
                              {isVerifiedByCollector ? 'Approved' : 'Required'}
                            </span>
                          </div>
                          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
                            {isVerifiedByCollector
                              ? `Verified by ${effectiveCollector?.name || 'Collector'} · ${verificationCode}`
                              : 'Executive checks dry condition before instant UPI payout unlocks.'}
                          </p>
                        </div>
                      </div>

                      {!isVerifiedByCollector ? (
                        <button
                          type="button"
                          onClick={handleCollectorVerification}
                          disabled={isVerifyingProcess}
                          className="min-h-[44px] py-2 px-4 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#337A5A] text-white dark:text-[#0F1714] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                        >
                          {isVerifyingProcess ? (
                            <>
                              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                              <span>Verifying...</span>
                            </>
                          ) : (
                            <>
                              <CheckSquare className="h-3.5 w-3.5" />
                              <span>Verify Quality &amp; Sign</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsVerifiedByCollector(false)}
                          className="min-h-[44px] px-2 text-xs text-[#52635C] dark:text-[#94A39E] hover:underline cursor-pointer"
                        >
                          Re-verify
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#E2E8E5] dark:border-[#263630] text-xs text-[#52635C] dark:text-[#94A39E]">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle
                          className={`h-3.5 w-3.5 ${
                            isVerifiedByCollector
                              ? 'text-[#16A34A] dark:text-[#4ADE80]'
                              : 'text-[#52635C] dark:text-[#94A39E]'
                          }`}
                        />
                        <span>Dry &amp; Sorted Scrap</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <CheckCircle
                          className={`h-3.5 w-3.5 ${
                            isVerifiedByCollector
                              ? 'text-[#16A34A] dark:text-[#4ADE80]'
                              : 'text-[#52635C] dark:text-[#94A39E]'
                          }`}
                        />
                        <span>Zero Hazards</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <CheckCircle
                          className={`h-3.5 w-3.5 ${
                            isVerifiedByCollector
                              ? 'text-[#16A34A] dark:text-[#4ADE80]'
                              : 'text-[#52635C] dark:text-[#94A39E]'
                          }`}
                        />
                        <span>Scale Zeroed (0.00 kg)</span>
                      </div>
                    </div>
                  </div>

                  <DisputeShieldSignPanel
                    customerName={booking?.customerName || 'Kamalesh S'}
                    collectorName={effectiveCollector?.name || 'Rajesh'}
                    totalWeightKg={totalWeighedWeight}
                    scaleBatchPhotoUrl={weighedBatches.find((b) => b.photoUrl)?.photoUrl}
                    shieldState={activeShield}
                    onUpdateShield={handleShieldChange}
                  />

                  <div className="p-6 rounded-2xl bg-[#1B4332] dark:bg-[#14201C] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="text-xs uppercase tracking-wider text-white/75 font-semibold">
                        Certified Instant Payout
                      </span>
                      <div className="flex items-baseline gap-2.5 mt-1">
                        <span className="font-data text-3xl sm:text-4xl font-bold text-[#FBBF24]">
                          <CountUp value={netWeighedPayout} decimals={2} prefix="₹" />
                        </span>
                        <span className="text-xs text-white/80">
                          for {totalWeighedWeight.toFixed(2)} kg net weight
                        </span>
                      </div>
                      {effectivePickupFeeInr > 0 && (
                        <p className="text-[11px] text-white/75 mt-1 font-data">
                          Gross ₹{totalWeighedPayout.toFixed(2)} − ₹{effectivePickupFeeInr} small-pickup fee (below ₹
                          {ECONOMICS_CONFIG.minPickupValueInr} min)
                        </p>
                      )}
                      {booking?.pickupFeeInr && booking.pickupFeeInr > 0 && effectivePickupFeeInr === 0 && (
                        <p className="text-[11px] text-[#4ADE80] mt-1 font-data">
                          ₹{booking.pickupFeeInr} small-pickup fee waived (weighed value reached ₹
                          {ECONOMICS_CONFIG.minPickupValueInr}+)
                        </p>
                      )}
                    </div>

                    {isVerifiedByCollector ? (
                      <button
                        type="button"
                        id="btn-proceed-upi-transfer"
                        onClick={onOpenUpiModal}
                        className="min-h-[44px] py-3 px-6 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] text-[#111827] dark:text-[#0F1714] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
                      >
                        <span>Instant UPI Payout</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="min-h-[44px] py-3 px-5 rounded-xl bg-white/15 text-white/80 font-semibold text-xs flex items-center justify-center gap-2 cursor-not-allowed shrink-0"
                      >
                        <Lock className="h-4 w-4" />
                        <span>Verify Quality Above First</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </UnfoldReveal>
          </section>
        </div>
      </div>

      {/* (d) FAQ + CTA */}
      <PageFaqAndCta
        faqId="faq"
        faqs={COLLECTOR_FAQS}
        cta={{
          kicker: 'Transparent weighing',
          title: 'Ready to lock your batch & get paid?',
          copy: 'Verify your weighed items above or test a sample bundle on our BIS Bluetooth scale.',
          buttonLabel: isVerifiedByCollector ? 'Open Instant UPI Payout' : 'Jump to Digital Scale',
          onAction: () => {
            if (isVerifiedByCollector && weighedBatches.length > 0) {
              onOpenUpiModal();
            } else {
              document.getElementById('digital-scale')?.scrollIntoView({ behavior: 'smooth' });
            }
          },
        }}
      />

      <BatchCameraCaptureModal
        isOpen={isCameraCaptureOpen}
        onClose={() => setIsCameraCaptureOpen(false)}
        scrapItem={activeScrapItem}
        weightKg={liveScaleWeight}
        ratePerKg={activeScrapItem.ratePerKg}
        subtotal={Number((liveScaleWeight * activeScrapItem.ratePerKg).toFixed(2))}
        collectorName={effectiveCollector?.name || 'Assigned Collector'}
        cityName={cityProfile?.name || 'Bengaluru'}
        onConfirmBatchWithPhoto={handleFinalizeBatch}
      />

      <BatchPhotoLightboxModal
        isOpen={!!lightboxBatch}
        onClose={() => setLightboxBatch(null)}
        batch={lightboxBatch}
      />

      {!isLiteMode && is3DOpen && (
        <Suspense fallback={null}>
          <SmartScale3DModal isOpen={is3DOpen} onClose={() => setIs3DOpen(false)} />
        </Suspense>
      )}
    </div>
  );
};
