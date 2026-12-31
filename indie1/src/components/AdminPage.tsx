import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  Loader2,
  Lock,
  LogOut,
  MailCheck,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ADMIN_ROLE_META,
  type AdminInvite,
  type AdminRole,
  type IndieGame,
  type UserProfile,
} from '../types';
import { acceptAdminInvite, fetchMyPendingInvites } from '../lib/indieStore';
import { getFriendlyError } from '../lib/imageUtils';
import { AdminDashboard } from './AdminDashboard';
import { MascotGuide } from './onboarding/MascotGuide';

interface AdminPageProps {
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  isOwner: boolean;
  isBootstrappedOwner: boolean;
  adminRole: AdminRole | 'none';
  adminSuspended: boolean;
  pendingReviewsCount: number;
  onGoHome: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onInviteAccepted: () => void;
  onGameApprovedOrUpdated: (updated: IndieGame) => void;
  onPendingCountChange: (count: number) => void;
  onToast: (msg: string) => void;
}

export function AdminPage({
  user,
  profile,
  isAdmin,
  isOwner,
  isBootstrappedOwner,
  adminRole,
  adminSuspended,
  pendingReviewsCount,
  onGoHome,
  onSignIn,
  onSignOut,
  onInviteAccepted,
  onGameApprovedOrUpdated,
  onPendingCountChange,
  onToast,
}: AdminPageProps) {
  const [checkingInvites, setCheckingInvites] = useState(false);
  const [pendingInvites, setPendingInvites] = useState<AdminInvite[]>([]);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState('');

  const urlParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const urlInviteId = urlParams?.get('invite') || '';
  const urlToken = urlParams?.get('token') || '';

  useEffect(() => {
    if (!user || !user.email || !user.emailVerified || isAdmin || adminSuspended) {
      setPendingInvites([]);
      return;
    }
    let active = true;
    setCheckingInvites(true);
    setInviteError('');
    fetchMyPendingInvites(user.email)
      .then((list) => {
        if (!active) return;
        setPendingInvites(list);
      })
      .catch(() => {
        if (active) setPendingInvites([]);
      })
      .finally(() => {
        if (active) setCheckingInvites(false);
      });
    return () => {
      active = false;
    };
  }, [user, isAdmin, adminSuspended]);

  const activeInvite =
    (urlInviteId ? pendingInvites.find((inv) => inv.id === urlInviteId) : null) ??
    pendingInvites[0] ??
    null;

  const handleAcceptInvite = async (invite: AdminInvite) => {
    if (!user || !user.email) return;
    setAcceptingId(invite.id);
    setInviteError('');
    try {
      const providedToken = urlInviteId === invite.id ? urlToken : undefined;
      await acceptAdminInvite({
        invite,
        uid: user.uid,
        email: user.email,
        displayName: profile?.displayName || user.displayName || invite.label,
        providedToken,
      });
      if (typeof window !== 'undefined' && window.location.search) {
        window.history.replaceState({}, '', '/admin');
      }
      onToast(`Welcome! You now have ${ADMIN_ROLE_META[invite.role].label} access.`);
      onInviteAccepted();
    } catch (err) {
      setInviteError(getFriendlyError(err, 'Could not accept invitation.'));
    } finally {
      setAcceptingId(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFD] text-[#172E4D]">
      {/* Dedicated Admin Page Header */}
      <header className="sticky inset-x-0 top-0 z-40 border-b border-[#DCE4EE] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onGoHome}
              className="font-display text-2xl font-bold tracking-tight text-[#2878D0] transition-colors hover:text-[#F47B35] cursor-pointer"
            >
              Indie
            </button>
            <span className="h-5 w-px bg-[#DCE4EE]" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#172E4D]">
              <ShieldCheck className="h-4 w-4 text-[#F47B35]" />
              <span>Admin</span>
              {isAdmin && pendingReviewsCount > 0 && (
                <span className="rounded-md bg-[#F47B35] px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
                  {pendingReviewsCount}
                </span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DCE4EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#172E4D] transition-colors hover:border-[#2878D0] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Back to Indie</span>
              <span className="sm:hidden">Back</span>
            </button>

            {user && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DCE4EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#4A5F7A] transition-colors hover:border-[#172E4D] hover:text-[#172E4D] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {!user ? (
          <section className="mx-auto flex max-w-md flex-col items-center px-5 py-16 text-center">
            <div className="flex w-full flex-col items-center rounded-2xl border border-[#DCE4EE] bg-white p-8 shadow-sm">
              <MascotGuide expression="curious" size="md" theme="light" />
              <div className="mt-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF3FC] text-[#2878D0]">
                <Lock className="h-5 w-5" />
              </div>
              <h1 className="mt-3 font-display text-2xl font-bold text-[#172E4D]">
                {urlInviteId ? 'Accept Admin Invitation' : 'Indie Admin Sign-In'}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#4A5F7A]">
                {urlInviteId
                  ? 'Sign in with the exact email address your invitation was sent to in order to accept access.'
                  : 'Sign in with an authorized administrator account to access game verification, review history, and admin settings.'}
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="mt-6 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#C95C1E] bg-[#F47B35] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#E06823] cursor-pointer"
              >
                Sign in to continue
              </button>
              <button
                type="button"
                onClick={onGoHome}
                className="mt-3 text-xs font-semibold text-[#2878D0] hover:underline cursor-pointer"
              >
                Return to Indie home
              </button>
            </div>
          </section>
        ) : adminSuspended ? (
          <section className="mx-auto flex max-w-md flex-col items-center px-5 py-16 text-center">
            <div className="flex w-full flex-col items-center rounded-2xl border border-amber-200 bg-white p-8 shadow-sm">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Ban className="h-6 w-6" />
              </div>
              <h1 className="mt-4 font-display text-2xl font-bold text-[#172E4D]">
                Admin access suspended
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#4A5F7A]">
                Your administrator account (<strong className="text-[#172E4D]">{user.email}</strong>) is currently suspended. Contact the platform owner if you believe this is a mistake.
              </p>
              <button
                type="button"
                onClick={onGoHome}
                className="mt-6 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#2878D0] px-5 text-sm font-bold text-white hover:bg-[#1E61AC] cursor-pointer"
              >
                Back to Indie
              </button>
            </div>
          </section>
        ) : !isAdmin && checkingInvites ? (
          <section className="mx-auto flex max-w-md flex-col items-center px-5 py-20 text-center text-[#64748B]">
            <Loader2 className="h-7 w-7 animate-spin text-[#2878D0]" />
            <p className="mt-3 text-sm font-medium">Checking invitation status...</p>
          </section>
        ) : !isAdmin && activeInvite ? (
          <section className="mx-auto flex max-w-lg flex-col items-center px-5 py-14 text-center">
            <div className="flex w-full flex-col items-center rounded-2xl border border-[#DCE4EE] bg-white p-8 shadow-sm">
              <MascotGuide expression="excited" size="md" theme="light" showParticles />
              <span className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-[#93C5FD] bg-[#EAF3FC] px-2.5 py-1 text-xs font-bold text-[#1D5EA6]">
                <MailCheck className="h-3.5 w-3.5" />
                <span>Admin Invitation</span>
              </span>
              <h1 className="mt-3 font-display text-2xl font-bold text-[#172E4D]">
                Join Indie as {ADMIN_ROLE_META[activeInvite.role].label}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#4A5F7A]">
                <strong className="text-[#172E4D]">{activeInvite.invitedByName}</strong> invited{' '}
                <strong className="text-[#172E4D]">{activeInvite.email}</strong> to help manage Indie.
              </p>

              <div className="mt-5 w-full rounded-xl border border-[#E6ECF3] bg-[#F8FAFD] p-4 text-left">
                <p className="text-xs font-bold text-[#172E4D]">
                  Included permissions:
                </p>
                <ul className="mt-2 space-y-1.5 text-xs text-[#334155]">
                  {ADMIN_ROLE_META[activeInvite.role].permissions.map((perm) => (
                    <li key={perm} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                      <span>{perm}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {inviteError && (
                <p role="alert" className="mt-4 w-full rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {inviteError}
                </p>
              )}

              <button
                type="button"
                disabled={acceptingId === activeInvite.id}
                onClick={() => void handleAcceptInvite(activeInvite)}
                className="mt-6 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#C95C1E] bg-[#F47B35] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#E06823] disabled:opacity-60 cursor-pointer"
              >
                {acceptingId === activeInvite.id && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Accept Invitation</span>
              </button>

              <button
                type="button"
                onClick={onGoHome}
                className="mt-3 text-xs font-semibold text-[#64748B] hover:text-[#172E4D] cursor-pointer"
              >
                Decline and return to Indie
              </button>
            </div>
          </section>
        ) : !isAdmin ? (
          <section className="mx-auto flex max-w-md flex-col items-center px-5 py-16 text-center">
            <div className="flex w-full flex-col items-center rounded-2xl border border-rose-200 bg-white p-8 shadow-sm">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <h1 className="mt-4 font-display text-2xl font-bold text-[#172E4D]">
                Access restricted
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#4A5F7A]">
                Your account (<strong className="text-[#172E4D]">{user.email}</strong>) is not authorized to view the Indie Admin panel.
                {urlInviteId && ' If you received an invite link, make sure it has not expired and matches this email address.'}
              </p>
              <div className="mt-6 flex w-full flex-col gap-2">
                <button
                  type="button"
                  onClick={onGoHome}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#2878D0] px-5 text-sm font-bold text-white hover:bg-[#1E61AC] cursor-pointer"
                >
                  Back to Indie
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="flex min-h-[40px] w-full items-center justify-center rounded-xl border border-[#DCE4EE] bg-white px-4 text-xs font-semibold text-[#4A5F7A] hover:text-[#172E4D] cursor-pointer"
                >
                  Switch account
                </button>
              </div>
            </div>
          </section>
        ) : (
          <AdminDashboard
            currentUid={user.uid}
            adminName={profile?.displayName || profile?.username || user.email || 'Indie Admin'}
            isAdmin={isAdmin}
            isOwner={isOwner}
            isBootstrappedOwner={isBootstrappedOwner}
            adminRole={adminRole}
            onGameApprovedOrUpdated={onGameApprovedOrUpdated}
            onPendingCountChange={onPendingCountChange}
            onToast={onToast}
          />
        )}
      </main>
    </div>
  );
}
