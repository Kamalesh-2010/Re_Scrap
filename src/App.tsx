import React, { Suspense, lazy, useState, useEffect, useMemo } from 'react';
import { MotionConfig } from 'motion/react';
import { Header, AppView } from './components/Header';
import { FlagshipScrollRail } from './components/FlagshipMotion';
import { LiteModeProvider } from './context/LiteModeContext';
import { MinimalistHomepage } from './components/MinimalistHomepage';
import { HomeBookPickup } from './components/HomeBookPickup';
import { LiveRates } from './components/LiveRates';
import { ImpactDashboard } from './components/ImpactDashboard';
import { MoreToolsPage } from './components/MoreToolsPage';
import { AccountPage } from './components/AccountPage';
import { InstantUpiModal } from './components/InstantUpiModal';
import { DigitalIdModal } from './components/DigitalIdModal';
import { ReceiptModal } from './components/ReceiptModal';
import { CertificateModal } from './components/CertificateModal';
import { AuthModal, type AuthModalMode } from './components/AuthModal';
import { UserProfileModal } from './components/UserProfileModal';
import { RescheduleCancelModal } from './components/RescheduleCancelModal';
import { PriceAlertModal } from './components/PriceAlertModal';
import { PriceAlertsDrawer } from './components/PriceAlertsDrawer';
import { PriceAlertToastContainer } from './components/PriceAlertToastContainer';
import { MyRewardsDashboard } from './components/MyRewardsDashboard';
import { Footer } from './components/Footer';
import { CitySelectorModal } from './components/CitySelectorModal';
import { CitySwitchLoadingScreen } from './components/CitySwitchLoadingScreen';
import { SocietyGatePassModal } from './components/SocietyGatePassModal';
import { GreenPassbookModal } from './components/GreenPassbookModal';
import { VernacularGuideModal } from './components/VernacularGuideModal';
import { BulkDriveEstimatorModal } from './components/BulkDriveEstimatorModal';
import { CommunityLeaderboardModal } from './components/CommunityLeaderboardModal';
import { VoiceScrapAssistantModal } from './components/VoiceScrapAssistantModal';
import { EwasteDiagnosticModal } from './components/EwasteDiagnosticModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/PWAInstallButton';

const CollectorStatusWeighing = lazy(() =>
  import('./components/CollectorStatusWeighing').then((m) => ({ default: m.CollectorStatusWeighing }))
);
const SmartDropBoxLocator = lazy(() =>
  import('./components/SmartDropBoxLocator').then((m) => ({ default: m.SmartDropBoxLocator }))
);
const AiScrapVision = lazy(() =>
  import('./components/AiScrapVision').then((m) => ({ default: m.AiScrapVision }))
);
const SocietyAnalyticsDashboard = lazy(() =>
  import('./components/SocietyAnalyticsDashboard').then((m) => ({ default: m.SocietyAnalyticsDashboard }))
);
const AdminUnitEconomicsDashboard = lazy(() =>
  import('./components/AdminUnitEconomicsDashboard').then((m) => ({ default: m.AdminUnitEconomicsDashboard }))
);
import circularBalesImg from './assets/images/circular_paper_bales_1795609179018.webp';
import heroRecycleImg from './assets/images/hero_minimalist_recycling_1795609177860.webp';
import {
  auth,
  onAuthStateChanged,
  syncUserProfile,
  subscribeToUserBookings,
  subscribeToAllBookings,
  checkUserStaffRole,
  subscribeToSocieties,
  seedSocietiesIfEmpty,
  updateSocietyEconomicsInFirestore,
  subscribeToPriceAlerts,
  subscribeToSocietyDrives,
  saveBookingToFirestore,
  updateBookingStatusInFirestore,
  savePriceAlertToFirestore,
  deletePriceAlertFromFirestore,
  saveSocietyDriveToFirestore,
  pledgeToSocietyDriveInFirestore,
  updateUserPointsInFirestore,
  subscribeToMandiRates,
  saveDailyMandiRatesToFirestore,
  logOutUser,
  reloadAndCheckEmailVerified,
  authSessionReady,
} from './lib/firebase';
import {
  INITIAL_BOOKING,
  PRIMARY_COLLECTOR,
  INITIAL_IMPACT_STATS,
  INITIAL_USER,
  CITIES,
  CITY_PROFILES,
  SCRAP_ITEMS,
  MOCK_SOCIETY,
  INITIAL_REWARDS_WALLET,
} from './data/mockData';
import {
  Booking,
  WeighedBatch,
  ScrapItem,
  ImpactStats,
  UserProfile,
  PriceAlertSubscription,
  PriceAlertToast,
  RewardsWalletState,
  RedemptionOption,
  RedemptionRecord,
  CityProfile,
  PortalRole,
  SocietyDrive,
  PickupQueueStop,
  DisputeShieldSignature,
} from './types';
import {
  ECONOMICS_CONFIG,
  SOCIETY_SCHEDULES,
  filterSocietiesForCity,
  calculatePartnerPay,
  calculatePickupMargin,
  type SocietySchedule,
  type PartnerPayModel,
  type MandiRateRecord,
} from './config/economicsConfig';

