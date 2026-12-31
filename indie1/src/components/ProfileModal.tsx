import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Check, Copy, Edit3, Loader2, LogOut, MessageCircle, Plus, Trash2, X } from 'lucide-react';
import type { UserProfile } from '../types';
import { ROLE_DETAILS } from '../data/games';
import { UserAvatar } from './UserAvatar';

interface ProfileModalProps {
  open: boolean;
  uid: string | null;
  profile: UserProfile | null;
  email: string | null;
  authProvider: 'google' | 'password' | 'other';
  savedCount: number;
  followedCount: number;
  publishedCount: number;
  onClose: () => void;
  onEditOnboarding: () => void;
  onPublishGame: () => void;
  onToggleDmNotifications?: (enabled: boolean) => void;
  onSignOut: () => void;
  onDeleteAccount: (password?: string) => Promise<void>;
}

export function ProfileModal({
  open,
  uid,
  profile,
  email,
  authProvider,
  savedCount,
  followedCount,
  publishedCount,
  onClose,
  onEditOnboarding,
  onPublishGame,
  onToggleDmNotifications,
  onSignOut,
  onDeleteAccount,
}: ProfileModalProps) {
  const [copiedUid, setCopiedUid] = useState(false);
  const [deleteStep, setDeleteStep] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (!open) return;
    setCopiedUid(false);
    setDeleteStep(false);
    setConfirmText('');
    setPassword('');
    setDeleting(false);
    setDeleteError('');
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose, deleting]);

  const isDev = Boolean(profile?.roles.includes('developer'));
  const canConfirmDelete =
    confirmText.trim().toUpperCase() === 'DELETE' &&
    (authProvider !== 'password' || password.length > 0);

  const handleCopyUid = async () => {
    if (!uid) return;
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfirmDelete || deleting) return;
    setDeleteError('');
    setDeleting(true);
    try {
      await onDeleteAccount(authProvider === 'password' ? password : undefined);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not delete your account.';
      if (msg.includes('wrong-password') || msg.includes('invalid-credential')) {
        setDeleteError('Incorrect password. Please try again.');
      } else if (msg.includes('popup-closed-by-user')) {
        setDeleteError('Google confirmation was closed. Your account was not deleted.');
      } else if (msg.includes('requires-recent-login')) {
        setDeleteError('Please sign out, sign back in, and try deleting your account again.');
      } else {
        setDeleteError(msg);
      }
      setDeleting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && profile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Your Indie profile and settings"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!deleting) onClose();
            }}
            className="absolute inset-0 bg-[#172E4D]/60 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-h-[90svh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#DCE4EE] bg-white p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <UserAvatar
                  avatarId={profile.avatarId}
                  photoUrl={profile.photoUrl}
                  name={profile.displayName || profile.username}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-display text-2xl font-bold text-[#172E4D]">
                      {profile.displayName || profile.username}
                    </h2>
                  </div>
                  <p className="text-sm text-[#4A5F7A]">
                    @{profile.username}
                    <span className="mx-2 text-[#C3CFE0]" aria-hidden="true">·</span>
                    {profile.primaryDevice}
                  </p>
                  {email && (
                    <p className="mt-0.5 truncate text-xs text-[#64748B]">{email}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={onClose}
                aria-label="Close profile"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE4EE] text-[#4A5F7A] hover:border-[#2878D0] hover:text-[#172E4D] disabled:opacity-50 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {profile.bio && (
              <p className="mt-4 text-sm leading-relaxed text-[#38506D]">{profile.bio}</p>
            )}

            <div className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-[#E6ECF3] bg-[#F3F5F8] p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-[#64748B]">Roles</p>
                <p className="mt-0.5 text-sm font-semibold text-[#172E4D]">
                  {profile.roles
                    .map((r) => ROLE_DETAILS[r]?.title ?? 'Developer / Creator')
                    .join(' · ')}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B]">Activity</p>
                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#172E4D]">
                  {savedCount} saved · {followedCount} following
                  {isDev ? ` · ${publishedCount} games` : ''}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs font-medium text-[#64748B]">Interests</p>
                <p className="mt-0.5 text-sm font-medium text-[#172E4D]">
                  {profile.interests.join(' · ')}
                </p>
              </div>
              {uid && (
                <div className="flex items-center justify-between gap-2 border-t border-[#DCE4EE] pt-3 sm:col-span-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#64748B]">Account ID</p>
                    <p className="truncate font-mono text-[11px] text-[#38506D]">{uid}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyUid()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#CBD7E5] bg-white px-2 py-1 text-[11px] font-semibold text-[#172E4D] hover:border-[#2878D0] cursor-pointer"
                  >
                    {copiedUid ? <Check className="h-3 w-3 text-[#10B981]" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedUid ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}
              {onToggleDmNotifications && (
                <div className="flex items-center justify-between gap-3 border-t border-[#DCE4EE] pt-3 sm:col-span-2">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="h-4 w-4 text-[#2878D0]" />
                    <div>
                      <p className="text-xs font-semibold text-[#172E4D]">Message alerts</p>
                      <p className="text-[11px] text-[#64748B]">
                        Get Blip notifications for new direct messages
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={profile.dmNotificationsEnabled !== false}
                    onClick={() =>
                      onToggleDmNotifications(profile.dmNotificationsEnabled === false)
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      profile.dmNotificationsEnabled !== false ? 'bg-[#2878D0]' : 'bg-[#CBD7E5]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        profile.dmNotificationsEnabled !== false ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              )}
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF1F6] pt-5">
              <div className="flex flex-wrap gap-2">
                {isDev && (
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => {
                      onClose();
                      onPublishGame();
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#2878D0] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E61AC] disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Submit game</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => {
                    onClose();
                    onEditOnboarding();
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#E06823] disabled:opacity-50 cursor-pointer"
                >
                  <Edit3 className="h-4 w-4" />
                  <span>Edit profile</span>
                </button>
              </div>

              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  onClose();
                  onSignOut();
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#CBD7E5] bg-white px-3.5 py-2 text-xs font-semibold text-[#4A5F7A] transition-colors hover:border-[#172E4D] hover:text-[#172E4D] disabled:opacity-50 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>

            {/* Account Deletion Section */}
            <div className="mt-5 border-t border-[#EDF1F6] pt-4">
              {!deleteStep ? (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-[#64748B]">
                    Want to leave Indie? You can permanently delete your account.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteStep(true);
                      setDeleteError('');
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete account</span>
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleConfirmDelete(e)}
                  noValidate
                  className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/70 p-4"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <div>
                      <p className="text-xs font-bold text-rose-900">
                        Permanently delete your account?
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-rose-800">
                        This action cannot be undone. Your Indie profile, saved games, followed studios, Blip notifications, submitted games, and gameplay moments will be permanently removed.
                      </p>
                    </div>
                  </div>

                  {authProvider === 'password' ? (
                    <div>
                      <label htmlFor="delete-account-password" className="block text-[11px] font-bold text-rose-900">
                        Enter your current password to verify
                      </label>
                      <input
                        id="delete-account-password"
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (deleteError) setDeleteError('');
                        }}
                        placeholder="Your password"
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-rose-200 bg-white px-3 text-xs text-[#172E4D] focus:border-rose-500 focus:outline-none"
                      />
                    </div>
                  ) : authProvider === 'google' ? (
                    <p className="rounded-lg bg-white/80 px-3 py-2 text-[11px] text-[#4A5F7A]">
                      Google will ask you to confirm your account in a popup before deletion completes.
                    </p>
                  ) : null}

                  <div>
                    <label htmlFor="delete-account-confirm" className="block text-[11px] font-bold text-rose-900">
                      Type <span className="font-mono">DELETE</span> to confirm
                    </label>
                    <input
                      id="delete-account-confirm"
                      type="text"
                      value={confirmText}
                      onChange={(e) => {
                        setConfirmText(e.target.value);
                        if (deleteError) setDeleteError('');
                      }}
                      placeholder="DELETE"
                      className="mt-1 min-h-[38px] w-full rounded-lg border border-rose-200 bg-white px-3 font-mono text-xs text-[#172E4D] focus:border-rose-500 focus:outline-none"
                    />
                  </div>

                  {deleteError && (
                    <p role="alert" className="rounded-lg bg-rose-100 px-3 py-2 text-[11px] font-semibold text-rose-800">
                      {deleteError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => {
                        setDeleteStep(false);
                        setConfirmText('');
                        setPassword('');
                        setDeleteError('');
                      }}
                      className="min-h-[36px] rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs font-semibold text-[#4A5F7A] hover:text-[#172E4D] disabled:opacity-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!canConfirmDelete || deleting}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                    >
                      {deleting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      <span>{deleting ? 'Deleting…' : 'Permanently delete'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
