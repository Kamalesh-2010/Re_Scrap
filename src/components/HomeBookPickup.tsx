import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Check,
  Plus,
  Minus,
  Camera,
  Mic,
  MapPin,
  ArrowRight,
  ArrowLeft,
  Calendar,
  Clock,
  Truck,
  KeyRound,
  RefreshCw,
  XCircle,
  Cpu,
  Compass,
  Building2,
  Newspaper,
  Package,
  Milk,
  Wrench,
  Wine,
  ShieldCheck,
  Scale,
  IndianRupee,
  AlertCircle,
  BellRing,
  Sparkles,
  Crown,
  Zap,
  Laptop,
  Flame,
  Tv,
  BookOpen,
  Shirt,
  UploadCloud,
  Lock,
  ChevronDown,
} from 'lucide-react';
import { Booking, ScrapCategory, BookingFrequency, UserAddress, UserProfile } from '../types';
import { SCRAP_ITEMS, PRIMARY_COLLECTOR } from '../data/mockData';
import {
  ECONOMICS_CONFIG,
  SOCIETY_SCHEDULES,
  PRIORITY_MORNING_SLOTS,
  isPrioritySlot,
  filterSocietiesForCity,
  getNextCollectionDateInfo,
  computePickupFeeBreakdown,
  calculatePartnerPay,
  calculatePickupMargin,
  HIGH_VALUE_UPSELL_ITEMS,
  SUBSCRIPTION_PLANS,
  type SocietySchedule,
} from '../config/economicsConfig';
import { auth } from '../lib/firebase';
import { soundFx } from '../services/soundFx';
import { CountUp } from '../design-system/components';
import { PageHero, PageFaqAndCta } from '../design-system/PageStory';
import { MOTION_CONFIG, SURFACE } from '../design-system/tokens';
import { useLiteMode } from '../context/LiteModeContext';
import {
  UnfoldReveal,
  AnimatedCounter,
  FoldSpecTabs,
  SpotlightSpecCard,
} from './FlagshipMotion';

interface HomeBookPickupProps {
  activeBooking: Booking | null;
  onBookingCreated: (booking: Booking) => void;
  onNavigateToRates: () => void;
  onNavigateToCollector: () => void;
  onNavigateToVision?: () => void;
  selectedCityName: string;
  societies?: SocietySchedule[];
  societiesSource?: 'firestore' | 'fallback';
  onOpenReschedule?: () => void;
  onOpenCancel?: () => void;
  savedAddresses?: UserAddress[];
  prefilledItems?: { [itemId: string]: number } | null;
  onOpenGatePass?: () => void;
  onOpenBulkEstimator?: () => void;
  onOpenVernacular?: () => void;
  onOpenVoiceAssistant?: () => void;
  onOpenEwasteDiagnostic?: () => void;
  onOpenDropBoxLocator?: () => void;
  currentUser?: UserProfile | null;
  onNavigateToAccount?: () => void;
  onRequireAuth?: () => void;
}

/** Compress uploaded household photos client-side before sending to Gemini Vision. */
function compressUpsellPhoto(file: File, maxWidth = 1024, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const src = event.target?.result as string;
      const img = new Image();
      img.src = src;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Could not read uploaded image.'));
    };
    reader.onerror = () => reject(new Error('Could not load uploaded file.'));
  });
}

const CATEGORY_ICON_MAP = {
  paper: Newspaper,
  cardboard: Package,
  plastic: Milk,
  metal: Wrench,
  ewaste: Cpu,
  appliances: Cpu,
  glass: Wine,
  all: Package,
} as const;

const PICKUP_CHAPTERS = [
  { id: 'overview', label: 'Overview' },
  { id: 'book-flow', label: 'Book pickup' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'smart-weighing', label: 'Fair weighing' },
  { id: 'live-payout', label: 'Instant payout' },
  { id: 'faq', label: 'FAQ' },
];

const PICKUP_FAQS = [
  {
    q: 'Is there any doorstep pickup fee?',
    a: `Doorstep pickup is free when your estimated scrap value is ₹${ECONOMICS_CONFIG.minPickupValueInr} or more. Below ₹${ECONOMICS_CONFIG.minPickupValueInr}, you can either wait until you have more scrap or add a flat ₹${ECONOMICS_CONFIG.smallPickupFeeInr} pickup fee.`,
  },
  {
    q: 'How accurate is the digital weighing scale?',
    a: 'Every collector carries a BIS-certified Bluetooth scale with ±0.05 kg accuracy that pairs live with your phone screen.',
  },
  {
    q: 'When do I get paid?',
    a: 'Your payment is sent immediately via UPI, bank transfer, or cash as soon as the items are weighed at your door.',
  },
  {
    q: 'Can I change my pickup slot after booking?',
    a: 'Yes. Use the Reschedule button on your active booking card any time before the collector arrives.',
  },
];

