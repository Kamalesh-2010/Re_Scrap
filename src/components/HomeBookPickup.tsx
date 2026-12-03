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
import { SCRAP_ITEMS } from '../data/mockData';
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
import { CountUp, StickyChapterNav } from '../design-system/components';
import { PageHero, StoryChapter, PageFaqAndCta } from '../design-system/PageStory';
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
  householdRateOverrides?: Record<string, number>;
  wholesaleRateOverrides?: Record<string, number>;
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
    a: `Minimum doorstep pickup order is ₹${ECONOMICS_CONFIG.hardMinBookingValueInr}. Doorstep pickup is free from ₹${ECONOMICS_CONFIG.minPickupValueInr} (₹${ECONOMICS_CONFIG.subscriberMinFreePickupValueInr} for Priority members). Orders between ₹${ECONOMICS_CONFIG.hardMinBookingValueInr} and the free threshold carry a ₹${ECONOMICS_CONFIG.smallPickupFeeInr} fee (₹${ECONOMICS_CONFIG.subscriberSmallPickupFeeInr} for Priority members).`,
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
  householdRateOverrides,
  wholesaleRateOverrides,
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

  const [customerName, setCustomerName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(
    currentUser?.phone && currentUser.phone !== '+91 98450 11223' ? currentUser.phone : ''
  );
  const [addressLine, setAddressLine] = useState(savedAddresses[0]?.addressLine || '');
  const [landmark, setLandmark] = useState(savedAddresses[0]?.landmark || '');
  const [pincode, setPincode] = useState(savedAddresses[0]?.pincode || selectedSociety.pincode || '560102');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [extrasOpen, setExtrasOpen] = useState(false);

  // Sync pickup contact details with authenticated user (or clear when signed out)
  useEffect(() => {
    if (currentUser) {
      setCustomerName((prev) => prev || currentUser.name || '');
      if (currentUser.phone) {
        setPhone((prev) => prev || currentUser.phone);
      }
      if (savedAddresses[0]) {
        setAddressLine((prev) => prev || savedAddresses[0].addressLine);
        setLandmark((prev) => prev || savedAddresses[0].landmark || '');
        setPincode((prev) => prev || savedAddresses[0].pincode || '');
      }
    } else {
      setCustomerName('');
      setPhone('');
      setAddressLine('');
      setLandmark('');
    }
  }, [currentUser, savedAddresses]);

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

  // Fetch daily auto-filled profitable rates from backend (gracefully falls back to mockData.ts if offline)
  const [dailyLiveResidentRates, setDailyLiveResidentRates] = useState<Record<string, number>>({});
  const [dailyLiveMandiRates, setDailyLiveMandiRates] = useState<Record<string, number>>({});

  useEffect(() => {
    let active = true;
    fetch('/api/rates/daily-live')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success) return;
        if (data.autoResidentRatesByItemId && typeof data.autoResidentRatesByItemId === 'object') {
          setDailyLiveResidentRates(data.autoResidentRatesByItemId);
        }
        if (data.mandiRatesByItemId && typeof data.mandiRatesByItemId === 'object') {
          setDailyLiveMandiRates(data.mandiRatesByItemId);
        }
      })
      .catch(() => {
        // Offline or unreachable: gracefully retain mockData.ts fallback rates
      });
    return () => {
      active = false;
    };
  }, []);

  const mergedWholesaleOverrides = React.useMemo(
    () => ({
      ...dailyLiveMandiRates,
      ...(wholesaleRateOverrides || {}),
    }),
    [dailyLiveMandiRates, wholesaleRateOverrides]
  );

  const effectiveScrapItems = React.useMemo(
    () =>
      SCRAP_ITEMS.map((item) => {
        const manualOverride = householdRateOverrides?.[item.id];
        const liveAutoRate = dailyLiveResidentRates[item.id];
        const chosenRate =
          typeof manualOverride === 'number' && Number.isFinite(manualOverride) && manualOverride > 0
            ? manualOverride
            : typeof liveAutoRate === 'number' && Number.isFinite(liveAutoRate) && liveAutoRate > 0
            ? liveAutoRate
            : item.ratePerKg;
        return chosenRate !== item.ratePerKg ? { ...item, ratePerKg: chosenRate } : item;
      }),
    [householdRateOverrides, dailyLiveResidentRates]
  );

  const filteredItems = effectiveScrapItems.filter(
    (item) => categoryFilter === 'all' || item.category === categoryFilter
  );

  const selectedList = effectiveScrapItems.filter((i) => (selectedItems[i.id] || 0) > 0);
  const totalWeight = selectedList.reduce((sum, i) => sum + (selectedItems[i.id] || 0), 0);
  const totalPayout = selectedList.reduce(
    (sum, i) => sum + (selectedItems[i.id] || 0) * i.ratePerKg,
    0
  );

  // Single-source-of-truth fee calculation from economicsConfig (hard floor, free threshold, subscriber tier)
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
    feeBreakdown.pickupFeeInr,
    ECONOMICS_CONFIG.defaultStopsPerRoute,
    { wholesaleRateOverrides: mergedWholesaleOverrides }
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
    if (!auth.currentUser || !currentUser) {
      setFormError('Please sign in first to confirm and place your pickup order.');
      onRequireAuth?.();
      return;
    }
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
    if (feeBreakdown.isBelowHardMinimum) {
      setFormError(
        `Minimum doorstep pickup order is ₹${ECONOMICS_CONFIG.hardMinBookingValueInr}. Add ₹${feeBreakdown.hardMinShortfallInr} more scrap to book.`
      );
      setStep('1');
      return;
    }
    if (feeBreakdown.isBelowMinimum && !acceptSmallPickupFee) {
      setFormError(
        `Minimum free pickup is ₹${feeBreakdown.effectiveFreeThresholdInr}. Choose "We'll collect when you have more" or add the ₹${feeBreakdown.applicableSmallPickupFeeInr} pickup fee to continue.`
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
      status: 'confirmed',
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
    <div className="max-w-7xl mx-auto pt-4 pb-28 lg:pb-16 space-y-12">
      <StickyChapterNav chapters={PICKUP_CHAPTERS} />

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
        title="Schedule a doorstep pickup"
        supportText={`Book into your building's fixed weekly ReScrap day. Free pickup on ₹${ECONOMICS_CONFIG.minPickupValueInr}+ orders, live BIS weighing, and instant UPI payout.`}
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
            <span>Book Pickup Now</span>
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

      {/* Open Single-Page Booking Flow (All Sections Visible Directly) */}
      <section id="book-flow" className="scroll-mt-32 space-y-6">
        {/* Building Scheduled Day Banner */}
        <div className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#1B4332] dark:text-[#95D5B2]">
            <Building2 className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24] shrink-0" />
            <span>
              Next ReScrap day in your building: {societyWeeklyDay} ({nextBuildingDayInfo.formattedDate})
            </span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-[#52635C] dark:text-[#94A39E]">
              {selectedSociety.name}
              {societiesSource === 'fallback' ? ' (Offline list)' : ''}
            </span>
            <button
              type="button"
              onClick={() => document.getElementById('slot-section')?.scrollIntoView({ behavior: 'smooth' })}
              className="font-semibold text-[#D97706] dark:text-[#FBBF24] hover:underline cursor-pointer"
            >
              Change society
            </button>
          </div>
        </div>

        {formError && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-sm text-[#DC2626] dark:text-[#F87171]">
            {formError}
          </div>
        )}

        {/* Main Layout: Full Booking Form + Sticky Cash Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-6">
            {/* 1. Select Scrap Items */}
            <div className="bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl p-5 sm:p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
                    Step 1
                  </span>
                  <h2 className="font-display text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                    Select your scrap items
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  {selectedList.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setSelectedItems({});
                      }}
                      className="min-h-[44px] px-2 text-xs font-medium text-[#52635C] dark:text-[#94A39E] hover:text-[#DC2626] dark:hover:text-[#F87171] cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onNavigateToRates}
                    className="min-h-[44px] px-2 text-xs font-semibold text-[#1B4332] dark:text-[#40916C] hover:underline cursor-pointer"
                  >
                    View rate card
                  </button>
                </div>
              </div>

              {/* 1-Tap Household Presets */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                    className="min-h-[60px] p-3.5 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] hover:border-[#F59E0B] dark:hover:border-[#FBBF24] text-left transition-colors cursor-pointer"
                  >
                    <div className="text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                      {preset.title}
                    </div>
                    <div className="text-xs text-[#52635C] dark:text-[#94A39E] mt-0.5">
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
                    CATEGORY_ICON_MAP[item.category as keyof typeof CATEGORY_ICON_MAP] || Package;

                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                        isSelected
                          ? 'bg-[#EEF4F0]/80 dark:bg-[#20302A]/80 border-[#1B4332] dark:border-[#40916C]'
                          : 'bg-[#F7FAF8] dark:bg-[#0F1714] border-[#E2E8E5] dark:border-[#263630]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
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
                          <div className="text-xs text-[#52635C] dark:text-[#94A39E] mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className="font-data font-bold text-[#D97706] dark:text-[#FBBF24]">
                              ₹{item.ratePerKg}/kg
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{item.demandLevel} demand</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#E2E8E5]/70 dark:border-[#263630]">
                        <span className="font-data text-xs font-semibold text-[#D97706] dark:text-[#FBBF24]">
                          {isSelected ? `+₹${itemPayout}` : 'Tap + to add'}
                        </span>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            aria-label={`Decrease ${item.name} weight`}
                            onClick={() => adjustWeight(item.id, -1)}
                            className="w-10 h-10 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center text-[#1E293B] dark:text-[#F1F5F3] cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-12 text-center font-data text-sm font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                            {qty} kg
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${item.name} weight`}
                            onClick={() => adjustWeight(item.id, 2)}
                            className="w-10 h-10 rounded-xl border border-[#1B4332]/25 dark:border-[#40916C]/35 bg-white dark:bg-[#182420] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center text-[#1B4332] dark:text-[#40916C] cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Hard Minimum Booking Floor (Blocks tiny orders < ₹100) */}
              {feeBreakdown.isBelowHardMinimum && (
                <div className="rounded-2xl border border-red-300 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/25 p-5 space-y-2">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-[#DC2626] dark:text-[#F87171] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-[#991B1B] dark:text-[#FCA5A5]">
                        Minimum doorstep pickup order is ₹{ECONOMICS_CONFIG.hardMinBookingValueInr}. Add ₹{feeBreakdown.hardMinShortfallInr} more scrap to book.
                      </h3>
                      <p className="text-xs sm:text-sm text-[#7F1D1D] dark:text-[#FECACA]/80">
                        Add more newspapers, cartons, old books, or a small broken appliance below to unlock doorstep pickup.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Minimum Free Pickup Value Gate (₹100 to free threshold) */}
              {!feeBreakdown.isBelowHardMinimum && feeBreakdown.isBelowMinimum && (
                <div className="rounded-2xl border border-[#F59E0B]/40 bg-amber-50/70 dark:bg-amber-950/20 p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-[#D97706] dark:text-[#FBBF24] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                        Estimated value is ₹{Math.round(totalPayout)} (under ₹
                        {feeBreakdown.effectiveFreeThresholdInr} free-pickup minimum)
                      </h3>
                      <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
                        Add ₹{feeBreakdown.shortfallInr} more (e.g. old books or a broken appliance) for a free pickup.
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
                          <span>₹{feeBreakdown.applicableSmallPickupFeeInr} Pickup Fee Added</span>
                        </>
                      ) : (
                        <>
                          <span>
                            Add ₹{feeBreakdown.applicableSmallPickupFeeInr} pickup fee &amp; continue
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>

                  {waitlistSavedMessage && (
                    <div className="p-3.5 rounded-xl bg-white dark:bg-[#182420] border border-[#1B4332]/25 text-xs sm:text-sm font-medium text-[#1B4332] dark:text-[#95D5B2]">
                      {waitlistSavedMessage}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 2. "Anything else?" High-Value Upsells + Real Gemini Vision Photo Scan (Always Visible) */}
            <div className="bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24]" />
                    <h3 className="font-display text-lg sm:text-xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                      Anything else? Boost your payout with high-value items
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
                    Copper wire, brass utensils, old laptops/appliances, and books pay top doorstep rates — or snap a photo for AI suggestions ({aiDailyLimit} scans/day).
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
                    className={`${SURFACE.secondaryCta} disabled:opacity-50`}
                  >
                    <UploadCloud className="w-4 h-4" />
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
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center opacity-70 hover:opacity-100 text-sm cursor-pointer shrink-0"
                  >
                    ✕
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {HIGH_VALUE_UPSELL_ITEMS.map((upsell) => {
                  const inBasket = (selectedItems[upsell.id] || 0) > 0;
                  const qty = selectedItems[upsell.id] || 0;
                  const extraResidentPayoutInr = Math.round(
                    upsell.ratePerKg * upsell.defaultWeightKg
                  );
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
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#1B4332] dark:text-[#40916C]">
                            {upsell.tag}
                          </span>
                          <span className="font-data font-bold text-[#D97706] dark:text-[#FBBF24]">
                            ₹{upsell.ratePerKg}/kg
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <UpsellIcon className="w-4 h-4 text-[#1B4332] dark:text-[#40916C] shrink-0" />
                          <span className="font-semibold text-sm text-[#1E293B] dark:text-[#F1F5F3] leading-snug">
                            {upsell.name}
                          </span>
                        </div>
                        <p className="text-xs text-[#52635C] dark:text-[#94A39E]">{upsell.reason}</p>
                        <div className="text-xs font-data font-semibold text-[#1B4332] dark:text-[#4ADE80]">
                          +₹{extraResidentPayoutInr.toLocaleString('en-IN')} extra payout ({upsell.defaultWeightKg} kg)
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-[#52635C] dark:text-[#94A39E]">
                          {inBasket ? `${qty} kg added` : `+${upsell.defaultWeightKg} kg`}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAddUpsell(upsell)}
                          className="min-h-[38px] px-3.5 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#52B788] text-white dark:text-[#0F1714] text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{inBasket ? 'Add More' : 'Add'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. Building Society, Weekly Slot, Priority Pass & Address */}
            <div
              id="slot-section"
              className="scroll-mt-28 bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl p-5 sm:p-6 space-y-6"
            >
              <div>
                <span className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
                  Step 2
                </span>
                <h2 className="font-display text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                  Society schedule, slot &amp; address
                </h2>
              </div>

              {/* Fixed Weekly Collection Day by Society */}
              <div className="p-5 rounded-2xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#1B4332]/20 dark:border-[#40916C]/30 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label
                    htmlFor="select-society-schedule"
                    className="text-sm font-semibold text-[#1B4332] dark:text-[#95D5B2] flex items-center gap-2"
                  >
                    <Building2 className="w-4 h-4" />
                    <span>Your Apartment Society / Zone ({selectedCityName})</span>
                  </label>
                  <span className="text-xs sm:text-sm font-semibold text-[#D97706] dark:text-[#FBBF24]">
                    Next ReScrap day in your building: {societyWeeklyDay} ({nextBuildingDayInfo.formattedDate})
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

                <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
                  We collect from homes in {selectedSociety.name} together every{' '}
                  <strong className="text-[#1E293B] dark:text-[#F1F5F3]">{societyWeeklyDay}</strong>{' '}
                  to cut trips and keep payouts high.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E] flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[#1B4332] dark:text-[#40916C]" />
                    <span>Assigned Building Day</span>
                  </label>
                  <div className="min-h-[44px] px-4 py-3 rounded-xl bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] text-sm font-semibold flex items-center justify-between">
                    <span>{nextBuildingDayInfo.pickupDateLabel}</span>
                    <span className="text-xs opacity-85">Fixed Weekly</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E]">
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
                        className={`min-h-[44px] py-2.5 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer transition-colors ${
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

              {/* Time Slots + Priority Enforcement */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E] flex items-center gap-1.5">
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
                      className="text-xs font-semibold text-[#D97706] dark:text-[#FBBF24] hover:underline cursor-pointer"
                    >
                      Unlock 7–9 AM Priority slot →
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                          ? 'bg-amber-50 dark:bg-amber-950/30 text-[#1E293B] dark:text-[#F1F5F3] border-[#F59E0B] dark:border-[#FBBF24] cursor-pointer'
                          : 'bg-white dark:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3] border-[#E2E8E5] dark:border-[#263630] cursor-pointer'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        {isPriorityMember ? (
                          <Crown className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24] shrink-0" />
                        ) : (
                          <Lock className="w-4 h-4 shrink-0" />
                        )}
                        <span>{slot}</span>
                      </span>
                      <span className="text-xs font-semibold text-[#D97706] dark:text-[#FBBF24] shrink-0">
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

              {/* Priority Pass Card (Always Visible, Linked to Real Plan) */}
              <div className="rounded-2xl border border-[#F59E0B]/35 bg-amber-50/50 dark:bg-[#14201C] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Crown className="w-5 h-5 text-[#D97706] dark:text-[#FBBF24] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold text-sm text-[#1E293B] dark:text-[#F1F5F3]">
                      {isPriorityMember
                        ? `${activeSubscriptionPlan?.name || 'ReScrap Priority Membership'} Active`
                        : `Priority Pass (from ₹${ECONOMICS_CONFIG.subscriptionPlansInr.basicPriority}/month)`}
                    </div>
                    <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
                      {isPriorityMember
                        ? `Saved on your account${currentUser?.subscriptionRenewsAt ? ` · Renews ${currentUser.subscriptionRenewsAt}` : ''}. Lower ₹${ECONOMICS_CONFIG.subscriberMinFreePickupValueInr} free-pickup threshold, discounted ₹${ECONOMICS_CONFIG.subscriberSmallPickupFeeInr} small-order fee (₹20 off), 7–9 AM early slots, and monthly PDF reports enabled.`
                        : `Lowers your free-pickup threshold to ₹${ECONOMICS_CONFIG.subscriberMinFreePickupValueInr}, gives ₹20 off small-order pickup fees (₹${ECONOMICS_CONFIG.subscriberSmallPickupFeeInr} instead of ₹${ECONOMICS_CONFIG.smallPickupFeeInr}), unlocks 7–9 AM early slots, and includes monthly PDF reports.`}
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

              {savedAddresses.length > 0 && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E] flex items-center gap-1.5">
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
                        className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium border cursor-pointer ${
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

              {/* Contact & Address Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E] mb-1.5">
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
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E] mb-1.5">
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
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E] mb-1.5">
                  Street / Flat / Society
                </label>
                <input
                  type="text"
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#0F1714] text-sm text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E] mb-1.5">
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
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E] mb-1.5">
                    Pincode
                  </label>
                  <input
                    type="text"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#0F1714] text-sm font-data text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E] mb-1.5">
                    Gate Notes
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Gate / lift notes"
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#0F1714] text-sm text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8E5] dark:border-[#263630]">
                <div className="text-sm text-[#52635C] dark:text-[#94A39E]">
                  Slot:{' '}
                  <strong className="text-[#1E293B] dark:text-[#F1F5F3]">
                    {nextBuildingDayInfo.pickupDateLabel} · {selectedSlot}
                  </strong>
                </div>
                <button
                  type="button"
                  disabled={
                    isSubmitting ||
                    feeBreakdown.isBelowHardMinimum ||
                    (feeBreakdown.isBelowMinimum && !acceptSmallPickupFee)
                  }
                  onClick={handleConfirmBooking}
                  className={`${SURFACE.primaryCta} px-6 py-3 text-base disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  <Check className="w-4 h-4" />
                  <span>{isSubmitting ? 'Confirming...' : 'Confirm Pickup'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Sticky Cash Estimate & Full Breakdown Sidebar */}
          <aside className="lg:col-span-4 lg:sticky lg:top-28">
            <SpotlightSpecCard className="p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-[#E2E8E5] dark:border-[#263630] pb-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E]">
                  {feeBreakdown.pickupFeeInr > 0 ? 'Net UPI Payout' : 'Estimated Cash'}
                </span>
                <span className="font-data text-3xl font-bold text-[#D97706] dark:text-[#FBBF24]">
                  <AnimatedCounter value={feeBreakdown.netPayoutInr} prefix="₹" />
                </span>
              </div>

              <div className="space-y-2.5 text-sm">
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

              <div className="pt-4 border-t border-[#E2E8E5] dark:border-[#263630] space-y-2.5 text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">
                <div className="flex justify-between">
                  <span>Estimated Weight</span>
                  <span className="font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                    <AnimatedCounter value={totalWeight} decimals={1} suffix=" kg" />
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Gross Scrap Value</span>
                  <span className="font-data font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                    ₹{Math.round(totalPayout)}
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
                    {feeBreakdown.isBelowHardMinimum
                      ? `Min ₹${ECONOMICS_CONFIG.hardMinBookingValueInr}`
                      : feeBreakdown.pickupFeeInr > 0
                      ? `-₹${feeBreakdown.pickupFeeInr}${isPriorityMember ? ' (Priority ₹20 off)' : ''}`
                      : feeBreakdown.isBelowMinimum
                      ? `₹${feeBreakdown.applicableSmallPickupFeeInr} (< ₹${feeBreakdown.effectiveFreeThresholdInr})`
                      : isPriorityMember
                      ? 'Free (Priority)'
                      : 'Free'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Payment</span>
                  <span className="font-medium text-[#1E293B] dark:text-[#F1F5F3]">Instant UPI</span>
                </div>
              </div>

              {feeBreakdown.isBelowHardMinimum && (
                <div className="p-3.5 rounded-xl bg-red-50/85 dark:bg-red-950/30 border border-red-300 dark:border-red-900/60 text-xs text-[#991B1B] dark:text-[#FCA5A5] font-medium leading-relaxed">
                  Minimum doorstep pickup order is ₹{ECONOMICS_CONFIG.hardMinBookingValueInr}. Add{' '}
                  <strong className="font-data">₹{feeBreakdown.hardMinShortfallInr}</strong> more scrap to book.
                </div>
              )}

              {!feeBreakdown.isBelowHardMinimum && feeBreakdown.isBelowMinimum && (
                <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/25 border border-[#F59E0B]/35 text-xs text-[#92400E] dark:text-[#FCD34D] leading-relaxed">
                  Add <strong className="font-data">₹{feeBreakdown.shortfallInr}</strong> more (e.g. old books or a broken appliance) for a free pickup.
                </div>
              )}

              {/* Resident-facing extra payout highlight for top high-value add-ons (never internal margin) */}
              <div className="p-3.5 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] space-y-2">
                <div className="text-xs font-semibold text-[#1B4332] dark:text-[#40916C]">
                  Boost your payout with top-paying items
                </div>
                <div className="space-y-1.5">
                  {HIGH_VALUE_UPSELL_ITEMS.slice(0, 4).map((item) => {
                    const liveItem = effectiveScrapItems.find((si) => si.id === item.id);
                    const effectiveRate = liveItem ? liveItem.ratePerKg : item.ratePerKg;
                    const extraPayout = Math.round(effectiveRate * item.defaultWeightKg);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-[#1E293B] dark:text-[#F1F5F3] truncate">
                          {item.name.split(' (')[0]}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAddUpsell(item)}
                          className="font-data font-semibold text-[#D97706] dark:text-[#FBBF24] hover:underline shrink-0 cursor-pointer"
                        >
                          +₹{extraPayout.toLocaleString('en-IN')} ({item.defaultWeightKg} kg)
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {(!auth.currentUser || !currentUser) && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200">
                  Sign in with Google or Email &amp; Password to place a pickup order.
                </div>
              )}

              <button
                type="button"
                disabled={
                  isSubmitting ||
                  feeBreakdown.isBelowHardMinimum ||
                  (feeBreakdown.isBelowMinimum && !acceptSmallPickupFee)
                }
                onClick={handleConfirmBooking}
                className={`${SURFACE.primaryCta} w-full disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                <Check className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Confirming...'
                    : !auth.currentUser || !currentUser
                    ? 'Sign in to Confirm Pickup'
                    : 'Confirm Pickup'}
                </span>
              </button>
            </SpotlightSpecCard>
          </aside>
        </div>
      </section>

      {/* How It Works & Trust Chapters */}
      <StoryChapter
        id="how-it-works"
        label="How Doorstep Pickup Works"
        title="Verified staff, scheduled routes, zero mess"
        copy="Every pickup is grouped by building day so our electric vans arrive cleanly and on time."
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              icon: ShieldCheck,
              title: 'Background-Verified Staff',
              desc: 'Uniformed executives arrive with a digital gate pass and 4-digit doorstep OTP.',
            },
            {
              icon: Scale,
              title: 'BIS-Calibrated Digital Scale',
              desc: 'Live Bluetooth weighing syncs directly to your phone so every 50g is visible.',
            },
            {
              icon: IndianRupee,
              title: 'Instant UPI Settlement',
              desc: 'GPay, PhonePe, Paytm, or bank transfer arrives before our collector leaves your gate.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                id={
                  item.title.includes('Scale')
                    ? 'smart-weighing'
                    : item.title.includes('UPI')
                    ? 'live-payout'
                    : undefined
                }
                className={`${SURFACE.card} p-6 space-y-3`}
              >
                <div className="w-11 h-11 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                  {item.title}
                </h3>
                <p className="text-sm text-[#52635C] dark:text-[#94A39E] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </StoryChapter>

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
          <div className="text-xs text-white/80">
            {totalWeight.toFixed(1)} kg ·{' '}
            {feeBreakdown.pickupFeeInr > 0
              ? `₹${feeBreakdown.pickupFeeInr} Fee`
              : `${societyWeeklyDay}`}
          </div>
          <div className="font-data tabular-nums text-xl font-bold text-[#FBBF24]">
            ₹{feeBreakdown.netPayoutInr.toLocaleString('en-IN')}
          </div>
        </div>
        <button
          type="button"
          disabled={
            isSubmitting ||
            feeBreakdown.isBelowHardMinimum ||
            (feeBreakdown.isBelowMinimum && !acceptSmallPickupFee)
          }
          onClick={handleConfirmBooking}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Check className="w-4 h-4" />
          <span>
            {isSubmitting
              ? 'Confirming...'
              : !auth.currentUser || !currentUser
              ? 'Sign in to Book'
              : 'Confirm Pickup'}
          </span>
        </button>
      </div>
    </div>
  );
};
