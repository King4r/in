import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, Mail, X } from 'lucide-react';
import {
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/firebase';
import { MascotGuide } from './onboarding/MascotGuide';

export type AuthMode = 'signup' | 'login';

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthMode;
  reasonMessage?: string | null;
  onClose: () => void;
  onSuccess?: () => void;
}

function mapAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'That email already has an Indie account. Switch to Log in instead.';
    case 'auth/weak-password':
      return 'Choose a stronger password (at least 6 characters).';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email or password did not match. Double-check and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts right now. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Allow popups for this site and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not turned on in Firebase yet. Enable it in Firebase Console → Authentication → Sign-in method, or use Continue with Google.';
    default:
      if (err instanceof Error && err.message && !err.message.startsWith('{')) {
        return err.message;
      }
      return 'Could not complete authentication. Please try again.';
  }
}

export function AuthModal({
  open,
  initialMode = 'signup',
  reasonMessage = null,
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError(null);
    setInfo(null);
    setSubmitting(false);
    setGoogleLoading(false);
    setResetLoading(false);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, initialMode, onClose]);

  const handleGoogle = async () => {
    setError(null);
    setInfo(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid Gmail or email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(cleanEmail, password);
      } else {
        await signInWithEmail(cleanEmail, password);
      }
      setPassword('');
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setInfo(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter your email address above first, then click Forgot password.');
      return;
    }
    setResetLoading(true);
    try {
      await sendPasswordReset(cleanEmail);
      setInfo(`Password reset link sent to ${cleanEmail}. Check your inbox.`);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setResetLoading(false);
    }
  };

  const busy = submitting || googleLoading || resetLoading;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="absolute inset-0 bg-[#172E4D]/45 backdrop-blur-[2px]"
            onClick={() => {
              if (!busy) onClose();
            }}
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5ECF4] bg-[#F8FAFD] px-5 py-4">
              <div className="flex items-center gap-3">
                <MascotGuide expression="welcome" size="sm" theme="light" className="shrink-0" />
                <div>
                  <span className="font-display text-lg font-bold tracking-tight text-[#2878D0]">
                    Indie
                  </span>
                  <h2
                    id="auth-modal-title"
                    className="font-display text-xl font-bold leading-tight text-[#172E4D]"
                  >
                    {mode === 'signup' ? 'Create your account' : 'Welcome back'}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                aria-label="Close sign in dialog"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE4EE] bg-white text-[#4A5F7A] transition-colors hover:border-[#2878D0] hover:text-[#172E4D] disabled:opacity-50 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[82vh] overflow-y-auto px-5 py-5 sm:px-6">
              {reasonMessage && (
                <div className="mb-4 rounded-xl border border-[#D2E4F8] bg-[#EAF3FC] px-3.5 py-2.5 text-xs font-medium text-[#172E4D]">
                  {reasonMessage}
                </div>
              )}

              {/* Mode toggle */}
              <div className="mb-5 grid grid-cols-2 rounded-xl border border-[#DCE4EE] bg-[#F3F5F8] p-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                    setInfo(null);
                  }}
                  className={`min-h-[38px] rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-white text-[#172E4D] shadow-sm'
                      : 'text-[#4A5F7A] hover:text-[#172E4D]'
                  }`}
                >
                  Sign up
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setInfo(null);
                  }}
                  className={`min-h-[38px] rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-[#172E4D] shadow-sm'
                      : 'text-[#4A5F7A] hover:text-[#172E4D]'
                  }`}
                >
                  Log in
                </button>
              </div>

              {/* Google / Gmail instant option */}
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGoogle()}
                className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border-2 border-[#DCE4EE] bg-white px-4 py-2.5 text-sm font-bold text-[#172E4D] transition-colors hover:border-[#2878D0] hover:bg-[#F8FAFD] disabled:opacity-60 cursor-pointer"
              >
                {googleLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#2878D0]" />
                ) : (
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                )}
                <span>Continue with Google</span>
              </button>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#E5ECF4]" />
                <span className="text-xs font-semibold text-[#64748B]">or with Gmail / email</span>
                <div className="h-px flex-1 bg-[#E5ECF4]" />
              </div>

              <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-4">
                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1.5 block text-xs font-bold text-[#172E4D]"
                  >
                    Gmail or email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@gmail.com"
                      className="min-h-[44px] w-full rounded-xl border border-[#CBD7E5] bg-white pl-10 pr-3.5 text-sm text-[#172E4D] placeholder:text-[#94A3B8] focus:border-[#2878D0] focus:outline-none focus:ring-2 focus:ring-[#2878D0]/20"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="auth-password" className="text-xs font-bold text-[#172E4D]">
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleForgotPassword()}
                        className="text-xs font-semibold text-[#2878D0] hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        {resetLoading ? 'Sending…' : 'Forgot password?'}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
                      className="min-h-[44px] w-full rounded-xl border border-[#CBD7E5] bg-white pl-3.5 pr-11 text-sm text-[#172E4D] placeholder:text-[#94A3B8] focus:border-[#2878D0] focus:outline-none focus:ring-2 focus:ring-[#2878D0]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F3F5F8] hover:text-[#172E4D] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {info && (
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{info}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#C95C1E] bg-[#F47B35] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#E06823] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>{mode === 'signup' ? 'Create account with email' : 'Log in'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>

                {mode === 'signup' && (
                  <p className="text-center text-xs leading-relaxed text-[#64748B]">
                    We&apos;ll send a quick verification link to your Gmail or email address before onboarding begins.
                  </p>
                )}
              </form>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