export const HomeBookPickup: React.FC<HomeBookPickupProps> = ({
  activeBooking,
  onBookingCreated,
  onNavigateToRates,
  onNavigateToCollector,
  onNavigateToVision,
  selectedCityName,
  societies = SOCIETY_SCHEDULES,
  societiesSource = 'fallback',
  onOpenReschedule,
  onOpenCancel,
  savedAddresses = [],
  prefilledItems = null,
  onOpenGatePass,
  onOpenBulkEstimator,
  onOpenVoiceAssistant,
  onOpenEwasteDiagnostic,
  onOpenDropBoxLocator,
  currentUser = null,
  onNavigateToAccount,
  onRequireAuth,
}) => {
  const { isLiteMode } = useLiteMode();
  const prefersReduced = useReducedMotion();
  const staticMode = Boolean(isLiteMode || prefersReduced);

  const citySocieties = React.useMemo(
    () => filterSocietiesForCity(societies, selectedCityName),
    [societies, selectedCityName]
  );
  const [selectedSocietyId, setSelectedSocietyId] = useState<string>(
    () => citySocieties[0]?.id || 'soc-blr-green-glen'
  );
  const selectedSociety =
    citySocieties.find((s) => s.id === selectedSocietyId) || citySocieties[0];
  const societyWeeklyDay = selectedSociety.weeklyCollectionDay || selectedSociety.collectionDay;
  const nextBuildingDayInfo = getNextCollectionDateInfo(societyWeeklyDay);

  const [step, setStep] = useState<'1' | '2' | '3'>('1');
  const [selectedItems, setSelectedItems] = useState<{ [itemId: string]: number }>({
    'paper-newspaper': 12,
    'cardboard-carton': 6,
  });
  const [categoryFilter, setCategoryFilter] = useState<ScrapCategory>('all');
  const [selectedSlot, setSelectedSlot] = useState(
    selectedSociety.slots[1] || '11:00 AM - 01:00 PM'
  );
  const [frequency, setFrequency] = useState<BookingFrequency>('one_time');
  const [acceptSmallPickupFee, setAcceptSmallPickupFee] = useState(false);
  const [waitlistSavedMessage, setWaitlistSavedMessage] = useState<string | null>(() => {
    try {
      const raw = localStorage.getItem('rescrap_waitlist_basket');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as {
        societyName?: string;
        collectionDay?: string;
        shortfallInr?: number;
      };
      if (parsed && parsed.societyName && typeof parsed.shortfallInr === 'number' && parsed.shortfallInr > 0) {
        return `Saved waitlist reminder for ${parsed.societyName} (${parsed.collectionDay || 'weekly day'}): add ₹${parsed.shortfallInr} more scrap for free doorstep collection.`;
      }
    } catch {
      // ignore invalid storage payload
    }
    return null;
  });
  // Priority Pass is strictly tied to the user's saved subscription plan (no free local toggle)
  const isPriorityMember = Boolean(
    currentUser?.subscriptionActive &&
      currentUser?.subscriptionPlan &&
      currentUser.subscriptionPlan !== 'none'
  );
  const activeSubscriptionPlan = SUBSCRIPTION_PLANS.find(
    (p) => p.id === currentUser?.subscriptionPlan
  );

  const [addedUpsellIds, setAddedUpsellIds] = useState<string[]>([]);
  const [isAiAnalyzingPhoto, setIsAiAnalyzingPhoto] = useState(false);
  const [aiSuggestionMessage, setAiSuggestionMessage] = useState<string | null>(null);
  const [aiSuggestionTone, setAiSuggestionTone] = useState<'success' | 'info' | 'error'>('success');
  const [aiDailyLimit, setAiDailyLimit] = useState<number>(
    ECONOMICS_CONFIG.maxAiCallsPerUserPerDay
  );
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [customerName, setCustomerName] = useState('Kamalesh S');
  const [phone, setPhone] = useState('9876543210');
  const [addressLine, setAddressLine] = useState(
    savedAddresses[0]?.addressLine || 'Flat 402, Green Glen Heights, 24th Main, HSR Layout'
  );
  const [landmark, setLandmark] = useState(savedAddresses[0]?.landmark || 'Near NIFT BDA Complex');
  const [pincode, setPincode] = useState(savedAddresses[0]?.pincode || '560102');
  const [notes, setNotes] = useState('Packed neatly near entrance.');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [extrasOpen, setExtrasOpen] = useState(false);

  // Read live configured daily AI limit from the backend (falls back to economicsConfig)
  useEffect(() => {
    let active = true;
    fetch('/api/config/ai-limits')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (
          active &&
          data &&
          typeof data.maxAiCallsPerUserPerDay === 'number' &&
          data.maxAiCallsPerUserPerDay > 0
        ) {
          setAiDailyLimit(data.maxAiCallsPerUserPerDay);
        }
      })
      .catch(() => {
        // Offline fallback remains ECONOMICS_CONFIG.maxAiCallsPerUserPerDay
      });
    return () => {
      active = false;
    };
  }, []);

  // Enforce priority slot eligibility: if subscription becomes inactive, revert to a standard slot
  useEffect(() => {
    if (!isPriorityMember && isPrioritySlot(selectedSlot)) {
      setSelectedSlot(selectedSociety.slots[0] || '09:00 AM - 11:00 AM');
    }
  }, [isPriorityMember, selectedSlot, selectedSociety.slots]);

  // Sync default society whenever city or live Firestore societies change
  useEffect(() => {
    if (citySocieties.length > 0 && !citySocieties.some((s) => s.id === selectedSocietyId)) {
      const primary = citySocieties[0];
      setSelectedSocietyId(primary.id);
      setPincode(primary.pincode);
      const allowedSlots = isPriorityMember
        ? [...PRIORITY_MORNING_SLOTS, ...primary.slots]
        : primary.slots;
      if (allowedSlots.length > 0 && !allowedSlots.includes(selectedSlot)) {
        setSelectedSlot(primary.slots[0] || '09:00 AM - 11:00 AM');
      }
    }
  }, [citySocieties, selectedSocietyId, selectedSlot, isPriorityMember]);

  useEffect(() => {
    if (prefilledItems && Object.keys(prefilledItems).length > 0) {
      setSelectedItems(prefilledItems);
      setWaitlistSavedMessage(null);
    }
  }, [prefilledItems]);

  const filteredItems = SCRAP_ITEMS.filter(
    (item) => categoryFilter === 'all' || item.category === categoryFilter
  );

  const selectedList = SCRAP_ITEMS.filter((i) => (selectedItems[i.id] || 0) > 0);
  const totalWeight = selectedList.reduce((sum, i) => sum + (selectedItems[i.id] || 0), 0);
  const totalPayout = selectedList.reduce(
    (sum, i) => sum + (selectedItems[i.id] || 0) * i.ratePerKg,
    0
  );

  // Single-source-of-truth fee calculation from economicsConfig (handles min threshold, fee, and subscriber waiver)
  const feeBreakdown = computePickupFeeBreakdown(
    totalPayout,
    acceptSmallPickupFee,
    isPriorityMember
  );

  // Buy-Sell Spread and Margin Calculation
  const pickupMargin = calculatePickupMargin(
    selectedList.map((item) => ({
      itemId: item.id,
      category: item.category,
      estimatedWeightKg: selectedItems[item.id] || 0,
      ratePerKg: item.ratePerKg,
    })),
    ECONOMICS_CONFIG.defaultPartnerPayModel,
    feeBreakdown.pickupFeeInr
  );

  // Reset the small-pickup fee toggle & stored waitlist once scrap value meets or exceeds minimum
  useEffect(() => {
    if (!feeBreakdown.isBelowMinimum && acceptSmallPickupFee) {
      setAcceptSmallPickupFee(false);
    }
    if (!feeBreakdown.isBelowMinimum && waitlistSavedMessage) {
      setWaitlistSavedMessage(null);
      try {
        localStorage.removeItem('rescrap_waitlist_basket');
      } catch {
        // ignore storage errors
      }
    }
  }, [feeBreakdown.isBelowMinimum, acceptSmallPickupFee, waitlistSavedMessage]);

  const stepProgressScale = step === '1' ? 0.34 : step === '2' ? 0.67 : 1;

  const adjustWeight = (itemId: string, delta: number) => {
    soundFx.playClick();
    setWaitlistSavedMessage(null);
    setFormError(null);
    setSelectedItems((prev) => {
      const next = Math.max(0, (prev[itemId] || 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: next };
    });
  };

  const handleSaveWaitlistWhenMore = () => {
    soundFx.playClick();
    setAcceptSmallPickupFee(false);
    setFormError(null);
    const msg = `Saved! We'll notify you before ${nextBuildingDayInfo.pickupDateLabel} — add ₹${feeBreakdown.shortfallInr} more scrap for free doorstep collection in ${selectedSociety.name}.`;
    setWaitlistSavedMessage(msg);
    try {
      localStorage.setItem(
        'rescrap_waitlist_basket',
        JSON.stringify({
          societyId: selectedSociety.id,
          societyName: selectedSociety.name,
          collectionDay: societyWeeklyDay,
          selectedItems,
          estimatedGrossInr: Math.round(totalPayout),
          shortfallInr: feeBreakdown.shortfallInr,
          isWaitlistedForMore: true,
          savedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore storage quota errors
    }
  };

  const handleAcceptSmallFeeAndContinue = () => {
    soundFx.playClick();
    setWaitlistSavedMessage(null);
    setFormError(null);
    setAcceptSmallPickupFee(true);
    try {
      localStorage.removeItem('rescrap_waitlist_basket');
    } catch {
      // ignore storage errors
    }
    if (step === '1') {
      setStep('2');
    }
  };

  const handleSelectSociety = (societyId: string) => {
    const chosen = citySocieties.find((s) => s.id === societyId);
    if (!chosen) return;
    soundFx.playClick();
    setSelectedSocietyId(chosen.id);
    setPincode(chosen.pincode);
    if (!chosen.slots.includes(selectedSlot)) {
      setSelectedSlot(chosen.slots[0] || '11:00 AM - 01:00 PM');
    }
    if (!chosen.isClusterRoute) {
      setAddressLine((prev) =>
        prev.includes('Green Glen Heights') || prev.trim() === ''
          ? `Flat 402, ${chosen.name}, ${chosen.area}`
          : prev
      );
      setLandmark(chosen.area);
    }
  };

  const handleAddUpsell = (upsell: (typeof HIGH_VALUE_UPSELL_ITEMS)[0]) => {
    soundFx.playClick();
    setSelectedItems((prev) => ({
      ...prev,
      [upsell.id]: (prev[upsell.id] || 0) + upsell.defaultWeightKg,
    }));
    setAddedUpsellIds((prev) => (prev.includes(upsell.id) ? prev : [...prev, upsell.id]));
    setAiSuggestionTone('success');
    setAiSuggestionMessage(
      `Added +${upsell.defaultWeightKg} kg ${upsell.name}! Your estimated payout is higher.`
    );
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAiSuggestionTone('error');
      setAiSuggestionMessage('Please select a valid JPG, PNG, or WebP photo. Nothing was added.');
      e.target.value = '';
      return;
    }

    const fbUser = auth.currentUser;
    if (!fbUser) {
      setAiSuggestionTone('info');
      setAiSuggestionMessage('Please sign in to scan photos with AI Vision. Nothing was added.');
      onRequireAuth?.();
      e.target.value = '';
      return;
    }

    setIsAiAnalyzingPhoto(true);
    setAiSuggestionTone('info');
    setAiSuggestionMessage(
      'AI Vision scanning photo for e-waste, metals, books, old clothes, and small appliances...'
    );

    try {
      const [compressedDataUrl, token] = await Promise.all([
        compressUpsellPhoto(file),
        fbUser.getIdToken(),
      ]);

      const res = await fetch('/api/suggest-high-value-items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          image: compressedDataUrl,
          cityName: selectedCityName,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      const payload = contentType.includes('application/json')
        ? await res.json().catch(() => ({}))
        : {};

      if (typeof payload.maxDailyLimit === 'number' && payload.maxDailyLimit > 0) {
        setAiDailyLimit(payload.maxDailyLimit);
      }

      if (res.status === 401) {
        setAiSuggestionTone('error');
        setAiSuggestionMessage('Your sign-in session expired. Please sign in again to scan photos.');
        onRequireAuth?.();
        return;
      }

      if (res.status === 429) {
        const realLimit =
          typeof payload.maxDailyLimit === 'number' && payload.maxDailyLimit > 0
            ? payload.maxDailyLimit
            : aiDailyLimit;
        setAiSuggestionTone('error');
        setAiSuggestionMessage(
          payload.message ||
            `Daily AI scan limit reached (${realLimit} scans/day). You can still add high-value items below in 1 tap.`
        );
        return;
      }

      if (!res.ok || !payload.success) {
        // Never silently add copper or any fallback item when AI fails
        setAiSuggestionTone('error');
        setAiSuggestionMessage(
          payload.message ||
            'Could not analyze your photo right now. No items were added — you can pick items manually below.'
        );
        return;
      }

      const rawSuggestions = Array.isArray(payload.suggestions) ? payload.suggestions : [];
      const matchedItems: { id: string; name: string; weightKg: number }[] = [];

      rawSuggestions.forEach((s: { id?: string; name?: string; estimatedWeightKg?: number }) => {
        if (!s?.id) return;
        const catalogItem = SCRAP_ITEMS.find((si) => si.id === s.id);
        if (!catalogItem) return;
        const weightKg = Number(Math.max(0.5, Number(s.estimatedWeightKg) || 1).toFixed(1));
        matchedItems.push({
          id: catalogItem.id,
          name: catalogItem.name.split(' (')[0],
          weightKg,
        });
      });

      if (!payload.foundHighValueItems || matchedItems.length === 0) {
        // Honest empty state: add NOTHING to the basket
        setAiSuggestionTone('info');
        setAiSuggestionMessage(
          payload.summary ||
            'No high-value items (e-waste, metals, books, old clothes, or small appliances) were found in this photo. Nothing was added.'
        );
        return;
      }

      setSelectedItems((prev) => {
        const next = { ...prev };
        matchedItems.forEach((m) => {
          next[m.id] = Number(((next[m.id] || 0) + m.weightKg).toFixed(1));
        });
        return next;
      });
      setAddedUpsellIds((prev) => {
        const next = [...prev];
        matchedItems.forEach((m) => {
          if (!next.includes(m.id)) next.push(m.id);
        });
        return next;
      });

      const cacheTag = payload.cached ? ' (cached)' : '';
      const addedSummary = matchedItems
        .slice(0, 3)
        .map((m) => `${m.name} (+${m.weightKg} kg)`)
        .join(', ');
      setAiSuggestionTone('success');
      setAiSuggestionMessage(`AI detected${cacheTag}: ${addedSummary} — added to your basket.`);
      soundFx.playPayoutSuccess();
    } catch (err) {
      console.warn('High-value AI photo scan error:', err);
      // Never silently add copper or any fallback item on network/parse error
      setAiSuggestionTone('error');
      setAiSuggestionMessage(
        'Could not scan your photo right now. No items were added — you can pick any item manually below.'
      );
    } finally {
      setIsAiAnalyzingPhoto(false);
      e.target.value = '';
    }
  };

  const handleConfirmBooking = () => {
    if (totalWeight <= 0) {
      setFormError('Please add at least 1 kg of scrap to schedule a pickup.');
      setStep('1');
      return;
    }
    if (!isPriorityMember && isPrioritySlot(selectedSlot)) {
      setFormError(
        'Early-morning priority slots (07:00 AM - 09:00 AM) are reserved for active Priority subscribers. Please select a standard building slot or activate a plan in Account.'
      );
      setStep('2');
      return;
    }
    if (feeBreakdown.isBelowMinimum && !acceptSmallPickupFee && !isPriorityMember) {
      setFormError(
        `Minimum free pickup is ₹${ECONOMICS_CONFIG.minPickupValueInr}. Choose "We'll collect when you have more" or add the ₹${ECONOMICS_CONFIG.smallPickupFeeInr} pickup fee to continue.`
      );
      return;
    }
    if (!customerName.trim() || phone.trim().length < 10 || !addressLine.trim()) {
      setFormError('Please enter your name, a valid 10-digit phone number, and pickup address.');
      setStep('2');
      return;
    }

    setFormError(null);
    setIsSubmitting(true);
    soundFx.playPayoutSuccess();

    const estWeightRounded = Number(totalWeight.toFixed(1));
    const partnerPayModel = ECONOMICS_CONFIG.defaultPartnerPayModel;
    const partnerPayInr = calculatePartnerPay(estWeightRounded, 1, partnerPayModel);

    const newBooking: Booking = {
      id: `BK-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: customerName.trim(),
      phone: phone.trim(),
      city: selectedCityName,
      address: addressLine.trim(),
      landmark: landmark.trim(),
      pincode: pincode.trim() || selectedSociety.pincode || '560102',
      societyId: selectedSociety.id,
      societyName: selectedSociety.name,
      collectionDay: societyWeeklyDay,
      pickupDate: nextBuildingDayInfo.pickupDateLabel,
      slot: selectedSlot,
      selectedItems: selectedList.map((item) => ({
        itemId: item.id,
        itemName: item.name,
        category: item.category,
        estimatedWeightKg: selectedItems[item.id] || 0,
        ratePerKg: item.ratePerKg,
      })),
      estimatedWeightTotal: estWeightRounded,
      estimatedPayoutTotal: feeBreakdown.netPayoutInr,
      pickupFeeInr: feeBreakdown.pickupFeeInr,
      isWaitlistedForMore: false,
      partnerPayModel,
      partnerPayInr,
      // Save buy-sell spread metrics (wholesale revenue, spread margin INR, and spread margin %)
      wholesaleRevenueInr: pickupMargin.grossWholesaleRevenueInr,
      marginInr: pickupMargin.grossMarginInr,
      marginPercentage: pickupMargin.grossMarginPct,
      upsellItemsAdded: addedUpsellIds,
      otp: String(Math.floor(1000 + Math.random() * 9000)),
      status: 'collector_en_route',
      collectorId: PRIMARY_COLLECTOR.id,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
      frequency,
      isRecurring: frequency !== 'one_time',
      recurringDay: `Every ${societyWeeklyDay}`,
      collectorVerified: false,
      etaMinutes: 7,
      distanceKm: 1.4,
    };

    setTimeout(() => {
      setIsSubmitting(false);
      onBookingCreated(newBooking);
    }, 300);
  };

  const slots = selectedSociety.slots;

  const categories: { id: ScrapCategory; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'paper', label: 'Paper' },
    { id: 'cardboard', label: 'Cardboard' },
    { id: 'plastic', label: 'Plastic' },
    { id: 'metal', label: 'Metals' },
    { id: 'ewaste', label: 'E-Waste' },
  ];

  return (
    <div className="max-w-6xl mx-auto pt-4 pb-24 lg:pb-16 space-y-12">

      {/* Active Pickup Banner */}
      {activeBooking && activeBooking.status !== 'cancelled' && (
        <UnfoldReveal>
          <div className="bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#D97706] dark:text-[#FBBF24]">
                <Truck className="w-4 h-4" />
                <span>Collector En Route · {activeBooking.id}</span>
                <span aria-hidden="true">·</span>
                <span className="font-data text-[#1B4332] dark:text-[#40916C]">
                  OTP {activeBooking.otp}
                </span>
              </div>
              <p className="text-sm font-medium text-[#1E293B] dark:text-[#F1F5F3]">
                {activeBooking.pickupDate} · {activeBooking.slot} · {activeBooking.address}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onNavigateToCollector}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] dark:text-[#0F1714] text-xs font-semibold cursor-pointer"
              >
                Track &amp; Weigh
              </button>
              {onOpenGatePass && (
                <button
                  type="button"
                  onClick={onOpenGatePass}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E2E8E5] dark:border-[#263630] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] text-xs font-medium text-[#1E293B] dark:text-[#F1F5F3] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#1B4332] dark:text-[#40916C]" />
                  <span>Gate Pass</span>
                </button>
              )}
              {onOpenReschedule && (
                <button
                  type="button"
                  onClick={onOpenReschedule}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E2E8E5] dark:border-[#263630] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] text-xs font-medium text-[#52635C] dark:text-[#94A39E] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reschedule</span>
                </button>
              )}
              {onOpenCancel && (
                <button
                  type="button"
                  onClick={onOpenCancel}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E2E8E5] dark:border-[#263630] hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-medium text-[#DC2626] dark:text-[#F87171] inline-flex items-center gap-1 cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
              )}
            </div>
          </div>
        </UnfoldReveal>
      )}

      {/* Hero */}
      <PageHero
        id="overview"
        eyebrow={`${selectedCityName} Doorstep Service`}
        title="Book a pickup in 3 calm steps"
        supportText={`Book into your building's fixed weekly ReScrap day. Free pickup on ₹${ECONOMICS_CONFIG.minPickupValueInr}+ orders, paid straight to UPI.`}
        stat={{
          label: 'Net Estimated Payout',
          value: feeBreakdown.netPayoutInr,
          prefix: '₹',
          note:
            feeBreakdown.pickupFeeInr > 0
              ? `${totalWeight.toFixed(1)} kg · ₹${feeBreakdown.pickupFeeInr} small-pickup fee applied`
              : feeBreakdown.isBelowMinimum
              ? `${totalWeight.toFixed(1)} kg · Add ₹${feeBreakdown.shortfallInr} more for free pickup`
              : `${totalWeight.toFixed(1)} kg selected · Free building pickup`,
        }}
        actions={
          <button
            type="button"
            onClick={() => document.getElementById('book-flow')?.scrollIntoView({ behavior: 'smooth' })}
            className={SURFACE.primaryCta}
          >
            <span>Start booking below</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        }
        moreActions={
          <>
            <button
              type="button"
              onClick={onNavigateToRates}
              className={SURFACE.outlineCta}
            >
              <span>Check today&apos;s rates</span>
            </button>
            {onNavigateToVision && (
              <button
                type="button"
                onClick={onNavigateToVision}
                className={SURFACE.outlineCta}
              >
                <Camera className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                <span>AI Scrap Scanner</span>
              </button>
            )}
            {onOpenVoiceAssistant && (
              <button
                type="button"
                onClick={onOpenVoiceAssistant}
                className={SURFACE.outlineCta}
              >
                <Mic className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                <span>Voice Assistant</span>
              </button>
            )}
            {onOpenEwasteDiagnostic && (
              <button
                type="button"
                onClick={onOpenEwasteDiagnostic}
                className={SURFACE.outlineCta}
              >
                <Cpu className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                <span>E-waste Check</span>
              </button>
            )}
            {onOpenBulkEstimator && (
              <button
                type="button"
                onClick={onOpenBulkEstimator}
                className={SURFACE.outlineCta}
              >
                <Building2 className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                <span>Society Bulk</span>
              </button>
            )}
            {onOpenDropBoxLocator && (
              <button
                type="button"
                onClick={onOpenDropBoxLocator}
                className={SURFACE.outlineCta}
              >
                <Compass className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                <span>Drop-Box Finder</span>
              </button>
            )}
          </>
        }
      />

      {/* Interactive 3-Step Wizard */}
      <section id="book-flow" className="scroll-mt-32 space-y-8">
        {/* Progress Bar + 3-Step Wizard Controls */}
        <div className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
              {[
                { id: '1' as const, label: '1. What do you have' },
                { id: '2' as const, label: '2. Pick your slot' },
                { id: '3' as const, label: '3. Confirm and get paid' },
              ].map((s, idx) => {
                const currentNum = Number(step);
                const itemNum = idx + 1;
                const isActive = step === s.id;
                const isDone = itemNum < currentNum;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setStep(s.id);
                    }}
                    className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] border-transparent'
                        : isDone
                        ? 'bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#95D5B2] border-[#1B4332]/25 dark:border-[#40916C]/35'
                        : 'bg-[#F7FAF8] dark:bg-[#0F1714] text-[#52635C] dark:text-[#94A39E] border-[#E2E8E5] dark:border-[#263630]'
                    }`}
                  >
                    {isDone && <Check className="w-4 h-4 shrink-0" />}
                    <span className="truncate">{s.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-2 pl-1">
              <span className="text-sm text-[#52635C] dark:text-[#94A39E]">
                {feeBreakdown.pickupFeeInr > 0 ? 'Net payout:' : 'Est. payout:'}
              </span>
              <span className="font-data tabular-nums text-xl font-bold text-[#1B4332] dark:text-[#40916C]">
                <CountUp value={feeBreakdown.netPayoutInr} prefix="₹" />
              </span>
            </div>
          </div>

          {/* Building Scheduled Day Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#1B4332]/15 dark:border-[#40916C]/30 text-sm">
            <div className="flex items-center gap-2 text-[#1B4332] dark:text-[#95D5B2] font-semibold">
              <Building2 className="w-4 h-4 shrink-0" />
              <span>
                Next ReScrap day in your building: {societyWeeklyDay} (
                {nextBuildingDayInfo.formattedDate})
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setStep('2');
              }}
              className="min-h-[44px] text-left sm:text-right text-sm font-medium text-[#52635C] dark:text-[#94A39E] hover:text-[#1B4332] dark:hover:text-[#40916C] underline cursor-pointer"
            >
              {selectedSociety.name} · Change society
              {societiesSource === 'fallback' ? ' (Offline list)' : ''}
            </button>
          </div>

          <div className="h-2 rounded-full bg-[#EEF4F0] dark:bg-[#0F1714] overflow-hidden">
            <motion.div
              initial={false}
              animate={{ scaleX: stepProgressScale }}
              transition={{ duration: staticMode ? 0.1 : MOTION_CONFIG.duration.base, ease: MOTION_CONFIG.ease }}
              className="h-full w-full origin-left rounded-full bg-[#1B4332] dark:bg-[#40916C]"
            />
          </div>
        </div>

        {formError && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-sm text-[#DC2626] dark:text-[#F87171]">
            {formError}
          </div>
        )}

        {/* Main Layout: Step Content + Sticky Cash Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl p-6 sm:p-8 overflow-hidden">
              <AnimatePresence mode="wait">
                {step === '1' && (
                  <motion.div
                    key="step-1"
                    initial={staticMode ? { opacity: 0 } : { opacity: 0, y: 12 }}
                    animate={staticMode ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={staticMode ? { opacity: 0 } : { opacity: 0, y: -12 }}
                    transition={{ duration: staticMode ? 0.14 : 0.28, ease: MOTION_CONFIG.ease }}
                    className="space-y-8"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <h2 className="font-display text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                        1. What do you have
                      </h2>
                      <div className="flex items-center gap-4">
                        {selectedList.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playClick();
                              setSelectedItems({});
                            }}
                            className="min-h-[44px] px-2 text-sm font-medium text-[#52635C] dark:text-[#94A39E] hover:text-[#DC2626] dark:hover:text-[#F87171] cursor-pointer"
                          >
                            Clear all
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onNavigateToRates}
                          className="min-h-[44px] px-2 text-sm font-semibold text-[#1B4332] dark:text-[#40916C] hover:underline cursor-pointer"
                        >
                          View rate card
                        </button>
                      </div>
                    </div>

                    {/* 1-Tap Household Presets */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {[
                        {
                          id: 'monthly-raddi',
                          title: 'Monthly Raddi',
                          desc: '12 kg News + 6 kg Cartons',
                          items: { 'paper-newspaper': 12, 'cardboard-carton': 6 },
                        },
                        {
                          id: 'move-out',
                          title: 'Move-Out Cartons',
                          desc: '20 kg Boxes + 6 kg Books',
                          items: { 'cardboard-carton': 20, 'paper-books': 6 },
                        },
                        {
                          id: 'kitchen-mix',
                          title: 'Kitchen & Bottles',
                          desc: '5 kg PET + 5 kg Iron + 4 kg Glass',
                          items: { 'plastic-pet': 5, 'metal-iron': 5, 'glass-bottles': 4 },
                        },
                      ].map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            soundFx.playClick();
                            setSelectedItems(preset.items);
                          }}
                          className="min-h-[64px] p-4 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] hover:border-[#1B4332] dark:hover:border-[#40916C] text-left transition-colors cursor-pointer"
                        >
                          <div className="text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                            {preset.title}
                          </div>
                          <div className="text-sm text-[#52635C] dark:text-[#94A39E] mt-1">
                            {preset.desc}
                          </div>
                        </button>
                      ))}
                    </div>

                    <FoldSpecTabs
                      layoutGroupId="pickup-cat-filter"
                      value={categoryFilter}
                      onChange={setCategoryFilter}
                      options={categories}
                    />

                    {/* Selectable Item Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {filteredItems.map((item) => {
                        const qty = selectedItems[item.id] || 0;
                        const itemPayout = Math.round(qty * item.ratePerKg);
                        const isSelected = qty > 0;
                        const Icon =
                          CATEGORY_ICON_MAP[item.category as keyof typeof CATEGORY_ICON_MAP] ||
                          Package;

                        return (
                          <div
                            key={item.id}
                            className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
                              isSelected
                                ? 'bg-[#EEF4F0]/80 dark:bg-[#20302A]/80 border-[#1B4332] dark:border-[#40916C]'
                                : 'bg-[#F7FAF8] dark:bg-[#0F1714] border-[#E2E8E5] dark:border-[#263630]'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div
                                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
                                    : 'bg-white dark:bg-[#182420] text-[#1B4332] dark:text-[#40916C] border border-[#E2E8E5] dark:border-[#263630]'
                                }`}
                              >
                                <Icon className="w-5 h-5" />
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="font-semibold text-sm text-[#1E293B] dark:text-[#F1F5F3] leading-snug">
                                  {item.name}
                                </div>
                                <div className="text-sm text-[#52635C] dark:text-[#94A39E] mt-1 flex flex-wrap items-center gap-2">
                                  <span className="font-data font-bold text-[#1B4332] dark:text-[#40916C]">
                                    ₹{item.ratePerKg}/kg
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{item.demandLevel} demand</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E2E8E5]/70 dark:border-[#263630]">
                              <span className="font-data text-sm font-semibold text-[#1B4332] dark:text-[#40916C]">
                                {isSelected ? `+₹${itemPayout}` : 'Tap + to add'}
                              </span>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  aria-label={`Decrease ${item.name} weight`}
                                  onClick={() => adjustWeight(item.id, -1)}
                                  className="w-11 h-11 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center text-[#1E293B] dark:text-[#F1F5F3] cursor-pointer"
                                >
                                  <Minus className="w-4 h-4" />
                                </button>
                                <span className="w-14 text-center font-data text-sm font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                                  {qty} kg
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Increase ${item.name} weight`}
                                  onClick={() => adjustWeight(item.id, 2)}
                                  className="w-11 h-11 rounded-xl border border-[#1B4332]/25 dark:border-[#40916C]/35 bg-white dark:bg-[#182420] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center text-[#1B4332] dark:text-[#40916C] cursor-pointer"
                                >
                                  <Plus className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Minimum Pickup Value Gate (< ₹250) */}
                    {feeBreakdown.isBelowMinimum && (
                      <div className="rounded-2xl border border-[#1B4332]/25 dark:border-[#40916C]/35 bg-[#EEF4F0] dark:bg-[#14201C] p-6 space-y-4">
                        <div className="flex items-start gap-3">
                          <AlertCircle className="w-5 h-5 text-[#1B4332] dark:text-[#40916C] shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <h3 className="text-base font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                              Estimated value is ₹{Math.round(totalPayout)} (under ₹
                              {ECONOMICS_CONFIG.minPickupValueInr} free-pickup minimum)
                            </h3>
                            <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
                              Add ₹{feeBreakdown.shortfallInr} more scrap for free doorstep collection, or choose an option below:
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            id="btn-waitlist-when-more"
                            onClick={handleSaveWaitlistWhenMore}
                            className={SURFACE.outlineCta}
                          >
                            <BellRing className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                            <span>We&apos;ll collect when you have more</span>
                          </button>

                          <button
                            type="button"
                            id="btn-add-small-pickup-fee"
                            onClick={handleAcceptSmallFeeAndContinue}
                            className={SURFACE.primaryCta}
                          >
                            {acceptSmallPickupFee ? (
                              <>
                                <Check className="w-4 h-4" />
                                <span>₹{ECONOMICS_CONFIG.smallPickupFeeInr} Pickup Fee Added</span>
                              </>
                            ) : (
                              <>
                                <span>
                                  Add ₹{ECONOMICS_CONFIG.smallPickupFeeInr} pickup fee &amp; continue
                                </span>
                                <ArrowRight className="w-4 h-4" />
                              </>
                            )}
                          </button>
                        </div>

                        {waitlistSavedMessage && (
                          <div className="p-4 rounded-xl bg-white dark:bg-[#182420] border border-[#1B4332]/25 text-sm font-medium text-[#1B4332] dark:text-[#95D5B2]">
                            {waitlistSavedMessage}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          setStep('2');
                        }}
                        className={SURFACE.primaryCta}
                      >
                        <span>Continue to Pick your slot</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                )}

                {step === '2' && (
                  <motion.div
                    key="step-2"
                    initial={staticMode ? { opacity: 0 } : { opacity: 0, y: 12 }}
                    animate={staticMode ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={staticMode ? { opacity: 0 } : { opacity: 0, y: -12 }}
                    transition={{ duration: staticMode ? 0.14 : 0.28, ease: MOTION_CONFIG.ease }}
                    className="space-y-8"
                  >
                    <h2 className="font-display text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                      2. Pick your slot
                    </h2>

                    {/* Fixed Weekly Collection Day by Society */}
                    <div className="p-6 rounded-2xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#1B4332]/20 dark:border-[#40916C]/30 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <label
                          htmlFor="select-society-schedule"
                          className="text-sm font-semibold text-[#1B4332] dark:text-[#95D5B2] flex items-center gap-2"
                        >
                          <Building2 className="w-4 h-4" />
                          <span>Your Apartment Society / Zone ({selectedCityName})</span>
                        </label>
                        <span className="text-sm font-semibold text-[#1B4332] dark:text-[#40916C]">
                          Next ReScrap day in your building: {societyWeeklyDay} (
                          {nextBuildingDayInfo.formattedDate})
                        </span>
                      </div>

                      <select
                        id="select-society-schedule"
                        value={selectedSociety.id}
                        onChange={(e) => handleSelectSociety(e.target.value)}
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] text-sm font-medium text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                      >
                        {citySocieties.map((soc) => (
                          <option key={soc.id} value={soc.id}>
                            {soc.name} ({soc.area}) — Every {soc.weeklyCollectionDay || soc.collectionDay}
                          </option>
                        ))}
                      </select>

                      <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
                        We collect from homes in {selectedSociety.name} together every{' '}
                        <strong className="text-[#1E293B] dark:text-[#F1F5F3]">
                          {societyWeeklyDay}
                        </strong>{' '}
                        to cut trips and keep payouts high.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-[#52635C] dark:text-[#94A39E] flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                          <span>Assigned Building Day</span>
                        </label>
                        <div className="min-h-[44px] px-4 py-3 rounded-xl bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] text-sm font-semibold flex items-center justify-between">
                          <span>{nextBuildingDayInfo.pickupDateLabel}</span>
                          <span className="opacity-85">Fixed Weekly</span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-[#52635C] dark:text-[#94A39E]">
                          Frequency
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { id: 'one_time', label: 'One-time' },
                            { id: 'bi_weekly', label: 'Bi-weekly' },
                            { id: 'monthly', label: 'Monthly' },
                          ].map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setFrequency(f.id as BookingFrequency)}
                              className={`min-h-[44px] py-2.5 rounded-xl text-sm font-semibold border cursor-pointer transition-colors ${
                                frequency === f.id
                                  ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] border-[#1B4332] dark:border-[#40916C]'
                                  : 'bg-white dark:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3] border-[#E2E8E5] dark:border-[#263630]'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-sm font-semibold text-[#52635C] dark:text-[#94A39E] flex items-center gap-2">
                          <Clock className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                          <span>
                            Available Slots for {societyWeeklyDay} ({nextBuildingDayInfo.formattedDate})
                          </span>
                        </label>
                        {!isPriorityMember && onNavigateToAccount && (
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playClick();
                              onNavigateToAccount();
                            }}
                            className="min-h-[44px] text-sm font-semibold text-[#1B4332] dark:text-[#40916C] hover:underline cursor-pointer"
                          >
                            Unlock 7–9 AM Priority slot →
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Early-morning priority slots: strictly enforced for active subscribers only */}
                        {PRIORITY_MORNING_SLOTS.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            disabled={!isPriorityMember}
                            onClick={() => {
                              if (!isPriorityMember) return;
                              soundFx.playClick();
                              setSelectedSlot(slot);
                            }}
                            className={`min-h-[48px] px-4 py-3 rounded-xl text-sm font-semibold border text-left transition-colors flex items-center justify-between gap-2 ${
                              !isPriorityMember
                                ? 'bg-[#F7FAF8] dark:bg-[#0F1714] text-[#94A39E] border-[#E2E8E5] dark:border-[#263630] opacity-75 cursor-not-allowed'
                                : selectedSlot === slot
                                ? 'bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#95D5B2] border-[#1B4332] dark:border-[#40916C] cursor-pointer'
                                : 'bg-white dark:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3] border-[#E2E8E5] dark:border-[#263630] cursor-pointer'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2">
                              {isPriorityMember ? (
                                <Crown className="w-4 h-4 text-[#1B4332] dark:text-[#40916C] shrink-0" />
                              ) : (
                                <Lock className="w-4 h-4 shrink-0" />
                              )}
                              <span>{slot}</span>
                            </span>
                            <span className="text-sm font-medium shrink-0">
                              {isPriorityMember ? 'Priority' : 'Subscribers'}
                            </span>
                          </button>
                        ))}

                        {slots.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => {
                              soundFx.playClick();
                              setSelectedSlot(slot);
                            }}
                            className={`min-h-[48px] px-4 py-3 rounded-xl text-sm font-semibold border text-left transition-colors cursor-pointer ${
                              selectedSlot === slot
                                ? 'bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#95D5B2] border-[#1B4332] dark:border-[#40916C]'
                                : 'bg-white dark:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3] border-[#E2E8E5] dark:border-[#263630]'
                            }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>

                    {savedAddresses.length > 0 && (
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-[#52635C] dark:text-[#94A39E] flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                          <span>Saved Addresses</span>
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {savedAddresses.map((addr) => (
                            <button
                              key={addr.id}
                              type="button"
                              onClick={() => {
                                setAddressLine(addr.addressLine);
                                setLandmark(addr.landmark || '');
                                setPincode(addr.pincode);
                              }}
                              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium border cursor-pointer ${
                                addressLine === addr.addressLine
                                  ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] border-[#1B4332] dark:border-[#40916C]'
                                  : 'bg-[#F7FAF8] dark:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3] border-[#E2E8E5] dark:border-[#263630]'
                              }`}
                            >
                              {addr.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-semibold text-[#52635C] dark:text-[#94A39E] mb-2">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#0F1714] text-sm text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-[#52635C] dark:text-[#94A39E] mb-2">
                          Phone Number
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#0F1714] text-sm font-data text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-[#52635C] dark:text-[#94A39E] mb-2">
                        Street / Flat / Society
                      </label>
                      <input
                        type="text"
                        value={addressLine}
                        onChange={(e) => setAddressLine(e.target.value)}
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#0F1714] text-sm text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-semibold text-[#52635C] dark:text-[#94A39E] mb-2">
                          Landmark
                        </label>
                        <input
                          type="text"
                          value={landmark}
                          onChange={(e) => setLandmark(e.target.value)}
                          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#0F1714] text-sm text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-[#52635C] dark:text-[#94A39E] mb-2">
                          Pincode
                        </label>
                        <input
                          type="text"
                          value={pincode}
                          onChange={(e) => setPincode(e.target.value)}
                          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#0F1714] text-sm font-data text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                        />
                      </div>
                    </div>

                    <div className="pt-4 flex items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => setStep('1')}
                        className={SURFACE.outlineCta}
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Back</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStep('3')}
                        className={SURFACE.primaryCta}
                      >
                        <span>Continue to Confirm</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                )}

                {step === '3' && (
                  <motion.div
                    key="step-3"
                    initial={staticMode ? { opacity: 0 } : { opacity: 0, y: 12 }}
                    animate={staticMode ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={staticMode ? { opacity: 0 } : { opacity: 0, y: -12 }}
                    transition={{ duration: staticMode ? 0.14 : 0.28, ease: MOTION_CONFIG.ease }}
                    className="space-y-8"
                  >
                    <h2 className="font-display text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                      3. Confirm and get paid
                    </h2>

                    <div className="divide-y divide-[#E2E8E5] dark:divide-[#263630] text-sm">
                      <div className="py-4 flex justify-between gap-4">
                        <span className="text-[#52635C] dark:text-[#94A39E]">Contact</span>
                        <span className="font-medium text-[#1E293B] dark:text-[#F1F5F3] text-right">
                          {customerName} · {phone}
                        </span>
                      </div>
                      <div className="py-4 flex justify-between gap-4">
                        <span className="text-[#52635C] dark:text-[#94A39E]">Address</span>
                        <span className="font-medium text-[#1E293B] dark:text-[#F1F5F3] text-right max-w-sm">
                          {addressLine}, {selectedCityName} {pincode}
                        </span>
                      </div>
                      <div className="py-4 flex justify-between gap-4">
                        <span className="text-[#52635C] dark:text-[#94A39E]">Society</span>
                        <span className="font-medium text-[#1E293B] dark:text-[#F1F5F3] text-right">
                          {selectedSociety.name}
                        </span>
                      </div>
                      <div className="py-4 flex justify-between gap-4">
                        <span className="text-[#52635C] dark:text-[#94A39E]">Building Slot</span>
                        <span className="font-medium text-[#1E293B] dark:text-[#F1F5F3] text-right">
                          {nextBuildingDayInfo.pickupDateLabel} · {selectedSlot}
                        </span>
                      </div>
                      <div className="py-4 flex justify-between gap-4">
                        <span className="text-[#52635C] dark:text-[#94A39E]">Net Estimated UPI Payout</span>
                        <span className="font-data text-lg font-bold text-[#1B4332] dark:text-[#40916C] text-right">
                          ₹{feeBreakdown.netPayoutInr}
                        </span>
                      </div>
                      <div className="py-4 flex justify-between gap-4 items-center">
                        <span className="text-[#52635C] dark:text-[#94A39E]">Gate Notes</span>
                        <input
                          type="text"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Optional gate/lift instructions"
                          className="min-h-[44px] text-right border-b border-[#E2E8E5] dark:border-[#263630] bg-transparent focus:border-[#1B4332] dark:focus:border-[#40916C] focus:outline-none text-sm text-[#1E293B] dark:text-[#F1F5F3] w-56 sm:w-64"
                        />
                      </div>
                    </div>

                    {feeBreakdown.isBelowMinimum && !acceptSmallPickupFee && !isPriorityMember && (
                      <div className="rounded-2xl border border-[#1B4332]/25 dark:border-[#40916C]/35 bg-[#EEF4F0] dark:bg-[#14201C] p-6 space-y-4">
                        <p className="text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                          Your scrap total is ₹{Math.round(totalPayout)} (below ₹
                          {ECONOMICS_CONFIG.minPickupValueInr} minimum). Choose how to proceed:
                        </p>
                        <div className="flex flex-wrap gap-3">
                          <button
                            type="button"
                            onClick={handleSaveWaitlistWhenMore}
                            className={SURFACE.outlineCta}
                          >
                            We&apos;ll collect when you have more
                          </button>
                          <button
                            type="button"
                            onClick={() => setAcceptSmallPickupFee(true)}
                            className={SURFACE.primaryCta}
                          >
                            Add ₹{ECONOMICS_CONFIG.smallPickupFeeInr} pickup fee &amp; continue
                          </button>
                        </div>
                        {waitlistSavedMessage && (
                          <p className="text-sm font-medium text-[#1B4332] dark:text-[#95D5B2]">
                            {waitlistSavedMessage}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="pt-4 flex items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => setStep('2')}
                        className={SURFACE.outlineCta}
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Edit Slot</span>
                      </button>
                      <button
                        type="button"
                        disabled={
                          isSubmitting ||
                          (feeBreakdown.isBelowMinimum && !acceptSmallPickupFee && !isPriorityMember)
                        }
                        onClick={handleConfirmBooking}
                        className={`${SURFACE.primaryCta} disabled:opacity-50 disabled:cursor-not-allowed`}
                      >
                        <Check className="w-4 h-4" />
                        <span>{isSubmitting ? 'Confirming...' : 'Confirm Pickup'}</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Collapsed "Extras" Disclosure: High-Value Upsells, Priority Pass, and Fee/Margin Details */}
            <div className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] overflow-hidden">
              <button
                type="button"
                id="btn-toggle-booking-extras"
                aria-expanded={extrasOpen}
                onClick={() => {
                  soundFx.playClick();
                  setExtrasOpen((prev) => !prev);
                }}
                className="w-full min-h-[56px] px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F7FAF8] dark:hover:bg-[#14201C] transition-colors cursor-pointer"
              >
                <div className="space-y-0.5">
                  <span className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3] block">
                    Extras
                  </span>
                  <span className="text-sm text-[#52635C] dark:text-[#94A39E]">
                    High-value upsells &amp; AI photo scan, Priority Pass, and full fee breakdown
                  </span>
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-[#1B4332] dark:text-[#40916C] shrink-0 transition-transform duration-200 ${
                    extrasOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {extrasOpen && (
                <div className="px-6 pb-6 pt-2 border-t border-[#E2E8E5] dark:border-[#263630] space-y-8">
                  {/* High-value upsell + AI Photo Suggestion */}
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                          <h3 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                            Anything else? Add high-value scrap
                          </h3>
                        </div>
                        <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
                          Old laptops, mixers, copper wire, books, and clothes pay higher rates and help you reach free pickup.
                        </p>
                      </div>

                      <div className="shrink-0">
                        <input
                          type="file"
                          ref={fileInputRef}
                          onChange={handlePhotoFileChange}
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                        />
                        <button
                          type="button"
                          id="btn-ai-upsell-photo"
                          disabled={isAiAnalyzingPhoto}
                          onClick={() => {
                            soundFx.playClick();
                            fileInputRef.current?.click();
                          }}
                          className={`${SURFACE.outlineCta} disabled:opacity-50`}
                        >
                          <UploadCloud className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                          <span>{isAiAnalyzingPhoto ? 'Analyzing Photo...' : 'Scan Photo with AI'}</span>
                        </button>
                      </div>
                    </div>

                    {aiSuggestionMessage && (
                      <div
                        className={`p-4 rounded-xl border text-sm font-medium flex items-center justify-between gap-3 ${
                          aiSuggestionTone === 'error'
                            ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/50 text-[#DC2626] dark:text-[#F87171]'
                            : 'bg-[#EEF4F0] dark:bg-[#14201C] border-[#1B4332]/25 dark:border-[#40916C]/35 text-[#1B4332] dark:text-[#95D5B2]'
                        }`}
                      >
                        <span>{aiSuggestionMessage}</span>
                        <button
                          type="button"
                          onClick={() => setAiSuggestionMessage(null)}
                          aria-label="Dismiss AI scan message"
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center opacity-70 hover:opacity-100 text-sm cursor-pointer shrink-0"
                        >
                          ✕
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {HIGH_VALUE_UPSELL_ITEMS.map((upsell) => {
                        const inBasket = (selectedItems[upsell.id] || 0) > 0;
                        const qty = selectedItems[upsell.id] || 0;
                        const iconMap: Record<string, typeof Zap> = {
                          Zap,
                          Laptop,
                          Flame,
                          Tv,
                          BookOpen,
                          Shirt,
                        };
                        const UpsellIcon = iconMap[upsell.iconName] || Sparkles;

                        return (
                          <div
                            key={upsell.id}
                            className={`p-4 rounded-xl border transition-colors text-left flex flex-col justify-between gap-3 ${
                              inBasket
                                ? 'bg-[#EEF4F0] dark:bg-[#1D2B24] border-[#1B4332] dark:border-[#40916C]'
                                : 'bg-[#F7FAF8] dark:bg-[#0F1714] border-[#E2E8E5] dark:border-[#263630]'
                            }`}
                          >
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2 text-sm">
                                <span className="font-semibold text-[#1B4332] dark:text-[#40916C]">
                                  {upsell.tag}
                                </span>
                                <span className="font-data font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                                  ₹{upsell.ratePerKg}/kg
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <UpsellIcon className="w-4 h-4 text-[#1B4332] dark:text-[#40916C] shrink-0" />
                                <span className="font-semibold text-sm text-[#1E293B] dark:text-[#F1F5F3] leading-snug">
                                  {upsell.name}
                                </span>
                              </div>
                              <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
                                {upsell.reason}
                              </p>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2">
                              <span className="text-sm text-[#52635C] dark:text-[#94A39E]">
                                {inBasket ? `${qty} kg added` : `+${upsell.defaultWeightKg} kg`}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleAddUpsell(upsell)}
                                className="min-h-[44px] px-4 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#52B788] text-white dark:text-[#0F1714] text-sm font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5"
                              >
                                <Plus className="w-4 h-4" />
                                <span>{inBasket ? 'Add More' : 'Add'}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Priority Pass Membership Status */}
                  <div className="rounded-2xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <Crown className="w-5 h-5 text-[#1B4332] dark:text-[#40916C] shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <div className="font-semibold text-sm text-[#1E293B] dark:text-[#F1F5F3]">
                          {isPriorityMember
                            ? `${activeSubscriptionPlan?.name || 'ReScrap Priority Membership'} Active`
                            : `Priority Pass (from ₹${ECONOMICS_CONFIG.subscriptionPlansInr.basicPriority}/month)`}
                        </div>
                        <p className="text-sm text-[#52635C] dark:text-[#94A39E]">
                          {isPriorityMember
                            ? `Saved on your account${currentUser?.subscriptionRenewsAt ? ` · Renews ${currentUser.subscriptionRenewsAt}` : ''}. ₹0 pickup fee, 7–9 AM early slots, and monthly PDF reports enabled.`
                            : `Waives the ₹${ECONOMICS_CONFIG.smallPickupFeeInr} fee on small orders, unlocks 7–9 AM early slots, and includes monthly PDF impact reports.`}
                        </p>
                      </div>
                    </div>
                    {onNavigateToAccount && (
                      <button
                        type="button"
                        id="btn-manage-priority-pass"
                        onClick={() => {
                          soundFx.playClick();
                          onNavigateToAccount();
                        }}
                        className={`${SURFACE.outlineCta} shrink-0`}
                      >
                        {isPriorityMember ? 'Manage Plan' : 'Activate in Account'}
                      </button>
                    )}
                  </div>

                  {/* Fee & Mandi Benchmark Details */}
                  <div className="rounded-2xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] p-6 space-y-3 text-sm">
                    <h3 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                      Fee &amp; price breakdown
                    </h3>
                    <div className="flex justify-between gap-4">
                      <span className="text-[#52635C] dark:text-[#94A39E]">Gross Scrap Value</span>
                      <span className="font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                        ₹{Math.round(totalPayout)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[#52635C] dark:text-[#94A39E]">Doorstep Pickup Fee</span>
                      <span className="font-data font-semibold text-[#1B4332] dark:text-[#40916C]">
                        {isPriorityMember
                          ? '₹0 (Priority Pass)'
                          : feeBreakdown.pickupFeeInr > 0
                          ? `-₹${feeBreakdown.pickupFeeInr} (Order < ₹${ECONOMICS_CONFIG.minPickupValueInr})`
                          : feeBreakdown.isBelowMinimum
                          ? `₹${ECONOMICS_CONFIG.smallPickupFeeInr} if continued below ₹${ECONOMICS_CONFIG.minPickupValueInr}`
                          : 'Free (₹0)'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[#52635C] dark:text-[#94A39E]">
                        Wholesale mandi benchmark (local recycling market)
                      </span>
                      <span className="font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                        ₹{pickupMargin.grossWholesaleRevenueInr}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[#52635C] dark:text-[#94A39E]">ReScrap Operating Margin</span>
                      <span className="font-data font-semibold text-[#1B4332] dark:text-[#40916C]">
                        ₹{pickupMargin.grossMarginInr} ({pickupMargin.grossMarginPct}%)
                      </span>
                    </div>
                    {addedUpsellIds.length > 0 && (
                      <div className="flex justify-between gap-4">
                        <span className="text-[#52635C] dark:text-[#94A39E]">High-Value Upsells Added</span>
                        <span className="font-semibold text-[#1B4332] dark:text-[#40916C]">
                          {addedUpsellIds.length} item(s)
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sticky Cash Estimate Card */}
          <aside className="lg:col-span-4 lg:sticky lg:top-28">
            <SpotlightSpecCard className="p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-[#E2E8E5] dark:border-[#263630] pb-4">
                <span className="text-sm font-semibold text-[#52635C] dark:text-[#94A39E]">
                  {feeBreakdown.pickupFeeInr > 0 ? 'Net UPI Payout' : 'Estimated Cash'}
                </span>
                <span className="font-data text-3xl font-bold text-[#1B4332] dark:text-[#40916C]">
                  <AnimatedCounter value={feeBreakdown.netPayoutInr} prefix="₹" />
                </span>
              </div>

              <div className="space-y-3 text-sm">
                {selectedList.length === 0 ? (
                  <p className="text-sm text-[#52635C] dark:text-[#94A39E]">No items selected yet.</p>
                ) : (
                  selectedList.map((item) => {
                    const qty = selectedItems[item.id] || 0;
                    return (
                      <div key={item.id} className="flex items-center justify-between gap-2 text-sm">
                        <span className="text-[#1E293B] dark:text-[#F1F5F3] truncate">
                          {item.name.split(' (')[0]}
                        </span>
                        <span className="font-data text-[#52635C] dark:text-[#94A39E] shrink-0">
                          {qty} kg · ₹{Math.round(qty * item.ratePerKg)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-4 border-t border-[#E2E8E5] dark:border-[#263630] space-y-3 text-sm text-[#52635C] dark:text-[#94A39E]">
                <div className="flex justify-between">
                  <span>Estimated Weight</span>
                  <span className="font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                    <AnimatedCounter value={totalWeight} decimals={1} suffix=" kg" />
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Building Day</span>
                  <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                    {societyWeeklyDay}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Pickup Fee</span>
                  <span className="font-semibold text-[#1B4332] dark:text-[#40916C]">
                    {isPriorityMember
                      ? '₹0 (Priority)'
                      : feeBreakdown.pickupFeeInr > 0
                      ? `-₹${feeBreakdown.pickupFeeInr}`
                      : feeBreakdown.isBelowMinimum
                      ? `₹${ECONOMICS_CONFIG.smallPickupFeeInr} (< ₹${ECONOMICS_CONFIG.minPickupValueInr})`
                      : 'Free'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Payment</span>
                  <span className="font-medium text-[#1E293B] dark:text-[#F1F5F3]">Instant UPI</span>
                </div>
              </div>
            </SpotlightSpecCard>
          </aside>
        </div>
      </section>

      {/* FAQ + Final CTA */}
      <PageFaqAndCta
        faqId="faq"
        faqs={PICKUP_FAQS}
        cta={{
          kicker: 'Ready to clear space?',
          title: 'Lock in your doorstep slot today',
          copy: 'Scroll back up to confirm your items or check today’s city rates first.',
          buttonLabel: 'Jump to pickup form',
          onAction: () =>
            document.getElementById('book-flow')?.scrollIntoView({ behavior: 'smooth' }),
          secondaryLabel: 'View live rates',
          onSecondaryAction: onNavigateToRates,
        }}
      />

      {/* Mobile Sticky Summary Bar positioned above the 64px Mobile Tab Bar */}
      <div className="fixed bottom-20 left-4 right-4 z-30 lg:hidden bg-[#1B4332] dark:bg-[#182420] text-white border border-[#143326] dark:border-[#40916C]/40 rounded-2xl px-4 py-3 shadow-2xl flex items-center justify-between gap-3">
        <div>
          <div className="text-sm text-white/80">
            {totalWeight.toFixed(1)} kg ·{' '}
            {feeBreakdown.pickupFeeInr > 0
              ? `₹${feeBreakdown.pickupFeeInr} Fee`
              : `${societyWeeklyDay}`}
          </div>
          <div className="font-data tabular-nums text-xl font-bold text-white">
            ₹{feeBreakdown.netPayoutInr.toLocaleString('en-IN')}
          </div>
        </div>
        {step !== '3' ? (
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              setStep(step === '1' ? '2' : '3');
            }}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#EEF4F0] text-[#1B4332] dark:bg-[#40916C] dark:text-[#0F1714] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>{step === '1' ? 'Next: Slot' : 'Review'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={
              isSubmitting ||
              (feeBreakdown.isBelowMinimum && !acceptSmallPickupFee && !isPriorityMember)
            }
            onClick={handleConfirmBooking}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#EEF4F0] text-[#1B4332] dark:bg-[#40916C] dark:text-[#0F1714] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>{isSubmitting ? 'Confirming...' : 'Confirm'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
