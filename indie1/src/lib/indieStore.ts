import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_REDIRECT_EMAIL,
  PLATFORM_OWNER_EMAILS,
  type AccountRole,
  type AdminActivityAction,
  type AdminActivityEntry,
  type AdminInvite,
  type AdminInviteStatus,
  type AdminRecord,
  type AdminRole,
  type AdminStatus,
  type ChecklistValue,
  type GameComment,
  type GameLink,
  type GameplayClip,
  type GameStage,
  type IndieGame,
  type NotificationActionTarget,
  type NotificationType,
  type PlatformType,
  type PrimaryDevice,
  type ReviewActionType,
  type ReviewChecklist,
  type ReviewHistoryEntry,
  type ReviewRecommendation,
  type UserNotification,
  type UserProfile,
  type VerificationStatus,
} from '../types';
import { isSafeHttpUrl, isSafeImageSrc } from '../data/games';
import { db, handleFirestoreError, OperationType } from './firebase';
import { makeDocId, slugifyStudioId } from './imageUtils';
import { deleteStoredFileByUrl } from './storage';

const VALID_STATUSES: VerificationStatus[] = [
  'draft',
  'pending',
  'under_review',
  'changes_requested',
  'approved',
  'rejected',
];

const VALID_CHECKLIST_KEYS = [
  'info_complete',
  'media_appropriate',
  'description_clear',
  'links_accessible',
  'install_clear',
  'platforms_accurate',
  'safe_links',
  'guidelines_ok',
  'required_fields',
] as const;

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value) {
    return value;
  }
  return new Date().toISOString();
}

function normalizeRoles(raw: unknown): AccountRole[] {
  if (!Array.isArray(raw)) return ['player'];
  const out: AccountRole[] = [];
  for (const r of raw) {
    if (r === 'player' && !out.includes('player')) out.push('player');
    if ((r === 'developer' || r === 'creator') && !out.includes('developer')) {
      out.push('developer');
    }
  }
  return out.length ? out : ['player'];
}

function sanitizeChecklist(raw: unknown): ReviewChecklist {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: ReviewChecklist = {};
  for (const key of VALID_CHECKLIST_KEYS) {
    const val = obj[key];
    if (val === 'passed' || val === 'failed' || val === 'na') {
      out[key] = val as ChecklistValue;
    }
  }
  return out;
}

function mapUserDoc(uid: string, d: Record<string, unknown>): UserProfile {
  return {
    uid: String(d.uid ?? uid),
    username: String(d.username ?? ''),
    displayName: String(d.displayName ?? d.username ?? ''),
    bio: String(d.bio ?? ''),
    avatarId: String(d.avatarId ?? 'indie-orange'),
    photoUrl: typeof d.photoUrl === 'string' && isSafeImageSrc(d.photoUrl) ? d.photoUrl : '',
    primaryDevice: (['PC', 'Mobile', 'Both'].includes(String(d.primaryDevice))
      ? String(d.primaryDevice)
      : 'Both') as PrimaryDevice,
    interests: Array.isArray(d.interests) ? d.interests.map(String).slice(0, 12) : [],
    roles: normalizeRoles(d.roles),
    mascotWelcomeSeen: typeof d.mascotWelcomeSeen === 'boolean' ? d.mascotWelcomeSeen : false,
    dmNotificationsEnabled:
      typeof d.dmNotificationsEnabled === 'boolean' ? d.dmNotificationsEnabled : true,
    accountStatus: (['active', 'restricted', 'suspended'].includes(String(d.accountStatus))
      ? String(d.accountStatus)
      : 'active') as 'active' | 'restricted' | 'suspended',
    messagingRestrictedUntil: d.messagingRestrictedUntil
      ? toIsoString(d.messagingRestrictedUntil)
      : '',
    warningCount: typeof d.warningCount === 'number' ? d.warningCount : 0,
    moderationNotes: typeof d.moderationNotes === 'string' ? d.moderationNotes : '',
    completedAt: String(d.completedAt ?? new Date().toISOString()),
  };
}

