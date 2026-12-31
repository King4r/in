import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  Eye,
  FileSearch,
  Flag,
  History,
  Layers,
  Loader2,
  MessageSquareWarning,
  Monitor,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Terminal,
  ThumbsDown,
  ThumbsUp,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  ADMIN_ROLE_META,
  VERIFICATION_CHECKLIST_ITEMS,
  VERIFICATION_STATUS_META,
  type AdminActivityEntry,
  type AdminInvite,
  type AdminRecord,
  type AdminRole,
  type ChecklistKey,
  type ChecklistValue,
  type IndieGame,
  type ReviewActionType,
  type ReviewChecklist,
  type ReviewHistoryEntry,
  type ReviewRecommendation,
  type UserProfile,
  type VerificationStatus,
} from '../types';
import {
  buildBlipNotification,
  createAdminInvite,
  fetchAdminActivity,
  fetchAdminInvites,
  fetchAdmins,
  fetchAllGamesForAdmin,
  fetchAllReviewHistory,
  fetchAllUsersForAdmin,
  grantAdminAccess,
  revokeAdminAccess,
  revokeAdminInvite,
  submitAdminReview,
  submitAssistantReview,
  updateAdminRoleOrStatus,
} from '../lib/indieStore';
import { getFriendlyError } from '../lib/imageUtils';
import { isSafeHttpUrl } from '../data/games';
import { isIndieHostedUrl } from '../lib/storage';
import { GameImage } from './GameImage';
import { UserAvatar } from './UserAvatar';
import { AdminManagementPanel } from './AdminManagementPanel';
import { AdminActivityPanel } from './AdminActivityPanel';
import { AdminModerationPanel } from './AdminModerationPanel';
import { MASCOT_ASSET_PATH } from './onboarding/MascotGuide';

interface AdminDashboardProps {
  currentUid: string;
  adminName: string;
  isAdmin: boolean;
  isOwner: boolean;
  isBootstrappedOwner: boolean;
  adminRole: AdminRole | 'none';
  onGameApprovedOrUpdated: (updated: IndieGame) => void;
  onPendingCountChange: (count: number) => void;
  onToast: (msg: string) => void;
}

type AdminSection = 'overview' | 'reviews' | 'moderation' | 'history' | 'activity' | 'admins';
type QueueFilter = 'all' | 'flagged' | VerificationStatus;

