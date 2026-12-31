import { useState } from 'react';
import { CheckCircle2, Loader2, LogOut, MailCheck, RefreshCw } from 'lucide-react';
import { MascotGuide } from './onboarding/MascotGuide';
import { SpeechBubble } from './onboarding/SpeechBubble';

interface EmailVerificationGateProps {
  email: string;
  checking: boolean;
  onCheckVerified: () => void;
  onResendEmail: () => Promise<void>;
  onSignOut: () => void;
}

export function EmailVerificationGate({
  email,
  checking,
  onCheckVerified,
  onResendEmail,
  onSignOut,
}: EmailVerificationGateProps) {
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleResend = async () => {
    setError(null);
    setResent(false);
    setResending(true);
    try {
      await onResendEmail();
      setResent(true);
    } catch {
      setError('Could not resend just yet. Please wait a minute and try again.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#172E4D]">
      <header className="border-b border-[#E5ECF4] bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 sm:px-8">
          <span className="font-display text-2xl font-bold tracking-tight text-[#2878D0]">
            Indie
          </span>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DCE4EE] px-3 py-1.5 text-sm font-semibold text-[#4A5F7A] transition-colors hover:border-[#2878D0] hover:text-[#172E4D] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Use another account</span>
          </button>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-5 py-12 text-center sm:px-8">
        <div className="w-full max-w-md rounded-2xl border border-[#DCE4EE] bg-[#F8FAFD] p-7 shadow-sm sm:p-8">
          <div className="flex flex-col items-center">
            <SpeechBubble
              message="Almost there! Check your inbox for a quick link."
              tail="bottom"
              tone="blue"
              align="center"
              className="mb-3"
            />
            <MascotGuide expression="curious" size="md" theme="light" />
          </div>

          <div className="mx-auto mt-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#EAF3FC] text-[#2878D0]">
            <MailCheck className="h-6 w-6" />
          </div>

          <h1 className="mt-4 font-display text-2xl font-bold text-[#172E4D]">
            Verify your email
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#425A78]">
            We sent a verification link to <strong className="text-[#172E4D]">{email}</strong>. Open the link in Gmail or your email app, then tap the button below to finish joining Indie.
          </p>

          {resent && (
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Fresh verification email sent!</span>
            </div>
          )}

          {error && (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={checking}
              onClick={onCheckVerified}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#C95C1E] bg-[#F47B35] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#E06823] disabled:opacity-60 cursor-pointer"
            >
              {checking ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Checking…</span>
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" />
                  <span>I&apos;ve verified — Continue</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={resending}
              onClick={() => void handleResend()}
              className="flex min-h-[42px] w-full items-center justify-center rounded-xl border border-[#DCE4EE] bg-white px-4 py-2 text-sm font-semibold text-[#2878D0] transition-colors hover:bg-[#EAF3FC] disabled:opacity-60 cursor-pointer"
            >
              {resending ? 'Sending…' : 'Resend verification email'}
            </button>
          </div>

          <p className="mt-4 text-xs text-[#64748B]">
            Tip: Check your Spam or Promotions folder if you don&apos;t see it right away.
          </p>
        </div>
      </main>
    </div>
  );
}
