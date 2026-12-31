import { useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Loader2,
  Mail,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  ADMIN_ROLE_META,
  type AdminActivityEntry,
  type AdminInvite,
  type AdminRecord,
  type AdminRole,
  type UserProfile,
} from '../types';
import { UserAvatar } from './UserAvatar';

interface AdminManagementPanelProps {
  currentUid: string;
  isBootstrappedOwner: boolean;
  admins: AdminRecord[];
  invites: AdminInvite[];
  allUsers: UserProfile[];
  activity: AdminActivityEntry[];
  busyKey: string | null;
  onCreateInvite: (params: {
    email: string;
    label: string;
    role: AdminRole;
    expiresInDays: number;
  }) => Promise<AdminInvite | null>;
  onRevokeInvite: (invite: AdminInvite) => Promise<void>;
  onChangeRole: (admin: AdminRecord, nextRole: AdminRole) => Promise<void>;
  onToggleSuspend: (admin: AdminRecord) => Promise<void>;
  onRemoveAdmin: (admin: AdminRecord) => Promise<void>;
  onDirectGrant: (user: UserProfile, role: AdminRole) => Promise<void>;
  onToast: (msg: string) => void;
}

function formatDateTime(iso: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function buildInviteUrl(invite: AdminInvite): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/admin?invite=${encodeURIComponent(invite.id)}&token=${encodeURIComponent(invite.token)}`;
}

export function AdminManagementPanel({
  currentUid,
  isBootstrappedOwner,
  admins,
  invites,
  allUsers,
  activity,
  busyKey,
  onCreateInvite,
  onRevokeInvite,
  onChangeRole,
  onToggleSuspend,
  onRemoveAdmin,
  onDirectGrant,
  onToast,
}: AdminManagementPanelProps) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteLabel, setInviteLabel] = useState('');
  const [inviteRole, setInviteRole] = useState<AdminRole>('moderator');
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [inviteError, setInviteError] = useState('');
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [freshInvite, setFreshInvite] = useState<AdminInvite | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [expandedAdminUid, setExpandedAdminUid] = useState<string | null>(null);
  const [grantRoles, setGrantRoles] = useState<Record<string, AdminRole>>({});
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);

  const assignableRoles: AdminRole[] = isBootstrappedOwner
    ? ['moderator', 'assistant', 'owner']
    : ['moderator', 'assistant'];

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onToast('Invite link copied to clipboard');
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2200);
    } catch {
      onToast('Could not copy automatically. Please copy the link manually.');
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError('');
    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setInviteError('Please enter a valid email address.');
      return;
    }
    setCreatingInvite(true);
    try {
      const created = await onCreateInvite({
        email: cleanEmail,
        label: inviteLabel.trim(),
        role: inviteRole,
        expiresInDays,
      });
      if (created) {
        setFreshInvite(created);
        setInviteEmail('');
        setInviteLabel('');
      }
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Could not create invitation.');
    } finally {
      setCreatingInvite(false);
    }
  };

  const activityByActor = useMemo(() => {
    const map = new Map<string, AdminActivityEntry[]>();
    for (const entry of activity) {
      const list = map.get(entry.actorId) ?? [];
      list.push(entry);
      map.set(entry.actorId, list);
    }
    return map;
  }, [activity]);

  const nowMs = Date.now();
  const pendingInvites = invites.filter(
    (inv) => inv.status === 'pending' && new Date(inv.expiresAt).getTime() > nowMs
  );

  return (
    <div className="space-y-6">
      {/* Role Permissions Reference */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {(['owner', 'moderator', 'assistant'] as AdminRole[]).map((r) => {
          const meta = ADMIN_ROLE_META[r];
          return (
            <div key={r} className="rounded-2xl border border-[#DCE4EE] bg-white p-4">
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
              <p className="mt-2 text-xs leading-relaxed text-[#4A5F7A]">{meta.description}</p>
              <ul className="mt-2.5 space-y-1 text-[11px] text-[#334155]">
                {meta.permissions.map((perm) => (
                  <li key={perm} className="flex items-start gap-1.5">
                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-[#10B981]" />
                    <span>{perm}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Invite New Administrator */}
      <div className="rounded-2xl border border-[#DCE4EE] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#172E4D]">
              Invite an administrator
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Invited admins must verify their email, sign in with that exact address, and accept the expiring invitation before receiving access.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md bg-[#FFF4EC] px-2.5 py-1 text-[11px] font-bold text-[#C95C1E]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Owner only</span>
          </span>
        </div>

        <form onSubmit={(e) => void handleInviteSubmit(e)} noValidate className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label htmlFor="invite-email" className="block text-xs font-bold text-[#172E4D]">
              Email address
            </label>
            <input
              id="invite-email"
              type="email"
              value={inviteEmail}
              onChange={(e) => {
                setInviteEmail(e.target.value);
                if (inviteError) setInviteError('');
              }}
              placeholder="teammate@gmail.com"
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="invite-label" className="block text-xs font-bold text-[#172E4D]">
              Name / label (optional)
            </label>
            <input
              id="invite-label"
              type="text"
              maxLength={60}
              value={inviteLabel}
              onChange={(e) => setInviteLabel(e.target.value)}
              placeholder="Lead Moderator"
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="invite-role" className="block text-xs font-bold text-[#172E4D]">
              Role
            </label>
            <select
              id="invite-role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as AdminRole)}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD7E5] bg-white px-2.5 text-xs font-semibold text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
            >
              {assignableRoles.map((r) => (
                <option key={r} value={r}>
                  {ADMIN_ROLE_META[r].label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-1">
            <label htmlFor="invite-days" className="block text-xs font-bold text-[#172E4D]">
              Expires
            </label>
            <select
              id="invite-days"
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(Number(e.target.value))}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD7E5] bg-white px-2 text-xs font-semibold text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
            >
              <option value={3}>3d</option>
              <option value={7}>7d</option>
              <option value={14}>14d</option>
              <option value={30}>30d</option>
            </select>
          </div>

          <div className="flex items-end md:col-span-2">
            <button
              type="submit"
              disabled={creatingInvite}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border-b-2 border-[#C95C1E] bg-[#F47B35] px-4 text-xs font-bold text-white hover:bg-[#E06823] disabled:opacity-60 cursor-pointer"
            >
              {creatingInvite ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
              <span>Create invite</span>
            </button>
          </div>
        </form>

        {inviteError && (
          <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {inviteError}
          </p>
        )}

        {freshInvite && (
          <div className="mt-4 rounded-xl border border-[#93C5FD] bg-[#EAF3FC] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#172E4D]">
                Invitation created for <span className="text-[#1D5EA6]">{freshInvite.email}</span> ({ADMIN_ROLE_META[freshInvite.role].label})
              </p>
              <span className="text-[11px] font-medium text-[#4A5F7A]">
                Expires {formatDateTime(freshInvite.expiresAt)}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#4A5F7A]">
              Share this secure invite link with them directly (no automated email server is configured).
            </p>
            <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                readOnly
                value={buildInviteUrl(freshInvite)}
                aria-label="Admin invite URL"
                className="min-h-[38px] flex-1 rounded-lg border border-[#CBD7E5] bg-white px-3 font-mono text-[11px] text-[#172E4D]"
              />
              <button
                type="button"
                onClick={() => void handleCopy(buildInviteUrl(freshInvite), freshInvite.id)}
                className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#2878D0] px-3.5 text-xs font-bold text-white hover:bg-[#1E61AC] cursor-pointer"
              >
                {copiedId === freshInvite.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId === freshInvite.id ? 'Copied' : 'Copy link'}</span>
              </button>
              <a
                href={`mailto:${encodeURIComponent(freshInvite.email)}?subject=${encodeURIComponent('Invitation to join Indie Admin')}&body=${encodeURIComponent(`Hi ${freshInvite.label},\n\nYou've been invited to join Indie as a ${ADMIN_ROLE_META[freshInvite.role].label}.\n\nOpen this link and sign in with ${freshInvite.email} to accept:\n${buildInviteUrl(freshInvite)}\n\nThis invitation expires on ${formatDateTime(freshInvite.expiresAt)}.`)}`}
                className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#CBD7E5] bg-white px-3.5 text-xs font-bold text-[#172E4D] hover:border-[#2878D0]"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Open email</span>
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Invitations List */}
      <div className="rounded-2xl border border-[#DCE4EE] bg-white p-5 sm:p-6">
        <h2 className="font-display text-base font-bold text-[#172E4D]">
          Administrator invitations ({pendingInvites.length} pending · {invites.length} total)
        </h2>

        {invites.length === 0 ? (
          <p className="mt-3 rounded-xl bg-[#F8FAFD] px-4 py-6 text-center text-xs text-[#64748B]">
            No invitations have been sent yet.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[#EDF1F6] rounded-xl border border-[#DCE4EE]">
            {invites.map((inv) => {
              const expired =
                inv.status === 'pending' && new Date(inv.expiresAt).getTime() <= nowMs;
              const statusLabel = expired
                ? 'Expired'
                : inv.status === 'accepted'
                ? 'Accepted'
                : inv.status === 'revoked'
                ? 'Revoked'
                : 'Pending';
              const statusCls = expired
                ? 'bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1]'
                : inv.status === 'accepted'
                ? 'bg-[#ECFDF5] text-[#047857] border-[#6EE7B7]'
                : inv.status === 'revoked'
                ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FCA5A5]'
                : 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]';
              const roleMeta = ADMIN_ROLE_META[inv.role];
              const url = buildInviteUrl(inv);
              return (
                <li
                  key={inv.id}
                  className="flex flex-col gap-3 px-4 py-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-bold text-[#172E4D]">{inv.email}</p>
                      <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold ${roleMeta.badgeClass}`}>
                        {roleMeta.short}
                      </span>
                      <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold ${statusCls}`}>
                        {statusLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      {inv.label ? `${inv.label} · ` : ''}
                      Invited by {inv.invitedByName} ·{' '}
                      {inv.status === 'pending' && !expired ? (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="inline h-3 w-3" />
                          Expires {formatDateTime(inv.expiresAt)}
                        </span>
                      ) : (
                        `Updated ${formatDateTime(inv.updatedAt)}`
                      )}
                    </p>
                  </div>

                  {inv.status === 'pending' && !expired && (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy(url, inv.id)}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#CBD7E5] bg-white px-2.5 text-[11px] font-semibold text-[#172E4D] hover:border-[#2878D0] cursor-pointer"
                      >
                        {copiedId === inv.id ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedId === inv.id ? 'Copied' : 'Copy link'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === inv.id}
                        onClick={() => void onRevokeInvite(inv)}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                      >
                        <span>Revoke</span>
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Active & Suspended Administrators */}
      <div className="rounded-2xl border border-[#DCE4EE] bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-[#2878D0]" />
          <h2 className="font-display text-base font-bold text-[#172E4D]">
            Active &amp; suspended administrators ({admins.length + 1})
          </h2>
        </div>

        <ul className="mt-4 divide-y divide-[#EDF1F6] rounded-xl border border-[#DCE4EE]">
          <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-xs">
            <div>
              <p className="font-bold text-[#172E4D]">Platform Owners (Protected)</p>
              <p className="text-[11px] text-[#64748B]">
                Root verified owner accounts cannot be suspended, demoted, or removed.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-md border border-[#FDBA74] bg-[#FFF4EC] px-2.5 py-0.5 text-[11px] font-bold text-[#C95C1E]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Owner / Super Admin</span>
            </span>
          </li>

          {admins.map((admin) => {
            const roleMeta = ADMIN_ROLE_META[admin.role];
            const isSelf = admin.uid === currentUid;
            const isProtectedOwner = admin.role === 'owner' && !isBootstrappedOwner;
            const canModify = !isSelf && !isProtectedOwner;
            const adminLogs = activityByActor.get(admin.uid) ?? [];
            const expanded = expandedAdminUid === admin.uid;

            return (
              <li key={admin.uid} className="px-4 py-3.5 text-xs">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-bold text-[#172E4D]">{admin.label}</p>
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${roleMeta.badgeClass}`}>
                        {roleMeta.label}
                      </span>
                      {admin.status === 'suspended' ? (
                        <span className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                          Suspended
                        </span>
                      ) : (
                        <span className="rounded border border-[#6EE7B7] bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] font-bold text-[#047857]">
                          Active
                        </span>
                      )}
                      {isSelf && (
                        <span className="rounded bg-[#EAF3FC] px-1.5 py-0.5 text-[10px] font-bold text-[#2878D0]">
                          You
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#64748B]">
                      {admin.email ? `${admin.email} · ` : ''}
                      <span className="font-mono text-[10px]">{admin.uid}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedAdminUid(expanded ? null : admin.uid)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#DCE4EE] bg-[#F8FAFD] px-2.5 text-[11px] font-semibold text-[#425A78] hover:border-[#2878D0] cursor-pointer"
                    >
                      <Activity className="h-3.5 w-3.5" />
                      <span>Activity ({adminLogs.length})</span>
                      {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>

                    {canModify && (
                      <>
                        <select
                          aria-label={`Change role for ${admin.label}`}
                          value={admin.role}
                          disabled={busyKey === admin.uid}
                          onChange={(e) => void onChangeRole(admin, e.target.value as AdminRole)}
                          className="min-h-[32px] rounded-lg border border-[#CBD7E5] bg-white px-2 text-[11px] font-semibold text-[#172E4D] focus:border-[#2878D0] focus:outline-none disabled:opacity-50"
                        >
                          {assignableRoles.map((r) => (
                            <option key={r} value={r}>
                              {ADMIN_ROLE_META[r].short}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          disabled={busyKey === admin.uid}
                          onClick={() => void onToggleSuspend(admin)}
                          className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50 ${
                            admin.status === 'suspended'
                              ? 'border-[#6EE7B7] bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]'
                              : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                          }`}
                        >
                          {admin.status === 'suspended' ? (
                            <>
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Restore</span>
                            </>
                          ) : (
                            <>
                              <Ban className="h-3.5 w-3.5" />
                              <span>Suspend</span>
                            </>
                          )}
                        </button>

                        {confirmRemoveUid === admin.uid ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busyKey === admin.uid}
                              onClick={() => {
                                setConfirmRemoveUid(null);
                                void onRemoveAdmin(admin);
                              }}
                              className="min-h-[32px] rounded-lg bg-rose-600 px-2.5 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer disabled:opacity-50"
                            >
                              Confirm remove
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveUid(null)}
                              className="min-h-[32px] rounded-lg border border-[#CBD7E5] bg-white px-2 text-[11px] font-semibold text-[#4A5F7A] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busyKey === admin.uid}
                            onClick={() => setConfirmRemoveUid(admin.uid)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {expanded && (
                  <div className="mt-3 rounded-xl border border-[#E6ECF3] bg-[#F8FAFD] p-3">
                    <p className="mb-2 text-[11px] font-bold text-[#172E4D]">
                      Recent actions by {admin.label}
                    </p>
                    {adminLogs.length === 0 ? (
                      <p className="text-[11px] text-[#64748B]">No recorded actions yet.</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {adminLogs.slice(0, 8).map((log) => (
                          <li key={log.id} className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="text-[#334155]">
                              <strong>{log.action.replace(/_/g, ' ')}</strong> · {log.targetLabel}
                              {log.details ? ` — ${log.details}` : ''}
                            </span>
                            <span className="font-mono text-[10px] text-[#64748B]">
                              {formatDateTime(log.createdAt)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Direct Grant to Existing Registered Members */}
      <div className="rounded-2xl border border-[#DCE4EE] bg-white p-5 sm:p-6">
        <h2 className="font-display text-base font-bold text-[#172E4D]">
          Registered members ({allUsers.length})
        </h2>
        <p className="mt-1 text-xs text-[#64748B]">
          Directly assign an administrator role to an existing verified member account.
        </p>
        <ul className="mt-4 divide-y divide-[#EDF1F6] rounded-xl border border-[#DCE4EE]">
          {allUsers.map((member) => {
            const uid = member.uid ?? '';
            const existingAdmin = admins.find((a) => a.uid === uid);
            const isSelf = uid === currentUid;
            const chosenRole = grantRoles[uid] ?? 'moderator';

            return (
              <li
                key={uid || member.username}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar
                    avatarId={member.avatarId}
                    photoUrl={member.photoUrl}
                    name={member.displayName || member.username}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#172E4D]">
                      {member.displayName || member.username} (@{member.username})
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {member.roles.join(' · ')}
                    </p>
                  </div>
                </div>

                {isSelf ? (
                  <span className="rounded-md bg-[#FFF4EC] px-2 py-1 text-[11px] font-bold text-[#C95C1E]">
                    You (Owner)
                  </span>
                ) : existingAdmin ? (
                  <span className={`rounded-md border px-2 py-1 text-[11px] font-bold ${ADMIN_ROLE_META[existingAdmin.role].badgeClass}`}>
                    {ADMIN_ROLE_META[existingAdmin.role].short}
                    {existingAdmin.status === 'suspended' ? ' · Suspended' : ''}
                  </span>
                ) : (
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Select role for @${member.username}`}
                      value={chosenRole}
                      onChange={(e) =>
                        setGrantRoles((prev) => ({ ...prev, [uid]: e.target.value as AdminRole }))
                      }
                      className="min-h-[32px] rounded-lg border border-[#CBD7E5] bg-white px-2 text-[11px] font-semibold text-[#172E4D]"
                    >
                      {assignableRoles.map((r) => (
                        <option key={r} value={r}>
                          {ADMIN_ROLE_META[r].short}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!uid || busyKey === uid}
                      onClick={() => void onDirectGrant(member, chosenRole)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#2878D0] px-3 text-[11px] font-bold text-white hover:bg-[#1E61AC] cursor-pointer disabled:opacity-50"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Grant</span>
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
