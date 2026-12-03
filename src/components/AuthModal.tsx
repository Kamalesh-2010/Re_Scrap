import React, { useState, useEffect } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  Phone,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  RefreshCw,
  KeyRound,
} from 'lucide-react';
import { UserProfile } from '../types';
import {
  auth,
  signInWithGoogle,
  signInWithEmail,
  signUpWithEmail,
  resendVerificationEmail,
  reloadAndCheckEmailVerified,
  sendPasswordReset,
  getSignInMethodsForEmailSafe,
} from '../lib/firebase';

export type AuthModalMode = 'signin' | 'signup' | 'forgot' | 'verify';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: UserProfile) => void;
  onEmailVerified?: () => Promise<void> | void;
  initialMode?: AuthModalMode;
}

const RESEND_COOLDOWN_SECONDS = 60;

function extractFirebaseErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const raw = (err as { code?: unknown }).code;
    if (typeof raw === 'string') return raw;
  }
  const msg = err instanceof Error ? err.message : String(err || '');
  const match = msg.match(/\b(auth\/[a-z0-9-]+)\b/i);
  return match ? match[1].toLowerCase() : '';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  onEmailVerified,
  initialMode = 'signin',
}) => {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [pendingUser, setPendingUser] = useState<UserProfile | null>(null);
  const [resendCooldownSec, setResendCooldownSec] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMessage('');
      setInfoMessage('');
      if (initialMode === 'verify' && auth.currentUser?.email) {
        setEmail(auth.currentUser.email);
      }
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (resendCooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldownSec((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldownSec]);

  if (!isOpen) return null;

  const switchMode = (nextMode: AuthModalMode) => {
    setMode(nextMode);
    setErrorMessage('');
    setInfoMessage('');
  };

  const formatEmailAuthError = async (err: unknown, targetEmail: string, flow: 'signin' | 'signup' | 'forgot'): Promise<string> => {
    const code = extractFirebaseErrorCode(err);
    const msg = err instanceof Error ? err.message : String(err || '');

    if (
      code === 'auth/account-exists-with-different-credential' ||
      msg.includes('account-exists-with-different-credential')
    ) {
      return 'An account with this email already exists using Google Sign-In. Please click "Continue with Google" above or use a different email.';
    }

    if (code === 'auth/email-already-in-use' || msg.includes('email-already-in-use')) {
      const methods = await getSignInMethodsForEmailSafe(targetEmail);
      if (methods.includes('google.com') && !methods.includes('password')) {
        return 'This email is already registered with Google. Please click "Continue with Google" above or use a different email.';
      }
      return 'This email is already in use. If you previously signed in with Google, click "Continue with Google" above; otherwise switch to Sign In or use Forgot password.';
    }

    if (code === 'auth/weak-password' || msg.includes('weak-password')) {
      return 'Password is too weak. Please enter at least 6 characters.';
    }

    if (
      code === 'auth/wrong-password' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/invalid-login-credentials' ||
      msg.includes('wrong-password') ||
      msg.includes('invalid-credential')
    ) {
      const methods = await getSignInMethodsForEmailSafe(targetEmail);
      if (methods.includes('google.com') && !methods.includes('password')) {
        return 'This email is linked to Google Sign-In and has no password set. Please click "Continue with Google" above.';
      }
      return 'Incorrect email or password. Please double-check your password, use "Forgot password?", or click "Continue with Google" if you registered with Google.';
    }

    if (code === 'auth/user-not-found' || msg.includes('user-not-found')) {
      return flow === 'forgot'
        ? 'No account found with this email address. Please check the spelling or create a new account.'
        : 'No account found with this email. Switch to Sign Up to create one, or use "Continue with Google".';
    }

    if (code === 'auth/invalid-email' || msg.includes('invalid-email')) {
      return 'Please enter a valid email address.';
    }

    if (code === 'auth/too-many-requests' || msg.includes('too-many-requests')) {
      return 'Too many attempts. Please wait a minute before trying again, or reset your password.';
    }

    if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
      return 'Email/password sign-in is not enabled in Firebase Console yet. Enable the Email/Password provider in Firebase Authentication or use Continue with Google.';
    }

    return flow === 'signup'
      ? 'Could not create account right now. Please check your details and try again.'
      : flow === 'forgot'
      ? 'Could not send password reset email right now. Please try again.'
      : 'Sign-in failed. Please verify your email and password or use Continue with Google.';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (mode === 'forgot') {
      setIsLoading(true);
      try {
        const methods = await getSignInMethodsForEmailSafe(trimmedEmail);
        if (methods.includes('google.com') && !methods.includes('password')) {
          setErrorMessage(
            'This email uses Google Sign-In (no password to reset). Please click "Continue with Google" above.'
          );
          return;
        }
        await sendPasswordReset(trimmedEmail);
        setInfoMessage(
          `Password reset link sent to ${trimmedEmail}. Check your inbox (and Spam folder), then return to Sign In.`
        );
      } catch (err: unknown) {
        setErrorMessage(await formatEmailAuthError(err, trimmedEmail, 'forgot'));
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password is too weak. Please enter at least 6 characters.');
      return;
    }

    if (mode === 'signup') {
      if (!name.trim()) {
        setErrorMessage('Please enter your full name.');
        return;
      }
      const digitsOnlyPhone = phone.replace(/\D/g, '');
      if (digitsOnlyPhone.length < 10) {
        setErrorMessage('Please provide a valid 10-digit mobile number.');
        return;
      }
    }

    setIsLoading(true);
    try {
      if (mode === 'signup') {
        const methods = await getSignInMethodsForEmailSafe(trimmedEmail);
        if (methods.includes('google.com') && !methods.includes('password')) {
          setErrorMessage(
            'This email is already registered with Google. Please click "Continue with Google" above or use a different email.'
          );
          return;
        }

        const { user, verificationSent } = await signUpWithEmail(
          trimmedEmail,
          password,
          name,
          phone
        );
        setPendingUser(user);
        onLoginSuccess(user);
        setResendCooldownSec(RESEND_COOLDOWN_SECONDS);
        setMode('verify');
        setInfoMessage(
          verificationSent
            ? `We sent a verification link to ${trimmedEmail}. Verify your email to unlock partner & admin capabilities.`
            : `Account created for ${trimmedEmail}. Click "Resend email" below to receive your verification link.`
        );
      } else {
        const user = await signInWithEmail(trimmedEmail, password);
        onLoginSuccess(user);
        if (auth.currentUser && !auth.currentUser.emailVerified) {
          setPendingUser(user);
          setMode('verify');
          setInfoMessage(
            'You are signed in as a customer. Verify your email address to unlock partner or admin access.'
          );
        } else {
          if (onEmailVerified) {
            await onEmailVerified();
          }
          onClose();
        }
      }
    } catch (err: unknown) {
      setErrorMessage(
        await formatEmailAuthError(err, trimmedEmail, mode === 'signup' ? 'signup' : 'signin')
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldownSec > 0 || isLoading) return;
    setErrorMessage('');
    setInfoMessage('');
    setIsLoading(true);
    try {
      await resendVerificationEmail();
      setResendCooldownSec(RESEND_COOLDOWN_SECONDS);
      setInfoMessage(
        `Verification email resent to ${auth.currentUser?.email || email}. Please check your inbox and Spam folder.`
      );
    } catch (err: unknown) {
      const code = extractFirebaseErrorCode(err);
      if (code === 'auth/too-many-requests') {
        setResendCooldownSec(RESEND_COOLDOWN_SECONDS);
        setErrorMessage('Verification email was sent recently. Please wait a minute and check your inbox.');
      } else {
        setErrorMessage('Could not resend verification email right now. Please try again shortly.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmVerifiedContinue = async () => {
    setErrorMessage('');
    setInfoMessage('');
    setIsLoading(true);
    try {
      const status = await reloadAndCheckEmailVerified();
      if (status.emailVerified) {
        if (onEmailVerified) {
          await onEmailVerified();
        }
        if (pendingUser) {
          onLoginSuccess(pendingUser);
        }
        onClose();
      } else {
        setErrorMessage(
          'Your email is not verified yet. Please click the verification link in your email inbox (check Spam), then tap "I\'ve verified, continue" again.'
        );
      }
    } catch {
      setErrorMessage('Could not refresh verification status right now. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSocialLogin = async (provider: 'Google' | 'Apple') => {
    setErrorMessage('');
    setInfoMessage('');
    if (provider === 'Apple') {
      setErrorMessage('Apple sign-in is not enabled here. Please use Continue with Google or Email.');
      return;
    }

    setIsLoading(true);
    try {
      const user = await signInWithGoogle();
      onLoginSuccess(user);
      if (onEmailVerified) {
        await onEmailVerified();
      }
      onClose();
    } catch (err: unknown) {
      const code = extractFirebaseErrorCode(err);
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setErrorMessage('Google sign-in window was closed before completing sign-in. Please try again.');
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setErrorMessage('Your browser blocked the sign-in popup. Please allow popups for this site and try again.');
      } else if (code === 'auth/account-exists-with-different-credential') {
        setErrorMessage('This email is already linked to a different sign-in method.');
      } else if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        setErrorMessage('This site domain is not yet authorized in Firebase Auth settings.');
      } else if (msg.includes('Missing or insufficient permissions') || msg.includes('permission-denied')) {
        setErrorMessage('Signed in with Google, but Firestore profile sync was denied by security rules.');
      } else {
        setErrorMessage(
          code
            ? `Google sign-in failed (${code}). Please try again.`
            : 'Google sign-in failed. Please allow popups and try again.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/65 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-[#E2E8E5] dark:border-[#263630] my-8"
      >
        <div className="p-6 bg-[#1B4332] dark:bg-[#0F1714] text-white border-b border-[#143326] dark:border-[#263630] relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="absolute top-3 right-3 min-h-[44px] min-w-[44px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FBBF24] mb-1">
            ReScrap Household Account
          </p>
          <h2 className="font-display text-xl font-bold tracking-tight">
            {mode === 'verify'
              ? 'Check your inbox to verify your email'
              : mode === 'forgot'
              ? 'Reset Your Password'
              : mode === 'signin'
              ? 'Welcome Back to ReScrap'
              : 'Create Your Household Pass'}
          </h2>
          <p className="text-xs text-white/75 mt-1">
            {mode === 'verify'
              ? 'Email verification is required to unlock partner & admin access.'
              : mode === 'forgot'
              ? 'Enter your email address and we will send you a password reset link.'
              : 'Save pickup addresses, UPI payout handles, and household impact history.'}
          </p>

          {mode !== 'verify' && (
            <div className="mt-4 flex bg-[#143326] dark:bg-[#182420] p-1 rounded-xl border border-white/15 text-xs">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                  mode === 'signin'
                    ? 'bg-[#F59E0B] dark:bg-[#FBBF24] text-[#111827] dark:text-[#0F1714]'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                  mode === 'signup'
                    ? 'bg-[#F59E0B] dark:bg-[#FBBF24] text-[#111827] dark:text-[#0F1714]'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                Sign Up
              </button>
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                  mode === 'forgot'
                    ? 'bg-[#F59E0B] dark:bg-[#FBBF24] text-[#111827] dark:text-[#0F1714]'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                Forgot Password
              </button>
            </div>
          )}
        </div>

        <div className="p-6 space-y-4">
          {mode === 'verify' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] border border-[#1B4332]/20 dark:border-[#40916C]/30 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#1B4332] dark:text-[#4ADE80]">
                  <Mail className="h-4 w-4 shrink-0" />
                  <span>Verification email sent to {auth.currentUser?.email || email}</span>
                </div>
                <p className="text-xs text-[#52635C] dark:text-[#94A39E] leading-relaxed">
                  Open the verification link in your inbox (or Spam folder), then click{' '}
                  <strong>&ldquo;I&apos;ve verified, continue&rdquo;</strong> below so your session refreshes.
                </p>
              </div>

              {infoMessage && (
                <div className="p-2.5 rounded-xl bg-[#EEF4F0] dark:bg-[#14201C] border border-[#1B4332]/25 text-[#1B4332] dark:text-[#95D5B2] text-xs font-medium flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{infoMessage}</span>
                </div>
              )}

              {errorMessage && (
                <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-[#DC2626] dark:text-[#F87171] text-xs font-medium">
                  {errorMessage}
                </div>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => void handleConfirmVerifiedContinue()}
                  disabled={isLoading}
                  className="w-full py-3 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isLoading ? 'Checking verification...' : "I've verified, continue"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleResendVerification()}
                  disabled={isLoading || resendCooldownSec > 0}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] hover:border-[#1B4332] dark:hover:border-[#40916C] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>
                    {resendCooldownSec > 0
                      ? `Resend email (${resendCooldownSec}s)`
                      : 'Resend email'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2 px-4 rounded-xl text-xs font-semibold text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3] cursor-pointer"
                >
                  Continue browsing &amp; booking as customer
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => void handleSocialLogin('Google')}
                  disabled={isLoading}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] hover:border-[#1B4332] dark:hover:border-[#40916C] font-semibold text-xs flex items-center justify-center gap-3 cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>Continue with Google</span>
                </button>
              </div>

              <div className="relative flex items-center justify-center my-3">
                <div className="border-t border-[#E2E8E5] dark:border-[#263630] w-full" />
                <span className="bg-white dark:bg-[#182420] px-3 text-[11px] font-medium text-[#52635C] dark:text-[#94A39E] uppercase tracking-wider shrink-0">
                  Or with Email
                </span>
              </div>

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
                {errorMessage && (
                  <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-[#DC2626] dark:text-[#F87171] text-xs font-medium">
                    {errorMessage}
                  </div>
                )}

                {infoMessage && (
                  <div className="p-2.5 rounded-xl bg-[#EEF4F0] dark:bg-[#14201C] border border-[#1B4332]/25 text-[#1B4332] dark:text-[#95D5B2] text-xs font-medium flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{infoMessage}</span>
                  </div>
                )}

                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-medium text-[#52635C] dark:text-[#94A39E] mb-1">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="absolute left-3 top-2.5 h-4 w-4 text-[#52635C] dark:text-[#94A39E]" />
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Enter your full name"
                        className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                        required
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#52635C] dark:text-[#94A39E] mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-[#52635C] dark:text-[#94A39E]" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                      required
                    />
                  </div>
                </div>

                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-medium text-[#52635C] dark:text-[#94A39E] mb-1">
                      Mobile Number
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-2.5 h-4 w-4 text-[#52635C] dark:text-[#94A39E]" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="10-digit mobile number"
                        maxLength={10}
                        className="w-full pl-9 pr-3 py-2 text-xs font-data rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                        required
                      />
                    </div>
                  </div>
                )}

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-medium text-[#52635C] dark:text-[#94A39E]">
                        Password
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-[11px] font-semibold text-[#1B4332] dark:text-[#40916C] hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 h-4 w-4 text-[#52635C] dark:text-[#94A39E]" />
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        minLength={6}
                        className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                        required
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full mt-2 py-3 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? (
                    <span>Please wait...</span>
                  ) : mode === 'forgot' ? (
                    <>
                      <KeyRound className="h-4 w-4" />
                      <span>Send Password Reset Email</span>
                    </>
                  ) : (
                    <>
                      <span>{mode === 'signin' ? 'Sign In' : 'Create Account'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            </>
          )}

          <div className="p-3 bg-[#EEF4F0] dark:bg-[#20302A] rounded-xl flex items-center gap-2 text-[11px] text-[#1B4332] dark:text-[#40916C]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Encrypted session protected under DPDP 2023 guidelines.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
