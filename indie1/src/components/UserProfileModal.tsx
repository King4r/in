import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Ban, Flag, Loader2, MessageCircle, UserCheck, X } from 'lucide-react';
import type { BlockedUserEntry, UserProfile } from '../types';
import { ROLE_DETAILS } from '../data/games';
import { fetchUserProfile } from '../lib/indieStore';
import { blockUser, submitModerationReport, unblockUser } from '../lib/messagingStore';
import { getFriendlyError } from '../lib/imageUtils';
import { UserAvatar } from './UserAvatar';
import { ConfirmSafetyModal, ReportSafetyModal } from './SafetyActionModals';

interface UserProfileModalProps {
  open: boolean;
  targetUid: string | null;
  currentUid: string;
  currentProfile: UserProfile;
  blockedUsers: BlockedUserEntry[];
  onBlockedUsersChange: (next: BlockedUserEntry[]) => void;
  onStartMessage: (member: UserProfile) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function UserProfileModal({
  open,
  targetUid,
  currentUid,
  currentProfile,
  blockedUsers,
  onBlockedUsersChange,
  onStartMessage,
  onClose,
  onToast,
}: UserProfileModalProps) {
  const [target, setTarget] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmBlockOpen, setConfirmBlockOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !targetUid) {
      setTarget(null);
      return;
    }
    let active = true;
    setLoading(true);
    fetchUserProfile(targetUid)
      .then((p) => {
        if (active) setTarget(p);
      })
      .catch(() => {
        if (active) setTarget(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, targetUid]);

  const isMe = Boolean(targetUid && targetUid === currentUid);
  const isBlocked = Boolean(targetUid && blockedUsers.some((b) => b.blockedUid === targetUid));

  const handleToggleBlock = async () => {
    if (!target || !target.uid) return;
    setBusy(true);
    try {
      if (isBlocked) {
        await unblockUser(currentUid, target.uid);
        onBlockedUsersChange(blockedUsers.filter((b) => b.blockedUid !== target.uid));
        onToast(`Unblocked @${target.username}`);
      } else {
        const entry = await blockUser(currentUid, {
          uid: target.uid,
          username: target.username,
          displayName: target.displayName || target.username,
        });
        onBlockedUsersChange([entry, ...blockedUsers.filter((b) => b.blockedUid !== entry.blockedUid)]);
        setConfirmBlockOpen(false);
        onToast(`Blocked @${target.username}`);
      }
    } catch (err) {
      onToast(getFriendlyError(err, 'Could not update block status.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReport = async (reason: string, details: string) => {
    if (!target || !target.uid) return;
    await submitModerationReport({
      reporterId: currentUid,
      reporterUsername: currentProfile.username,
      targetUserId: target.uid,
      targetUsername: target.username,
      reportType: 'user',
      reason,
      details,
    });
    onToast('Report sent privately to the Indie moderation team.');
  };

  return (
    <>
      <AnimatePresence>
        {open && targetUid && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Member profile"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="absolute inset-0 bg-[#172E4D]/55 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="relative z-10 w-full max-w-md rounded-2xl border border-[#DCE4EE] bg-white p-6 shadow-2xl"
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="Close member profile"
                className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE4EE] text-[#4A5F7A] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>

              {loading ? (
                <div className="flex items-center justify-center py-14 text-sm text-[#64748B]">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#2878D0]" />
                  Loading profile...
                </div>
              ) : !target ? (
                <div className="py-10 text-center">
                  <p className="font-display text-lg font-bold text-[#172E4D]">
                    Profile unavailable
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    This account may have been removed.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex items-center gap-4 pr-10">
                    <UserAvatar
                      avatarId={target.avatarId}
                      photoUrl={target.photoUrl}
                      name={target.displayName || target.username}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-xl font-bold text-[#172E4D]">
                        {target.displayName || target.username}
                      </h2>
                      <p className="truncate text-sm font-medium text-[#2878D0]">
                        @{target.username}
                      </p>
                    </div>
                  </div>

                  {target.bio && (
                    <p className="text-sm leading-relaxed text-[#38506D]">{target.bio}</p>
                  )}

                  <div className="rounded-xl border border-[#E6ECF3] bg-[#F8FAFD] p-4 text-xs space-y-2">
                    <div>
                      <span className="font-semibold text-[#64748B]">Roles: </span>
                      <span className="font-bold text-[#172E4D]">
                        {target.roles
                          .map((r) => ROLE_DETAILS[r]?.title ?? 'Developer / Creator')
                          .join(' · ')}
                      </span>
                    </div>
                    {target.interests.length > 0 && (
                      <div>
                        <span className="font-semibold text-[#64748B]">Interests: </span>
                        <span className="text-[#172E4D]">{target.interests.join(', ')}</span>
                      </div>
                    )}
                  </div>

                  {!isMe && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-[#EDF1F6] pt-4">
                      <button
                        type="button"
                        disabled={isBlocked}
                        onClick={() => {
                          onClose();
                          onStartMessage(target);
                        }}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-4 text-xs font-bold text-white hover:bg-[#E06823] disabled:opacity-45 cursor-pointer"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>Message</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          isBlocked ? void handleToggleBlock() : setConfirmBlockOpen(true)
                        }
                        className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer ${
                          isBlocked
                            ? 'border-[#2878D0] bg-[#EAF3FC] text-[#2878D0]'
                            : 'border-[#DCE4EE] bg-white text-[#4A5F7A] hover:border-rose-300 hover:text-rose-600'
                        }`}
                      >
                        {isBlocked ? (
                          <>
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>Unblock</span>
                          </>
                        ) : (
                          <>
                            <Ban className="h-3.5 w-3.5" />
                            <span>Block</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setReportOpen(true)}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#DCE4EE] bg-white px-3 text-xs font-semibold text-[#4A5F7A] hover:border-[#F47B35] hover:text-[#C95C1E] cursor-pointer"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        <span>Report</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmSafetyModal
        open={confirmBlockOpen}
        variant="block"
        targetLabel={target ? `@${target.username}` : 'this user'}
        busy={busy}
        onCancel={() => setConfirmBlockOpen(false)}
        onConfirm={() => void handleToggleBlock()}
      />

      <ReportSafetyModal
        open={reportOpen}
        reportType="user"
        targetUsername={target?.username || 'user'}
        onClose={() => setReportOpen(false)}
        onSubmit={handleSubmitReport}
      />
    </>
  );
}
