import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  fetchSignInMethodsForEmail,
  updateProfile,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserSessionPersistence,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocs,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  UserProfile,
  Booking,
  PriceAlertSubscription,
  SocietyDrive,
} from '../types';
import {
  SOCIETY_SCHEDULES,
  STANDARD_SOCIETY_SLOTS,
  isValidWeekdayName,
  calculateSubscriptionRenewalDate,
  type SocietySchedule,
  type MandiRateRecord,
} from '../config/economicsConfig';
import residentPortraitImg from '../assets/images/resident_portrait_editorial_1795609177754.webp';

// Initialize Firebase App
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Initialize Auth (start fresh windows/launches signed out; preserve sign-in across in-session reloads)
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const authSessionReady: Promise<void> = (async () => {
  if (typeof window === 'undefined') return;
  try {
    await auth.authStateReady();
    const isExistingTabSession = window.sessionStorage.getItem('rescrap_auth_session') === '1';
    if (!isExistingTabSession) {
      window.sessionStorage.setItem('rescrap_auth_session', '1');
      if (auth.currentUser) {
        await signOut(auth);
      }
    }
    await setPersistence(auth, browserSessionPersistence);
  } catch (err) {
    console.warn('Auth session setup notice:', err);
  }
})();

// Initialize Firestore with provisioned named database
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');

// Structured OperationType & Error Info per Firebase Skill Standard
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate connection to Firestore on boot
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (client offline).');
    }
    return false;
  }
}

void testConnection();

export { onAuthStateChanged, type FirebaseUser };

function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'doc_default';
}

function clampStr(val: string | undefined, max: number, fallback = ''): string {
  return (val ?? fallback).slice(0, max);
}

// Sign In & Verification Helpers
export async function signInWithGoogle(): Promise<UserProfile> {
  const result = await signInWithPopup(auth, googleProvider);
  return await syncUserProfile(result.user);
}

export async function signInWithEmail(email: string, pass: string): Promise<UserProfile> {
  const result = await signInWithEmailAndPassword(auth, email.trim(), pass);
  return await syncUserProfile(result.user);
}

