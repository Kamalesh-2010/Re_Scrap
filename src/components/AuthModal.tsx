import React, { useState } from 'react';
import { X, Mail, Lock, User, Phone, ArrowRight, ShieldCheck } from 'lucide-react';
import { UserProfile } from '../types';
import { signInWithGoogle, signInWithEmail, signUpWithEmail } from '../lib/firebase';
import residentPortraitImg from '../assets/images/resident_portrait_editorial_1795609177754.webp';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onLoginSuccess }) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('srinikamalesh2010@gmail.com');
  const [password, setPassword] = useState('password123');
  const [name, setName] = useState('Kamalesh S');
  const [phone, setPhone] = useState('9876543210');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!email || !email.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (mode === 'signup' && (!name.trim() || phone.length < 10)) {
      setErrorMessage('Please provide your full name and 10-digit mobile number.');
      return;
    }

    setIsLoading(true);
    try {
      const user =
        mode === 'signup'
          ? await signUpWithEmail(email, password, name)
          : await signInWithEmail(email, password);
      onLoginSuccess(user);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('operation-not-allowed')) {
        setErrorMessage('Email/password sign-in is disabled. Please use Continue with Google.');
      } else if (msg.includes('invalid-credential') || msg.includes('wrong-password')) {
        setErrorMessage('Incorrect email or password. Please try again or use Google sign-in.');
      } else {
        setErrorMessage('Sign-in failed. Please try Continue with Google.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSocialLogin = async (provider: 'Google' | 'Apple') => {
    setErrorMessage('');
    if (provider === 'Apple') {
      setErrorMessage('Apple sign-in is not enabled here. Please use Continue with Google.');
      return;
    }

    setIsLoading(true);
    try {
      const user = await signInWithGoogle();
      onLoginSuccess(user);
      onClose();
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setErrorMessage('Google sign-in window was closed before completing sign-in. Please try again.');
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setErrorMessage('Your browser blocked the sign-in popup. Please allow popups for this site and try again.');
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
            {mode === 'signin' ? 'Welcome Back to ReScrap' : 'Create Your Household Pass'}
          </h2>
          <p className="text-xs text-white/75 mt-1">
            Save pickup addresses, UPI payout handles, and household impact history.
          </p>

          <div className="mt-4 flex bg-[#143326] dark:bg-[#182420] p-1 rounded-xl border border-white/15 text-xs">
            <button
              type="button"
              onClick={() => setMode('signin')}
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
              onClick={() => setMode('signup')}
              className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                mode === 'signup'
                  ? 'bg-[#F59E0B] dark:bg-[#FBBF24] text-[#111827] dark:text-[#0F1714]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => handleSocialLogin('Google')}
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

            <button
              type="button"
              onClick={() => handleSocialLogin('Apple')}
              disabled={isLoading}
              className="w-full py-2.5 px-4 rounded-xl border border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] hover:border-[#1B4332] dark:hover:border-[#40916C] font-semibold text-xs flex items-center justify-center gap-3 cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.61-.75 1.04-1.8 1.01-2.87-.96.04-2.07.65-2.73 1.42-.56.66-1.07 1.73-.99 2.77 1.05.08 2.1-.57 2.71-1.32" />
              </svg>
              <span>Continue with Apple</span>
            </button>
          </div>

          <div className="relative flex items-center justify-center my-3">
            <div className="border-t border-[#E2E8E5] dark:border-[#263630] w-full" />
            <span className="bg-white dark:bg-[#182420] px-3 text-[11px] font-medium text-[#52635C] dark:text-[#94A39E] uppercase tracking-wider shrink-0">
              Or with Email
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {errorMessage && (
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-[#DC2626] dark:text-[#F87171] text-xs font-medium">
                {errorMessage}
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
                    placeholder="Kamalesh S"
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
                  placeholder="your.email@example.com"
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
                    placeholder="9876543210"
                    maxLength={10}
                    className="w-full pl-9 pr-3 py-2 text-xs font-data rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#52635C] dark:text-[#94A39E] mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-[#52635C] dark:text-[#94A39E]" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <span>Authenticating...</span>
              ) : (
                <>
                  <span>{mode === 'signin' ? 'Sign In' : 'Create Account'}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="p-3 bg-[#EEF4F0] dark:bg-[#20302A] rounded-xl flex items-center gap-2 text-[11px] text-[#1B4332] dark:text-[#40916C]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Encrypted session protected under DPDP 2023 guidelines.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