function formatDate(iso: string): string {
  if (!iso) return 'Not submitted';
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function formatDateTime(iso: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function getLinkHost(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return 'Invalid URL';
  }
}

export function AdminDashboard({
  currentUid,
  adminName,
  isAdmin,
  isOwner,
  isBootstrappedOwner,
  adminRole,
  onGameApprovedOrUpdated,
  onPendingCountChange,
  onToast,
}: AdminDashboardProps) {
  const effectiveRole: AdminRole = adminRole === 'none' ? 'assistant' : adminRole;
  const canManageAdmins = isOwner || isBootstrappedOwner || effectiveRole === 'owner';
  const canDecideGames = canManageAdmins || effectiveRole === 'moderator';

  const [section, setSection] = useState<AdminSection>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [allGames, setAllGames] = useState<IndieGame[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [history, setHistory] = useState<ReviewHistoryEntry[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [invites, setInvites] = useState<AdminInvite[]>([]);
  const [activity, setActivity] = useState<AdminActivityEntry[]>([]);

  const [queueFilter, setQueueFilter] = useState<QueueFilter>('pending');
  const [queueSearch, setQueueSearch] = useState('');

  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'inspect' | 'preview'>('inspect');
  const [checklist, setChecklist] = useState<ReviewChecklist>({});
  const [reviewNotes, setReviewNotes] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [flagged, setFlagged] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [recommendation, setRecommendation] = useState<ReviewRecommendation>('');
  const [reviewError, setReviewError] = useState('');
  const [pendingAction, setPendingAction] = useState<ReviewActionType | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [savingAssistantNotes, setSavingAssistantNotes] = useState(false);
  const [lightboxShot, setLightboxShot] = useState<string | null>(null);

  const [adminBusyKey, setAdminBusyKey] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const [gamesList, usersList, historyList, adminsList, activityList, invitesList] =
        await Promise.all([
          fetchAllGamesForAdmin(150),
          fetchAllUsersForAdmin(200),
          fetchAllReviewHistory(150),
          fetchAdmins(),
          fetchAdminActivity(canManageAdmins, 150),
          canManageAdmins ? fetchAdminInvites() : Promise.resolve([]),
        ]);
      setAllGames(gamesList);
      setAllUsers(usersList);
      setHistory(historyList);
      setAdmins(adminsList);
      setActivity(activityList);
      setInvites(invitesList);
      onPendingCountChange(
        gamesList.filter(
          (g) => g.verificationStatus === 'pending' || g.verificationStatus === 'under_review'
        ).length
      );
    } catch (err) {
      setError(getFriendlyError(err, 'Could not load admin dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, [isAdmin, canManageAdmins, onPendingCountChange]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeGame = useMemo(
    () => allGames.find((g) => g.id === activeGameId) ?? null,
    [allGames, activeGameId]
  );

  const openGameReview = (game: IndieGame) => {
    setActiveGameId(game.id);
    setViewMode('inspect');
    setChecklist({ ...game.checklist });
    setReviewNotes(game.reviewNotes || '');
    setInternalNotes(game.internalNotes || '');
    setFlagged(Boolean(game.flagged));
    setFlagReason(game.flagReason || '');
    setRecommendation(game.recommendation || '');
    setReviewError('');
    setPendingAction(null);
    setSection('reviews');
  };

  const stats = useMemo(() => {
    return {
      totalUsers: allUsers.length,
      totalSubmissions: allGames.length,
      pending: allGames.filter((g) => g.verificationStatus === 'pending').length,
      underReview: allGames.filter((g) => g.verificationStatus === 'under_review').length,
      approved: allGames.filter((g) => g.verificationStatus === 'approved').length,
      rejected: allGames.filter((g) => g.verificationStatus === 'rejected').length,
      changesRequested: allGames.filter((g) => g.verificationStatus === 'changes_requested').length,
      flagged: allGames.filter((g) => g.flagged).length,
    };
  }, [allUsers, allGames]);

  const filteredQueue = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    return allGames.filter((game) => {
      const statusMatch =
        queueFilter === 'all'
          ? true
          : queueFilter === 'flagged'
          ? Boolean(game.flagged)
          : game.verificationStatus === queueFilter;
      const searchMatch =
        !q ||
        game.title.toLowerCase().includes(q) ||
        game.ownerUsername.toLowerCase().includes(q) ||
        game.studio.toLowerCase().includes(q);
      return statusMatch && searchMatch;
    });
  }, [allGames, queueFilter, queueSearch]);

  const activeCreatorProfile = useMemo(
    () => (activeGame ? allUsers.find((u) => u.uid === activeGame.ownerId) ?? null : null),
    [allUsers, activeGame]
  );

  const activeCreatorGames = useMemo(
    () => (activeGame ? allGames.filter((g) => g.ownerId === activeGame.ownerId) : []),
    [allGames, activeGame]
  );

  const activeGameHistory = useMemo(
    () => (activeGame ? history.filter((h) => h.gameId === activeGame.id) : []),
    [history, activeGame]
  );

  const handleSetCheck = (key: ChecklistKey, value: ChecklistValue) => {
    setChecklist((prev) => ({ ...prev, [key]: value }));
  };

  const requestAction = (action: ReviewActionType) => {
    setReviewError('');
    if (action === 'rejected' && !reviewNotes.trim()) {
      setReviewError('Please provide an explanation before rejecting a submission.');
      return;
    }
    if (action === 'changes_requested' && !reviewNotes.trim()) {
      setReviewError('Explain what the creator needs to change before requesting edits.');
      return;
    }
    setPendingAction(action);
  };

  const executeAction = async () => {
    if (!activeGame || !pendingAction || !canDecideGames) return;
    setSubmittingAction(true);
    setReviewError('');
    try {
      const { updatedGame, historyEntry, notificationSent } = await submitAdminReview({
        game: activeGame,
        adminUid: currentUid,
        adminName,
        adminRole: effectiveRole,
        action: pendingAction,
        notes: reviewNotes,
        checklist,
        flagged,
        flagReason,
        internalNotes,
      });

      const nextGames = allGames.map((g) => (g.id === updatedGame.id ? updatedGame : g));
      setAllGames(nextGames);
      setHistory((prev) => [historyEntry, ...prev]);
      onGameApprovedOrUpdated(updatedGame);
      onPendingCountChange(
        nextGames.filter(
          (g) => g.verificationStatus === 'pending' || g.verificationStatus === 'under_review'
        ).length
      );
      setPendingAction(null);
      void fetchAdminActivity(canManageAdmins, 150).then(setActivity).catch(() => {});
      const label = VERIFICATION_STATUS_META[pendingAction].label;
      onToast(
        notificationSent
          ? `${updatedGame.title} marked as ${label} · Blip notified @${updatedGame.ownerUsername}`
          : `${updatedGame.title} marked as ${label}`
      );
    } catch (err) {
      setReviewError(getFriendlyError(err, 'Could not complete review action.'));
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleSaveAssistantReview = async () => {
    if (!activeGame) return;
    setSavingAssistantNotes(true);
    setReviewError('');
    try {
      const updated = await submitAssistantReview({
        game: activeGame,
        actorUid: currentUid,
        actorName: adminName,
        actorRole: effectiveRole,
        checklist,
        internalNotes,
        flagged,
        flagReason,
        recommendation,
      });
      setAllGames((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      void fetchAdminActivity(canManageAdmins, 150).then(setActivity).catch(() => {});
      onToast(`Saved checklist & review notes for ${updated.title}`);
    } catch (err) {
      setReviewError(getFriendlyError(err, 'Could not save review notes.'));
    } finally {
      setSavingAssistantNotes(false);
    }
  };

  const handleCreateInvite = async (params: {
    email: string;
    label: string;
    role: AdminRole;
    expiresInDays: number;
  }): Promise<AdminInvite | null> => {
    if (!canManageAdmins) return null;
    const created = await createAdminInvite({
      ...params,
      invitedBy: currentUid,
      invitedByName: adminName,
    });
    setInvites((prev) => [created, ...prev]);
    void fetchAdminActivity(canManageAdmins, 150).then(setActivity).catch(() => {});
    onToast(`Invitation created for ${created.email}`);
    return created;
  };

  const handleRevokeInvite = async (invite: AdminInvite) => {
    if (!canManageAdmins) return;
    setAdminBusyKey(invite.id);
    try {
      await revokeAdminInvite(invite, currentUid, adminName);
      setInvites((prev) =>
        prev.map((i) => (i.id === invite.id ? { ...i, status: 'revoked' } : i))
      );
      void fetchAdminActivity(canManageAdmins, 150).then(setActivity).catch(() => {});
      onToast(`Revoked invitation for ${invite.email}`);
    } catch (err) {
      setError(getFriendlyError(err, 'Could not revoke invitation.'));
    } finally {
      setAdminBusyKey(null);
    }
  };

  const handleChangeAdminRole = async (admin: AdminRecord, nextRole: AdminRole) => {
    if (!canManageAdmins || admin.role === nextRole) return;
    setAdminBusyKey(admin.uid);
    try {
      const updated = await updateAdminRoleOrStatus({
        target: admin,
        actorUid: currentUid,
        actorName: adminName,
        role: nextRole,
      });
      setAdmins((prev) => prev.map((a) => (a.uid === updated.uid ? updated : a)));
      void fetchAdminActivity(canManageAdmins, 150).then(setActivity).catch(() => {});
      onToast(`Updated ${admin.label} to ${ADMIN_ROLE_META[nextRole].label}`);
    } catch (err) {
      setError(getFriendlyError(err, 'Could not change administrator role.'));
    } finally {
      setAdminBusyKey(null);
    }
  };

  const handleToggleSuspendAdmin = async (admin: AdminRecord) => {
    if (!canManageAdmins) return;
    const nextStatus = admin.status === 'suspended' ? 'active' : 'suspended';
    setAdminBusyKey(admin.uid);
    try {
      const updated = await updateAdminRoleOrStatus({
        target: admin,
        actorUid: currentUid,
        actorName: adminName,
        status: nextStatus,
      });
      setAdmins((prev) => prev.map((a) => (a.uid === updated.uid ? updated : a)));
      void fetchAdminActivity(canManageAdmins, 150).then(setActivity).catch(() => {});
      onToast(
        nextStatus === 'suspended'
          ? `Suspended admin access for ${admin.label}`
          : `Restored admin access for ${admin.label}`
      );
    } catch (err) {
      setError(getFriendlyError(err, 'Could not update administrator status.'));
    } finally {
      setAdminBusyKey(null);
    }
  };

  const handleDirectGrantAdmin = async (user: UserProfile, role: AdminRole) => {
    if (!canManageAdmins || !user.uid) return;
    setAdminBusyKey(user.uid);
    try {
      const record = await grantAdminAccess(
        user.uid,
        user.displayName || `@${user.username}`,
        currentUid,
        adminName,
        role
      );
      setAdmins((prev) => [record, ...prev.filter((a) => a.uid !== record.uid)]);
      void fetchAdminActivity(canManageAdmins, 150).then(setActivity).catch(() => {});
      onToast(`Granted ${ADMIN_ROLE_META[role].short} access to @${user.username}`);
    } catch (err) {
      setError(getFriendlyError(err, 'Could not grant admin access.'));
    } finally {
      setAdminBusyKey(null);
    }
  };

  const handleRemoveAdmin = async (admin: AdminRecord) => {
    if (!canManageAdmins) return;
    setAdminBusyKey(admin.uid);
    try {
      await revokeAdminAccess(admin, currentUid, adminName);
      setAdmins((prev) => prev.filter((a) => a.uid !== admin.uid));
      void fetchAdminActivity(canManageAdmins, 150).then(setActivity).catch(() => {});
      onToast(`Removed administrator access for ${admin.label}`);
    } catch (err) {
      setError(getFriendlyError(err, 'Could not remove administrator.'));
    } finally {
      setAdminBusyKey(null);
    }
  };

  if (!isAdmin) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-6 py-12">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-600" />
          <h1 className="mt-4 font-display text-2xl font-bold text-[#172E4D]">
            Restricted area
          </h1>
          <p className="mt-2 text-sm text-[#4A5F7A]">
            The Admin Dashboard is strictly reserved for authorized Indie administrators.
          </p>
        </div>
      </section>
    );
  }

  const actionConfirmLabels: Record<ReviewActionType, { title: string; btn: string; cls: string }> = {
    approved: {
      title: 'Approve and publish this game?',
      btn: 'Confirm Approve',
      cls: 'bg-[#059669] hover:bg-[#047857] text-white',
    },
    rejected: {
      title: 'Reject this submission?',
      btn: 'Confirm Reject',
      cls: 'bg-rose-600 hover:bg-rose-700 text-white',
    },
    changes_requested: {
      title: 'Request changes from the creator?',
      btn: 'Send Request',
      cls: 'bg-[#CA8A04] hover:bg-[#A16207] text-white',
    },
    under_review: {
      title: 'Mark this game as Under Review?',
      btn: 'Mark Under Review',
      cls: 'bg-[#2878D0] hover:bg-[#1E61AC] text-white',
    },
  };

  return (
    <section className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C95C1E]">
              <ShieldCheck className="h-4 w-4" />
              <span>Indie Administration</span>
            </p>
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${ADMIN_ROLE_META[effectiveRole].badgeClass}`}
            >
              {ADMIN_ROLE_META[effectiveRole].label}
            </span>
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-[-0.025em] text-[#172E4D]">
            Verification &amp; Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#4A5F7A]">
            {canManageAdmins
              ? 'Review submissions, send Blip creator notifications, audit activity, and manage administrators.'
              : canDecideGames
              ? 'Review game submissions, send Blip notifications to creators, and track review history.'
              : 'Inspect submissions, complete verification checklists, flag issues, and recommend decisions.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex min-h-[40px] w-fit items-center gap-2 rounded-lg border border-[#CBD7E5] bg-white px-4 text-xs font-semibold text-[#172E4D] hover:border-[#2878D0] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh data</span>
        </button>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] p-1.5">
        {[
          { id: 'overview' as AdminSection, label: 'Overview', icon: ShieldCheck },
          {
            id: 'reviews' as AdminSection,
            label: `Game Reviews (${stats.pending + stats.underReview})`,
            icon: FileSearch,
          },
          {
            id: 'moderation' as AdminSection,
            label: 'Safety & Chat Moderation',
            icon: MessageSquareWarning,
          },
          { id: 'history' as AdminSection, label: 'Review History', icon: History },
          { id: 'activity' as AdminSection, label: 'Activity Log', icon: Activity },
          ...(canManageAdmins
            ? [{ id: 'admins' as AdminSection, label: 'Admin Management', icon: Users }]
            : []),
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSection(tab.id);
                if (tab.id !== 'reviews') setActiveGameId(null);
              }}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#2878D0] text-white'
                  : 'text-[#425A78] hover:bg-white hover:text-[#172E4D]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 text-[#64748B]">
          <Loader2 className="h-7 w-7 animate-spin text-[#2878D0]" />
          <p className="mt-3 text-sm font-medium">Loading live database records...</p>
        </div>
      ) : (
        <>
          {/* OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: 'Registered users', value: stats.totalUsers, color: 'text-[#172E4D]' },
                  { label: 'Total submissions', value: stats.totalSubmissions, color: 'text-[#2878D0]' },
                  { label: 'Pending reviews', value: stats.pending, color: 'text-[#F47B35]' },
                  { label: 'Approved games', value: stats.approved, color: 'text-[#047857]' },
                  { label: 'Changes requested', value: stats.changesRequested, color: 'text-[#CA8A04]' },
                  { label: 'Rejected games', value: stats.rejected, color: 'text-[#B91C1C]' },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl border border-[#DCE4EE] bg-white p-4"
                  >
                    <p className="text-xs font-medium text-[#64748B]">{kpi.label}</p>
                    <p className={`mt-1.5 font-mono text-3xl font-bold tabular-nums ${kpi.color}`}>
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white">
                <div className="flex items-center justify-between border-b border-[#E6ECF3] bg-[#F8FAFD] px-5 py-4">
                  <h2 className="font-display text-base font-bold text-[#172E4D]">
                    Recently submitted games
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setQueueFilter('all');
                      setSection('reviews');
                    }}
                    className="text-xs font-bold text-[#2878D0] hover:text-[#F47B35] cursor-pointer"
                  >
                    Open queue
                  </button>
                </div>

                {allGames.length === 0 ? (
                  <p className="px-5 py-12 text-center text-sm text-[#64748B]">
                    No games have been submitted yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E6ECF3]">
                    {allGames.slice(0, 8).map((game) => {
                      const meta = VERIFICATION_STATUS_META[game.verificationStatus];
                      return (
                        <li
                          key={game.id}
                          className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <div className="h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-[#EAF3FC]">
                              <GameImage
                                src={game.coverImage}
                                alt={game.coverAlt}
                                title={game.title}
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-display text-sm font-bold text-[#172E4D]">
                                {game.title}
                              </p>
                              <p className="text-xs text-[#64748B]">
                                @{game.ownerUsername} · {game.genre} · {game.platform}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-3">
                            <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${meta.className}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${meta.dotColor}`} />
                              {meta.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => openGameReview(game)}
                              className="inline-flex min-h-[34px] items-center rounded-lg bg-[#2878D0] px-3 text-xs font-semibold text-white hover:bg-[#1E61AC] cursor-pointer"
                            >
                              Review
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* GAME REVIEWS QUEUE & DETAIL */}
          {section === 'reviews' && !activeGame && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'pending', label: `Pending (${stats.pending})` },
                      { id: 'under_review', label: `Under Review (${stats.underReview})` },
                      { id: 'changes_requested', label: `Changes (${stats.changesRequested})` },
                      { id: 'approved', label: `Approved (${stats.approved})` },
                      { id: 'rejected', label: `Rejected (${stats.rejected})` },
                      { id: 'flagged', label: `Flagged (${stats.flagged})` },
                    ] as { id: QueueFilter; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setQueueFilter(f.id)}
                      className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
                        queueFilter === f.id
                          ? 'bg-[#F47B35] text-white'
                          : 'border border-[#D5DFE9] bg-white text-[#4A5F7A] hover:text-[#172E4D]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="relative sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8EA6]" />
                  <input
                    type="search"
                    value={queueSearch}
                    onChange={(e) => setQueueSearch(e.target.value)}
                    placeholder="Search title or @creator..."
                    className="min-h-[38px] w-full rounded-lg border border-[#D5DFE9] bg-white pl-9 pr-3 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  />
                </div>
              </div>

              {filteredQueue.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#CBD7E5] bg-[#F8FAFD] px-6 py-14 text-center">
                  <p className="font-display text-lg font-bold text-[#172E4D]">
                    No submissions match this filter.
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Try switching status filters or clearing your search.
                  </p>
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white">
                  <ul className="divide-y divide-[#E6ECF3]">
                    {filteredQueue.map((game) => {
                      const meta = VERIFICATION_STATUS_META[game.verificationStatus];
                      return (
                        <li
                          key={game.id}
                          className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                        >
                          <div className="flex min-w-0 items-center gap-4">
                            <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-[#EAF3FC]">
                              <GameImage
                                src={game.coverImage}
                                alt={game.coverAlt}
                                title={game.title}
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="truncate font-display text-base font-bold text-[#172E4D]">
                                  {game.title}
                                </h3>
                                <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${meta.className}`}>
                                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dotColor}`} />
                                  {meta.label}
                                </span>
                                {game.flagged && (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                    <Flag className="h-3 w-3" />
                                    Flagged
                                  </span>
                                )}
                                {game.recommendation && (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold text-[#334155]">
                                    Rec: {game.recommendation}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-[#4A5F7A]">
                                @{game.ownerUsername} · {game.genre} · {game.platform}
                                {game.version ? ` · v${game.version.replace(/^v/i, '')}` : ''}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#64748B]">
                                Submitted: {formatDate(game.submittedAt || game.createdAt)}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openGameReview(game)}
                            className="inline-flex min-h-[38px] w-fit shrink-0 items-center gap-1.5 rounded-lg bg-[#2878D0] px-4 text-xs font-bold text-white hover:bg-[#1E61AC] cursor-pointer"
                          >
                            <FileSearch className="h-3.5 w-3.5" />
                            <span>Open review</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* GAME REVIEW DETAIL VIEW */}
          {section === 'reviews' && activeGame && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveGameId(null);
                    setPendingAction(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2878D0] hover:text-[#F47B35] cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to Game Reviews</span>
                </button>

                <div className="inline-flex rounded-lg border border-[#DCE4EE] bg-[#F8FAFD] p-1">
                  <button
                    type="button"
                    onClick={() => setViewMode('inspect')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      viewMode === 'inspect' ? 'bg-white text-[#172E4D] shadow-xs' : 'text-[#64748B]'
                    }`}
                  >
                    <FileSearch className="h-3.5 w-3.5" />
                    <span>Review &amp; Checklist</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('preview')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      viewMode === 'preview' ? 'bg-white text-[#172E4D] shadow-xs' : 'text-[#64748B]'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>User Preview</span>
                  </button>
                </div>
              </div>

              {viewMode === 'preview' ? (
                <div className="overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white shadow-sm">
                  <div className="relative aspect-[16/7] w-full overflow-hidden bg-[#EAF3FC]">
                    <GameImage
                      src={activeGame.coverImage}
                      alt={activeGame.coverAlt}
                      title={activeGame.title}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#172E4D]/80 via-transparent to-transparent" />
                    <div className="absolute bottom-5 left-6 right-6 text-white">
                      <p className="text-xs font-medium text-white/90">
                        {activeGame.genre} · {activeGame.stage} · {activeGame.releaseWindow}
                      </p>
                      <h2 className="mt-1 font-display text-3xl font-bold">{activeGame.title}</h2>
                    </div>
                  </div>
                  <div className="space-y-5 p-6">
                    <p className="font-display text-lg font-semibold text-[#172E4D]">
                      {activeGame.tagline}
                    </p>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-[#38506D]">
                      {activeGame.description}
                    </p>
                    {activeGame.links.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {activeGame.links.map((l) => (
                          <span
                            key={l.id}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F47B35] px-4 py-2 text-xs font-bold text-white"
                          >
                            {l.label}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Left: Full Inspection */}
                  <div className="space-y-6 lg:col-span-7">
                    <div className="overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white">
                      <div className="aspect-[16/9] w-full overflow-hidden bg-[#EAF3FC]">
                        <GameImage
                          src={activeGame.coverImage}
                          alt={activeGame.coverAlt}
                          title={activeGame.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="space-y-4 p-5 sm:p-6">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h2 className="font-display text-2xl font-bold text-[#172E4D]">
                              {activeGame.title}
                            </h2>
                            <p className="text-sm text-[#4A5F7A]">
                              {activeGame.studio} · @{activeGame.ownerUsername}
                            </p>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold ${
                              VERIFICATION_STATUS_META[activeGame.verificationStatus].className
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                VERIFICATION_STATUS_META[activeGame.verificationStatus].dotColor
                              }`}
                            />
                            {VERIFICATION_STATUS_META[activeGame.verificationStatus].label}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-3 text-xs text-[#38506D]">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            {activeGame.platform === 'Mobile' ? (
                              <Smartphone className="h-3.5 w-3.5 text-[#2878D0]" />
                            ) : activeGame.platform === 'Cross-Platform' ? (
                              <Layers className="h-3.5 w-3.5 text-[#2878D0]" />
                            ) : (
                              <Monitor className="h-3.5 w-3.5 text-[#2878D0]" />
                            )}
                            {activeGame.platformDetail}
                          </span>
                          <span>Genre: <strong>{activeGame.genre}</strong></span>
                          <span>Stage: <strong>{activeGame.stage}</strong></span>
                          <span>Version: <strong>{activeGame.version || 'Unspecified'}</strong></span>
                        </div>

                        <div className="border-t border-[#EDF1F6] pt-4">
                          <p className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
                            Tagline &amp; Description
                          </p>
                          <p className="mt-1 font-semibold text-[#172E4D]">{activeGame.tagline}</p>
                          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#38506D]">
                            {activeGame.description}
                          </p>
                        </div>

                        {activeGame.screenshots.length > 0 && (
                          <div className="border-t border-[#EDF1F6] pt-4">
                            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#64748B]">
                              Screenshots ({activeGame.screenshots.length})
                            </p>
                            <div className="grid grid-cols-2 gap-2.5">
                              {activeGame.screenshots.map((shot, idx) => (
                                <button
                                  key={`${shot.slice(0, 20)}-${idx}`}
                                  type="button"
                                  onClick={() => setLightboxShot(shot)}
                                  className="overflow-hidden rounded-lg border border-[#DCE4EE] cursor-pointer"
                                >
                                  <GameImage
                                    src={shot}
                                    alt={`Screenshot ${idx + 1}`}
                                    className="aspect-[16/10] w-full object-cover"
                                  />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Download & Destination Inspection */}
                    <div className="space-y-4 rounded-2xl border border-[#DCE4EE] bg-white p-5 sm:p-6">
                      <h3 className="font-display text-base font-bold text-[#172E4D]">
                        Download destinations &amp; build info
                      </h3>
                      <p className="text-xs text-[#64748B]">
                        Links are inspected below without automatically downloading or executing any files.
                      </p>

                      {activeGame.links.length === 0 ? (
                        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                          No download or play links supplied.
                        </p>
                      ) : (
                        <ul className="divide-y divide-[#EDF1F6] rounded-xl border border-[#DCE4EE]">
                          {activeGame.links.map((link) => {
                            const safe = isSafeHttpUrl(link.url);
                            const hosted = isIndieHostedUrl(link.url);
                            return (
                              <li key={link.id} className="flex flex-col gap-1.5 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-xs font-bold text-[#172E4D]">{link.label}</p>
                                    {hosted && (
                                      <span className="rounded bg-[#EAF3FC] px-1.5 py-0.5 text-[10px] font-bold text-[#2878D0]">
                                        Hosted on Indie
                                      </span>
                                    )}
                                  </div>
                                  <p className="truncate font-mono text-[11px] text-[#2878D0]">
                                    {link.url}
                                  </p>
                                  <p className="text-[10px] text-[#64748B]">
                                    {hosted ? 'Stored in Indie Cloud Storage' : `Host: ${getLinkHost(link.url)}`}
                                  </p>
                                </div>
                                {safe && (
                                  <a
                                    href={link.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#CBD7E5] bg-[#F8FAFD] px-3 py-1.5 text-[11px] font-semibold text-[#172E4D] hover:border-[#2878D0]"
                                  >
                                    <span>Inspect link</span>
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      {activeGame.installInstructions && (
                        <div className="rounded-lg bg-[#F8FAFD] p-3.5">
                          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#172E4D]">
                            <Terminal className="h-3.5 w-3.5 text-[#2878D0]" />
                            Installation instructions
                          </p>
                          <p className="mt-1 whitespace-pre-line text-xs text-[#38506D]">
                            {activeGame.installInstructions}
                          </p>
                        </div>
                      )}

                      {activeGame.systemRequirements && (
                        <div className="rounded-lg bg-[#F8FAFD] p-3.5">
                          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#172E4D]">
                            <Cpu className="h-3.5 w-3.5 text-[#2878D0]" />
                            System requirements
                          </p>
                          <p className="mt-1 whitespace-pre-line text-xs text-[#38506D]">
                            {activeGame.systemRequirements}
                          </p>
                        </div>
                      )}

                      {activeGame.importantNotes && (
                        <div className="rounded-lg bg-[#FFF7ED] p-3.5">
                          <p className="text-xs font-bold text-[#9A3412]">Important notes</p>
                          <p className="mt-1 whitespace-pre-line text-xs text-[#9A3412]">
                            {activeGame.importantNotes}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Creator Information & History */}
                    <div className="space-y-4 rounded-2xl border border-[#DCE4EE] bg-white p-5 sm:p-6">
                      <h3 className="font-display text-base font-bold text-[#172E4D]">
                        Creator profile &amp; history
                      </h3>
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          avatarId={activeCreatorProfile?.avatarId}
                          photoUrl={activeCreatorProfile?.photoUrl}
                          name={activeCreatorProfile?.displayName || activeGame.ownerUsername}
                          size="md"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#172E4D]">
                            {activeCreatorProfile?.displayName || activeGame.studio}
                          </p>
                          <p className="text-xs text-[#2878D0]">
                            @{activeGame.ownerUsername} · {activeCreatorGames.length} total submissions
                          </p>
                        </div>
                      </div>
                      {activeCreatorProfile?.bio && (
                        <p className="text-xs text-[#4A5F7A]">{activeCreatorProfile.bio}</p>
                      )}

                      {activeGameHistory.length > 0 && (
                        <div className="border-t border-[#EDF1F6] pt-3">
                          <p className="mb-2 text-xs font-bold text-[#64748B]">
                            Prior review decisions ({activeGameHistory.length})
                          </p>
                          <ul className="space-y-2 text-xs">
                            {activeGameHistory.map((h) => (
                              <li key={h.id} className="rounded-lg bg-[#F8FAFD] px-3 py-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[#172E4D]">
                                    {h.adminName}: {VERIFICATION_STATUS_META[h.previousStatus].label} →{' '}
                                    {VERIFICATION_STATUS_META[h.newStatus].label}
                                  </span>
                                  <span className="font-mono text-[10px] text-[#64748B]">
                                    {formatDateTime(h.createdAt)}
                                  </span>
                                </div>
                                {h.notes && <p className="mt-1 text-[#4A5F7A]">{h.notes}</p>}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Verification Checklist & 4 Review Actions */}
                  <div className="space-y-5 lg:col-span-5">
                    <div className="sticky top-20 space-y-5 rounded-2xl border border-[#DCE4EE] bg-white p-5 sm:p-6">
                      <div>
                        <h3 className="font-display text-lg font-bold text-[#172E4D]">
                          Verification checklist
                        </h3>
                        <p className="mt-0.5 text-xs text-[#64748B]">
                          Mark each check below. Approval always requires your explicit action.
                        </p>
                      </div>

                      <ul className="space-y-2.5">
                        {VERIFICATION_CHECKLIST_ITEMS.map((item, idx) => {
                          const val = checklist[item.key];
                          return (
                            <li
                              key={item.key}
                              className="rounded-xl border border-[#EDF1F6] bg-[#F8FAFD] p-3"
                            >
                              <p className="text-xs font-medium text-[#172E4D]">
                                {idx + 1}. {item.label}
                              </p>
                              <div className="mt-2 flex gap-1.5">
                                {(
                                  [
                                    { id: 'passed', label: 'Passed', activeCls: 'bg-[#059669] text-white border-[#059669]' },
                                    { id: 'failed', label: 'Failed', activeCls: 'bg-rose-600 text-white border-rose-600' },
                                    { id: 'na', label: 'N/A', activeCls: 'bg-[#64748B] text-white border-[#64748B]' },
                                  ] as { id: ChecklistValue; label: string; activeCls: string }[]
                                ).map((opt) => (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => handleSetCheck(item.key, opt.id)}
                                    className={`min-h-[28px] rounded-md border px-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                                      val === opt.id
                                        ? opt.activeCls
                                        : 'border-[#DCE4EE] bg-white text-[#4A5F7A] hover:border-[#2878D0]'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            </li>
                          );
                        })}
                      </ul>

                      {/* Assistant Recommendation Banner for Moderators/Owners */}
                      {activeGame.recommendation && (
                        <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] p-3 text-xs">
                          <p className="font-bold text-[#172E4D]">
                            Assistant recommendation:{' '}
                            <span className="uppercase text-[#2878D0]">
                              {activeGame.recommendation}
                            </span>
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#64748B]">
                            By {activeGame.recommendedByName || 'Review Assistant'}
                          </p>
                        </div>
                      )}

                      {/* Flag Suspicious Submission (All active review roles) */}
                      <div className="rounded-xl border border-[#E6ECF3] bg-[#F8FAFD] p-3.5 space-y-2.5">
                        <label className="flex items-center justify-between gap-2 text-xs font-bold text-[#172E4D] cursor-pointer">
                          <span className="inline-flex items-center gap-1.5">
                            <Flag className={`h-3.5 w-3.5 ${flagged ? 'text-rose-600' : 'text-[#64748B]'}`} />
                            <span>Flag suspicious submission</span>
                          </span>
                          <input
                            type="checkbox"
                            checked={flagged}
                            onChange={(e) => setFlagged(e.target.checked)}
                            className="h-4 w-4 accent-rose-600 cursor-pointer"
                          />
                        </label>
                        {flagged && (
                          <input
                            type="text"
                            maxLength={500}
                            value={flagReason}
                            onChange={(e) => setFlagReason(e.target.value)}
                            placeholder="Explain why this submission is flagged..."
                            className="min-h-[36px] w-full rounded-lg border border-rose-200 bg-white px-3 text-xs text-[#172E4D] focus:border-rose-500 focus:outline-none"
                          />
                        )}
                      </div>

                      {/* Internal Review Notes (Visible only to admin team) */}
                      <div>
                        <label htmlFor="admin-internal-notes" className="block text-xs font-bold text-[#172E4D]">
                          Internal team notes (not sent to creator)
                        </label>
                        <textarea
                          id="admin-internal-notes"
                          rows={2}
                          maxLength={1500}
                          value={internalNotes}
                          onChange={(e) => setInternalNotes(e.target.value)}
                          placeholder="Leave private notes for moderators and owners..."
                          className="mt-1.5 w-full rounded-xl border border-[#CBD7E5] bg-[#F8FAFD] px-3 py-2 text-xs text-[#172E4D] focus:border-[#2878D0] focus:bg-white focus:outline-none"
                        />
                      </div>

                      {canDecideGames ? (
                        <>
                          <div>
                            <label htmlFor="admin-review-notes" className="block text-xs font-bold text-[#172E4D]">
                              Creator feedback (delivered by Blip · required for Reject / Request Changes)
                            </label>
                            <textarea
                              id="admin-review-notes"
                              rows={3}
                              maxLength={1500}
                              value={reviewNotes}
                              onChange={(e) => {
                                setReviewNotes(e.target.value);
                                if (reviewError) setReviewError('');
                              }}
                              placeholder="Share feedback, explain required changes, or note approval details..."
                              className="mt-1.5 w-full rounded-xl border border-[#CBD7E5] bg-white px-3 py-2 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                            />
                          </div>

                          {activeGame.ownerId === currentUid && !isBootstrappedOwner && (
                            <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                              You cannot approve, reject, or request changes on your own submission. Another moderator or owner must review it.
                            </p>
                          )}

                          {reviewError && (
                            <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                              {reviewError}
                            </p>
                          )}

                          {pendingAction ? (
                            <div className="space-y-3 rounded-xl border-2 border-[#2878D0] bg-[#EAF3FC] p-4">
                              <div className="flex items-center gap-2.5">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#172E4D]">
                                  <img
                                    src={MASCOT_ASSET_PATH}
                                    alt="Blip"
                                    className="h-8 w-8 object-contain"
                                  />
                                </div>
                                <div>
                                  <p className="text-xs font-bold text-[#172E4D]">
                                    {actionConfirmLabels[pendingAction].title}
                                  </p>
                                  <p className="text-[11px] text-[#4A5F7A]">
                                    Blip will send @{activeGame.ownerUsername} this message automatically:
                                  </p>
                                </div>
                              </div>
                              <div className="max-h-36 overflow-y-auto rounded-lg border border-[#CBD7E5] bg-white p-2.5 text-[11px] text-[#334155]">
                                <p className="font-bold text-[#172E4D]">
                                  {
                                    buildBlipNotification({
                                      game: activeGame,
                                      action: pendingAction,
                                      feedback: reviewNotes,
                                    }).title
                                  }
                                </p>
                                <p className="mt-1 whitespace-pre-line">
                                  {
                                    buildBlipNotification({
                                      game: activeGame,
                                      action: pendingAction,
                                      feedback: reviewNotes,
                                    }).message
                                  }
                                </p>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={submittingAction}
                                  onClick={() => void executeAction()}
                                  className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold cursor-pointer disabled:opacity-60 ${actionConfirmLabels[pendingAction].cls}`}
                                >
                                  {submittingAction && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                  <span>{actionConfirmLabels[pendingAction].btn}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={submittingAction}
                                  onClick={() => setPendingAction(null)}
                                  className="min-h-[38px] rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs font-semibold text-[#4A5F7A] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <button
                                type="button"
                                disabled={activeGame.ownerId === currentUid && !isBootstrappedOwner}
                                onClick={() => requestAction('approved')}
                                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-4 text-xs font-bold text-white hover:bg-[#047857] disabled:opacity-45 cursor-pointer"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                                <span>Approve Game</span>
                              </button>

                              <button
                                type="button"
                                disabled={activeGame.ownerId === currentUid && !isBootstrappedOwner}
                                onClick={() => requestAction('under_review')}
                                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#2878D0] px-4 text-xs font-bold text-white hover:bg-[#1E61AC] disabled:opacity-45 cursor-pointer"
                              >
                                <Clock className="h-4 w-4" />
                                <span>Mark Under Review</span>
                              </button>

                              <button
                                type="button"
                                disabled={activeGame.ownerId === currentUid && !isBootstrappedOwner}
                                onClick={() => requestAction('changes_requested')}
                                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#CA8A04] px-4 text-xs font-bold text-white hover:bg-[#A16207] disabled:opacity-45 cursor-pointer"
                              >
                                <AlertTriangle className="h-4 w-4" />
                                <span>Request Changes</span>
                              </button>

                              <button
                                type="button"
                                disabled={activeGame.ownerId === currentUid && !isBootstrappedOwner}
                                onClick={() => requestAction('rejected')}
                                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-45 cursor-pointer"
                              >
                                <XCircle className="h-4 w-4" />
                                <span>Reject Game</span>
                              </button>
                            </div>
                          )}
                        </>
                      ) : (
                        /* Review Assistant Controls (cannot approve/reject independently) */
                        <div className="space-y-3 rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] p-4">
                          <p className="text-xs font-bold text-[#172E4D]">
                            Review Assistant Recommendation
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            Assistants cannot independently approve or reject games. Your checklist, flags, notes, and recommendation are sent to Moderators and Owners.
                          </p>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(
                              [
                                { id: 'approve', label: 'Approve', icon: ThumbsUp, cls: 'bg-[#059669] text-white border-[#059669]' },
                                { id: 'changes', label: 'Changes', icon: AlertTriangle, cls: 'bg-[#CA8A04] text-white border-[#CA8A04]' },
                                { id: 'reject', label: 'Reject', icon: ThumbsDown, cls: 'bg-rose-600 text-white border-rose-600' },
                              ] as { id: ReviewRecommendation; label: string; icon: typeof ThumbsUp; cls: string }[]
                            ).map((opt) => {
                              const Icon = opt.icon;
                              const active = recommendation === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setRecommendation(active ? '' : opt.id)}
                                  className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg border px-2 text-xs font-bold cursor-pointer ${
                                    active ? opt.cls : 'border-[#CBD7E5] bg-white text-[#425A78]'
                                  }`}
                                >
                                  <Icon className="h-3.5 w-3.5" />
                                  <span>{opt.label}</span>
                                </button>
                              );
                            })}
                          </div>

                          {reviewError && (
                            <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                              {reviewError}
                            </p>
                          )}

                          <button
                            type="button"
                            disabled={savingAssistantNotes || activeGame.ownerId === currentUid}
                            onClick={() => void handleSaveAssistantReview()}
                            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#2878D0] px-4 text-xs font-bold text-white hover:bg-[#1E61AC] disabled:opacity-50 cursor-pointer"
                          >
                            {savingAssistantNotes && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            <span>Save checklist &amp; recommendation</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* REVIEW HISTORY */}
          {section === 'history' && (
            <div className="overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white">
              <div className="border-b border-[#E6ECF3] bg-[#F8FAFD] px-5 py-4">
                <h2 className="font-display text-base font-bold text-[#172E4D]">
                  Immutable review decision log ({history.length})
                </h2>
              </div>
              {history.length === 0 ? (
                <p className="px-5 py-12 text-center text-sm text-[#64748B]">
                  No administrative review decisions have been recorded yet.
                </p>
              ) : (
                <ul className="divide-y divide-[#E6ECF3]">
                  {history.map((entry) => {
                    const prevMeta = VERIFICATION_STATUS_META[entry.previousStatus];
                    const nextMeta = VERIFICATION_STATUS_META[entry.newStatus];
                    return (
                      <li key={entry.id} className="space-y-1 px-5 py-4 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-sm font-bold text-[#172E4D]">
                              {entry.gameTitle}
                            </span>
                            <span className={`rounded border px-1.5 py-0.5 font-semibold ${prevMeta.className}`}>
                              {prevMeta.label}
                            </span>
                            <span className="text-[#94A3B8]">→</span>
                            <span className={`rounded border px-1.5 py-0.5 font-semibold ${nextMeta.className}`}>
                              {nextMeta.label}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-[#64748B]">
                            {formatDateTime(entry.createdAt)}
                          </span>
                        </div>
                        <p className="text-[#4A5F7A]">
                          Reviewed by <strong className="text-[#172E4D]">{entry.adminName}</strong>
                        </p>
                        {entry.notes && (
                          <p className="mt-1 rounded-lg bg-[#F8FAFD] px-3 py-2 text-[#38506D]">
                            {entry.notes}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* SAFETY & CHAT MODERATION */}
          {section === 'moderation' && (
            <AdminModerationPanel
              currentUid={currentUid}
              adminName={adminName}
              effectiveRole={effectiveRole}
              canDecide={canDecideGames}
              activity={activity}
              onActivityRefresh={() => {
                void fetchAdminActivity(canManageAdmins, 150).then(setActivity).catch(() => {});
              }}
              onToast={onToast}
            />
          )}

          {/* ACTIVITY LOG */}
          {section === 'activity' && (
            <AdminActivityPanel entries={activity} isOwner={canManageAdmins} />
          )}

          {/* ADMIN MANAGEMENT (OWNER ONLY) */}
          {section === 'admins' && canManageAdmins && (
            <AdminManagementPanel
              currentUid={currentUid}
              isBootstrappedOwner={isBootstrappedOwner}
              admins={admins}
              invites={invites}
              allUsers={allUsers}
              activity={activity}
              busyKey={adminBusyKey}
              onCreateInvite={handleCreateInvite}
              onRevokeInvite={handleRevokeInvite}
              onChangeRole={handleChangeAdminRole}
              onToggleSuspend={handleToggleSuspendAdmin}
              onRemoveAdmin={handleRemoveAdmin}
              onDirectGrant={handleDirectGrantAdmin}
              onToast={onToast}
            />
          )}
        </>
      )}

      {/* Screenshot Lightbox */}
      <AnimatePresence>
        {lightboxShot && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxShot(null)}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#172E4D]/90 p-4"
          >
            <button
              type="button"
              onClick={() => setLightboxShot(null)}
              aria-label="Close screenshot viewer"
              className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white text-[#172E4D] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={lightboxShot}
              alt="Review screenshot"
              referrerPolicy="no-referrer"
              className="max-h-[86svh] max-w-full rounded-xl object-contain shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