// ---- Profiles ----
export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return mapUserDoc(uid, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  uid: string,
  profile: UserProfile,
  existsAlready: boolean
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const cleanUsername = profile.username
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 20);
  const cleanRoles = normalizeRoles(profile.roles).slice(0, 2);
  const cleanInterests = profile.interests
    .map((i) => String(i).trim())
    .filter(Boolean)
    .slice(0, 12);
  const safeInterests = cleanInterests.length ? cleanInterests : ['Action Platformer'];
  const cleanDisplayName = (profile.displayName.trim() || cleanUsername).slice(0, 40);
  const cleanBio = profile.bio.trim().slice(0, 200);
  const cleanPhotoUrl =
    profile.photoUrl && isSafeImageSrc(profile.photoUrl) && profile.photoUrl.length <= 160000
      ? profile.photoUrl
      : '';
  const mascotWelcomeSeen = Boolean(profile.mascotWelcomeSeen);
  const completedAt = (profile.completedAt || new Date().toISOString()).slice(0, 64);

  try {
    const ref = doc(db, 'users', uid);
    if (existsAlready) {
      await updateDoc(ref, {
        username: cleanUsername,
        displayName: cleanDisplayName,
        bio: cleanBio,
        avatarId: String(profile.avatarId || 'indie-orange').slice(0, 40),
        photoUrl: cleanPhotoUrl,
        primaryDevice: profile.primaryDevice,
        interests: safeInterests,
        roles: cleanRoles,
        mascotWelcomeSeen,
        completedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        username: cleanUsername,
        displayName: cleanDisplayName,
        bio: cleanBio,
        avatarId: String(profile.avatarId || 'indie-orange').slice(0, 40),
        photoUrl: cleanPhotoUrl,
        primaryDevice: profile.primaryDevice,
        interests: safeInterests,
        roles: cleanRoles,
        mascotWelcomeSeen,
        completedAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      uid,
      username: cleanUsername,
      displayName: cleanDisplayName,
      bio: cleanBio,
      avatarId: profile.avatarId || 'indie-orange',
      photoUrl: cleanPhotoUrl,
      primaryDevice: profile.primaryDevice,
      interests: safeInterests,
      roles: cleanRoles,
      mascotWelcomeSeen,
      completedAt,
    };
  } catch (error) {
    handleFirestoreError(
      error,
      existsAlready ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function markMascotWelcomeSeen(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      mascotWelcomeSeen: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Admin Authorization & Management ----
export interface AdminAuthState {
  isAdmin: boolean;
  isOwner: boolean;
  isBootstrappedOwner: boolean;
  role: AdminRole | 'none';
  status: AdminStatus | 'none';
  suspended: boolean;
}

export function isOwnerEmail(email: string | null | undefined, emailVerified: boolean): boolean {
  return Boolean(
    emailVerified && email && PLATFORM_OWNER_EMAILS.includes(email.toLowerCase())
  );
}

export function shouldRedirectToAdmin(
  email: string | null | undefined,
  emailVerified: boolean
): boolean {
  return Boolean(emailVerified && email && email.toLowerCase() === ADMIN_REDIRECT_EMAIL);
}

function normalizeAdminRole(raw: unknown): AdminRole {
  if (raw === 'owner' || raw === 'moderator' || raw === 'assistant') return raw;
  return 'moderator';
}

function normalizeAdminStatus(raw: unknown): AdminStatus {
  return raw === 'suspended' ? 'suspended' : 'active';
}

function generateSecureToken(byteLength = 24): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function checkAdminStatus(
  uid: string,
  email: string | null | undefined,
  emailVerified: boolean
): Promise<AdminAuthState> {
  const bootstrapped = isOwnerEmail(email, emailVerified);
  if (bootstrapped) {
    return {
      isAdmin: true,
      isOwner: true,
      isBootstrappedOwner: true,
      role: 'owner',
      status: 'active',
      suspended: false,
    };
  }
  if (!emailVerified) {
    return {
      isAdmin: false,
      isOwner: false,
      isBootstrappedOwner: false,
      role: 'none',
      status: 'none',
      suspended: false,
    };
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    if (!snap.exists()) {
      return {
        isAdmin: false,
        isOwner: false,
        isBootstrappedOwner: false,
        role: 'none',
        status: 'none',
        suspended: false,
      };
    }
    const data = snap.data();
    const role = normalizeAdminRole(data.role);
    const status = normalizeAdminStatus(data.status);
    const active = status === 'active';
    return {
      isAdmin: active,
      isOwner: active && role === 'owner',
      isBootstrappedOwner: false,
      role: active ? role : 'none',
      status,
      suspended: status === 'suspended',
    };
  } catch {
    return {
      isAdmin: false,
      isOwner: false,
      isBootstrappedOwner: false,
      role: 'none',
      status: 'none',
      suspended: false,
    };
  }
}

function mapAdminDoc(id: string, data: Record<string, unknown>): AdminRecord {
  return {
    uid: String(data.uid ?? id),
    label: String(data.label ?? 'Admin'),
    email: typeof data.email === 'string' ? data.email : '',
    role: normalizeAdminRole(data.role),
    status: normalizeAdminStatus(data.status),
    inviteId: typeof data.inviteId === 'string' ? data.inviteId : '',
    addedBy: String(data.addedBy ?? ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
  };
}

export async function fetchAdmins(): Promise<AdminRecord[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapAdminDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllUsersForAdmin(maxCount = 200): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapUserDoc(d.id, d.data()))
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function makeActivityPayload(params: {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: AdminRole | 'invitee';
  action: AdminActivityAction;
  targetType: 'admin' | 'invite' | 'game';
  targetId: string;
  targetLabel: string;
  details: string;
}) {
  return {
    id: params.id,
    actorId: params.actorId,
    actorName: (params.actorName.trim() || 'Admin').slice(0, 60),
    actorRole: params.actorRole,
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId.slice(0, 128),
    targetLabel: (params.targetLabel.trim() || 'Item').slice(0, 120),
    details: params.details.trim().slice(0, 1000),
    createdAt: serverTimestamp(),
  };
}

export async function grantAdminAccess(
  targetUid: string,
  label: string,
  addedByUid: string,
  addedByName: string,
  role: AdminRole = 'moderator',
  email = ''
): Promise<AdminRecord> {
  const path = `admins/${targetUid}`;
  const cleanLabel = (label.trim() || 'Indie Administrator').slice(0, 60);
  const cleanEmail = email.trim().toLowerCase().slice(0, 120);
  const activityId = makeDocId('act');
  const nowIso = new Date().toISOString();
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', targetUid), {
      uid: targetUid,
      label: cleanLabel,
      email: cleanEmail,
      role,
      status: 'active',
      inviteId: '',
      addedBy: addedByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'adminActivity', activityId),
      makeActivityPayload({
        id: activityId,
        actorId: addedByUid,
        actorName: addedByName,
        actorRole: 'owner',
        action: 'admin_granted',
        targetType: 'admin',
        targetId: targetUid,
        targetLabel: cleanLabel,
        details: `Granted ${role} access directly.`,
      })
    );
    await batch.commit();

    return {
      uid: targetUid,
      label: cleanLabel,
      email: cleanEmail,
      role,
      status: 'active',
      inviteId: '',
      addedBy: addedByUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAdminRoleOrStatus(params: {
  target: AdminRecord;
  actorUid: string;
  actorName: string;
  role?: AdminRole;
  status?: AdminStatus;
  label?: string;
}): Promise<AdminRecord> {
  const { target, actorUid, actorName } = params;
  const nextRole = params.role ?? target.role;
  const nextStatus = params.status ?? target.status;
  const nextLabel = (params.label?.trim() || target.label).slice(0, 60);
  const path = `admins/${target.uid}`;
  const activityId = makeDocId('act');
  const nowIso = new Date().toISOString();

  let action: AdminActivityAction = 'admin_role_changed';
  let details = `Updated permissions for ${nextLabel}.`;
  if (params.status && params.status !== target.status) {
    action = nextStatus === 'suspended' ? 'admin_suspended' : 'admin_restored';
    details =
      nextStatus === 'suspended'
        ? `Suspended administrator access for ${nextLabel}.`
        : `Restored administrator access for ${nextLabel}.`;
  } else if (params.role && params.role !== target.role) {
    action = 'admin_role_changed';
    details = `Changed role from ${target.role} to ${nextRole}.`;
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'admins', target.uid), {
      label: nextLabel,
      role: nextRole,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'adminActivity', activityId),
      makeActivityPayload({
        id: activityId,
        actorId: actorUid,
        actorName,
        actorRole: 'owner',
        action,
        targetType: 'admin',
        targetId: target.uid,
        targetLabel: nextLabel,
        details,
      })
    );
    await batch.commit();

    return {
      ...target,
      label: nextLabel,
      role: nextRole,
      status: nextStatus,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function revokeAdminAccess(
  target: AdminRecord,
  actorUid: string,
  actorName: string
): Promise<void> {
  const path = `admins/${target.uid}`;
  const activityId = makeDocId('act');
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'admins', target.uid));
    batch.set(
      doc(db, 'adminActivity', activityId),
      makeActivityPayload({
        id: activityId,
        actorId: actorUid,
        actorName,
        actorRole: 'owner',
        action: 'admin_removed',
        targetType: 'admin',
        targetId: target.uid,
        targetLabel: target.label,
        details: `Removed administrator (${target.role}).`,
      })
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Expiring Admin Invitations ----
function mapInviteDoc(id: string, data: Record<string, unknown>): AdminInvite {
  const rawStatus = String(data.status ?? 'pending');
  const status: AdminInviteStatus =
    rawStatus === 'accepted' || rawStatus === 'revoked' ? rawStatus : 'pending';
  return {
    id: String(data.id ?? id),
    email: String(data.email ?? '').toLowerCase(),
    label: String(data.label ?? ''),
    role: normalizeAdminRole(data.role),
    token: String(data.token ?? ''),
    status,
    invitedBy: String(data.invitedBy ?? ''),
    invitedByName: String(data.invitedByName ?? 'Platform Owner'),
    acceptedBy: String(data.acceptedBy ?? ''),
    expiresAt: toIsoString(data.expiresAt),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function fetchAdminInvites(): Promise<AdminInvite[]> {
  const path = 'adminInvites';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapInviteDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMyPendingInvites(email: string): Promise<AdminInvite[]> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return [];
  const path = 'adminInvites';
  try {
    const q = query(collection(db, path), where('email', '==', cleanEmail), limit(10));
    const snap = await getDocs(q);
    const nowMs = Date.now();
    return snap.docs
      .map((d) => mapInviteDoc(d.id, d.data()))
      .filter((inv) => inv.status === 'pending' && new Date(inv.expiresAt).getTime() > nowMs)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function createAdminInvite(params: {
  email: string;
  label: string;
  role: AdminRole;
  expiresInDays?: number;
  invitedBy: string;
  invitedByName: string;
}): Promise<AdminInvite> {
  const cleanEmail = params.email.trim().toLowerCase().slice(0, 120);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
    throw new Error('Enter a valid email address for the invitation.');
  }
  const cleanLabel = (params.label.trim() || cleanEmail.split('@')[0] || 'Invited Admin').slice(
    0,
    60
  );
  const cleanInviterName = (params.invitedByName.trim() || 'Platform Owner').slice(0, 60);
  const days = Math.min(Math.max(params.expiresInDays ?? 7, 1), 30);
  const expiresDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const inviteId = makeDocId('inv');
  const token = generateSecureToken(24);
  const activityId = makeDocId('act');
  const nowIso = new Date().toISOString();
  const path = `adminInvites/${inviteId}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'adminInvites', inviteId), {
      id: inviteId,
      email: cleanEmail,
      label: cleanLabel,
      role: params.role,
      token,
      status: 'pending',
      invitedBy: params.invitedBy,
      invitedByName: cleanInviterName,
      acceptedBy: '',
      expiresAt: Timestamp.fromDate(expiresDate),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'adminActivity', activityId),
      makeActivityPayload({
        id: activityId,
        actorId: params.invitedBy,
        actorName: cleanInviterName,
        actorRole: 'owner',
        action: 'invite_created',
        targetType: 'invite',
        targetId: inviteId,
        targetLabel: cleanEmail,
        details: `Invited as ${params.role} (expires in ${days} days).`,
      })
    );
    await batch.commit();

    return {
      id: inviteId,
      email: cleanEmail,
      label: cleanLabel,
      role: params.role,
      token,
      status: 'pending',
      invitedBy: params.invitedBy,
      invitedByName: cleanInviterName,
      acceptedBy: '',
      expiresAt: expiresDate.toISOString(),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revokeAdminInvite(
  invite: AdminInvite,
  actorUid: string,
  actorName: string
): Promise<void> {
  const path = `adminInvites/${invite.id}`;
  const activityId = makeDocId('act');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'adminInvites', invite.id), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'adminActivity', activityId),
      makeActivityPayload({
        id: activityId,
        actorId: actorUid,
        actorName,
        actorRole: 'owner',
        action: 'invite_revoked',
        targetType: 'invite',
        targetId: invite.id,
        targetLabel: invite.email,
        details: `Revoked pending ${invite.role} invitation.`,
      })
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function acceptAdminInvite(params: {
  invite: AdminInvite;
  uid: string;
  email: string;
  displayName: string;
  providedToken?: string;
}): Promise<AdminRecord> {
  const { invite, uid, email, displayName, providedToken } = params;
  const cleanEmail = email.trim().toLowerCase();
  if (invite.email !== cleanEmail) {
    throw new Error(`This invitation was sent to ${invite.email}. Sign in with that account.`);
  }
  if (invite.status !== 'pending') {
    throw new Error('This invitation is no longer active.');
  }
  if (new Date(invite.expiresAt).getTime() <= Date.now()) {
    throw new Error('This invitation has expired. Ask the owner to send a new invite.');
  }
  if (providedToken && providedToken !== invite.token) {
    throw new Error('This invitation link is invalid or has been replaced.');
  }

  const cleanLabel = (displayName.trim() || invite.label || cleanEmail.split('@')[0]).slice(0, 60);
  const activityId = makeDocId('act');
  const nowIso = new Date().toISOString();
  const path = `adminInvites/${invite.id}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'adminInvites', invite.id), {
      status: 'accepted',
      acceptedBy: uid,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'admins', uid), {
      uid,
      label: cleanLabel,
      email: cleanEmail,
      role: invite.role,
      status: 'active',
      inviteId: invite.id,
      addedBy: invite.invitedBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'adminActivity', activityId),
      makeActivityPayload({
        id: activityId,
        actorId: uid,
        actorName: cleanLabel,
        actorRole: 'invitee',
        action: 'invite_accepted',
        targetType: 'invite',
        targetId: invite.id,
        targetLabel: cleanEmail,
        details: `Accepted ${invite.role} invitation from ${invite.invitedByName}.`,
      })
    );
    await batch.commit();

    return {
      uid,
      label: cleanLabel,
      email: cleanEmail,
      role: invite.role,
      status: 'active',
      inviteId: invite.id,
      addedBy: invite.invitedBy,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAdminActivity(
  canManageAll: boolean,
  maxCount = 150
): Promise<AdminActivityEntry[]> {
  const path = 'adminActivity';
  try {
    const q = canManageAll
      ? query(collection(db, path), limit(maxCount))
      : query(
          collection(db, path),
          where('targetType', 'in', ['game', 'report', 'user', 'dictionary']),
          limit(maxCount)
        );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          actorId: String(data.actorId ?? ''),
          actorName: String(data.actorName ?? 'Admin'),
          actorRole: (data.actorRole === 'invitee'
            ? 'invitee'
            : normalizeAdminRole(data.actorRole)) as AdminRole | 'invitee',
          action: String(data.action ?? 'game_notes_updated') as AdminActivityAction,
          targetType: (['admin', 'invite', 'game', 'report', 'user', 'dictionary'].includes(
            String(data.targetType)
          )
            ? String(data.targetType)
            : 'game') as AdminActivityEntry['targetType'],
          targetId: String(data.targetId ?? ''),
          targetLabel: String(data.targetLabel ?? ''),
          details: String(data.details ?? ''),
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---- Games ----
function mapGameDoc(id: string, d: Record<string, unknown>): IndieGame {
  const rawStatus = String(d.verificationStatus ?? 'approved');
  const verificationStatus: VerificationStatus = VALID_STATUSES.includes(
    rawStatus as VerificationStatus
  )
    ? (rawStatus as VerificationStatus)
    : 'pending';

  return {
    id: String(d.id ?? id),
    ownerId: String(d.ownerId ?? ''),
    ownerUsername: String(d.ownerUsername ?? 'developer'),
    title: String(d.title ?? 'Untitled'),
    studio: String(d.studio ?? 'Indie team'),
    studioLocation: String(d.studioLocation ?? ''),
    genre: String(d.genre ?? 'Other'),
    platform: (['PC', 'Mobile', 'Cross-Platform'].includes(String(d.platform))
      ? String(d.platform)
      : 'PC') as PlatformType,
    platformDetail: String(d.platformDetail ?? d.platform ?? 'PC'),
    releaseWindow: String(d.releaseWindow ?? 'TBA'),
    stage: ([
      'Prototype',
      'Playable Demo',
      'Closed Beta',
      'Early Access',
      'Released',
    ].includes(String(d.stage))
      ? String(d.stage)
      : 'Playable Demo') as GameStage,
    version: String(d.version ?? ''),
    coverImage: String(d.coverImage ?? ''),
    coverAlt: String(d.coverAlt ?? `${d.title ?? 'Game'} cover artwork`),
    tagline: String(d.tagline ?? ''),
    description: String(d.description ?? ''),
    installInstructions: String(d.installInstructions ?? ''),
    systemRequirements: String(d.systemRequirements ?? ''),
    importantNotes: String(d.importantNotes ?? ''),
    screenshots: Array.isArray(d.screenshots)
      ? d.screenshots.map(String).filter(isSafeImageSrc).slice(0, 4)
      : [],
    links: Array.isArray(d.links)
      ? d.links
          .map((item) => {
            const obj = item as Partial<GameLink>;
            return {
              id: String(obj.id ?? makeDocId('link')),
              label: String(obj.label ?? 'Play'),
              url: String(obj.url ?? ''),
            };
          })
          .filter((l) => isSafeHttpUrl(l.url))
          .slice(0, 6)
      : [],
    verificationStatus,
    submittedAt: String(d.submittedAt ?? ''),
    reviewedAt: String(d.reviewedAt ?? ''),
    reviewedBy: String(d.reviewedBy ?? ''),
    reviewedByName: String(d.reviewedByName ?? ''),
    reviewNotes: String(d.reviewNotes ?? ''),
    checklist: sanitizeChecklist(d.checklist),
    flagged: Boolean(d.flagged),
    flagReason: typeof d.flagReason === 'string' ? d.flagReason : '',
    internalNotes: typeof d.internalNotes === 'string' ? d.internalNotes : '',
    recommendation: (['approve', 'reject', 'changes'].includes(String(d.recommendation))
      ? String(d.recommendation)
      : '') as ReviewRecommendation,
    recommendedBy: typeof d.recommendedBy === 'string' ? d.recommendedBy : '',
    recommendedByName: typeof d.recommendedByName === 'string' ? d.recommendedByName : '',
    recommendedAt: typeof d.recommendedAt === 'string' ? d.recommendedAt : '',
    commentsCount: typeof d.commentsCount === 'number' ? d.commentsCount : 0,
    likesCount: typeof d.likesCount === 'number' ? d.likesCount : 0,
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt),
  };
}

export async function fetchApprovedGames(maxCount = 60): Promise<IndieGame[]> {
  const path = 'games';
  try {
    const q = query(
      collection(db, path),
      where('verificationStatus', '==', 'approved'),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => mapGameDoc(docSnap.id, docSnap.data()))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCreatorGames(ownerUid: string, maxCount = 60): Promise<IndieGame[]> {
  const path = 'games';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerUid), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => mapGameDoc(docSnap.id, docSnap.data()))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllGamesForAdmin(maxCount = 150): Promise<IndieGame[]> {
  const path = 'games';
  try {
    const q = query(collection(db, path), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => mapGameDoc(docSnap.id, docSnap.data()))
      .sort((a, b) => (b.submittedAt || b.updatedAt).localeCompare(a.submittedAt || a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SaveGameInput {
  id?: string;
  title: string;
  studio: string;
  studioLocation: string;
  genre: string;
  platform: PlatformType;
  platformDetail: string;
  releaseWindow: string;
  stage: GameStage;
  version: string;
  coverImage: string;
  tagline: string;
  description: string;
  installInstructions: string;
  systemRequirements: string;
  importantNotes: string;
  screenshots: string[];
  links: GameLink[];
  targetStatus: 'draft' | 'pending';
}

export async function saveGame(
  ownerUid: string,
  ownerUsername: string,
  input: SaveGameInput,
  isEdit: boolean
): Promise<IndieGame> {
  const gameId = isEdit && input.id ? input.id : makeDocId('game');
  const path = `games/${gameId}`;

  const cleanTitle = input.title.trim().slice(0, 80);
  const cleanStudio = input.studio.trim().slice(0, 60);
  const cleanLocation = input.studioLocation.trim().slice(0, 60);
  const cleanGenre = input.genre.trim().slice(0, 40) || 'Other';
  const cleanPlatformDetail = (input.platformDetail.trim() || input.platform).slice(0, 80);
  const cleanRelease = (input.releaseWindow.trim() || 'TBA').slice(0, 40);
  const cleanVersion = input.version.trim().slice(0, 30);
  const cleanCover =
    input.coverImage && isSafeImageSrc(input.coverImage) && input.coverImage.length <= 160000
      ? input.coverImage
      : '';
  const cleanCoverAlt = `${cleanTitle} cover artwork by ${cleanStudio}`.slice(0, 140);
  const cleanTagline = input.tagline.trim().slice(0, 140);
  const cleanDescription = input.description.trim().slice(0, 4000);
  const cleanInstall = input.installInstructions.trim().slice(0, 2000);
  const cleanSysReq = input.systemRequirements.trim().slice(0, 1500);
  const cleanNotes = input.importantNotes.trim().slice(0, 1500);
  const cleanScreenshots = input.screenshots
    .filter((s) => isSafeImageSrc(s) && s.length <= 160000)
    .slice(0, 4);
  const cleanLinks = input.links
    .filter((l) => isSafeHttpUrl(l.url) && l.label.trim().length > 0)
    .map((l) => ({
      id: (l.id || makeDocId('link')).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
      label: l.label.trim().slice(0, 40),
      url: l.url.trim().slice(0, 500),
    }))
    .slice(0, 6);

  const safeStatus: 'draft' | 'pending' = input.targetStatus === 'draft' ? 'draft' : 'pending';
  const submittedAt = safeStatus === 'pending' ? new Date().toISOString() : '';
  const rawUsername = ownerUsername
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 20);
  const cleanOwnerUsername = rawUsername.length >= 3 ? rawUsername : 'indie_creator';

  try {
    const ref = doc(db, 'games', gameId);
    if (isEdit) {
      await updateDoc(ref, {
        ownerUsername: cleanOwnerUsername,
        title: cleanTitle,
        studio: cleanStudio,
        studioLocation: cleanLocation,
        genre: cleanGenre,
        platform: input.platform,
        platformDetail: cleanPlatformDetail,
        releaseWindow: cleanRelease,
        stage: input.stage,
        version: cleanVersion,
        coverImage: cleanCover,
        coverAlt: cleanCoverAlt,
        tagline: cleanTagline,
        description: cleanDescription,
        installInstructions: cleanInstall,
        systemRequirements: cleanSysReq,
        importantNotes: cleanNotes,
        screenshots: cleanScreenshots,
        links: cleanLinks,
        verificationStatus: safeStatus,
        ...(safeStatus === 'pending' ? { submittedAt } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: gameId,
        ownerId: ownerUid,
        ownerUsername: cleanOwnerUsername,
        title: cleanTitle,
        studio: cleanStudio,
        studioLocation: cleanLocation,
        genre: cleanGenre,
        platform: input.platform,
        platformDetail: cleanPlatformDetail,
        releaseWindow: cleanRelease,
        stage: input.stage,
        version: cleanVersion,
        coverImage: cleanCover,
        coverAlt: cleanCoverAlt,
        tagline: cleanTagline,
        description: cleanDescription,
        installInstructions: cleanInstall,
        systemRequirements: cleanSysReq,
        importantNotes: cleanNotes,
        screenshots: cleanScreenshots,
        links: cleanLinks,
        verificationStatus: safeStatus,
        submittedAt,
        reviewedAt: '',
        reviewedBy: '',
        reviewedByName: '',
        reviewNotes: '',
        checklist: {},
        commentsCount: 0,
        likesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const fresh = await getDoc(ref);
    if (fresh.exists()) {
      return mapGameDoc(fresh.id, fresh.data());
    }

    const now = new Date().toISOString();
    return {
      id: gameId,
      ownerId: ownerUid,
      ownerUsername: cleanOwnerUsername,
      title: cleanTitle,
      studio: cleanStudio,
      studioLocation: cleanLocation,
      genre: cleanGenre,
      platform: input.platform,
      platformDetail: cleanPlatformDetail,
      releaseWindow: cleanRelease,
      stage: input.stage,
      version: cleanVersion,
      coverImage: cleanCover,
      coverAlt: cleanCoverAlt,
      tagline: cleanTagline,
      description: cleanDescription,
      installInstructions: cleanInstall,
      systemRequirements: cleanSysReq,
      importantNotes: cleanNotes,
      screenshots: cleanScreenshots,
      links: cleanLinks,
      verificationStatus: safeStatus,
      submittedAt,
      reviewedAt: '',
      reviewedBy: '',
      reviewedByName: '',
      reviewNotes: '',
      checklist: {},
      commentsCount: 0,
      likesCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteGame(gameId: string): Promise<void> {
  const path = `games/${gameId}`;
  try {
    await deleteDoc(doc(db, 'games', gameId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Blip Automated Review Notifications ----
export function buildBlipNotification(params: {
  game: IndieGame;
  action: ReviewActionType;
  feedback: string;
}): {
  type: NotificationType;
  title: string;
  message: string;
  actionLabel: string;
  actionTarget: NotificationActionTarget;
  dedupeKey: string;
  notifId: string;
} {
  const { game, action } = params;
  const username = game.ownerUsername || 'creator';
  const gameTitle = game.title;
  const cleanFeedback = params.feedback.trim().slice(0, 1500);
  const roundKey = (game.submittedAt || game.createdAt || 'v1')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 20) || 'v1';
  const safeGameId = game.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  const dedupeKey = `${safeGameId}_${action}_${roundKey}`.slice(0, 120);
  const notifId = `ntf_${dedupeKey}`.slice(0, 128);

  if (action === 'approved') {
    return {
      type: 'game_approved',
      title: 'Blip: Your game has been approved! 🎉',
      message: [
        `Great news, ${username}!`,
        '',
        `Your game, ${gameTitle}, has passed Indie verification and has been approved for publication.`,
        '',
        'Your game is now eligible to appear on Indie for players to discover.',
        '',
        'Keep creating amazing things!',
      ].join('\n'),
      actionLabel: 'View Game',
      actionTarget: 'view_game',
      dedupeKey,
      notifId,
    };
  }

  if (action === 'rejected') {
    const reason =
      cleanFeedback || 'Your submission did not meet our current verification requirements.';
    return {
      type: 'game_rejected',
      title: "Blip: There's an update about your game.",
      message: [
        `Hey ${username},`,
        '',
        `We've reviewed ${gameTitle}, and unfortunately, it hasn't been approved for publication on Indie.`,
        '',
        "Here's the feedback from our review team:",
        '',
        reason,
        '',
        'Please review the feedback to understand the decision.',
      ].join('\n'),
      actionLabel: 'View Submission',
      actionTarget: 'view_submission',
      dedupeKey,
      notifId,
    };
  }

  if (action === 'changes_requested') {
    const reason =
      cleanFeedback || 'Please double-check your listing details, links, and media before resubmitting.';
    return {
      type: 'changes_requested',
      title: 'Blip: Your game needs a few updates!',
      message: [
        `Hey ${username}!`,
        '',
        `We've reviewed ${gameTitle}. Before it can be published, there are a few things we'd like you to update.`,
        '',
        "Here's the feedback:",
        '',
        reason,
        '',
        "Make the necessary changes and resubmit your game when you're ready.",
      ].join('\n'),
      actionLabel: 'Update My Game',
      actionTarget: 'edit_game',
      dedupeKey,
      notifId,
    };
  }

  return {
    type: 'game_under_review',
    title: 'Blip: Your game is under review!',
    message: [
      `Hey ${username}!`,
      '',
      `Our review team has started reviewing ${gameTitle}.`,
      '',
      "We'll send you another message as soon as a decision is ready!",
    ].join('\n'),
    actionLabel: 'View Submission',
    actionTarget: 'view_submission',
    dedupeKey,
    notifId,
  };
}

// ---- Admin Review Workflow (Atomic: game update + immutable history + activity + deduplicated Blip notification) ----
export async function submitAdminReview(params: {
  game: IndieGame;
  adminUid: string;
  adminName: string;
  adminRole: AdminRole;
  action: ReviewActionType;
  notes: string;
  checklist: ReviewChecklist;
  flagged?: boolean;
  flagReason?: string;
  internalNotes?: string;
}): Promise<{
  updatedGame: IndieGame;
  historyEntry: ReviewHistoryEntry;
  notificationSent: boolean;
}> {
  const { game, adminUid, adminName, adminRole, action, notes, checklist } = params;
  if (adminRole !== 'owner' && adminRole !== 'moderator') {
    throw new Error('Only Owners and Game Moderators can approve, reject, or request changes.');
  }

  const path = `games/${game.id}`;
  const cleanNotes = notes.trim().slice(0, 1500);
  const cleanAdminName = (adminName.trim() || 'Indie Admin').slice(0, 40);
  const cleanChecklist = sanitizeChecklist(checklist);
  const cleanFlagged = params.flagged ?? Boolean(game.flagged);
  const cleanFlagReason = (params.flagReason ?? game.flagReason ?? '').trim().slice(0, 500);
  const cleanInternalNotes = (params.internalNotes ?? game.internalNotes ?? '').trim().slice(0, 1500);
  const nowIso = new Date().toISOString();
  const historyId = makeDocId('rev');
  const activityId = makeDocId('act');

  const blip = buildBlipNotification({
    game,
    action,
    feedback: cleanNotes,
  });

  const actionToActivity: Record<ReviewActionType, AdminActivityAction> = {
    approved: 'game_approved',
    rejected: 'game_rejected',
    changes_requested: 'game_changes_requested',
    under_review: 'game_under_review',
  };

  // Deduplication check: if this exact decision round already sent a Blip notification, skip recreating it
  let notifAlreadyExists = false;
  try {
    const existingNotif = await getDoc(
      doc(db, 'users', game.ownerId, 'notifications', blip.notifId)
    );
    notifAlreadyExists = existingNotif.exists();
  } catch {
    // Admin may not have read permission on recipient's private notification subcollection;
    // deterministic ID still prevents creating multiple separate notification docs.
    notifAlreadyExists = false;
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'games', game.id), {
      verificationStatus: action,
      reviewedAt: nowIso,
      reviewedBy: adminUid,
      reviewedByName: cleanAdminName,
      reviewNotes: cleanNotes,
      checklist: cleanChecklist,
      flagged: cleanFlagged,
      flagReason: cleanFlagReason,
      internalNotes: cleanInternalNotes,
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'reviewHistory', historyId), {
      id: historyId,
      gameId: game.id,
      gameTitle: game.title.slice(0, 80),
      ownerId: game.ownerId,
      adminId: adminUid,
      adminName: cleanAdminName,
      previousStatus: game.verificationStatus,
      newStatus: action,
      action,
      notes: cleanNotes,
      checklist: cleanChecklist,
      createdAt: serverTimestamp(),
    });

    batch.set(
      doc(db, 'adminActivity', activityId),
      makeActivityPayload({
        id: activityId,
        actorId: adminUid,
        actorName: cleanAdminName,
        actorRole: adminRole,
        action: actionToActivity[action],
        targetType: 'game',
        targetId: game.id,
        targetLabel: game.title,
        details: cleanNotes || `Changed status from ${game.verificationStatus} to ${action}.`,
      })
    );

    if (!notifAlreadyExists) {
      batch.set(doc(db, 'users', game.ownerId, 'notifications', blip.notifId), {
        id: blip.notifId,
        userId: game.ownerId,
        type: blip.type,
        gameId: game.id,
        gameTitle: game.title.slice(0, 80),
        title: blip.title.slice(0, 120),
        message: blip.message.slice(0, 2500),
        sender: 'blip',
        actionLabel: blip.actionLabel,
        actionTarget: blip.actionTarget,
        feedback: cleanNotes,
        dedupeKey: blip.dedupeKey,
        read: false,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();

    return {
      updatedGame: {
        ...game,
        verificationStatus: action,
        reviewedAt: nowIso,
        reviewedBy: adminUid,
        reviewedByName: cleanAdminName,
        reviewNotes: cleanNotes,
        checklist: cleanChecklist,
        flagged: cleanFlagged,
        flagReason: cleanFlagReason,
        internalNotes: cleanInternalNotes,
        updatedAt: nowIso,
      },
      historyEntry: {
        id: historyId,
        gameId: game.id,
        gameTitle: game.title,
        ownerId: game.ownerId,
        adminId: adminUid,
        adminName: cleanAdminName,
        previousStatus: game.verificationStatus,
        newStatus: action,
        action,
        notes: cleanNotes,
        checklist: cleanChecklist,
        createdAt: nowIso,
      },
      notificationSent: !notifAlreadyExists,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Review Assistant Workflow (Checklist, internal notes, flags, and recommendations ONLY) ----
export async function submitAssistantReview(params: {
  game: IndieGame;
  actorUid: string;
  actorName: string;
  actorRole: AdminRole;
  checklist: ReviewChecklist;
  internalNotes: string;
  flagged: boolean;
  flagReason: string;
  recommendation: ReviewRecommendation;
}): Promise<IndieGame> {
  const { game, actorUid, actorName, actorRole, checklist, internalNotes, flagged, flagReason, recommendation } =
    params;
  const path = `games/${game.id}`;
  const cleanChecklist = sanitizeChecklist(checklist);
  const cleanInternal = internalNotes.trim().slice(0, 1500);
  const cleanFlagReason = flagReason.trim().slice(0, 500);
  const cleanName = (actorName.trim() || 'Review Assistant').slice(0, 40);
  const nowIso = new Date().toISOString();
  const activityId = makeDocId('act');

  let action: AdminActivityAction = 'game_notes_updated';
  let details = 'Updated verification checklist and internal notes.';
  if (flagged && !game.flagged) {
    action = 'game_flagged';
    details = cleanFlagReason ? `Flagged as suspicious: ${cleanFlagReason}` : 'Flagged submission for closer review.';
  } else if (recommendation && recommendation !== game.recommendation) {
    action = 'game_recommended';
    details = `Recommended: ${recommendation}. ${cleanInternal}`.trim();
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'games', game.id), {
      checklist: cleanChecklist,
      flagged,
      flagReason: cleanFlagReason,
      internalNotes: cleanInternal,
      recommendation,
      recommendedBy: recommendation ? actorUid : game.recommendedBy ?? '',
      recommendedByName: recommendation ? cleanName : game.recommendedByName ?? '',
      recommendedAt: recommendation ? nowIso : game.recommendedAt ?? '',
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'adminActivity', activityId),
      makeActivityPayload({
        id: activityId,
        actorId: actorUid,
        actorName: cleanName,
        actorRole,
        action,
        targetType: 'game',
        targetId: game.id,
        targetLabel: game.title,
        details,
      })
    );
    await batch.commit();

    return {
      ...game,
      checklist: cleanChecklist,
      flagged,
      flagReason: cleanFlagReason,
      internalNotes: cleanInternal,
      recommendation,
      recommendedBy: recommendation ? actorUid : game.recommendedBy,
      recommendedByName: recommendation ? cleanName : game.recommendedByName,
      recommendedAt: recommendation ? nowIso : game.recommendedAt,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAllReviewHistory(maxCount = 150): Promise<ReviewHistoryEntry[]> {
  const path = 'reviewHistory';
  try {
    const q = query(collection(db, path), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReviewHistoryDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCreatorReviewHistory(ownerUid: string): Promise<ReviewHistoryEntry[]> {
  const path = 'reviewHistory';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerUid), limit(80));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReviewHistoryDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function mapReviewHistoryDoc(id: string, d: Record<string, unknown>): ReviewHistoryEntry {
  const rawPrev = String(d.previousStatus ?? 'pending');
  const rawNew = String(d.newStatus ?? 'pending');
  const rawAction = String(d.action ?? 'under_review');
  return {
    id: String(d.id ?? id),
    gameId: String(d.gameId ?? ''),
    gameTitle: String(d.gameTitle ?? 'Indie game'),
    ownerId: String(d.ownerId ?? ''),
    adminId: String(d.adminId ?? ''),
    adminName: String(d.adminName ?? 'Admin'),
    previousStatus: (VALID_STATUSES.includes(rawPrev as VerificationStatus)
      ? rawPrev
      : 'pending') as VerificationStatus,
    newStatus: (VALID_STATUSES.includes(rawNew as VerificationStatus)
      ? rawNew
      : 'pending') as VerificationStatus,
    action: (['approved', 'rejected', 'changes_requested', 'under_review'].includes(rawAction)
      ? rawAction
      : 'under_review') as ReviewActionType,
    notes: String(d.notes ?? ''),
    checklist: sanitizeChecklist(d.checklist),
    createdAt: toIsoString(d.createdAt),
  };
}

// ---- Notifications ----
export async function fetchUserNotifications(uid: string): Promise<UserNotification[]> {
  const path = `users/${uid}/notifications`;
  try {
    const q = query(collection(db, 'users', uid, 'notifications'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const type = String(data.type ?? 'game_under_review') as NotificationType;
        const defaultTarget: NotificationActionTarget =
          type === 'game_approved'
            ? 'view_game'
            : type === 'changes_requested'
            ? 'edit_game'
            : type === 'new_message'
            ? 'open_conversation'
            : type === 'moderation_warning'
            ? 'none'
            : 'view_submission';
        const defaultLabel =
          type === 'game_approved'
            ? 'View Game'
            : type === 'changes_requested'
            ? 'Update My Game'
            : type === 'new_message'
            ? 'Open Chat'
            : type === 'moderation_warning'
            ? 'Got it'
            : 'View Submission';
        return {
          id: String(data.id ?? d.id),
          userId: String(data.userId ?? uid),
          type,
          gameId: String(data.gameId ?? ''),
          gameTitle: String(data.gameTitle ?? 'Indie game'),
          conversationId:
            typeof data.conversationId === 'string' ? data.conversationId : '',
          senderId: typeof data.senderId === 'string' ? data.senderId : '',
          senderUsername:
            typeof data.senderUsername === 'string' ? data.senderUsername : '',
          title: String(data.title ?? 'Update'),
          message: String(data.message ?? ''),
          sender: 'blip' as const,
          actionLabel:
            typeof data.actionLabel === 'string' && data.actionLabel
              ? data.actionLabel
              : defaultLabel,
          actionTarget: ([
            'view_game',
            'view_submission',
            'edit_game',
            'open_conversation',
            'none',
          ].includes(String(data.actionTarget))
            ? String(data.actionTarget)
            : defaultTarget) as NotificationActionTarget,
          feedback: typeof data.feedback === 'string' ? data.feedback : '',
          dedupeKey: typeof data.dedupeKey === 'string' ? data.dedupeKey : '',
          read: Boolean(data.read),
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function markNotificationRead(uid: string, notificationId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(uid: string, ids: string[]): Promise<void> {
  if (!ids.length) return;
  try {
    const batch = writeBatch(db);
    for (const id of ids.slice(0, 40)) {
      batch.update(doc(db, 'users', uid, 'notifications', id), { read: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/notifications`);
  }
}

// ---- Game Likes ----
export async function fetchUserLikedGameIds(uid: string, gameIds: string[]): Promise<string[]> {
  if (!gameIds.length) return [];
  const bounded = gameIds.slice(0, 30);
  try {
    const checks = await Promise.all(
      bounded.map(async (gameId) => {
        const snap = await getDoc(doc(db, 'games', gameId, 'likes', uid));
        return snap.exists() ? gameId : null;
      })
    );
    return checks.filter((id): id is string => id !== null);
  } catch {
    return [];
  }
}

export async function toggleGameLike(
  gameId: string,
  uid: string,
  currentlyLiked: boolean
): Promise<void> {
  const path = `games/${gameId}/likes/${uid}`;
  try {
    const batch = writeBatch(db);
    const likeRef = doc(db, 'games', gameId, 'likes', uid);
    const gameRef = doc(db, 'games', gameId);
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(gameRef, { likesCount: increment(-1) });
    } else {
      batch.set(likeRef, {
        userId: uid,
        gameId,
        createdAt: serverTimestamp(),
      });
      batch.update(gameRef, { likesCount: increment(1) });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Comments ----
export async function fetchGameComments(gameId: string): Promise<GameComment[]> {
  const path = `games/${gameId}/comments`;
  try {
    const q = query(
      collection(db, 'games', gameId, 'comments'),
      where('gameId', '==', gameId),
      limit(60)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        gameId: String(data.gameId ?? gameId),
        authorId: String(data.authorId ?? ''),
        authorHandle: String(data.authorHandle ?? '@player'),
        authorRole: (data.authorRole === 'Developer' ? 'Developer' : 'Player') as
          | 'Player'
          | 'Developer',
        text: String(data.text ?? ''),
        createdAt: toIsoString(data.createdAt),
      };
    });
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addGameComment(
  gameId: string,
  authorId: string,
  authorHandle: string,
  authorRole: 'Player' | 'Developer',
  text: string
): Promise<GameComment> {
  const commentId = makeDocId('cmt');
  const path = `games/${gameId}/comments/${commentId}`;
  const cleanText = text.trim().slice(0, 600);
  const cleanHandle = authorHandle.trim().slice(0, 30);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'games', gameId, 'comments', commentId), {
      id: commentId,
      gameId,
      authorId,
      authorHandle: cleanHandle,
      authorRole,
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'games', gameId), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      id: commentId,
      gameId,
      authorId,
      authorHandle: cleanHandle,
      authorRole,
      text: cleanText,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteGameComment(gameId: string, commentId: string): Promise<void> {
  const path = `games/${gameId}/comments/${commentId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'games', gameId, 'comments', commentId));
    batch.update(doc(db, 'games', gameId), {
      commentsCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Clips / Moments ----
function mapClipDoc(id: string, d: Record<string, unknown>): GameplayClip {
  const rawVideoUrl = typeof d.videoUrl === 'string' ? d.videoUrl : '';
  return {
    id: String(d.id ?? id),
    gameId: String(d.gameId ?? 'community'),
    gameTitle: String(d.gameTitle ?? 'Community moment'),
    authorId: String(d.authorId ?? ''),
    title: String(d.title ?? 'Gameplay moment'),
    creatorHandle: String(d.creatorHandle ?? '@member'),
    creatorRole: (d.creatorRole === 'Developer / Creator'
      ? 'Developer / Creator'
      : 'Player') as 'Player' | 'Developer / Creator',
    platform: (['PC', 'Mobile', 'Cross-Platform'].includes(String(d.platform))
      ? String(d.platform)
      : 'PC') as PlatformType,
    image: String(d.image ?? ''),
    videoUrl: isSafeHttpUrl(rawVideoUrl) ? rawVideoUrl : '',
    caption: String(d.caption ?? ''),
    likesCount: typeof d.likesCount === 'number' ? d.likesCount : 0,
    createdAt: toIsoString(d.createdAt),
  };
}

export async function fetchClips(maxCount = 24): Promise<GameplayClip[]> {
  const path = 'clips';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapClipDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createClip(input: {
  game: IndieGame | null;
  customGameTitle?: string;
  platform?: PlatformType;
  authorId: string;
  creatorHandle: string;
  creatorRole: 'Player' | 'Developer / Creator';
  title: string;
  caption: string;
  image: string;
  videoUrl?: string;
}): Promise<GameplayClip> {
  const clipId = makeDocId('clip');
  const path = `clips/${clipId}`;
  const gameId = input.game ? input.game.id : 'community';
  const gameTitle = (
    input.game?.title ||
    input.customGameTitle?.trim() ||
    'Community moment'
  ).slice(0, 80);
  const platform: PlatformType = input.game?.platform ?? input.platform ?? 'PC';
  const cleanTitle = input.title.trim().slice(0, 100);
  const cleanCaption = (
    input.caption.trim() || `A moment from ${gameTitle}.`
  ).slice(0, 400);
  const rawImg =
    input.image && isSafeImageSrc(input.image)
      ? input.image
      : input.game?.coverImage ?? '';
  const cleanImage = rawImg.length <= 160000 ? rawImg : '';
  const cleanVideoUrl =
    input.videoUrl && isSafeHttpUrl(input.videoUrl)
      ? input.videoUrl.trim().slice(0, 500)
      : '';

  try {
    await setDoc(doc(db, 'clips', clipId), {
      id: clipId,
      gameId,
      gameTitle,
      authorId: input.authorId,
      title: cleanTitle,
      creatorHandle: input.creatorHandle.slice(0, 30),
      creatorRole: input.creatorRole,
      platform,
      image: cleanImage,
      videoUrl: cleanVideoUrl,
      caption: cleanCaption,
      likesCount: 0,
      createdAt: serverTimestamp(),
    });

    return {
      id: clipId,
      gameId,
      gameTitle,
      authorId: input.authorId,
      title: cleanTitle,
      creatorHandle: input.creatorHandle.slice(0, 30),
      creatorRole: input.creatorRole,
      platform,
      image: cleanImage,
      videoUrl: cleanVideoUrl,
      caption: cleanCaption,
      likesCount: 0,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteClip(clipId: string): Promise<void> {
  const path = `clips/${clipId}`;
  try {
    await deleteDoc(doc(db, 'clips', clipId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserLikedClipIds(uid: string, clipIds: string[]): Promise<string[]> {
  if (!clipIds.length) return [];
  const bounded = clipIds.slice(0, 24);
  try {
    const checks = await Promise.all(
      bounded.map(async (clipId) => {
        const snap = await getDoc(doc(db, 'clips', clipId, 'likes', uid));
        return snap.exists() ? clipId : null;
      })
    );
    return checks.filter((id): id is string => id !== null);
  } catch {
    return [];
  }
}

export async function toggleClipLike(
  clipId: string,
  uid: string,
  currentlyLiked: boolean
): Promise<void> {
  const path = `clips/${clipId}/likes/${uid}`;
  try {
    const batch = writeBatch(db);
    const likeRef = doc(db, 'clips', clipId, 'likes', uid);
    const clipRef = doc(db, 'clips', clipId);
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(clipRef, { likesCount: increment(-1) });
    } else {
      batch.set(likeRef, {
        userId: uid,
        clipId,
        createdAt: serverTimestamp(),
      });
      batch.update(clipRef, { likesCount: increment(1) });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Saved Games Shelf (Owner-only) ----
export async function fetchSavedGameIds(uid: string): Promise<string[]> {
  const path = `users/${uid}/savedGames`;
  try {
    const q = query(
      collection(db, 'users', uid, 'savedGames'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().gameId ?? d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleSavedGame(
  uid: string,
  gameId: string,
  currentlySaved: boolean
): Promise<void> {
  const path = `users/${uid}/savedGames/${gameId}`;
  try {
    const ref = doc(db, 'users', uid, 'savedGames', gameId);
    if (currentlySaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        userId: uid,
        gameId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      currentlySaved ? OperationType.DELETE : OperationType.CREATE,
      path
    );
  }
}

// ---- Followed Studios (Owner-only) ----
export async function fetchFollowedStudios(uid: string): Promise<string[]> {
  const path = `users/${uid}/followedStudios`;
  try {
    const q = query(
      collection(db, 'users', uid, 'followedStudios'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().studioName ?? d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleFollowStudio(
  uid: string,
  studioName: string,
  currentlyFollowed: boolean
): Promise<void> {
  const studioId = slugifyStudioId(studioName);
  const path = `users/${uid}/followedStudios/${studioId}`;
  try {
    const ref = doc(db, 'users', uid, 'followedStudios', studioId);
    if (currentlyFollowed) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        userId: uid,
        studioId,
        studioName: studioName.trim().slice(0, 60),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      currentlyFollowed ? OperationType.DELETE : OperationType.CREATE,
      path
    );
  }
}

// ---- Account Deletion (Owner-only cascading cleanup) ----
export async function deleteUserAccountData(uid: string): Promise<{
  deletedGameIds: string[];
  deletedClipIds: string[];
}> {
  const deletedGameIds: string[] = [];
  const deletedClipIds: string[] = [];

  try {
    // 1. Delete user subcollections (savedGames, followedStudios, notifications, blocks)
    const subQueries = [
      query(collection(db, 'users', uid, 'savedGames'), where('userId', '==', uid), limit(150)),
      query(collection(db, 'users', uid, 'followedStudios'), where('userId', '==', uid), limit(150)),
      query(collection(db, 'users', uid, 'notifications'), where('userId', '==', uid), limit(150)),
      query(collection(db, 'users', uid, 'blocks'), where('blockerId', '==', uid), limit(150)),
    ];
    for (const q of subQueries) {
      const snap = await getDocs(q);
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }

    // 1b. Clean up direct messaging conversations & authored messages
    try {
      const convSnap = await getDocs(
        query(collection(db, 'conversations'), where('participantIds', 'array-contains', uid), limit(60))
      );
      for (const convDoc of convSnap.docs) {
        const msgsSnap = await getDocs(
          query(
            collection(db, 'conversations', convDoc.id, 'messages'),
            where('senderId', '==', uid),
            limit(200)
          )
        );
        if (!msgsSnap.empty) {
          const msgBatch = writeBatch(db);
          msgsSnap.docs.forEach((m) => msgBatch.delete(m.ref));
          await msgBatch.commit();
        }
        await deleteDoc(convDoc.ref);
      }
    } catch {
      // Best-effort DM cleanup so account deletion can still proceed cleanly
    }

    // 2. Delete games owned by this user (+ best-effort Storage build cleanup)
    const gamesSnap = await getDocs(
      query(collection(db, 'games'), where('ownerId', '==', uid), limit(100))
    );
    if (!gamesSnap.empty) {
      const fileUrls: string[] = [];
      const batch = writeBatch(db);
      for (const d of gamesSnap.docs) {
        deletedGameIds.push(d.id);
        const data = d.data();
        if (Array.isArray(data.links)) {
          for (const item of data.links) {
            const url = (item as Partial<GameLink>)?.url;
            if (typeof url === 'string' && url) fileUrls.push(url);
          }
        }
        batch.delete(d.ref);
      }
      await batch.commit();
      await Promise.allSettled(fileUrls.map((url) => deleteStoredFileByUrl(url)));
    }

    // 3. Delete gameplay moments authored by this user (+ best-effort Storage video cleanup)
    const clipsSnap = await getDocs(
      query(collection(db, 'clips'), where('authorId', '==', uid), limit(100))
    );
    if (!clipsSnap.empty) {
      const videoUrls: string[] = [];
      const batch = writeBatch(db);
      for (const d of clipsSnap.docs) {
        deletedClipIds.push(d.id);
        const videoUrl = d.data().videoUrl;
        if (typeof videoUrl === 'string' && videoUrl) videoUrls.push(videoUrl);
        batch.delete(d.ref);
      }
      await batch.commit();
      await Promise.allSettled(videoUrls.map((url) => deleteStoredFileByUrl(url)));
    }

    // 4. Delete the public user profile document
    await deleteDoc(doc(db, 'users', uid));

    return { deletedGameIds, deletedClipIds };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}