const INITIAL_PRICE_ALERTS: PriceAlertSubscription[] = [
  {
    itemId: 'paper-newspaper',
    itemName: 'Newspaper (Raddi / Akhbar)',
    category: 'paper',
    subscribedRate: 15.5,
    direction: 'rise_only',
    thresholdPercentage: 5,
    subscribedAt: 'Yesterday',
    city: 'Bengaluru',
  },
  {
    itemId: 'metal-copper',
    itemName: 'Copper Wire & Piping (Taamba)',
    category: 'metal',
    subscribedRate: 520.0,
    direction: 'rise_only',
    thresholdPercentage: 3,
    subscribedAt: 'Today',
    city: 'Bengaluru',
  },
];

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('landing');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('rescrap_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('rescrap_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const [defaultCityId, setDefaultCityId] = useState<string>(() => {
    try {
      return localStorage.getItem('rescrap_default_city') || 'blr';
    } catch {
      return 'blr';
    }
  });

  const [selectedCityId, setSelectedCityId] = useState<string>(() => {
    try {
      return (
        localStorage.getItem('rescrap_selected_city') ||
        localStorage.getItem('rescrap_default_city') ||
        'blr'
      );
    } catch {
      return 'blr';
    }
  });

  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [isCitySwitching, setIsCitySwitching] = useState(false);
  const [pendingTargetCity, setPendingTargetCity] = useState<CityProfile>(() => {
    try {
      const initialId =
        localStorage.getItem('rescrap_selected_city') ||
        localStorage.getItem('rescrap_default_city') ||
        'blr';
      return CITY_PROFILES[initialId] || CITY_PROFILES.blr;
    } catch {
      return CITY_PROFILES.blr;
    }
  });
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [citySwitchReason, setCitySwitchReason] = useState<'switch' | 'detect' | 'default'>('switch');

  const [isGatePassModalOpen, setIsGatePassModalOpen] = useState(false);
  const [isGreenPassbookModalOpen, setIsGreenPassbookModalOpen] = useState(false);
  const [isVernacularModalOpen, setIsVernacularModalOpen] = useState(false);
  const [isBulkEstimatorModalOpen, setIsBulkEstimatorModalOpen] = useState(false);
  const [isLeaderboardModalOpen, setIsLeaderboardModalOpen] = useState(false);
  const [isVoiceAssistantOpen, setIsVoiceAssistantOpen] = useState(false);
  const [isEwasteModalOpen, setIsEwasteModalOpen] = useState(false);
  const [isDropBoxModalOpen, setIsDropBoxModalOpen] = useState(false);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('signin');
  const [isUnverifiedEmail, setIsUnverifiedEmail] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const [isRescheduleModalOpen, setIsRescheduleModalOpen] = useState(false);
  const [rescheduleModalMode, setRescheduleModalMode] = useState<'reschedule' | 'cancel'>('reschedule');

  const [activeBooking, setActiveBooking] = useState<Booking | null>(null);
  const [collector, setCollector] = useState(PRIMARY_COLLECTOR);
  const [impactStats, setImpactStats] = useState<ImpactStats>(INITIAL_IMPACT_STATS);
  const [lastUtr, setLastUtr] = useState('429188392109');
  const [visionPrefilledItems, setVisionPrefilledItems] = useState<{ [itemId: string]: number } | null>(null);

  const [portalRole, setPortalRole] = useState<PortalRole>('resident');
  const [societies, setSocieties] = useState<SocietySchedule[]>(SOCIETY_SCHEDULES);
  const [societiesSource, setSocietiesSource] = useState<'firestore' | 'fallback'>('fallback');
  const [liveMandiRates, setLiveMandiRates] = useState<MandiRateRecord | null>(null);
  const [userBookings, setUserBookings] = useState<Booking[]>([]);
  const [allBookings, setAllBookings] = useState<Booking[]>([]);
  const [staffRole, setStaffRole] = useState<{ isAdmin: boolean; isPartner: boolean }>({
    isAdmin: false,
    isPartner: false,
  });
  const [partnerPayModel, setPartnerPayModel] = useState<PartnerPayModel>(
    ECONOMICS_CONFIG.defaultPartnerPayModel
  );
  const [sessionPersistedBookingIds, setSessionPersistedBookingIds] = useState<string[]>([]);
  const [activeStopIndex, setActiveStopIndex] = useState<number>(0);
  const [routeQueue, setRouteQueue] = useState<PickupQueueStop[]>(() => {
    const cityProf = CITY_PROFILES.blr;
    const citySocs = filterSocietiesForCity(SOCIETY_SCHEDULES, cityProf.name);
    const primarySoc = citySocs[0];
    const secondarySoc = citySocs[1] || primarySoc;
    return [
      {
        id: 'stop-1',
        bookingId: INITIAL_BOOKING.id,
        customerName: INITIAL_BOOKING.customerName,
        flatUnit: 'Flat 402, Tower A',
        address: INITIAL_BOOKING.address,
        city: cityProf.name,
        otp: INITIAL_BOOKING.otp,
        estimatedKg: INITIAL_BOOKING.estimatedWeightTotal,
        estimatedInr: INITIAL_BOOKING.estimatedPayoutTotal,
        etaMinutes: 7,
        distanceKm: 1.4,
        coordinates: INITIAL_BOOKING.destinationCoordinates || cityProf.centerCoordinates,
        slot: INITIAL_BOOKING.slot,
        status: 'en_route',
        societyId: primarySoc.id,
        societyName: primarySoc.name,
        collectionDay: primarySoc.collectionDay,
        pickupFeeInr: 0,
      },
      {
        id: 'stop-2',
        bookingId: 'BK-2026-9864',
        customerName: 'Meera Nair',
        flatUnit: 'Flat 204, Tower C',
        address: `${primarySoc.name}, ${primarySoc.area}, ${cityProf.name}`,
        city: cityProf.name,
        otp: '3918',
        estimatedKg: 19.5,
        estimatedInr: 410,
        etaMinutes: 9,
        distanceKm: 1.5,
        coordinates: {
          lat: cityProf.centerCoordinates.lat + 0.002,
          lng: cityProf.centerCoordinates.lng + 0.002,
        },
        slot: INITIAL_BOOKING.slot,
        status: 'queued',
        societyId: primarySoc.id,
        societyName: primarySoc.name,
        collectionDay: primarySoc.collectionDay,
        pickupFeeInr: 0,
      },
      {
        id: 'stop-3',
        bookingId: 'BK-2026-9875',
        customerName: 'Rohan Kulkarni',
        flatUnit: 'Flat 708, Tower B',
        address: `${primarySoc.name}, ${primarySoc.area}, ${cityProf.name}`,
        city: cityProf.name,
        otp: '4812',
        estimatedKg: 9.0,
        estimatedInr: 155,
        etaMinutes: 10,
        distanceKm: 1.5,
        coordinates: {
          lat: cityProf.centerCoordinates.lat + 0.0025,
          lng: cityProf.centerCoordinates.lng + 0.0015,
        },
        slot: INITIAL_BOOKING.slot,
        status: 'queued',
        societyId: primarySoc.id,
        societyName: primarySoc.name,
        collectionDay: primarySoc.collectionDay,
        pickupFeeInr: ECONOMICS_CONFIG.smallPickupFeeInr,
      },
      {
        id: 'stop-4',
        bookingId: 'BK-2026-9892',
        customerName: 'Arjun Rao',
        flatUnit: 'Tower 5, Flat 901',
        address: `${secondarySoc.name}, ${secondarySoc.area}, ${cityProf.name}`,
        city: cityProf.name,
        otp: '6520',
        estimatedKg: 34.0,
        estimatedInr: 890,
        etaMinutes: 23,
        distanceKm: 4.6,
        coordinates: {
          lat: cityProf.centerCoordinates.lat - 0.012,
          lng: cityProf.centerCoordinates.lng + 0.014,
        },
        slot: '02:00 PM - 04:00 PM',
        status: 'queued',
        societyId: secondarySoc.id,
        societyName: secondarySoc.name,
        collectionDay: secondarySoc.collectionDay,
        pickupFeeInr: 0,
      },
      {
        id: 'stop-5',
        bookingId: 'BK-2026-9904',
        customerName: 'Ananya Deshmukh',
        flatUnit: 'Tower 2, Flat 304',
        address: `${secondarySoc.name}, ${secondarySoc.area}, ${cityProf.name}`,
        city: cityProf.name,
        otp: '7194',
        estimatedKg: 21.0,
        estimatedInr: 540,
        etaMinutes: 25,
        distanceKm: 4.7,
        coordinates: {
          lat: cityProf.centerCoordinates.lat - 0.011,
          lng: cityProf.centerCoordinates.lng + 0.015,
        },
        slot: '02:00 PM - 04:00 PM',
        status: 'queued',
        societyId: secondarySoc.id,
        societyName: secondarySoc.name,
        collectionDay: secondarySoc.collectionDay,
        pickupFeeInr: 0,
      },
    ];
  });
  const [disputeShield, setDisputeShield] = useState<DisputeShieldSignature>({
    disputeStatus: 'pending_sign',
  });

  const [rewardsWallet, setRewardsWallet] = useState<RewardsWalletState>(INITIAL_REWARDS_WALLET);
  const [societyData, setSocietyData] = useState(MOCK_SOCIETY);
  const [isRwaUser, setIsRwaUser] = useState(false);
  const [societyDrives, setSocietyDrives] = useState<SocietyDrive[]>([
    {
      id: 'drv-hsr-oct',
      title: 'Diwali Cleanout & E-Waste Mega Drive',
      societyName: 'Green Glen Heights RWA',
      city: 'Bengaluru',
      targetKg: 800,
      currentKg: 540,
      bonusPercent: 12,
      date: 'This Sunday',
      timeWindow: '08:30 AM - 02:00 PM',
      participantsCount: 46,
      status: 'active',
    },
    {
      id: 'drv-kor-nov',
      title: 'Zero-Plastic Carton & PET Weekend',
      societyName: 'Green Glen Heights RWA',
      city: 'Bengaluru',
      targetKg: 500,
      currentKg: 195,
      bonusPercent: 10,
      date: 'Next Saturday',
      timeWindow: '09:00 AM - 01:00 PM',
      participantsCount: 22,
      status: 'upcoming',
    },
  ]);

  const [subscriptions, setSubscriptions] = useState<PriceAlertSubscription[]>(() => {
    try {
      const saved = localStorage.getItem('rescrap_price_alerts');
      return saved ? JSON.parse(saved) : INITIAL_PRICE_ALERTS;
    } catch {
      return INITIAL_PRICE_ALERTS;
    }
  });

  const [customRatesMap, setCustomRatesMap] = useState<{ [itemId: string]: number }>({});
  const [alertToasts, setAlertToasts] = useState<PriceAlertToast[]>([]);
  const [isPriceAlertModalOpen, setIsPriceAlertModalOpen] = useState(false);
  const [alertModalItem, setAlertModalItem] = useState<ScrapItem | null>(null);
  const [isPriceAlertsDrawerOpen, setIsPriceAlertsDrawerOpen] = useState(false);

  const [weighedBatches, setWeighedBatches] = useState<WeighedBatch[]>([
    {
      id: 'BATCH-01',
      itemId: 'paper-newspaper',
      itemName: 'Newspaper (Raddi / Akhbar)',
      category: 'paper',
      ratePerKg: 15.5,
      weightKg: 14.5,
      subtotal: 224.75,
      timestamp: '10:14 AM',
      photoUrl: heroRecycleImg,
      photoTimestamp: '10:14 AM',
      photoAuditStatus: 'camera_verified',
    },
    {
      id: 'BATCH-02',
      itemId: 'cardboard-carton',
      itemName: 'Cardboard & Packaging Boxes (Gatta)',
      category: 'cardboard',
      ratePerKg: 11.5,
      weightKg: 8.2,
      subtotal: 94.3,
      timestamp: '10:18 AM',
      photoUrl: circularBalesImg,
      photoTimestamp: '10:18 AM',
      photoAuditStatus: 'camera_verified',
    },
  ]);

  const [isUpiModalOpen, setIsUpiModalOpen] = useState(false);
  const [isDigitalIdModalOpen, setIsDigitalIdModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isCertificateModalOpen, setIsCertificateModalOpen] = useState(false);

  // Subscribe to Firestore societies collection; keep SOCIETY_SCHEDULES as offline fallback
  useEffect(() => {
    const unsubSocieties = subscribeToSocieties(
      (cloudSocieties) => {
        if (cloudSocieties.length > 0) {
          setSocieties(cloudSocieties);
          setSocietiesSource('firestore');
        } else {
          setSocieties(SOCIETY_SCHEDULES);
          setSocietiesSource('fallback');
        }
      },
      (err) => {
        console.warn('Societies Firestore stream unavailable, using offline fallback:', err);
        setSocieties(SOCIETY_SCHEDULES);
        setSocietiesSource('fallback');
      }
    );
    return () => unsubSocieties();
  }, []);

  // Subscribe to Firestore daily mandi rates so admin updates reflect live across Admin & Resident views
  useEffect(() => {
    const unsubRates = subscribeToMandiRates(
      (record) => {
        setLiveMandiRates(record);
      },
      (err) => {
        console.warn('Daily mandi rates stream unavailable, using config defaults:', err);
      }
    );
    return () => unsubRates();
  }, []);

  const effectiveRatesMap = useMemo(() => {
    return {
      ...(liveMandiRates?.householdRates || {}),
      ...customRatesMap,
    };
  }, [liveMandiRates, customRatesMap]);

  const handleSaveDailyMandiRates = async (
    record: Omit<MandiRateRecord, 'id' | 'updatedAt'>
  ) => {
    const saved = await saveDailyMandiRatesToFirestore(record);
    setLiveMandiRates(saved);
  };

  useEffect(() => {
    let unsubBookings: (() => void) | null = null;
    let unsubAlerts: (() => void) | null = null;
    let unsubDrives: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      await authSessionReady;
      if (unsubBookings) {
        unsubBookings();
        unsubBookings = null;
      }
      if (unsubAlerts) {
        unsubAlerts();
        unsubAlerts = null;
      }
      if (unsubDrives) {
        unsubDrives();
        unsubDrives = null;
      }

      if (!fbUser || !auth.currentUser) {
        setUser(null);
        setActiveBooking(null);
        setUserBookings([]);
        setAllBookings([]);
        setStaffRole({ isAdmin: false, isPartner: false });
        setIsUnverifiedEmail(false);
        return;
      }

      setIsUnverifiedEmail(!fbUser.emailVerified);
      if (!fbUser.emailVerified) {
        setPortalRole((prev) => (prev === 'admin' || prev === 'collector' ? 'resident' : prev));
        setActiveView((prev) => (prev === 'admin' || prev === 'collector' ? 'home' : prev));
      }

      try {
        const synced = await syncUserProfile(fbUser);
        setUser(synced);
        if (typeof synced.ecoPoints === 'number') {
          setRewardsWallet((prev) => ({
            ...prev,
            totalPoints: Math.max(prev.totalPoints, synced.ecoPoints),
          }));
        }

        const role = await checkUserStaffRole(fbUser.uid, fbUser.email, fbUser.emailVerified);
        setStaffRole(role);
        if (role.isAdmin) {
          // Seed Firestore societies collection once if empty (admin-only per firestore.rules)
          void seedSocietiesIfEmpty();
        }

        unsubBookings = subscribeToUserBookings(
          fbUser.uid,
          (cloudBookings) => {
            setUserBookings(cloudBookings);
            const active = cloudBookings.find((b) => b.status !== 'cancelled');
            if (active) setActiveBooking(active);
          },
          (err) => console.warn('Bookings stream unavailable:', err)
        );

        unsubAlerts = subscribeToPriceAlerts(
          fbUser.uid,
          (cloudAlerts) => {
            if (cloudAlerts.length > 0) setSubscriptions(cloudAlerts);
          },
          (err) => console.warn('Price alerts stream unavailable:', err)
        );

        unsubDrives = subscribeToSocietyDrives(
          (cloudDrives) => {
            if (cloudDrives.length > 0) setSocietyDrives(cloudDrives);
          },
          (err) => console.warn('Drives stream unavailable:', err)
        );
      } catch (err) {
        console.warn('Firebase sync skipped:', err);
      }
    });

    return () => {
      unsubAuth();
      if (unsubBookings) unsubBookings();
      if (unsubAlerts) unsubAlerts();
      if (unsubDrives) unsubDrives();
    };
  }, []);

  const handleRefreshEmailVerification = async () => {
    const status = await reloadAndCheckEmailVerified();
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setIsUnverifiedEmail(false);
      return;
    }
    setIsUnverifiedEmail(!status.emailVerified);
    if (status.emailVerified) {
      const role = await checkUserStaffRole(currentUser.uid, currentUser.email, true);
      setStaffRole(role);
      if (role.isAdmin) {
        void seedSocietiesIfEmpty();
      }
    }
  };

  // Partner/Admin real-time stream across ALL bookings in Firestore for route batching
  useEffect(() => {
    if (!auth.currentUser || (!staffRole.isAdmin && !staffRole.isPartner)) {
      setAllBookings([]);
      return;
    }

    const unsubAll = subscribeToAllBookings(
      (cloudAllBookings) => {
        setAllBookings(cloudAllBookings);
      },
      (err) => {
        console.warn('Partner/Admin all-bookings stream unavailable:', err);
        setAllBookings([]);
      }
    );

    return () => unsubAll();
  }, [staffRole.isAdmin, staffRole.isPartner]);

  const totalWeighedWeight = weighedBatches.reduce((acc, b) => acc + b.weightKg, 0);
  const totalWeighedPayout = weighedBatches.reduce((acc, b) => acc + b.subtotal, 0);
  // Apply saved small-pickup fee only if weighed value stays under the configurable minimum
  const effectiveWeighedPickupFeeInr =
    activeBooking?.pickupFeeInr &&
    activeBooking.pickupFeeInr > 0 &&
    totalWeighedPayout < ECONOMICS_CONFIG.minPickupValueInr
      ? activeBooking.pickupFeeInr
      : 0;
  const netWeighedPayout = Math.max(
    0,
    Number((totalWeighedPayout - effectiveWeighedPickupFeeInr).toFixed(2))
  );

  // Build partner route queue from REAL Firestore bookings when available; fall back to labelled demo queue
  const { effectiveRouteQueue, routeQueueSource } = useMemo(() => {
    const mapBookingToStop = (b: Booking, idx: number): PickupQueueStop => {
      const matchedSociety =
        societies.find((s) => s.id === b.societyId) ||
        societies.find((s) => s.name === b.societyName);
      const cityProf =
        Object.values(CITY_PROFILES).find(
          (c) => c.name.toLowerCase() === (b.city || '').toLowerCase()
        ) || CITY_PROFILES.blr;
      const status: PickupQueueStop['status'] =
        b.status === 'paid_completed'
          ? 'completed'
          : b.status === 'weighing' || b.status === 'verified_by_collector'
          ? 'weighing'
          : b.status === 'collector_en_route'
          ? 'en_route'
          : 'queued';

      return {
        id: `fs-stop-${b.id}`,
        bookingId: b.id,
        customerName: b.customerName || 'Resident',
        flatUnit: (b.address || '').split(',')[0] || 'Resident Flat',
        address: b.address || cityProf.sampleAddress,
        city: b.city || cityProf.name,
        otp: b.otp || '7842',
        estimatedKg: Number(b.estimatedWeightTotal || 0),
        estimatedInr: Number(b.estimatedPayoutTotal || 0),
        etaMinutes: Number(b.etaMinutes ?? 8 + idx * 3),
        distanceKm: Number(b.distanceKm ?? Number((1.2 + idx * 0.4).toFixed(1))),
        coordinates: b.destinationCoordinates || cityProf.centerCoordinates,
        slot: b.slot || '09:00 AM - 11:00 AM',
        status,
        societyId: b.societyId || matchedSociety?.id || `cluster-${cityProf.id}`,
        societyName: b.societyName || matchedSociety?.name || `${b.city || cityProf.name} Cluster`,
        collectionDay:
          b.collectionDay ||
          matchedSociety?.weeklyCollectionDay ||
          matchedSociety?.collectionDay ||
          'Tuesday',
        pickupFeeInr: Number(b.pickupFeeInr || 0),
      };
    };

    const activeAll = allBookings.filter((b) => b.status !== 'cancelled');
    if ((staffRole.isAdmin || staffRole.isPartner) && activeAll.length > 0) {
      return {
        effectiveRouteQueue: activeAll.map(mapBookingToStop),
        routeQueueSource: 'firestore_all' as const,
      };
    }

    const activeOwn = userBookings.filter((b) => b.status !== 'cancelled');
    if (activeOwn.length > 0) {
      return {
        effectiveRouteQueue: activeOwn.map(mapBookingToStop),
        routeQueueSource: 'firestore_own' as const,
      };
    }

    return {
      effectiveRouteQueue: routeQueue,
      routeQueueSource: 'demo' as const,
    };
  }, [allBookings, userBookings, routeQueue, societies, staffRole.isAdmin, staffRole.isPartner]);

  const safeActiveStopIndex =
    effectiveRouteQueue.length > 0
      ? Math.min(activeStopIndex, effectiveRouteQueue.length - 1)
      : 0;

  const isBookingPersistedInFirestore = (bookingId: string): boolean => {
    if (!auth.currentUser) return false;
    return (
      sessionPersistedBookingIds.includes(bookingId) ||
      userBookings.some((b) => b.id === bookingId) ||
      allBookings.some((b) => b.id === bookingId)
    );
  };

  const handleAddBatch = (batch: WeighedBatch) => setWeighedBatches((prev) => [...prev, batch]);
  const handleRemoveBatch = (batchId: string) =>
    setWeighedBatches((prev) => prev.filter((b) => b.id !== batchId));
  const handleClearBatches = () => setWeighedBatches([]);

  const handleBookingCreated = (booking: Booking) => {
    const uid = auth.currentUser?.uid || user?.id;
    const enrichedBooking: Booking = {
      ...booking,
      userId: uid,
      partnerPayModel,
      partnerPayInr: calculatePartnerPay(booking.estimatedWeightTotal, 1, partnerPayModel),
    };
    setActiveBooking(enrichedBooking);

    // Add newly confirmed pickup into local demo queue too (offline fallback when not signed in)
    const newStop: PickupQueueStop = {
      id: `stop-${Date.now().toString().slice(-5)}`,
      bookingId: enrichedBooking.id,
      customerName: enrichedBooking.customerName,
      flatUnit: enrichedBooking.address.split(',')[0] || 'Resident Flat',
      address: enrichedBooking.address,
      city: enrichedBooking.city,
      otp: enrichedBooking.otp,
      estimatedKg: enrichedBooking.estimatedWeightTotal,
      estimatedInr: enrichedBooking.estimatedPayoutTotal,
      etaMinutes: enrichedBooking.etaMinutes,
      distanceKm: enrichedBooking.distanceKm,
      coordinates:
        enrichedBooking.destinationCoordinates ||
        (CITY_PROFILES[selectedCityId] || CITY_PROFILES.blr).centerCoordinates,
      slot: enrichedBooking.slot,
      status: 'en_route',
      societyId: enrichedBooking.societyId || 'soc-blr-green-glen',
      societyName: enrichedBooking.societyName || 'Building Cluster',
      collectionDay: enrichedBooking.collectionDay || 'Tuesday',
      pickupFeeInr: enrichedBooking.pickupFeeInr || 0,
    };
    setRouteQueue((prev) => [
      newStop,
      ...prev.map((s) => (s.status === 'en_route' ? { ...s, status: 'queued' as const } : s)),
    ]);
    setActiveStopIndex(0);

    if (auth.currentUser) {
      setSessionPersistedBookingIds((prev) =>
        prev.includes(enrichedBooking.id) ? prev : [...prev, enrichedBooking.id]
      );
      void saveBookingToFirestore(enrichedBooking, auth.currentUser.uid).catch((e) =>
        console.warn('Cloud booking save failed:', e)
      );
    }
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      setActiveView('home');
    } else {
      setActiveView('collector');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSwitchPortalRole = (role: PortalRole) => {
    if (isUnverifiedEmail && (role === 'admin' || role === 'collector')) {
      setAuthModalMode('verify');
      setIsAuthModalOpen(true);
      return;
    }
    setPortalRole(role);
    setIsRwaUser(role === 'rwa');
    if (role === 'rwa') setActiveView('society');
    else if (role === 'collector') setActiveView('collector');
    else if (role === 'admin') setActiveView('admin');
    else setActiveView('home');
  };

  const getCloudBooking = (bookingId: string): Booking | undefined => {
    return (
      allBookings.find((b) => b.id === bookingId) ||
      userBookings.find((b) => b.id === bookingId)
    );
  };

  const handleUpdateBookingStatus = (status: Booking['status']) => {
    if (!activeBooking) return;
    setActiveBooking({ ...activeBooking, status });
    const cloudBooking = getCloudBooking(activeBooking.id);
    const isLockedPaidCompleted =
      cloudBooking?.status === 'paid_completed' && !staffRole.isAdmin;
    const isOwnerAllowedStatus =
      status === 'cancelled' || status === 'rescheduled';
    const canSyncStatusToCloud =
      !isLockedPaidCompleted &&
      (staffRole.isPartner || staffRole.isAdmin || isOwnerAllowedStatus);

    if (isBookingPersistedInFirestore(activeBooking.id) && canSyncStatusToCloud) {
      void updateBookingStatusInFirestore(activeBooking.id, { status }).catch((e) =>
        console.warn('Cloud booking status update failed:', e)
      );
    }
  };

  const applyStopToBooking = (stop: PickupQueueStop) => {
    const matchedCloudBooking =
      allBookings.find((b) => b.id === stop.bookingId) ||
      userBookings.find((b) => b.id === stop.bookingId);
    if (matchedCloudBooking) {
      setActiveBooking(matchedCloudBooking);
      return;
    }

    setActiveBooking((prev) => ({
      ...(prev || INITIAL_BOOKING),
      id: stop.bookingId,
      customerName: stop.customerName,
      city: stop.city,
      address: stop.address.startsWith(stop.flatUnit)
        ? stop.address
        : `${stop.flatUnit}, ${stop.address}`,
      otp: stop.otp,
      estimatedWeightTotal: stop.estimatedKg,
      estimatedPayoutTotal: stop.estimatedInr,
      etaMinutes: stop.etaMinutes,
      distanceKm: stop.distanceKm,
      destinationCoordinates: stop.coordinates,
      slot: stop.slot,
      societyId: stop.societyId,
      societyName: stop.societyName,
      collectionDay: stop.collectionDay,
      pickupDate: `${stop.collectionDay || 'Tuesday'} (Building Day)`,
      pickupFeeInr: stop.pickupFeeInr || 0,
      partnerPayModel,
      partnerPayInr: calculatePartnerPay(stop.estimatedKg, 1, partnerPayModel),
      status: stop.status === 'completed' ? 'paid_completed' : 'collector_en_route',
      collectorVerified: false,
    }));
  };

  const handleSelectRouteStop = (index: number) => {
    if (index < 0 || index >= effectiveRouteQueue.length) return;
    setActiveStopIndex(index);
    applyStopToBooking(effectiveRouteQueue[index]);
    setDisputeShield({ disputeStatus: 'pending_sign' });
  };

  // Persist completion status, net payout, small-pickup fee, partner pay, and final buy-sell spread margin
  const completeBookingWithPartnerPay = (
    bookingToComplete: Booking,
    finalWeightKg: number,
    finalGrossPayoutInr: number
  ) => {
    const finalPickupFee =
      bookingToComplete.pickupFeeInr &&
      bookingToComplete.pickupFeeInr > 0 &&
      finalGrossPayoutInr < ECONOMICS_CONFIG.minPickupValueInr
        ? bookingToComplete.pickupFeeInr
        : 0;
    const finalNetPayout = Math.max(0, Math.round(finalGrossPayoutInr - finalPickupFee));
    const computedPartnerPayInr = calculatePartnerPay(finalWeightKg, 1, partnerPayModel);

    // Compute final buy-sell spread margin from actual weighed batches (if completing active booking) or selected items
    const marginItems =
      activeBooking?.id === bookingToComplete.id && weighedBatches.length > 0
        ? weighedBatches.map((b) => ({
            itemId: b.itemId,
            category: b.category,
            estimatedWeightKg: b.weightKg,
            ratePerKg: b.ratePerKg,
          }))
        : (bookingToComplete.selectedItems || []).map((item) => ({
            itemId: item.itemId,
            category: item.category,
            estimatedWeightKg: item.estimatedWeightKg,
            ratePerKg: item.ratePerKg,
          }));
    const finalMargin = calculatePickupMargin(marginItems, partnerPayModel, finalPickupFee);

    const completionFields = {
      status: 'paid_completed' as const,
      partnerPayModel,
      partnerPayInr: computedPartnerPayInr,
      estimatedWeightTotal: Number(finalWeightKg.toFixed(2)),
      estimatedPayoutTotal: finalNetPayout,
      pickupFeeInr: finalPickupFee,
      wholesaleRevenueInr:
        marginItems.length > 0
          ? finalMargin.grossWholesaleRevenueInr
          : bookingToComplete.wholesaleRevenueInr ?? 0,
      marginInr:
        marginItems.length > 0 ? finalMargin.grossMarginInr : bookingToComplete.marginInr ?? 0,
      marginPercentage:
        marginItems.length > 0
          ? finalMargin.grossMarginPct
          : bookingToComplete.marginPercentage ?? 0,
    };

    setActiveBooking((prev) =>
      prev && prev.id === bookingToComplete.id ? { ...prev, ...completionFields } : prev
    );

    const cloudBooking = getCloudBooking(bookingToComplete.id);
    const canSyncCompletionToCloud =
      (staffRole.isPartner || staffRole.isAdmin) &&
      (cloudBooking?.status !== 'paid_completed' || staffRole.isAdmin);

    if (isBookingPersistedInFirestore(bookingToComplete.id) && canSyncCompletionToCloud) {
      void updateBookingStatusInFirestore(bookingToComplete.id, completionFields).catch((e) =>
        console.warn('Cloud completion & partner pay sync failed:', e)
      );
    }

    return {
      finalPickupFee,
      finalNetPayout,
      partnerPayInr: computedPartnerPayInr,
    };
  };

  const handleCompleteAndAdvanceStop = () => {
    const currentStop = effectiveRouteQueue[safeActiveStopIndex];
    if (currentStop) {
      const targetBooking =
        allBookings.find((b) => b.id === currentStop.bookingId) ||
        userBookings.find((b) => b.id === currentStop.bookingId) ||
        (activeBooking?.id === currentStop.bookingId ? activeBooking : null);

      if (targetBooking) {
        const finalWeight =
          activeBooking?.id === targetBooking.id && totalWeighedWeight > 0
            ? totalWeighedWeight
            : targetBooking.estimatedWeightTotal || currentStop.estimatedKg;
        const finalGross =
          activeBooking?.id === targetBooking.id && totalWeighedPayout > 0
            ? totalWeighedPayout
            : targetBooking.estimatedPayoutTotal || currentStop.estimatedInr;
        completeBookingWithPartnerPay(targetBooking, finalWeight, finalGross);
      }
    }

    const nextIdx = effectiveRouteQueue.findIndex(
      (s, i) => i > safeActiveStopIndex && s.status !== 'completed'
    );

    if (routeQueueSource === 'demo') {
      const updatedQueue = routeQueue.map((stop, idx) => {
        if (idx === safeActiveStopIndex) return { ...stop, status: 'completed' as const };
        if (idx === nextIdx) return { ...stop, status: 'en_route' as const };
        return stop;
      });
      setRouteQueue(updatedQueue);
    }

    if (nextIdx >= 0) {
      setActiveStopIndex(nextIdx);
      applyStopToBooking(effectiveRouteQueue[nextIdx]);
      setDisputeShield({ disputeStatus: 'pending_sign' });
    }
  };

  const handleCreateSocietyDrive = (drive: SocietyDrive) => {
    setSocietyDrives((prev) => [drive, ...prev]);
    if (auth.currentUser) {
      void saveSocietyDriveToFirestore(drive, auth.currentUser.uid).catch((e) =>
        console.warn('Cloud drive create failed:', e)
      );
    }
  };

  const handlePledgeSocietyDrive = (driveId: string, addKg: number) => {
    let nextKg = 0;
    let nextParticipants = 0;
    setSocietyDrives((prev) =>
      prev.map((d) => {
        if (d.id !== driveId) return d;
        nextKg = d.currentKg + addKg;
        nextParticipants = d.participantsCount + 1;
        return { ...d, currentKg: nextKg, participantsCount: nextParticipants };
      })
    );
    if (auth.currentUser && nextKg > 0) {
      void pledgeToSocietyDriveInFirestore(driveId, nextKg, nextParticipants).catch((e) =>
        console.warn('Cloud drive pledge failed:', e)
      );
    }
  };

  const handleUpdateSocietyEconomics = async (
    societyId: string,
    updates: { monthlySocietyFeeInr: number; sponsorshipPartner: string }
  ) => {
    const existingSoc = societies.find((s) => s.id === societyId);
    setSocieties((prev) =>
      prev.map((s) =>
        s.id === societyId
          ? {
              ...s,
              monthlySocietyFeeInr: updates.monthlySocietyFeeInr,
              sponsorshipPartner: updates.sponsorshipPartner,
            }
          : s
      )
    );
    if (auth.currentUser && staffRole.isAdmin) {
      await updateSocietyEconomicsInFirestore(societyId, updates, existingSoc);
    }
  };

  const handleBookFromRates = (item: ScrapItem) => {
    setVisionPrefilledItems({ [item.id]: 10 });
    setActiveView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveSubscription = (newSub: PriceAlertSubscription) => {
    setSubscriptions((prev) => {
      const existingIdx = prev.findIndex((s) => s.itemId === newSub.itemId);
      const updated =
        existingIdx >= 0
          ? prev.map((s, idx) => (idx === existingIdx ? newSub : s))
          : [newSub, ...prev];
      try {
        localStorage.setItem('rescrap_price_alerts', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });
    if (auth.currentUser) {
      void savePriceAlertToFirestore(newSub, auth.currentUser.uid).catch((e) =>
        console.warn('Cloud alert save failed:', e)
      );
    }
  };

  const handleRemoveSubscription = (itemId: string) => {
    setSubscriptions((prev) => {
      const updated = prev.filter((s) => s.itemId !== itemId);
      try {
        localStorage.setItem('rescrap_price_alerts', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });
    if (auth.currentUser) {
      void deletePriceAlertFromFirestore(itemId, auth.currentUser.uid).catch((e) =>
        console.warn('Cloud alert remove failed:', e)
      );
    }
  };

  const handleDismissToast = (toastId: string) =>
    setAlertToasts((prev) => prev.filter((t) => t.id !== toastId));

  const handleBookAlertItem = (itemId: string) => {
    setVisionPrefilledItems({ [itemId]: 15 });
    setActiveView('home');
  };

  const handleSelectCityWithTransition = (
    cityId: string,
    reason: 'switch' | 'detect' | 'default' = 'switch'
  ) => {
    const target = CITY_PROFILES[cityId];
    if (!target) return;

    setPendingTargetCity(target);
    setCitySwitchReason(reason);
    setIsCitySwitching(true);
    setIsCityModalOpen(false);
  };

  const handleCitySwitchComplete = () => {
    setSelectedCityId(pendingTargetCity.id);
    try {
      localStorage.setItem('rescrap_selected_city', pendingTargetCity.id);
    } catch (e) {
      console.error(e);
    }

    setCollector(pendingTargetCity.defaultCollector);

    const nextCitySocs = filterSocietiesForCity(societies, pendingTargetCity.name);
    const primarySoc = nextCitySocs[0];
    const secondarySoc = nextCitySocs[1] || primarySoc;

    if (activeBooking) {
      setActiveBooking((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          collectorName: pendingTargetCity.defaultCollector.name,
          collectorPhone: pendingTargetCity.defaultCollector.phone,
          collectorVehicle: `${pendingTargetCity.defaultCollector.vehicleModel} (${pendingTargetCity.defaultCollector.vehiclePlate})`,
          collectorRating: pendingTargetCity.defaultCollector.rating,
          collectorCoordinates: {
            lat: pendingTargetCity.defaultCollector.currentLat,
            lng: pendingTargetCity.defaultCollector.currentLng,
          },
          destinationCoordinates: pendingTargetCity.centerCoordinates,
          city: pendingTargetCity.name,
          address: pendingTargetCity.sampleAddress,
          pincode: pendingTargetCity.pincode || prev.pincode,
          societyId: primarySoc?.id || prev.societyId,
          societyName: primarySoc?.name || pendingTargetCity.societyName,
          collectionDay: primarySoc?.collectionDay || prev.collectionDay,
        };
      });
    }

    setRouteQueue((prev) =>
      prev.map((stop, idx) => {
        const soc = idx < 3 ? primarySoc : secondarySoc;
        return {
          ...stop,
          city: pendingTargetCity.name,
          societyId: soc?.id || stop.societyId,
          societyName: soc?.name || pendingTargetCity.societyName,
          collectionDay: soc?.collectionDay || stop.collectionDay,
          address:
            idx === 0
              ? pendingTargetCity.sampleAddress
              : `${soc?.name || pendingTargetCity.societyName}, ${pendingTargetCity.popularAreas[idx % pendingTargetCity.popularAreas.length] || pendingTargetCity.mandiHubName}, ${pendingTargetCity.name}`,
          coordinates: {
            lat: pendingTargetCity.centerCoordinates.lat + (idx - 0.5) * 0.008,
            lng: pendingTargetCity.centerCoordinates.lng + (idx - 0.5) * 0.009,
          },
        };
      })
    );

    setIsCitySwitching(false);
  };

  const handleSetDefaultCity = (cityId: string) => {
    setDefaultCityId(cityId);
    try {
      localStorage.setItem('rescrap_default_city', cityId);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAutoDetectCity = () => {
    setIsDetectingLocation(true);
    if (!navigator.geolocation) {
      setTimeout(() => {
        setIsDetectingLocation(false);
        handleSelectCityWithTransition(defaultCityId || 'blr', 'detect');
      }, 500);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const cityList = Object.values(CITY_PROFILES);
        let closestCity = cityList[0];
        let minDistance = Infinity;

        cityList.forEach((c) => {
          const dLat = (c.centerCoordinates.lat - latitude) * (Math.PI / 180);
          const dLng = (c.centerCoordinates.lng - longitude) * (Math.PI / 180);
          const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(latitude * (Math.PI / 180)) *
              Math.cos(c.centerCoordinates.lat * (Math.PI / 180)) *
              Math.sin(dLng / 2) *
              Math.sin(dLng / 2);
          const dist = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          if (dist < minDistance) {
            minDistance = dist;
            closestCity = c;
          }
        });

        setIsDetectingLocation(false);
        handleSelectCityWithTransition(closestCity.id, 'detect');
      },
      () => {
        setIsDetectingLocation(false);
        handleSelectCityWithTransition(defaultCityId || 'blr', 'detect');
      },
      { timeout: 4000 }
    );
  };

  const handleTestSingleAlert = (itemId: string) => {
    const item = SCRAP_ITEMS.find((i) => i.id === itemId);
    if (!item) return;

    const city = CITIES.find((c) => c.id === selectedCityId) || CITIES[0];
    const baseRate = customRatesMap[item.id] ?? Number((item.ratePerKg * city.baseIndex).toFixed(1));
    const surgeAmount = Math.max(1.5, Number((baseRate * 0.08).toFixed(1)));
    const newRate = Number((baseRate + surgeAmount).toFixed(1));

    setCustomRatesMap((prev) => ({ ...prev, [item.id]: newRate }));

    const toast: PriceAlertToast = {
      id: `toast-${Date.now()}-${item.id}`,
      itemId: item.id,
      itemName: item.name,
      category: item.category,
      oldRate: baseRate,
      newRate,
      changeAmount: surgeAmount,
      percentChange: Number(((surgeAmount / baseRate) * 100).toFixed(1)),
      direction: 'up',
      city: city.name,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setAlertToasts((prev) => [toast, ...prev.slice(0, 3)]);
  };

  const handleSimulateMarketFluctuation = () => {
    const city = CITIES.find((c) => c.id === selectedCityId) || CITIES[0];
    const newRates: { [id: string]: number } = { ...customRatesMap };
    const newToasts: PriceAlertToast[] = [];

    const targets =
      subscriptions.length > 0
        ? subscriptions.map((s) => SCRAP_ITEMS.find((i) => i.id === s.itemId)).filter(Boolean)
        : [SCRAP_ITEMS[0]];

    targets.forEach((item) => {
      if (!item) return;
      const baseRate = customRatesMap[item.id] ?? Number((item.ratePerKg * city.baseIndex).toFixed(1));
      const bump = Math.max(1.0, Number((baseRate * 0.07).toFixed(1)));
      const newRate = Number((baseRate + bump).toFixed(1));
      newRates[item.id] = newRate;

      newToasts.push({
        id: `toast-${Date.now()}-${item.id}`,
        itemId: item.id,
        itemName: item.name,
        category: item.category,
        oldRate: baseRate,
        newRate,
        changeAmount: bump,
        percentChange: Number(((bump / baseRate) * 100).toFixed(1)),
        direction: 'up',
        city: city.name,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    });

    setCustomRatesMap(newRates);
    setAlertToasts((prev) => [...newToasts, ...prev].slice(0, 4));
  };

  const handleRescheduleBooking = (newDate: string, newSlot: string) => {
    if (!activeBooking) return;
    const nextCount = (activeBooking.rescheduledCount || 0) + 1;
    const cloudBooking = getCloudBooking(activeBooking.id);
    const canSyncReschedule =
      cloudBooking?.status !== 'paid_completed' || staffRole.isAdmin;

    setActiveBooking({
      ...activeBooking,
      pickupDate: newDate,
      slot: newSlot,
      rescheduledCount: nextCount,
      status: 'rescheduled',
    });
    if (isBookingPersistedInFirestore(activeBooking.id) && canSyncReschedule) {
      void updateBookingStatusInFirestore(activeBooking.id, {
        pickupDate: newDate,
        slot: newSlot,
        rescheduledCount: nextCount,
        status: 'rescheduled',
      }).catch((e) => console.warn('Cloud reschedule failed:', e));
    }
  };

  const handleCancelBooking = (reason: string) => {
    if (!activeBooking) return;
    const bookingId = activeBooking.id;
    const cloudBooking = getCloudBooking(bookingId);
    const canSyncCancel =
      cloudBooking?.status !== 'paid_completed' || staffRole.isAdmin;

    setActiveBooking(null);
    if (isBookingPersistedInFirestore(bookingId) && canSyncCancel) {
      void updateBookingStatusInFirestore(bookingId, {
        status: 'cancelled',
        cancellationReason: reason,
      }).catch((e) => console.warn('Cloud cancel failed:', e));
    }
  };

  const handleVerifyBooking = () => {
    if (!activeBooking) return;
    const cloudBooking = getCloudBooking(activeBooking.id);
    const canSyncVerify =
      (staffRole.isPartner || staffRole.isAdmin) &&
      (cloudBooking?.status !== 'paid_completed' || staffRole.isAdmin);

    setActiveBooking({
      ...activeBooking,
      collectorVerified: true,
      collectorVerificationCode: 'VER-RS-8492',
    });
    if (isBookingPersistedInFirestore(activeBooking.id) && canSyncVerify) {
      void updateBookingStatusInFirestore(activeBooking.id, {
        collectorVerified: true,
        collectorVerificationCode: 'VER-RS-8492',
      }).catch((e) => console.warn('Cloud verify failed:', e));
    }
  };

  const handleRedeemPoints = (option: RedemptionOption): boolean => {
    if (rewardsWallet.totalPoints < option.costPoints) return false;
    setRewardsWallet((prev) => {
      const remainingPoints = prev.totalPoints - option.costPoints;
      const newRecord: RedemptionRecord = {
        redemptionId: `RED-${Date.now().toString().slice(-6)}`,
        option: option.title,
        pointsSpent: option.costPoints,
        date: new Date().toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        partner: option.partner,
        code: option.partner ? `ECO-${Math.random().toString(36).substring(2, 8).toUpperCase()}` : undefined,
      };

      return {
        ...prev,
        totalPoints: remainingPoints,
        redemptionHistory: [newRecord, ...prev.redemptionHistory],
      };
    });
    return true;
  };

  const handlePaymentSuccess = (utr: string) => {
    setLastUtr(utr);
    const addedWeight = totalWeighedWeight || activeBooking?.estimatedWeightTotal || 22.7;
    const grossEarnings = totalWeighedPayout || activeBooking?.estimatedPayoutTotal || 319.05;

    let addedEarnings = grossEarnings;
    if (activeBooking) {
      const completion = completeBookingWithPartnerPay(activeBooking, addedWeight, grossEarnings);
      addedEarnings = completion.finalNetPayout;
      if (routeQueueSource === 'demo') {
        setRouteQueue((prev) =>
          prev.map((s, idx) => (idx === safeActiveStopIndex ? { ...s, status: 'completed' } : s))
        );
      }
    }

    const earnedPoints = Math.round(addedEarnings);

    setImpactStats((prev) => ({
      ...prev,
      totalScrapRecycledKg: Number((prev.totalScrapRecycledKg + addedWeight).toFixed(1)),
      co2FootprintSavedKg: Number((prev.co2FootprintSavedKg + addedWeight * 1.6).toFixed(1)),
      treesSaved: Number((prev.treesSaved + addedWeight * 0.02).toFixed(1)),
      waterSavedLiters: prev.waterSavedLiters + Math.round(addedWeight * 26),
      landfillSpaceDivertedCuFt: Number((prev.landfillSpaceDivertedCuFt + addedWeight * 0.08).toFixed(1)),
      greenKarmaPoints: prev.greenKarmaPoints + Math.round(addedWeight * 10),
      completedPickupsCount: prev.completedPickupsCount + 1,
      totalEarningsInr: prev.totalEarningsInr + addedEarnings,
    }));

    setRewardsWallet((prev) => {
      const newBadgeProg = { ...prev.badgeProgress };
      newBadgeProg.zeroWasteChampion = Number((newBadgeProg.zeroWasteChampion + addedWeight).toFixed(1));

      weighedBatches.forEach((batch) => {
        if (batch.category === 'plastic') {
          newBadgeProg.plasticFighter = Number((newBadgeProg.plasticFighter + batch.weightKg).toFixed(1));
        } else if (batch.category === 'paper') {
          newBadgeProg.paperSavior = Number((newBadgeProg.paperSavior + batch.weightKg).toFixed(1));
        } else if (batch.category === 'metal') {
          newBadgeProg.metalMaster = Number((newBadgeProg.metalMaster + batch.weightKg).toFixed(1));
        }
      });

      const updatedBadges = prev.badges.map((badge) => {
        const prog = newBadgeProg[badge.badgeId] || 0;
        if (!badge.unlockedDate && prog >= badge.thresholdKg) {
          return { ...badge, unlockedDate: new Date().toISOString().split('T')[0] };
        }
        return badge;
      });

      return {
        ...prev,
        totalPoints: prev.totalPoints + earnedPoints,
        badgeProgress: newBadgeProg,
        badges: updatedBadges,
      };
    });

    setSocietyData((prev) => ({
      ...prev,
      totalWasteDivertedKg: (prev.totalWasteDivertedKg || prev.totalWasteDiverted) + Math.round(addedWeight),
      totalEarningsInr: (prev.totalEarningsInr || prev.totalEarnings) + Math.round(addedEarnings),
      co2SavedKg: (prev.co2SavedKg || 0) + Math.round(addedWeight * 1.6),
      treesSaved: (prev.treesSaved || 0) + Math.round(addedWeight * 0.02),
    }));

    if (auth.currentUser) {
      void updateUserPointsInFirestore(
        auth.currentUser.uid,
        earnedPoints,
        Math.round(addedEarnings),
        addedWeight
      ).catch((e) => console.warn('Cloud user points sync failed:', e));
    }
  };

  const currentCity = CITIES.find((c) => c.id === selectedCityId) || CITIES[0];
  const currentCityProfile = CITY_PROFILES[selectedCityId] || CITY_PROFILES.blr;

  return (
    <ErrorBoundary>
      <LiteModeProvider>
        <MotionConfig reducedMotion="user">
          <div className="min-h-screen bg-[#F7FAF8] dark:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3] flex flex-col font-['Plus_Jakarta_Sans',sans-serif] relative overflow-x-clip transition-colors duration-200">
            <FlagshipScrollRail />
            <Header
              activeView={activeView}
              onNavigate={setActiveView}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              onOpenBooking={() => {
                setActiveView('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              currentUser={user}
            />

            {isUnverifiedEmail && (
              <div className="pt-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
                <div className="mt-3 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs sm:text-sm text-amber-900 dark:text-amber-200">
                    <span className="font-bold">Email not verified yet:</span> You can browse rates and book pickups as a customer, but Admin and Partner/Collector features need a verified email.
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthModalMode('verify');
                        setIsAuthModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      Verify Email
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleRefreshEmailVerification();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#182420] border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-bold hover:bg-amber-100/60 transition-colors cursor-pointer"
                    >
                      I&apos;ve Verified
                    </button>
                  </div>
                </div>
              </div>
            )}

        <main className="flex-1 w-full">
          {activeView === 'landing' && (
            <MinimalistHomepage
              currentCity={currentCityProfile}
              impactStats={impactStats}
              activeBooking={activeBooking}
              onNavigate={(view) => {
                setActiveView(view);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onQuickBookBundle={(items) => {
                setVisionPrefilledItems(items);
                setActiveView('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onSelectCity={(cityId) => handleSelectCityWithTransition(cityId, 'switch')}
              onOpenCityModal={() => setIsCityModalOpen(true)}
              onOpenVoiceAssistant={() => setIsVoiceAssistantOpen(true)}
              onOpenEwasteDiagnostic={() => setIsEwasteModalOpen(true)}
              onOpenDropBoxLocator={() => setIsDropBoxModalOpen(true)}
            />
          )}

          {activeView !== 'landing' && (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-24 lg:pb-12">
              {(activeView === 'vision' || activeView === 'society' || activeView === 'collector' || activeView === 'admin') && (
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveView('tools')}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3] cursor-pointer transition-colors"
                  >
                    ← Back to More tools
                  </button>
                </div>
              )}

              {(activeView === 'impact' || activeView === 'rewards') && (
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <div
                    role="tablist"
                    aria-label="Impact and Rewards views"
                    className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EEF4F0] dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeView === 'impact'}
                      onClick={() => setActiveView('impact')}
                      className={`min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        activeView === 'impact'
                          ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
                          : 'text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3]'
                      }`}
                    >
                      My Impact
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeView === 'rewards'}
                      onClick={() => setActiveView('rewards')}
                      className={`min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        activeView === 'rewards'
                          ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
                          : 'text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3]'
                      }`}
                    >
                      Rewards &amp; Store
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveView('tools')}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3] cursor-pointer transition-colors"
                  >
                    More tools
                  </button>
                </div>
              )}

              {activeView === 'home' && (
                <HomeBookPickup
                  activeBooking={activeBooking}
                  onBookingCreated={handleBookingCreated}
                  onNavigateToRates={() => setActiveView('rates')}
                  onNavigateToCollector={() => setActiveView('collector')}
                  onNavigateToVision={() => setActiveView('vision')}
                  selectedCityName={currentCity.name}
                  onOpenReschedule={() => {
                    setRescheduleModalMode('reschedule');
                    setIsRescheduleModalOpen(true);
                  }}
                  onOpenCancel={() => {
                    setRescheduleModalMode('cancel');
                    setIsRescheduleModalOpen(true);
                  }}
                  savedAddresses={user?.savedAddresses || []}
                  prefilledItems={visionPrefilledItems}
                  onOpenGatePass={() => setIsGatePassModalOpen(true)}
                  onOpenBulkEstimator={() => setIsBulkEstimatorModalOpen(true)}
                  onOpenVernacular={() => setIsVernacularModalOpen(true)}
                  onOpenVoiceAssistant={() => setIsVoiceAssistantOpen(true)}
                  onOpenEwasteDiagnostic={() => setIsEwasteModalOpen(true)}
                  onOpenDropBoxLocator={() => setIsDropBoxModalOpen(true)}
                  societies={societies}
                  societiesSource={societiesSource}
                  currentUser={user}
                  onNavigateToAccount={() => setActiveView('account')}
                  onRequireAuth={() => setIsAuthModalOpen(true)}
                  householdRateOverrides={liveMandiRates?.householdRates}
                  wholesaleRateOverrides={liveMandiRates?.wholesaleRates}
                />
              )}

              {activeView === 'rates' && (
                <LiveRates
                  selectedCityId={selectedCityId}
                  onBookItem={handleBookFromRates}
                  subscriptions={subscriptions}
                  onToggleAlertModal={(item) => {
                    setAlertModalItem(item);
                    setIsPriceAlertModalOpen(true);
                  }}
                  onOpenAlertsDrawer={() => setIsPriceAlertsDrawerOpen(true)}
                  currentRatesMap={effectiveRatesMap}
                  onSimulateFluctuation={handleSimulateMarketFluctuation}
                  onOpenEwasteModal={() => setIsEwasteModalOpen(true)}
                  onOpenDropBoxModal={() => setIsDropBoxModalOpen(true)}
                  onApplyItemsToBooking={(items) => {
                    setVisionPrefilledItems(items);
                    setActiveView('home');
                  }}
                />
              )}

              {activeView === 'impact' && (
                <ImpactDashboard
                  stats={impactStats}
                  userName={user?.name || activeBooking?.customerName || 'Guest User'}
                  onOpenReceipt={() => setIsReceiptModalOpen(true)}
                  onOpenCertificate={() => setIsCertificateModalOpen(true)}
                  wallet={rewardsWallet}
                  onNavigateToRewards={() => setActiveView('rewards')}
                  currentUser={user}
                  userBookings={userBookings}
                  onNavigateToAccount={() => setActiveView('account')}
                />
              )}

              {activeView === 'rewards' && (
                <MyRewardsDashboard
                  wallet={rewardsWallet}
                  onRedeemPoints={handleRedeemPoints}
                  onRedeem={handleRedeemPoints}
                  onNavigateToPickup={() => setActiveView('home')}
                  onNavigateToBookPickup={() => setActiveView('home')}
                  userName={user?.name || 'Guest User'}
                />
              )}

              {activeView === 'tools' && (
                <MoreToolsPage
                  cityName={currentCity.name}
                  priceAlertsCount={subscriptions.length}
                  activeBooking={activeBooking}
                  isUnverifiedEmail={isUnverifiedEmail}
                  onNavigate={setActiveView}
                  onOpenEwasteDiagnostic={() => setIsEwasteModalOpen(true)}
                  onOpenVoiceAssistant={() => setIsVoiceAssistantOpen(true)}
                  onOpenDropBoxLocator={() => setIsDropBoxModalOpen(true)}
                  onOpenLeaderboard={() => setIsLeaderboardModalOpen(true)}
                  onOpenPriceAlerts={() => setIsPriceAlertsDrawerOpen(true)}
                  onOpenVernacularGuide={() => setIsVernacularModalOpen(true)}
                  onOpenGreenPassbook={() => setIsGreenPassbookModalOpen(true)}
                />
              )}

              {activeView === 'account' && (
                <AccountPage
                  currentUser={user}
                  walletPoints={rewardsWallet.totalPoints}
                  currentCity={currentCityProfile}
                  theme={theme}
                  portalRole={portalRole}
                  userBookings={userBookings}
                  impactStats={impactStats}
                  isUnverifiedEmail={isUnverifiedEmail}
                  onOpenVerifyEmail={() => {
                    setAuthModalMode('verify');
                    setIsAuthModalOpen(true);
                  }}
                  onSubscriptionUpdated={(plan, active, renewsAt) => {
                    setUser((prev) =>
                      prev
                        ? {
                            ...prev,
                            subscriptionPlan: plan,
                            subscriptionActive: active,
                            subscriptionRenewsAt: renewsAt,
                          }
                        : prev
                    );
                  }}
                  onToggleTheme={handleToggleTheme}
                  onOpenAuth={() => {
                    setAuthModalMode('signin');
                    setIsAuthModalOpen(true);
                  }}
                  onOpenProfile={() => setIsProfileModalOpen(true)}
                  onOpenCityModal={() => setIsCityModalOpen(true)}
                  onSwitchRole={handleSwitchPortalRole}
                  onLogout={() => {
                    if (auth.currentUser) {
                      void logOutUser().catch((e) => console.warn('Sign out notice:', e));
                    }
                    setUser(null);
                    setActiveBooking(null);
                    setIsUnverifiedEmail(false);
                  }}
                  onNavigate={setActiveView}
                />
              )}

              {activeView === 'collector' && isUnverifiedEmail && (
                <div className="p-8 rounded-3xl bg-white dark:bg-[#182420] border border-amber-200 dark:border-amber-800/60 text-center max-w-lg mx-auto my-8">
                  <h2 className="text-lg font-extrabold text-[#1E293B] dark:text-[#F1F5F3] mb-2">
                    Verified Email Required for Partner / Collector Screen
                  </h2>
                  <p className="text-sm text-[#52635C] dark:text-[#94A39E] mb-5">
                    Partner route progress, weighing, and payout tools require a verified email address. You can still browse rates and book pickups as a customer.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthModalMode('verify');
                        setIsAuthModalOpen(true);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#143325] text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      Verify Email Now
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveView('home')}
                      className="px-4 py-2.5 rounded-xl bg-[#F4F7F5] dark:bg-[#141F1B] border border-[#E2E8E5] dark:border-[#263630] text-xs font-bold text-[#1E293B] dark:text-[#F1F5F3] transition-colors cursor-pointer"
                    >
                      Back to Book Pickup
                    </button>
                  </div>
                </div>
              )}

              {activeView === 'collector' && !isUnverifiedEmail && (
                <Suspense
                  fallback={
                    <div className="p-8 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] text-sm text-[#52635C] dark:text-[#94A39E]">
                      Loading live pickup tracker...
                    </div>
                  }
                >
                  <CollectorStatusWeighing
                    collector={collector}
                    booking={activeBooking}
                    cityProfile={currentCityProfile}
                    weighedBatches={weighedBatches}
                    onAddBatch={handleAddBatch}
                    onRemoveBatch={handleRemoveBatch}
                    onClearBatches={() => {
                      handleClearBatches();
                      setDisputeShield({ disputeStatus: 'pending_sign' });
                    }}
                    onOpenUpiModal={() => setIsUpiModalOpen(true)}
                    onOpenIdCard={() => setIsDigitalIdModalOpen(true)}
                    onVerifyBooking={handleVerifyBooking}
                    portalRole={portalRole}
                    onSwitchRole={handleSwitchPortalRole}
                    onUpdateBookingStatus={handleUpdateBookingStatus}
                    routeQueue={effectiveRouteQueue}
                    activeStopIndex={safeActiveStopIndex}
                    onSelectRouteStop={handleSelectRouteStop}
                    onCompleteAndAdvanceStop={handleCompleteAndAdvanceStop}
                    disputeShield={disputeShield}
                    onUpdateDisputeShield={setDisputeShield}
                    partnerPayModel={partnerPayModel}
                    onChangePartnerPayModel={setPartnerPayModel}
                    routeQueueSource={routeQueueSource}
                    isDemoRouteData={routeQueueSource === 'demo'}
                  />
                </Suspense>
              )}

              {activeView === 'vision' && (
                <Suspense
                  fallback={
                    <div className="p-8 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] text-sm text-[#52635C] dark:text-[#94A39E]">
                      Loading AI photo scanner...
                    </div>
                  }
                >
                  <AiScrapVision
                    selectedCityName={currentCity.name}
                    onRequireAuth={() => setIsAuthModalOpen(true)}
                    onBookPickupWithItems={(items) => {
                      setVisionPrefilledItems(items);
                      setActiveView('home');
                    }}
                  />
                </Suspense>
              )}

              {activeView === 'society' && (
                <Suspense
                  fallback={
                    <div className="p-8 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] text-sm text-[#52635C] dark:text-[#94A39E]">
                      Loading society dashboard...
                    </div>
                  }
                >
                  <SocietyAnalyticsDashboard
                    society={societyData}
                    societies={societies}
                    bookings={allBookings.length > 0 ? allBookings : userBookings}
                    currentUser={user}
                    isRwaUser={isRwaUser}
                    isAdminUser={staffRole.isAdmin}
                    onUpdateSocietyEconomics={handleUpdateSocietyEconomics}
                    onToggleRwaRole={() => {
                      setIsRwaUser((prev) => {
                        const next = !prev;
                        setPortalRole(next ? 'rwa' : 'resident');
                        return next;
                      });
                    }}
                    onOpenAuthModal={() => setIsAuthModalOpen(true)}
                    onNavigateToBookPickup={() => setActiveView('home')}
                    drives={societyDrives}
                    onCreateDrive={handleCreateSocietyDrive}
                    onPledgeDrive={handlePledgeSocietyDrive}
                  />
                </Suspense>
              )}

              {activeView === 'admin' && isUnverifiedEmail && (
                <div className="p-8 rounded-3xl bg-white dark:bg-[#182420] border border-amber-200 dark:border-amber-800/60 text-center max-w-lg mx-auto my-8">
                  <h2 className="text-lg font-extrabold text-[#1E293B] dark:text-[#F1F5F3] mb-2">
                    Verified Email Required for Admin Dashboard
                  </h2>
                  <p className="text-sm text-[#52635C] dark:text-[#94A39E] mb-5">
                    Admin unit economics and daily mandi rate controls stay hidden until your email address is verified.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthModalMode('verify');
                        setIsAuthModalOpen(true);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#143325] text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      Verify Email Now
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveView('home')}
                      className="px-4 py-2.5 rounded-xl bg-[#F4F7F5] dark:bg-[#141F1B] border border-[#E2E8E5] dark:border-[#263630] text-xs font-bold text-[#1E293B] dark:text-[#F1F5F3] transition-colors cursor-pointer"
                    >
                      Back to Book Pickup
                    </button>
                  </div>
                </div>
              )}

              {activeView === 'admin' && !isUnverifiedEmail && (
                <Suspense
                  fallback={
                    <div className="p-8 rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] text-sm text-[#52635C] dark:text-[#94A39E]">
                      Loading unit economics dashboard...
                    </div>
                  }
                >
                  <AdminUnitEconomicsDashboard
                    bookings={allBookings.length > 0 ? allBookings : userBookings}
                    societies={societies}
                    isAdminUser={staffRole.isAdmin}
                    liveMandiRates={liveMandiRates}
                    onSaveDailyMandiRates={handleSaveDailyMandiRates}
                    currentCityName={currentCity.name}
                    adminEmail={user?.email}
                    onUpdateSocietyEconomics={handleUpdateSocietyEconomics}
                    onNavigateToBooking={() => setActiveView('home')}
                    onNavigateToSociety={() => setActiveView('society')}
                  />
                </Suspense>
              )}
            </div>
          )}
        </main>

        <PriceAlertToastContainer
          toasts={alertToasts}
          onDismiss={handleDismissToast}
          onBookItem={handleBookAlertItem}
          onViewRates={() => setActiveView('rates')}
        />

        <PriceAlertModal
          isOpen={isPriceAlertModalOpen}
          onClose={() => {
            setIsPriceAlertModalOpen(false);
            setAlertModalItem(null);
          }}
          item={alertModalItem}
          currentRate={
            alertModalItem
              ? customRatesMap[alertModalItem.id] ??
                Number((alertModalItem.ratePerKg * currentCity.baseIndex).toFixed(1))
              : 0
          }
          cityName={currentCity.name}
          existingSubscription={
            alertModalItem
              ? subscriptions.find((s) => s.itemId === alertModalItem.id) || null
              : null
          }
          onSaveSubscription={handleSaveSubscription}
          onRemoveSubscription={handleRemoveSubscription}
          onTriggerTestAlert={() => {
            if (alertModalItem) handleTestSingleAlert(alertModalItem.id);
          }}
        />

        <PriceAlertsDrawer
          isOpen={isPriceAlertsDrawerOpen}
          onClose={() => setIsPriceAlertsDrawerOpen(false)}
          subscriptions={subscriptions}
          onRemoveSubscription={handleRemoveSubscription}
          onSimulateFluctuation={handleSimulateMarketFluctuation}
          onTestSingleAlert={handleTestSingleAlert}
          onBookItem={handleBookAlertItem}
          onOpenNewAlert={() => setActiveView('rates')}
          currentRatesMap={customRatesMap}
          cityName={currentCity.name}
        />

        <InstantUpiModal
          isOpen={isUpiModalOpen}
          onClose={() => setIsUpiModalOpen(false)}
          amount={
            totalWeighedPayout > 0
              ? netWeighedPayout
              : activeBooking?.estimatedPayoutTotal || 319.05
          }
          totalWeight={totalWeighedWeight > 0 ? totalWeighedWeight : 22.7}
          batches={weighedBatches}
          collector={collector}
          onPaymentSuccess={handlePaymentSuccess}
          onOpenReceipt={() => setIsReceiptModalOpen(true)}
        />

        <DigitalIdModal
          isOpen={isDigitalIdModalOpen}
          onClose={() => setIsDigitalIdModalOpen(false)}
          collector={collector}
        />

        <ReceiptModal
          isOpen={isReceiptModalOpen}
          onClose={() => setIsReceiptModalOpen(false)}
          batches={weighedBatches}
          totalWeight={totalWeighedWeight}
          totalAmount={netWeighedPayout}
          collector={collector}
          customerName={user?.name || activeBooking?.customerName || 'Guest User'}
          utrNumber={lastUtr}
          disputeShield={disputeShield}
        />

        <CertificateModal
          isOpen={isCertificateModalOpen}
          onClose={() => setIsCertificateModalOpen(false)}
          userName={user?.name || activeBooking?.customerName || 'Guest User'}
          stats={impactStats}
        />

        <AuthModal
          isOpen={isAuthModalOpen}
          initialMode={authModalMode}
          onClose={() => {
            setIsAuthModalOpen(false);
            setAuthModalMode('signin');
          }}
          onLoginSuccess={(loggedUser) => {
            setUser(loggedUser);
            if (auth.currentUser) {
              setIsUnverifiedEmail(!auth.currentUser.emailVerified);
              if (auth.currentUser.emailVerified) {
                setIsAuthModalOpen(false);
              }
            }
          }}
          onEmailVerified={handleRefreshEmailVerification}
        />

        {user && (
          <UserProfileModal
            isOpen={isProfileModalOpen}
            onClose={() => setIsProfileModalOpen(false)}
            user={user}
            onUpdateUser={setUser}
            onUpdateProfile={setUser}
            onLogout={() => {
              if (auth.currentUser) {
                void logOutUser().catch((e) => console.warn('Sign out notice:', e));
              }
              setUser(null);
              setActiveBooking(null);
              setIsProfileModalOpen(false);
            }}
          />
        )}

        <RescheduleCancelModal
          isOpen={isRescheduleModalOpen}
          onClose={() => setIsRescheduleModalOpen(false)}
          booking={activeBooking}
          mode={rescheduleModalMode}
          hasActiveSubscription={Boolean(
            user?.subscriptionActive &&
              user?.subscriptionPlan &&
              user.subscriptionPlan !== 'none'
          )}
          onReschedule={handleRescheduleBooking}
          onCancel={handleCancelBooking}
        />

        <SocietyGatePassModal
          isOpen={isGatePassModalOpen}
          onClose={() => setIsGatePassModalOpen(false)}
          booking={activeBooking}
          collector={collector}
        />

        <GreenPassbookModal
          isOpen={isGreenPassbookModalOpen}
          onClose={() => setIsGreenPassbookModalOpen(false)}
          userName={user?.name || activeBooking?.customerName || 'Guest User'}
          stats={impactStats}
          cityName={currentCity.name}
        />

        <VernacularGuideModal
          isOpen={isVernacularModalOpen}
          onClose={() => setIsVernacularModalOpen(false)}
          cityName={currentCity.name}
        />

        <BulkDriveEstimatorModal
          isOpen={isBulkEstimatorModalOpen}
          onClose={() => setIsBulkEstimatorModalOpen(false)}
          onBookBulkPickup={(bulkItems) => {
            setVisionPrefilledItems(bulkItems);
            setActiveView('home');
          }}
        />

        <CommunityLeaderboardModal
          isOpen={isLeaderboardModalOpen}
          onClose={() => setIsLeaderboardModalOpen(false)}
          selectedCityId={selectedCityId}
          selectedCityName={currentCity.name}
        />

        <CitySelectorModal
          isOpen={isCityModalOpen}
          onClose={() => setIsCityModalOpen(false)}
          selectedCityId={selectedCityId}
          defaultCityId={defaultCityId}
          onSelectCity={(cityId) => handleSelectCityWithTransition(cityId, 'switch')}
          onSetDefaultCity={handleSetDefaultCity}
          onAutoDetectCity={handleAutoDetectCity}
          isDetectingLocation={isDetectingLocation}
        />

        <CitySwitchLoadingScreen
          isOpen={isCitySwitching}
          targetCity={pendingTargetCity}
          onComplete={handleCitySwitchComplete}
          reason={citySwitchReason}
        />

        <VoiceScrapAssistantModal
          isOpen={isVoiceAssistantOpen}
          onClose={() => setIsVoiceAssistantOpen(false)}
          cityName={currentCity.name}
          onRequireAuth={() => setIsAuthModalOpen(true)}
          onApplyToBooking={(items) => {
            setVisionPrefilledItems(items);
            setActiveView('home');
            setIsVoiceAssistantOpen(false);
          }}
        />

        <EwasteDiagnosticModal
          isOpen={isEwasteModalOpen}
          onClose={() => setIsEwasteModalOpen(false)}
          cityName={currentCity.name}
          onRequireAuth={() => setIsAuthModalOpen(true)}
          onAddEwasteToBooking={(itemMap) => {
            setVisionPrefilledItems((prev) => ({ ...(prev || {}), ...itemMap }));
            setActiveView('home');
            setIsEwasteModalOpen(false);
          }}
        />

        <Suspense fallback={null}>
          {isDropBoxModalOpen && (
            <SmartDropBoxLocator
              isOpen={isDropBoxModalOpen}
              onClose={() => setIsDropBoxModalOpen(false)}
              cityProfile={currentCityProfile}
            />
          )}
        </Suspense>

        <OfflineIndicator />
        <Footer onNavigate={setActiveView} theme={theme} onToggleTheme={handleToggleTheme} />
      </div>
        </MotionConfig>
      </LiteModeProvider>
    </ErrorBoundary>
  );
}