export async function signUpWithEmail(
  email: string,
  pass: string,
  name: string,
  phone?: string
): Promise<{ user: UserProfile; verificationSent: boolean }> {
  const cleanEmail = email.trim();
  const cleanName = name.trim();
  const cleanPhone = phone?.trim();
  const result = await createUserWithEmailAndPassword(auth, cleanEmail, pass);

  if (cleanName) {
    try {
      await updateProfile(result.user, { displayName: cleanName });
    } catch {
      // Non-fatal if displayName update fails
    }
  }

  let verificationSent = false;
  try {
    await sendEmailVerification(result.user);
    verificationSent = true;
  } catch (err) {
    console.warn('Could not send initial verification email:', err);
  }

  const profile = await syncUserProfile(result.user, cleanName, cleanPhone);
  return { user: profile, verificationSent };
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Please sign in first to resend the verification email.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function reloadAndCheckEmailVerified(): Promise<{
  emailVerified: boolean;
  uid: string | null;
  email: string | null;
}> {
  if (!auth.currentUser) {
    return { emailVerified: false, uid: null, email: null };
  }
  await auth.currentUser.reload();
  if (auth.currentUser.emailVerified) {
    await auth.currentUser.getIdToken(true);
  }
  return {
    emailVerified: Boolean(auth.currentUser.emailVerified),
    uid: auth.currentUser.uid,
    email: auth.currentUser.email,
  };
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function getSignInMethodsForEmailSafe(email: string): Promise<string[]> {
  try {
    return await fetchSignInMethodsForEmail(auth, email.trim());
  } catch {
    return [];
  }
}

export async function logOutUser(): Promise<void> {
  await signOut(auth);
}

// Sync User Document in Firestore (strictly scoped to firebase-blueprint.json keys & rule caps)
export async function syncUserProfile(
  fbUser: FirebaseUser,
  overrideName?: string,
  overridePhone?: string
): Promise<UserProfile> {
  const path = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as UserProfile & { uid?: string };
      const trimmedOverrideName = overrideName?.trim();
      const trimmedOverridePhone = overridePhone?.trim();
      const shouldPatchName =
        Boolean(trimmedOverrideName) &&
        (data.name === 'ReScrap Eco Hero' || data.name === 'ReScrap Member' || !data.name);
      const shouldPatchPhone =
        Boolean(trimmedOverridePhone) &&
        (!data.phone || data.phone === '+91 98450 12345');

      if (shouldPatchName || shouldPatchPhone) {
        const patch: Record<string, unknown> = {
          updatedAt: new Date().toISOString(),
        };
        if (shouldPatchName && trimmedOverrideName) {
          patch.name = clampStr(trimmedOverrideName, 120, 'ReScrap Member');
        }
        if (shouldPatchPhone && trimmedOverridePhone) {
          patch.phone = clampStr(trimmedOverridePhone, 32);
        }
        await updateDoc(userRef, patch);
        return {
          ...data,
          ...(patch.name ? { name: String(patch.name) } : {}),
          ...(patch.phone ? { phone: String(patch.phone) } : {}),
          id: fbUser.uid,
          email: fbUser.email || data.email,
        };
      }

      return {
        ...data,
        id: fbUser.uid,
        email: fbUser.email || data.email,
      };
    }

    const rawEmail = (fbUser.email || 'user@rescrap.in').trim();
    const emailStr = clampStr(rawEmail.length >= 3 ? rawEmail : 'user@rescrap.in', 160, 'user@rescrap.in');
    const fallbackNameFromEmail = emailStr.split('@')[0] || 'ReScrap Member';
    const rawName = (overrideName || fbUser.displayName || fallbackNameFromEmail || 'ReScrap Member').trim();
    const safeName = clampStr(rawName.length >= 1 ? rawName : 'ReScrap Member', 120, 'ReScrap Member');
    const safePhone = clampStr((overridePhone || fbUser.phoneNumber || '+91 98450 12345').trim(), 32);

    // Demo-friendly seeded values kept strictly within firestore.rules caps (5000 pts, ₹100000, 1000 kg)
    const newProfilePayload = {
      id: fbUser.uid,
      uid: fbUser.uid,
      name: safeName,
      email: emailStr,
      phone: safePhone,
      defaultUpiId: clampStr(`${emailStr.split('@')[0]}@okaxis`, 120),
      avatarUrl: clampStr(
        fbUser.photoURL || residentPortraitImg,
        512
      ),
      joinedDate: 'September 2026',
      notificationsEnabled: true,
      ecoPoints: 1845,
      totalEarnings: 2840,
      totalWeightSoldKg: 184.5,
      savedAddresses: [
        {
          id: 'addr-default',
          label: 'Home',
          addressLine: 'Flat 402, Green Glen Heights, HSR Layout',
          landmark: 'Near NIFT BDA Complex',
          city: 'Bengaluru',
          pincode: '560102',
          isDefault: true,
        },
      ],
      updatedAt: new Date().toISOString(),
    };

    await setDoc(userRef, newProfilePayload);
    return newProfilePayload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToUserBookings(
  userId: string,
  onData: (bookings: Booking[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'bookings';
  const q = query(collection(db, path), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Booking[] = [];
      snapshot.forEach((docSnap) => {
        items.push(docSnap.data() as Booking);
      });
      items.sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

/**
 * Subscribes to all bookings across residents for partner/admin route batching and dashboards.
 * Normal residents are rejected by Firestore rules; callers should handle onError gracefully.
 */
export function subscribeToAllBookings(
  onData: (bookings: Booking[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'bookings';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items: Booking[] = [];
      snapshot.forEach((docSnap) => {
        items.push(docSnap.data() as Booking);
      });
      items.sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

/**
 * Checks whether the signed-in user holds a verified admin or partner role in Firestore.
 */
export async function checkUserStaffRole(
  uid: string,
  _email?: string | null,
  emailVerified?: boolean
): Promise<{ isAdmin: boolean; isPartner: boolean }> {
  if (!emailVerified) {
    return { isAdmin: false, isPartner: false };
  }

  let isAdmin = false;
  let isPartner = false;

  try {
    const adminSnap = await getDoc(doc(db, 'admins', sanitizeDocId(uid)));
    if (adminSnap.exists()) isAdmin = true;
  } catch {
    // ignore permission/offline errors
  }

  try {
    const partnerSnap = await getDoc(doc(db, 'partners', sanitizeDocId(uid)));
    if (partnerSnap.exists()) isPartner = true;
  } catch {
    // ignore permission/offline errors
  }

  return { isAdmin, isPartner };
}

/**
 * Maps a raw Firestore `societies/{id}` document into the app's SocietySchedule shape.
 */
function mapFirestoreSociety(docId: string, raw: Record<string, unknown>): SocietySchedule {
  const weeklyDay = isValidWeekdayName(raw.weeklyCollectionDay)
    ? raw.weeklyCollectionDay
    : isValidWeekdayName(raw.collectionDay)
    ? raw.collectionDay
    : 'Tuesday';
  const city = clampStr(String(raw.city || raw.cityName || 'Bengaluru'), 80, 'Bengaluru');
  const rawSlots = Array.isArray(raw.slots)
    ? raw.slots.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    : [];

  return {
    id: clampStr(String(raw.id || docId), 128, docId),
    cityId: clampStr(String(raw.cityId || city.slice(0, 3).toLowerCase()), 32),
    city,
    cityName: city,
    name: clampStr(String(raw.name || 'Partnered Society'), 160),
    area: clampStr(String(raw.area || city), 160),
    pincode: clampStr(String(raw.pincode || '560102'), 12),
    weeklyCollectionDay: weeklyDay,
    collectionDay: weeklyDay,
    slots: rawSlots.length > 0 ? rawSlots : STANDARD_SOCIETY_SLOTS,
    isClusterRoute: Boolean(raw.isClusterRoute),
    monthlySocietyFeeInr: Number(raw.monthlySocietyFeeInr ?? 0),
    sponsorshipPartner: clampStr(String(raw.sponsorshipPartner || 'Your brand here'), 160),
    participatingHomesCount: Number(raw.participatingHomesCount ?? 0),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

/**
 * Subscribes to the Firestore `societies` collection.
 * Callers fall back to SOCIETY_SCHEDULES from economicsConfig when empty or offline.
 */
export function subscribeToSocieties(
  onData: (societies: SocietySchedule[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'societies';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items: SocietySchedule[] = [];
      snapshot.forEach((docSnap) => {
        items.push(mapFirestoreSociety(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      items.sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

/**
 * Seeds the Firestore `societies` collection from SOCIETY_SCHEDULES once when empty.
 * Runs only for verified admins (per firestore.rules); returns true if seeded.
 */
export async function seedSocietiesIfEmpty(): Promise<boolean> {
  const path = 'societies';
  try {
    const existing = await getDocs(collection(db, path));
    if (!existing.empty) return false;

    const nowIso = new Date().toISOString();
    await Promise.all(
      SOCIETY_SCHEDULES.map((soc) => {
        const safeId = sanitizeDocId(soc.id);
        return setDoc(doc(db, path, safeId), {
          id: safeId,
          name: clampStr(soc.name, 160),
          city: clampStr(soc.city || soc.cityName, 80),
          cityId: clampStr(soc.cityId, 32),
          area: clampStr(soc.area, 160),
          pincode: clampStr(soc.pincode, 12),
          weeklyCollectionDay: soc.weeklyCollectionDay,
          slots: soc.slots.slice(0, 12),
          isClusterRoute: Boolean(soc.isClusterRoute),
          monthlySocietyFeeInr: Math.max(0, Number(soc.monthlySocietyFeeInr || 0)),
          sponsorshipPartner: clampStr(soc.sponsorshipPartner || 'Your brand here', 160),
          participatingHomesCount: Math.max(0, Number(soc.participatingHomesCount || 0)),
          updatedAt: nowIso,
        });
      })
    );
    return true;
  } catch (error) {
    // Non-admins or offline clients silently skip seeding and keep using fallback seed data
    console.warn('Societies Firestore seed skipped:', error);
    return false;
  }
}

/**
 * Updates B2B monthly society fee, sponsorship partner, and optional participating homes count
 * on a Firestore `societies/{societyId}` document (admin-only per firestore.rules).
 */
export async function updateSocietyEconomicsInFirestore(
  societyId: string,
  updates: {
    monthlySocietyFeeInr: number;
    sponsorshipPartner: string;
    participatingHomesCount?: number;
  },
  fallbackSociety?: SocietySchedule
): Promise<void> {
  const safeId = sanitizeDocId(societyId);
  const path = `societies/${safeId}`;
  const societyRef = doc(db, 'societies', safeId);

  const sanitizedFee = Math.max(0, Math.min(500000, Math.round(Number(updates.monthlySocietyFeeInr) || 0)));
  const sanitizedSponsor = clampStr(updates.sponsorshipPartner.trim() || 'Your brand here', 160);

  try {
    const existing = await getDoc(societyRef);
    const nowIso = new Date().toISOString();
    if (existing.exists()) {
      const patch: Record<string, unknown> = {
        monthlySocietyFeeInr: sanitizedFee,
        sponsorshipPartner: sanitizedSponsor,
        updatedAt: nowIso,
      };
      if (updates.participatingHomesCount !== undefined) {
        patch.participatingHomesCount = Math.max(
          0,
          Math.min(100000, Math.round(Number(updates.participatingHomesCount) || 0))
        );
      }
      await updateDoc(societyRef, patch);
    } else if (fallbackSociety) {
      await setDoc(societyRef, {
        id: safeId,
        name: clampStr(fallbackSociety.name, 160),
        city: clampStr(fallbackSociety.city || fallbackSociety.cityName, 80),
        cityId: clampStr(fallbackSociety.cityId, 32),
        area: clampStr(fallbackSociety.area, 160),
        pincode: clampStr(fallbackSociety.pincode, 12),
        weeklyCollectionDay: fallbackSociety.weeklyCollectionDay,
        slots: (fallbackSociety.slots || STANDARD_SOCIETY_SLOTS).slice(0, 12),
        isClusterRoute: Boolean(fallbackSociety.isClusterRoute),
        monthlySocietyFeeInr: sanitizedFee,
        sponsorshipPartner: sanitizedSponsor,
        participatingHomesCount: Math.max(
          0,
          Math.round(
            Number(updates.participatingHomesCount ?? fallbackSociety.participatingHomesCount ?? 0)
          )
        ),
        updatedAt: nowIso,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveBookingToFirestore(booking: Booking, userId: string): Promise<void> {
  const safeId = sanitizeDocId(booking.id);
  const path = `bookings/${safeId}`;
  const bookingRef = doc(db, 'bookings', safeId);

  const payload = {
    id: safeId,
    userId,
    customerName: clampStr(booking.customerName, 120, 'Resident'),
    phone: clampStr(booking.phone, 32),
    city: clampStr(booking.city, 80, 'Bengaluru'),
    address: clampStr(booking.address, 320),
    landmark: clampStr(booking.landmark, 160),
    pincode: clampStr(booking.pincode, 12),
    pickupDate: clampStr(booking.pickupDate, 64),
    slot: clampStr(booking.slot, 64),
    selectedItems: (booking.selectedItems || []).slice(0, 50),
    estimatedWeightTotal: Number(booking.estimatedWeightTotal || 0),
    estimatedPayoutTotal: Number(booking.estimatedPayoutTotal || 0),
    otp: clampStr(booking.otp, 16),
    status: booking.status || 'confirmed',
    ...(booking.collectorId && booking.collectorId.trim().length > 0
      ? { collectorId: clampStr(booking.collectorId, 128) }
      : {}),
    collectorVerified: Boolean(booking.collectorVerified),
    collectorVerificationCode: clampStr(booking.collectorVerificationCode, 64),
    collectorInspectionNotes: clampStr(booking.collectorInspectionNotes, 300),
    notes: clampStr(booking.notes, 400),
    frequency: clampStr(booking.frequency, 32),
    isRecurring: Boolean(booking.isRecurring),
    recurringDay: clampStr(booking.recurringDay, 64),
    rescheduledCount: Number(booking.rescheduledCount || 0),
    cancellationReason: clampStr(booking.cancellationReason, 300),
    collectorCoordinates: booking.collectorCoordinates || { lat: 12.9102, lng: 77.648 },
    destinationCoordinates: booking.destinationCoordinates || { lat: 12.9145, lng: 77.6415 },
    etaMinutes: Number(booking.etaMinutes ?? 7),
    distanceKm: Number(booking.distanceKm ?? 1.4),
    societyId: clampStr(booking.societyId, 128),
    societyName: clampStr(booking.societyName, 160),
    collectionDay: clampStr(booking.collectionDay, 32),
    pickupFeeInr: Number(booking.pickupFeeInr ?? 0),
    isWaitlistedForMore: Boolean(booking.isWaitlistedForMore),
    partnerPayModel: booking.partnerPayModel === 'per_stop' ? 'per_stop' : 'per_kg',
    partnerPayInr: Number(booking.partnerPayInr ?? 0),
    wholesaleRevenueInr: Number(booking.wholesaleRevenueInr ?? 0),
    marginInr: Number(booking.marginInr ?? 0),
    marginPercentage: Number(booking.marginPercentage ?? 0),
    upsellItemsAdded: (booking.upsellItemsAdded || []).slice(0, 20),
    createdAt: clampStr(booking.createdAt, 64, new Date().toISOString()),
    updatedAt: new Date().toISOString(),
  };

  try {
    await setDoc(bookingRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserSubscriptionInFirestore(
  userId: string,
  subscriptionPlan: 'none' | 'priority_49' | 'gold_99',
  subscriptionActive: boolean
): Promise<{
  subscriptionPlan: 'none' | 'priority_49' | 'gold_99';
  subscriptionActive: boolean;
  subscriptionRenewsAt: string;
}> {
  const safeId = sanitizeDocId(userId);
  const path = `users/${safeId}`;
  const userRef = doc(db, 'users', safeId);
  // Calculate real renewal date as exactly one calendar month from activation
  const subscriptionRenewsAt = subscriptionActive ? calculateSubscriptionRenewalDate() : '';
  try {
    await updateDoc(userRef, {
      subscriptionPlan,
      subscriptionActive,
      subscriptionRenewsAt,
      updatedAt: new Date().toISOString(),
    });
    return { subscriptionPlan, subscriptionActive, subscriptionRenewsAt };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBookingStatusInFirestore(
  bookingId: string,
  updates: Partial<
    Pick<
      Booking,
      | 'status'
      | 'collectorVerified'
      | 'collectorVerificationCode'
      | 'collectorInspectionNotes'
      | 'etaMinutes'
      | 'distanceKm'
      | 'pickupDate'
      | 'slot'
      | 'rescheduledCount'
      | 'cancellationReason'
      | 'partnerPayModel'
      | 'partnerPayInr'
      | 'estimatedWeightTotal'
      | 'estimatedPayoutTotal'
      | 'pickupFeeInr'
      | 'wholesaleRevenueInr'
      | 'marginInr'
      | 'marginPercentage'
    >
  >
): Promise<void> {
  const safeId = sanitizeDocId(bookingId);
  const path = `bookings/${safeId}`;
  const bookingRef = doc(db, 'bookings', safeId);

  const sanitizedUpdates: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };

  if (updates.status !== undefined) sanitizedUpdates.status = updates.status;
  if (updates.collectorVerified !== undefined) {
    sanitizedUpdates.collectorVerified = Boolean(updates.collectorVerified);
  }
  if (updates.collectorVerificationCode !== undefined) {
    sanitizedUpdates.collectorVerificationCode = clampStr(updates.collectorVerificationCode, 64);
  }
  if (updates.collectorInspectionNotes !== undefined) {
    sanitizedUpdates.collectorInspectionNotes = clampStr(updates.collectorInspectionNotes, 300);
  }
  if (updates.etaMinutes !== undefined) sanitizedUpdates.etaMinutes = Number(updates.etaMinutes);
  if (updates.distanceKm !== undefined) sanitizedUpdates.distanceKm = Number(updates.distanceKm);
  if (updates.pickupDate !== undefined) sanitizedUpdates.pickupDate = clampStr(updates.pickupDate, 64);
  if (updates.slot !== undefined) sanitizedUpdates.slot = clampStr(updates.slot, 64);
  if (updates.rescheduledCount !== undefined) {
    sanitizedUpdates.rescheduledCount = Number(updates.rescheduledCount);
  }
  if (updates.cancellationReason !== undefined) {
    sanitizedUpdates.cancellationReason = clampStr(updates.cancellationReason, 300);
  }
  if (updates.partnerPayModel !== undefined) {
    sanitizedUpdates.partnerPayModel = updates.partnerPayModel === 'per_stop' ? 'per_stop' : 'per_kg';
  }
  if (updates.partnerPayInr !== undefined) {
    sanitizedUpdates.partnerPayInr = Math.max(0, Number(updates.partnerPayInr));
  }
  if (updates.estimatedWeightTotal !== undefined) {
    sanitizedUpdates.estimatedWeightTotal = Math.max(0, Number(updates.estimatedWeightTotal));
  }
  if (updates.estimatedPayoutTotal !== undefined) {
    sanitizedUpdates.estimatedPayoutTotal = Math.max(0, Number(updates.estimatedPayoutTotal));
  }
  if (updates.pickupFeeInr !== undefined) {
    sanitizedUpdates.pickupFeeInr = Math.max(0, Number(updates.pickupFeeInr));
  }
  if (updates.wholesaleRevenueInr !== undefined) {
    sanitizedUpdates.wholesaleRevenueInr = Math.max(0, Number(updates.wholesaleRevenueInr));
  }
  if (updates.marginInr !== undefined) {
    sanitizedUpdates.marginInr = Number(updates.marginInr);
  }
  if (updates.marginPercentage !== undefined) {
    sanitizedUpdates.marginPercentage = Number(updates.marginPercentage);
  }

  try {
    await updateDoc(bookingRef, sanitizedUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserPointsInFirestore(
  userId: string,
  addedPoints: number,
  addedEarnings: number,
  addedKg: number
): Promise<void> {
  const safeId = sanitizeDocId(userId);
  const path = `users/${safeId}`;
  const userRef = doc(db, 'users', safeId);
  const safePointsDelta = Math.max(0, Math.min(5000, Math.round(Number(addedPoints) || 0)));
  const safeEarningsDelta = Math.max(0, Math.min(100000, Math.round(Number(addedEarnings) || 0)));
  const safeKgDelta = Math.max(0, Math.min(1000, Number(addedKg) || 0));

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      await updateDoc(userRef, {
        ecoPoints: Math.min(10000000, Math.max(0, Number(data.ecoPoints || 0) + safePointsDelta)),
        totalEarnings: Math.min(
          10000000,
          Math.max(0, Number(data.totalEarnings || 0) + safeEarningsDelta)
        ),
        totalWeightSoldKg: Math.min(
          1000000,
          Math.max(0, Number(((Number(data.totalWeightSoldKg || 0)) + safeKgDelta).toFixed(1)))
        ),
        updatedAt: new Date().toISOString(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToPriceAlerts(
  userId: string,
  onData: (alerts: PriceAlertSubscription[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'price_alerts';
  const q = query(collection(db, path), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: PriceAlertSubscription[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as PriceAlertSubscription);
      });
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function savePriceAlertToFirestore(
  alert: PriceAlertSubscription,
  userId: string
): Promise<void> {
  const docId = sanitizeDocId(`${userId}_${alert.itemId}`);
  const path = `price_alerts/${docId}`;
  const alertRef = doc(db, 'price_alerts', docId);
  try {
    await setDoc(alertRef, {
      id: docId,
      userId,
      itemId: clampStr(alert.itemId, 128),
      itemName: clampStr(alert.itemName, 160),
      category: clampStr(alert.category, 40),
      subscribedRate: Number(alert.subscribedRate || 0),
      targetRate: Number(alert.targetRate ?? alert.subscribedRate ?? 0),
      direction: alert.direction,
      thresholdPercentage: Number(alert.thresholdPercentage ?? 5),
      city: clampStr(alert.city, 80, 'Bengaluru'),
      subscribedAt: clampStr(alert.subscribedAt, 64, 'Today'),
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePriceAlertFromFirestore(itemId: string, userId: string): Promise<void> {
  const docId = sanitizeDocId(`${userId}_${itemId}`);
  const path = `price_alerts/${docId}`;
  try {
    await deleteDoc(doc(db, 'price_alerts', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToSocietyDrives(
  onData: (drives: SocietyDrive[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'society_drives';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const drives: SocietyDrive[] = [];
      snapshot.forEach((docSnap) => {
        drives.push(docSnap.data() as SocietyDrive);
      });
      onData(drives);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveSocietyDriveToFirestore(drive: SocietyDrive, userId: string): Promise<void> {
  const safeId = sanitizeDocId(drive.id);
  const path = `society_drives/${safeId}`;
  try {
    await setDoc(doc(db, 'society_drives', safeId), {
      id: safeId,
      title: clampStr(drive.title, 160),
      societyName: clampStr(drive.societyName, 160),
      city: clampStr(drive.city, 80),
      targetKg: Number(drive.targetKg),
      currentKg: Number(drive.currentKg),
      bonusPercent: Number(drive.bonusPercent),
      date: clampStr(drive.date, 64),
      timeWindow: clampStr(drive.timeWindow, 64),
      participantsCount: Number(drive.participantsCount),
      status: drive.status,
      createdByUid: userId,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function pledgeToSocietyDriveInFirestore(
  driveId: string,
  newCurrentKg: number,
  newParticipantsCount: number
): Promise<void> {
  const safeId = sanitizeDocId(driveId);
  const path = `society_drives/${safeId}`;
  const driveRef = doc(db, 'society_drives', safeId);
  try {
    const snap = await getDoc(driveRef);
    if (!snap.exists()) {
      // Unseeded local demo drive — skip cloud update
      return;
    }
    const existing = snap.data();
    if (existing.status === 'completed') {
      return;
    }
    const prevKg = Number(existing.currentKg || 0);
    const prevParticipants = Number(existing.participantsCount || 0);
    const requestedDeltaKg = Number(newCurrentKg) - prevKg;
    const safeDeltaKg = Math.max(1, Math.min(100, requestedDeltaKg > 0 ? requestedDeltaKg : 10));
    const safeNextParticipants = Math.min(
      prevParticipants + 1,
      Math.max(prevParticipants, Number(newParticipantsCount) || prevParticipants + 1)
    );

    await updateDoc(driveRef, {
      currentKg: Number((prevKg + safeDeltaKg).toFixed(1)),
      participantsCount: safeNextParticipants,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function sanitizeRateMap(input: Record<string, number>): Record<string, number> {
  const cleaned: Record<string, number> = {};
  const entries = Object.entries(input || {}).slice(0, 30);
  for (const [key, val] of entries) {
    const safeKey = sanitizeDocId(key);
    const num = Number(val);
    if (safeKey && Number.isFinite(num) && num > 0 && num <= 10000) {
      cleaned[safeKey] = Number(num.toFixed(2));
    }
  }
  return cleaned;
}

export function subscribeToMandiRates(
  onData: (record: MandiRateRecord | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'mandi_rates/latest';
  return onSnapshot(
    doc(db, 'mandi_rates', 'latest'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as MandiRateRecord;
      onData({
        ...data,
        id: data.id || snap.id,
        wholesaleRates: data.wholesaleRates || {},
        householdRates: data.householdRates || {},
        sources: Array.isArray(data.sources) ? data.sources.slice(0, 10) : [],
      });
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveDailyMandiRatesToFirestore(
  record: Omit<MandiRateRecord, 'id' | 'updatedAt'> & { id?: string }
): Promise<MandiRateRecord> {
  const safeId = sanitizeDocId(record.id || 'latest') || 'latest';
  const path = `mandi_rates/${safeId}`;
  const safeWholesale = sanitizeRateMap(record.wholesaleRates);
  const safeHousehold = sanitizeRateMap(record.householdRates);

  if (Object.keys(safeWholesale).length === 0 || Object.keys(safeHousehold).length === 0) {
    throw new Error('At least one valid wholesale and household rate is required.');
  }

  const safeSources = Array.isArray(record.sources)
    ? record.sources
        .filter((s) => s && typeof s.uri === 'string' && /^https?:\/\//i.test(s.uri))
        .slice(0, 10)
        .map((s) => ({
          title: clampStr(s.title, 120, s.uri),
          uri: clampStr(s.uri, 400),
        }))
    : [];

  const payload: MandiRateRecord = {
    id: safeId,
    city: clampStr(record.city, 80, 'Bengaluru'),
    effectiveDate: clampStr(record.effectiveDate, 32, new Date().toISOString().slice(0, 10)),
    wholesaleRates: safeWholesale,
    householdRates: safeHousehold,
    sourceMode:
      record.sourceMode === 'gemini_verified' || record.sourceMode === 'hybrid'
        ? record.sourceMode
        : 'manual',
    ...(record.verificationSummary
      ? { verificationSummary: clampStr(record.verificationSummary, 800) }
      : {}),
    ...(safeSources.length > 0 ? { sources: safeSources } : {}),
    ...(record.updatedByEmail ? { updatedByEmail: clampStr(record.updatedByEmail, 160) } : {}),
    updatedAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'mandi_rates', safeId), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
}
