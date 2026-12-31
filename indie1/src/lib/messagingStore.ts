import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  AdminActivityAction,
  AdminRole,
  BlockedUserEntry,
  ChatMessage,
  Conversation,
  ModerationCategory,
  ModerationDictionaryTerm,
  ModerationEnforcementAction,
  ModerationEventEntry,
  ModerationReport,
  ModerationReportStatus,
  ModerationReportType,
  ModerationSeverity,
  UserAccountStatus,
  UserProfile,
} from '../types';
import { isSafeImageSrc } from '../data/games';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { makeDocId } from './imageUtils';

export interface ServerModerationResult {
  allowed: boolean;
  sanitizedText?: string;
  warning?: string;
  severity: 'none' | 'mild' | 'severe';
  category?: ModerationCategory;
  eventCode?: string;
  retryAfterMs?: number;
  rateLimited?: boolean;
}

export interface ServerDictionaryStatus {
  baseTermsCount: number;
  customTermsCount: number;
  enabledCustomCount: number;
  lastSyncedAt: string;
}

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value) return value;
  return '';
}

function safeAvatarUrl(value: unknown): string {
  return typeof value === 'string' && isSafeImageSrc(value) ? value : '';
}

export function buildConversationId(uid1: string, uid2: string): string {
  const [a, b] = [uid1, uid2].sort();
  return `dm_${a}_${b}`.slice(0, 128);
}

export function mapConversationDoc(id: string, d: Record<string, unknown>): Conversation {
  return {
    id: String(d.id ?? id),
    participantIds: Array.isArray(d.participantIds) ? d.participantIds.map(String).slice(0, 2) : [],
    participantAId: String(d.participantAId ?? ''),
    participantBId: String(d.participantBId ?? ''),
    participantAName: String(d.participantAName ?? ''),
    participantBName: String(d.participantBName ?? ''),
    participantAUsername: String(d.participantAUsername ?? ''),
    participantBUsername: String(d.participantBUsername ?? ''),
    participantAAvatarId: String(d.participantAAvatarId ?? 'indie-orange'),
    participantBAvatarId: String(d.participantBAvatarId ?? 'indie-blue'),
    participantAPhotoUrl: safeAvatarUrl(d.participantAPhotoUrl),
    participantBPhotoUrl: safeAvatarUrl(d.participantBPhotoUrl),
    lastMessageText: String(d.lastMessageText ?? ''),
    lastMessageSenderId: String(d.lastMessageSenderId ?? ''),
    lastMessageAt: toIso(d.lastMessageAt) || toIso(d.updatedAt) || new Date().toISOString(),
    unreadCountA: typeof d.unreadCountA === 'number' ? d.unreadCountA : 0,
    unreadCountB: typeof d.unreadCountB === 'number' ? d.unreadCountB : 0,
    lastReadAtA: String(d.lastReadAtA ?? ''),
    lastReadAtB: String(d.lastReadAtB ?? ''),
    deletedByA: Boolean(d.deletedByA),
    deletedByB: Boolean(d.deletedByB),
    createdAt: toIso(d.createdAt) || new Date().toISOString(),
    updatedAt: toIso(d.updatedAt) || new Date().toISOString(),
  };
}

export function getConversationPeer(conv: Conversation, currentUid: string) {
  const isA = conv.participantAId === currentUid;
  return {
    isA,
    peerId: isA ? conv.participantBId : conv.participantAId,
    peerName: isA ? conv.participantBName : conv.participantAName,
    peerUsername: isA ? conv.participantBUsername : conv.participantAUsername,
    peerAvatarId: isA ? conv.participantBAvatarId : conv.participantAAvatarId,
    peerPhotoUrl: isA ? conv.participantBPhotoUrl : conv.participantAPhotoUrl,
    myUnread: isA ? conv.unreadCountA : conv.unreadCountB,
    isDeletedForMe: isA ? conv.deletedByA : conv.deletedByB,
    peerLastReadAt: isA ? conv.lastReadAtB : conv.lastReadAtA,
  };
}

function mapMessageDoc(id: string, d: Record<string, unknown>): ChatMessage {
  return {
    id: String(d.id ?? id),
    conversationId: String(d.conversationId ?? ''),
    senderId: String(d.senderId ?? ''),
    recipientId: String(d.recipientId ?? ''),
    text: String(d.text ?? ''),
    status: (['sent', 'delivered', 'read'].includes(String(d.status))
      ? String(d.status)
      : 'sent') as ChatMessage['status'],
    moderationChecked: Boolean(d.moderationChecked),
    readAt: String(d.readAt ?? ''),
    createdAt: toIso(d.createdAt) || new Date().toISOString(),
  };
}

async function getIdTokenOrThrow(): Promise<string> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Please sign in to continue.');
  }
  return current.getIdToken();
}

// ---- Member Directory Search (Public-safe PII-free profiles) ----
export async function searchIndieMembers(
  searchTerm: string,
  excludeUid: string,
  maxResults = 40
): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(maxResults));
    const snap = await getDocs(q);
    const term = searchTerm.trim().toLowerCase().replace(/^@/, '');
    return snap.docs
      .map((d) => {
        const data = d.data();
        const profile: UserProfile = {
          uid: String(data.uid ?? d.id),
          username: String(data.username ?? ''),
          displayName: String(data.displayName ?? data.username ?? ''),
          bio: String(data.bio ?? ''),
          avatarId: String(data.avatarId ?? 'indie-orange'),
          photoUrl: safeAvatarUrl(data.photoUrl),
          primaryDevice: (['PC', 'Mobile', 'Both'].includes(String(data.primaryDevice))
            ? String(data.primaryDevice)
            : 'Both') as UserProfile['primaryDevice'],
          interests: Array.isArray(data.interests) ? data.interests.map(String).slice(0, 12) : [],
          roles: Array.isArray(data.roles)
            ? (data.roles.filter((r) => r === 'player' || r === 'developer') as UserProfile['roles'])
            : ['player'],
          mascotWelcomeSeen: Boolean(data.mascotWelcomeSeen),
          dmNotificationsEnabled:
            typeof data.dmNotificationsEnabled === 'boolean' ? data.dmNotificationsEnabled : true,
          accountStatus: (['active', 'restricted', 'suspended'].includes(String(data.accountStatus))
            ? String(data.accountStatus)
            : 'active') as UserAccountStatus,
          messagingRestrictedUntil: toIso(data.messagingRestrictedUntil),
          completedAt: String(data.completedAt ?? ''),
        };
        return profile;
      })
      .filter((u) => u.uid !== excludeUid && Boolean(u.username))
      .filter((u) => {
        if (!term) return true;
        return (
          u.username.toLowerCase().includes(term) ||
          u.displayName.toLowerCase().includes(term) ||
          u.bio.toLowerCase().includes(term)
        );
      })
      .sort((a, b) => a.username.localeCompare(b.username));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateDmNotificationPreference(
  uid: string,
  enabled: boolean
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      dmNotificationsEnabled: enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Real-Time Subscriptions ----
export function subscribeToConversations(
  uid: string,
  onUpdate: (conversations: Conversation[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations'),
    where('participantIds', 'array-contains', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapConversationDoc(d.id, d.data()))
        .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
      onUpdate(list);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToMessages(
  conversationId: string,
  onUpdate: (messages: ChatMessage[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(120)
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => mapMessageDoc(d.id, d.data())));
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

// ---- Block / Unblock Controls ----
export async function fetchBlockedUsers(uid: string): Promise<BlockedUserEntry[]> {
  const path = `users/${uid}/blocks`;
  try {
    const q = query(collection(db, 'users', uid, 'blocks'), where('blockerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        blockerId: String(data.blockerId ?? uid),
        blockedUid: String(data.blockedUid ?? d.id),
        blockedUsername: String(data.blockedUsername ?? ''),
        blockedDisplayName: String(data.blockedDisplayName ?? ''),
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function checkBlockStatusBetween(
  currentUid: string,
  otherUid: string
): Promise<{ iBlockedThem: boolean; theyBlockedMe: boolean }> {
  try {
    const [aSnap, bSnap] = await Promise.all([
      getDoc(doc(db, 'users', currentUid, 'blocks', otherUid)),
      getDoc(doc(db, 'users', otherUid, 'blocks', currentUid)),
    ]);
    return {
      iBlockedThem: aSnap.exists(),
      theyBlockedMe: bSnap.exists(),
    };
  } catch {
    return { iBlockedThem: false, theyBlockedMe: false };
  }
}

export async function blockUser(
  blockerUid: string,
  target: { uid: string; username: string; displayName: string }
): Promise<BlockedUserEntry> {
  const path = `users/${blockerUid}/blocks/${target.uid}`;
  try {
    await setDoc(doc(db, 'users', blockerUid, 'blocks', target.uid), {
      blockerId: blockerUid,
      blockedUid: target.uid,
      blockedUsername: (target.username || '').slice(0, 40),
      blockedDisplayName: (target.displayName || target.username || '').slice(0, 60),
      createdAt: serverTimestamp(),
    });
    return {
      blockerId: blockerUid,
      blockedUid: target.uid,
      blockedUsername: target.username,
      blockedDisplayName: target.displayName,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function unblockUser(blockerUid: string, targetUid: string): Promise<void> {
  const path = `users/${blockerUid}/blocks/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'users', blockerUid, 'blocks', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Conversations & Moderated Message Delivery ----
export async function getOrCreateConversation(
  me: UserProfile & { uid: string },
  peer: UserProfile & { uid: string }
): Promise<Conversation> {
  if (me.uid === peer.uid) {
    throw new Error('You cannot start a conversation with yourself.');
  }
  const convId = buildConversationId(me.uid, peer.uid);
  const path = `conversations/${convId}`;

  const [iBlocked, theyBlocked] = await Promise.all([
    getDoc(doc(db, 'users', me.uid, 'blocks', peer.uid)),
    getDoc(doc(db, 'users', peer.uid, 'blocks', me.uid)),
  ]);
  if (iBlocked.exists()) {
    throw new Error(`You have blocked @${peer.username}. Unblock them to send a message.`);
  }
  if (theyBlocked.exists()) {
    throw new Error(`You cannot message @${peer.username} right now.`);
  }

  try {
    const existingSnap = await getDoc(doc(db, 'conversations', convId));
    if (existingSnap.exists()) {
      return mapConversationDoc(existingSnap.id, existingSnap.data());
    }
  } catch {
    // Proceed to create if not found
  }

  const [a, b] = [me, peer].sort((x, y) => x.uid.localeCompare(y.uid));
  const payload = {
    id: convId,
    participantIds: [a.uid, b.uid],
    participantAId: a.uid,
    participantBId: b.uid,
    participantAName: (a.displayName || a.username).slice(0, 60),
    participantBName: (b.displayName || b.username).slice(0, 60),
    participantAUsername: a.username.slice(0, 40),
    participantBUsername: b.username.slice(0, 40),
    participantAAvatarId: (a.avatarId || 'indie-orange').slice(0, 40),
    participantBAvatarId: (b.avatarId || 'indie-blue').slice(0, 40),
    participantAPhotoUrl: safeAvatarUrl(a.photoUrl),
    participantBPhotoUrl: safeAvatarUrl(b.photoUrl),
    lastMessageText: '',
    lastMessageSenderId: '',
    lastMessageAt: serverTimestamp(),
    unreadCountA: 0,
    unreadCountB: 0,
    lastReadAtA: '',
    lastReadAtB: '',
    deletedByA: false,
    deletedByB: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'conversations', convId), payload);
    const nowIso = new Date().toISOString();
    return {
      ...payload,
      lastMessageAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function moderateMessageOnServer(text: string): Promise<ServerModerationResult> {
  const token = await getIdTokenOrThrow();
  const resp = await fetch('/api/messages/moderate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ text }),
  });

  if (resp.status === 401 || resp.status === 403) {
    const body = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Please sign in again to send messages.');
  }

  const data = (await resp.json()) as ServerModerationResult;
  return data;
}

async function logModerationEvent(params: {
  userId: string;
  username: string;
  conversationId: string;
  category: ModerationCategory;
  severity: ModerationSeverity;
  eventCode: string;
  actionTaken: 'blocked' | 'rate_limited';
}): Promise<void> {
  const eventId = makeDocId('mod');
  try {
    await setDoc(doc(db, 'moderationEvents', eventId), {
      id: eventId,
      userId: params.userId,
      username: params.username.slice(0, 40),
      conversationId: params.conversationId.slice(0, 128),
      category: params.category,
      severity: params.severity,
      eventCode: params.eventCode.slice(0, 64),
      actionTaken: params.actionTaken,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit record failure
  }
}

export async function sendModeratedMessage(params: {
  conversation: Conversation;
  sender: UserProfile & { uid: string };
  text: string;
}): Promise<{
  sent: boolean;
  message?: ChatMessage;
  warning?: string;
  rateLimited?: boolean;
  retryAfterMs?: number;
}> {
  const { conversation, sender, text } = params;
  const peer = getConversationPeer(conversation, sender.uid);

  // 1. Server-side validation, obfuscation-resistant moderation & rate limiting
  const modResult = await moderateMessageOnServer(text);
  if (!modResult.allowed) {
    if (modResult.category && (modResult.severity === 'mild' || modResult.severity === 'severe')) {
      void logModerationEvent({
        userId: sender.uid,
        username: sender.username,
        conversationId: conversation.id,
        category: modResult.category,
        severity: modResult.severity,
        eventCode: modResult.eventCode || 'blocked_language',
        actionTaken: modResult.rateLimited ? 'rate_limited' : 'blocked',
      });
    }
    return {
      sent: false,
      warning:
        modResult.warning ||
        "Blip: Let's keep Indie friendly! Your message contains language that isn't allowed. Please rewrite it.",
      rateLimited: modResult.rateLimited,
      retryAfterMs: modResult.retryAfterMs,
    };
  }

  const sanitizedText = (modResult.sanitizedText || text.trim()).slice(0, 1000);
  const messageId = makeDocId('msg');
  const preview = sanitizedText.slice(0, 240);
  const isA = conversation.participantAId === sender.uid;

  try {
    const batch = writeBatch(db);
    const msgRef = doc(db, 'conversations', conversation.id, 'messages', messageId);
    const convRef = doc(db, 'conversations', conversation.id);

    batch.set(msgRef, {
      id: messageId,
      conversationId: conversation.id,
      senderId: sender.uid,
      recipientId: peer.peerId,
      text: sanitizedText,
      status: 'delivered',
      moderationChecked: true,
      readAt: '',
      createdAt: serverTimestamp(),
    });

    const profilePatch = isA
      ? {
          participantAName: (sender.displayName || sender.username).slice(0, 60),
          participantAUsername: sender.username.slice(0, 40),
          participantAAvatarId: (sender.avatarId || 'indie-orange').slice(0, 40),
          participantAPhotoUrl: safeAvatarUrl(sender.photoUrl),
          unreadCountB: increment(1),
          deletedByB: false,
        }
      : {
          participantBName: (sender.displayName || sender.username).slice(0, 60),
          participantBUsername: sender.username.slice(0, 40),
          participantBAvatarId: (sender.avatarId || 'indie-blue').slice(0, 40),
          participantBPhotoUrl: safeAvatarUrl(sender.photoUrl),
          unreadCountA: increment(1),
          deletedByA: false,
        };

    batch.update(convRef, {
      ...profilePatch,
      lastMessageText: preview,
      lastMessageSenderId: sender.uid,
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    // Create ONE deduplicated Blip notification for the recipient if they haven't disabled DM alerts
    try {
      const recipientSnap = await getDoc(doc(db, 'users', peer.peerId));
      const dmEnabled =
        !recipientSnap.exists() || recipientSnap.data().dmNotificationsEnabled !== false;
      const recipientAlreadyUnread = isA
        ? conversation.unreadCountB > 0
        : conversation.unreadCountA > 0;
      if (dmEnabled && !recipientAlreadyUnread) {
        const notifId = `dm_${conversation.id}_${sender.uid}`.slice(0, 128);
        const existingNotif = await getDoc(
          doc(db, 'users', peer.peerId, 'notifications', notifId)
        );
        if (!existingNotif.exists() || existingNotif.data().read === true) {
          const freshId = existingNotif.exists() ? makeDocId('ntf') : notifId;
          await setDoc(doc(db, 'users', peer.peerId, 'notifications', freshId), {
            id: freshId,
            userId: peer.peerId,
            type: 'new_message',
            gameId: conversation.id,
            gameTitle: `@${sender.username}`.slice(0, 80),
            conversationId: conversation.id,
            senderId: sender.uid,
            senderUsername: sender.username.slice(0, 40),
            title: `New message from @${sender.username}`.slice(0, 120),
            message: preview.slice(0, 240),
            sender: 'blip',
            actionLabel: 'Open Chat',
            actionTarget: 'open_conversation',
            feedback: preview.slice(0, 240),
            dedupeKey: notifId,
            read: false,
            createdAt: serverTimestamp(),
          });
        }
      }
    } catch {
      // Do not fail message delivery if notification write is skipped
    }

    return {
      sent: true,
      message: {
        id: messageId,
        conversationId: conversation.id,
        senderId: sender.uid,
        recipientId: peer.peerId,
        text: sanitizedText,
        status: 'delivered',
        moderationChecked: true,
        readAt: '',
        createdAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${conversation.id}`);
  }
}

export async function markConversationRead(
  conversation: Conversation,
  currentUid: string,
  unreadMessages: ChatMessage[]
): Promise<void> {
  const isA = conversation.participantAId === currentUid;
  const nowIso = new Date().toISOString();
  const hasUnreadCount = isA ? conversation.unreadCountA > 0 : conversation.unreadCountB > 0;
  const toMark = unreadMessages.filter(
    (m) => m.recipientId === currentUid && m.status !== 'read'
  );
  if (!hasUnreadCount && toMark.length === 0) return;

  try {
    const batch = writeBatch(db);
    if (hasUnreadCount) {
      batch.update(doc(db, 'conversations', conversation.id), {
        ...(isA
          ? { unreadCountA: 0, lastReadAtA: nowIso }
          : { unreadCountB: 0, lastReadAtB: nowIso }),
        updatedAt: serverTimestamp(),
      });
    }
    for (const msg of toMark.slice(0, 40)) {
      batch.update(doc(db, 'conversations', conversation.id, 'messages', msg.id), {
        status: 'read',
        readAt: nowIso,
      });
    }
    await batch.commit();
  } catch {
    // Non-fatal read receipt failure
  }
}

export async function hideConversationForUser(
  conversation: Conversation,
  currentUid: string
): Promise<void> {
  const isA = conversation.participantAId === currentUid;
  const path = `conversations/${conversation.id}`;
  try {
    await updateDoc(doc(db, 'conversations', conversation.id), {
      ...(isA
        ? { deletedByA: true, unreadCountA: 0 }
        : { deletedByB: true, unreadCountB: 0 }),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Safety Reports ----
export async function submitModerationReport(params: {
  reporterId: string;
  reporterUsername: string;
  targetUserId: string;
  targetUsername: string;
  reportType: ModerationReportType;
  conversationId?: string;
  messageId?: string;
  reportedMessageText?: string;
  reportedMessageSentAt?: string;
  reason: string;
  details: string;
}): Promise<ModerationReport> {
  const reportId = makeDocId('rpt');
  const path = `moderationReports/${reportId}`;
  const nowIso = new Date().toISOString();

  const payload = {
    id: reportId,
    reporterId: params.reporterId,
    reporterUsername: params.reporterUsername.slice(0, 40),
    targetUserId: params.targetUserId,
    targetUsername: params.targetUsername.slice(0, 40),
    reportType: params.reportType,
    conversationId: (params.conversationId || '').slice(0, 128),
    messageId: (params.messageId || '').slice(0, 128),
    reportedMessageText: (params.reportedMessageText || '').slice(0, 1000),
    reportedMessageSentAt: (params.reportedMessageSentAt || '').slice(0, 64),
    reason: params.reason.trim().slice(0, 120),
    details: params.details.trim().slice(0, 1000),
    status: 'open' as ModerationReportStatus,
    assistantFlagged: false,
    assistantNotes: '',
    reviewedBy: '',
    reviewedByName: '',
    reviewedAt: '',
    actionTaken: '' as ModerationEnforcementAction,
    resolutionNotes: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'moderationReports', reportId), payload);
    return {
      ...payload,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---- Admin Moderation Queue, Audit & Dictionary ----
function mapReportDoc(id: string, d: Record<string, unknown>): ModerationReport {
  return {
    id: String(d.id ?? id),
    reporterId: String(d.reporterId ?? ''),
    reporterUsername: String(d.reporterUsername ?? ''),
    targetUserId: String(d.targetUserId ?? ''),
    targetUsername: String(d.targetUsername ?? ''),
    reportType: (d.reportType === 'message' ? 'message' : 'user') as ModerationReportType,
    conversationId: String(d.conversationId ?? ''),
    messageId: String(d.messageId ?? ''),
    reportedMessageText: String(d.reportedMessageText ?? ''),
    reportedMessageSentAt: String(d.reportedMessageSentAt ?? ''),
    reason: String(d.reason ?? ''),
    details: String(d.details ?? ''),
    status: (['open', 'reviewing', 'resolved', 'dismissed'].includes(String(d.status))
      ? String(d.status)
      : 'open') as ModerationReportStatus,
    assistantFlagged: Boolean(d.assistantFlagged),
    assistantNotes: String(d.assistantNotes ?? ''),
    reviewedBy: String(d.reviewedBy ?? ''),
    reviewedByName: String(d.reviewedByName ?? ''),
    reviewedAt: String(d.reviewedAt ?? ''),
    actionTaken: String(d.actionTaken ?? '') as ModerationEnforcementAction,
    resolutionNotes: String(d.resolutionNotes ?? ''),
    createdAt: toIso(d.createdAt) || new Date().toISOString(),
    updatedAt: toIso(d.updatedAt) || new Date().toISOString(),
  };
}

export async function fetchModerationReports(maxCount = 120): Promise<ModerationReport[]> {
  const path = 'moderationReports';
  try {
    const snap = await getDocs(query(collection(db, path), limit(maxCount)));
    return snap.docs
      .map((d) => mapReportDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchModerationEvents(maxCount = 120): Promise<ModerationEventEntry[]> {
  const path = 'moderationEvents';
  try {
    const snap = await getDocs(query(collection(db, path), limit(maxCount)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          userId: String(data.userId ?? ''),
          username: String(data.username ?? ''),
          conversationId: String(data.conversationId ?? ''),
          category: (data.category || 'profanity') as ModerationCategory,
          severity: (data.severity === 'severe' ? 'severe' : 'mild') as ModerationSeverity,
          eventCode: String(data.eventCode ?? ''),
          actionTaken: (data.actionTaken === 'rate_limited' ? 'rate_limited' : 'blocked') as
            | 'blocked'
            | 'rate_limited',
          createdAt: toIso(data.createdAt) || new Date().toISOString(),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

async function appendModerationAuditLog(params: {
  actorId: string;
  actorName: string;
  actorRole: AdminRole;
  action: AdminActivityAction;
  targetType: 'report' | 'user' | 'dictionary';
  targetId: string;
  targetLabel: string;
  details: string;
}): Promise<void> {
  const activityId = makeDocId('act');
  await setDoc(doc(db, 'adminActivity', activityId), {
    id: activityId,
    actorId: params.actorId,
    actorName: params.actorName.slice(0, 60),
    actorRole: params.actorRole,
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId.slice(0, 128),
    targetLabel: params.targetLabel.slice(0, 120),
    details: params.details.slice(0, 1000),
    createdAt: serverTimestamp(),
  });
}

export async function flagReportAsAssistant(params: {
  report: ModerationReport;
  actorUid: string;
  actorName: string;
  actorRole: AdminRole;
  flagged: boolean;
  notes: string;
}): Promise<ModerationReport> {
  const path = `moderationReports/${params.report.id}`;
  try {
    await updateDoc(doc(db, 'moderationReports', params.report.id), {
      assistantFlagged: params.flagged,
      assistantNotes: params.notes.trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
    await appendModerationAuditLog({
      actorId: params.actorUid,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: 'report_flagged',
      targetType: 'report',
      targetId: params.report.id,
      targetLabel: `Report on @${params.report.targetUsername}`,
      details: `${params.flagged ? 'Flagged' : 'Updated notes'}: ${params.notes.trim() || params.report.reason}`,
    });
    return {
      ...params.report,
      assistantFlagged: params.flagged,
      assistantNotes: params.notes.trim(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function enforceModerationReportAction(params: {
  report: ModerationReport;
  actorUid: string;
  actorName: string;
  actorRole: AdminRole;
  action: Exclude<ModerationEnforcementAction, ''>;
  resolutionNotes: string;
}): Promise<ModerationReport> {
  const { report, actorUid, actorName, actorRole, action, resolutionNotes } = params;
  const nowIso = new Date().toISOString();
  const nextStatus: ModerationReportStatus = action === 'dismissed' ? 'dismissed' : 'resolved';
  const cleanNotes = resolutionNotes.trim().slice(0, 1000);

  try {
    await updateDoc(doc(db, 'moderationReports', report.id), {
      status: nextStatus,
      actionTaken: action,
      resolutionNotes: cleanNotes,
      reviewedBy: actorUid,
      reviewedByName: actorName.slice(0, 60),
      reviewedAt: nowIso,
      updatedAt: serverTimestamp(),
    });

    const userRef = doc(db, 'users', report.targetUserId);
    let auditAction: AdminActivityAction = 'report_dismissed';
    let blipTitle = '';
    let blipMessage = '';

    if (action === 'warned') {
      auditAction = 'user_warned';
      await updateDoc(userRef, {
        warningCount: increment(1),
        moderationNotes: (cleanNotes || `Warning issued regarding: ${report.reason}`).slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      blipTitle = "Blip: A friendly reminder about Indie's guidelines";
      blipMessage = `Hey @${report.targetUsername},\n\nOur moderation team reviewed a recent report and issued a warning for your account.\n\nNote from our team:\n${cleanNotes || report.reason}\n\nPlease help us keep Indie welcoming and respectful for everyone!`;
    } else if (action === 'restricted_24h' || action === 'restricted_7d') {
      auditAction = 'user_restricted';
      const hours = action === 'restricted_24h' ? 24 : 24 * 7;
      const untilDate = new Date(Date.now() + hours * 3600_000);
      await updateDoc(userRef, {
        accountStatus: 'active',
        messagingRestrictedUntil: Timestamp.fromDate(untilDate),
        warningCount: increment(1),
        moderationNotes: (
          cleanNotes || `Messaging restricted until ${untilDate.toLocaleString()}`
        ).slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      const label = action === 'restricted_24h' ? '24 hours' : '7 days';
      blipTitle = 'Blip: Direct messaging temporarily restricted';
      blipMessage = `Hey @${report.targetUsername},\n\nYour direct messaging privileges have been temporarily paused for ${label} following a moderation review.\n\nReason:\n${cleanNotes || report.reason}\n\nYour messaging access will resume after ${untilDate.toLocaleString()}.`;
    } else if (action === 'suspended') {
      auditAction = 'user_suspended';
      await updateDoc(userRef, {
        accountStatus: 'suspended',
        moderationNotes: (cleanNotes || `Account suspended: ${report.reason}`).slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      blipTitle = 'Blip: Account messaging & safety restriction';
      blipMessage = `Hey @${report.targetUsername},\n\nYour account has been suspended by Indie moderation following a review.\n\nDetails:\n${cleanNotes || report.reason}`;
    } else if (action === 'restored') {
      auditAction = 'user_restored';
      await updateDoc(userRef, {
        accountStatus: 'active',
        messagingRestrictedUntil: Timestamp.fromMillis(0),
        moderationNotes: (cleanNotes || 'Account restored to good standing.').slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      blipTitle = 'Blip: Your account access has been restored';
      blipMessage = `Hey @${report.targetUsername},\n\nGood news! Our moderation team has restored your Indie messaging access.\n\nThanks for helping keep Indie friendly!`;
    }

    if (blipTitle && blipMessage) {
      const notifId = makeDocId('ntf');
      await setDoc(doc(db, 'users', report.targetUserId, 'notifications', notifId), {
        id: notifId,
        userId: report.targetUserId,
        type: 'moderation_warning',
        gameId: report.id,
        gameTitle: 'Indie Safety Team',
        conversationId: report.conversationId || '',
        senderId: actorUid,
        senderUsername: actorName.slice(0, 40),
        title: blipTitle.slice(0, 120),
        message: blipMessage.slice(0, 2500),
        sender: 'blip',
        actionLabel: 'Got it',
        actionTarget: 'none',
        feedback: (cleanNotes || report.reason).slice(0, 1500),
        dedupeKey: `mod_${report.id}_${action}`,
        read: false,
        createdAt: serverTimestamp(),
      });
    }

    await appendModerationAuditLog({
      actorId: actorUid,
      actorName,
      actorRole,
      action: auditAction,
      targetType: action === 'dismissed' ? 'report' : 'user',
      targetId: action === 'dismissed' ? report.id : report.targetUserId,
      targetLabel: `@${report.targetUsername} (${action.replace(/_/g, ' ')})`,
      details: cleanNotes || report.reason,
    });

    return {
      ...report,
      status: nextStatus,
      actionTaken: action,
      resolutionNotes: cleanNotes,
      reviewedBy: actorUid,
      reviewedByName: actorName,
      reviewedAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `moderationReports/${report.id}`);
  }
}

// ---- Admin-Only Configurable Moderation Dictionary ----
export async function fetchModerationDictionary(): Promise<ModerationDictionaryTerm[]> {
  const path = 'moderationDictionary';
  try {
    const snap = await getDocs(query(collection(db, path), limit(300)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          term: String(data.term ?? ''),
          category: (data.category || 'profanity') as ModerationCategory,
          severity: (data.severity === 'severe' ? 'severe' : 'mild') as ModerationSeverity,
          matchMode: (data.matchMode === 'phrase' ? 'phrase' : 'word') as 'word' | 'phrase',
          enabled: Boolean(data.enabled),
          addedBy: String(data.addedBy ?? ''),
          addedByName: String(data.addedByName ?? ''),
          createdAt: toIso(data.createdAt),
          updatedAt: toIso(data.updatedAt),
        };
      })
      .sort((a, b) => a.term.localeCompare(b.term));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncDictionaryToServer(
  terms: ModerationDictionaryTerm[]
): Promise<{ count: number; syncedAt: string }> {
  const token = await getIdTokenOrThrow();
  const resp = await fetch('/api/moderation/dictionary/sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      terms: terms.map((t) => ({
        id: t.id,
        term: t.term,
        category: t.category,
        severity: t.severity,
        matchMode: t.matchMode,
        enabled: t.enabled,
      })),
    }),
  });
  if (!resp.ok) {
    const body = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Could not sync moderation dictionary to server.');
  }
  return (await resp.json()) as { count: number; syncedAt: string };
}

export async function fetchServerDictionaryStatus(): Promise<ServerDictionaryStatus> {
  const token = await getIdTokenOrThrow();
  const resp = await fetch('/api/moderation/dictionary/status', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    throw new Error('Could not read moderation server status.');
  }
  return (await resp.json()) as ServerDictionaryStatus;
}

export async function testPhraseOnServer(text: string): Promise<ServerModerationResult> {
  const token = await getIdTokenOrThrow();
  const resp = await fetch('/api/moderation/dictionary/test', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ text }),
  });
  if (!resp.ok) {
    throw new Error('Could not test phrase.');
  }
  return (await resp.json()) as ServerModerationResult;
}

export async function addModerationDictionaryTerm(params: {
  term: string;
  category: ModerationCategory;
  severity: ModerationSeverity;
  matchMode: 'word' | 'phrase';
  actorUid: string;
  actorName: string;
  actorRole: AdminRole;
  existingTerms: ModerationDictionaryTerm[];
}): Promise<ModerationDictionaryTerm> {
  const termId = makeDocId('trm');
  const cleanTerm = params.term.trim().toLowerCase().slice(0, 80);
  const nowIso = new Date().toISOString();
  try {
    await setDoc(doc(db, 'moderationDictionary', termId), {
      id: termId,
      term: cleanTerm,
      category: params.category,
      severity: params.severity,
      matchMode: params.matchMode,
      enabled: true,
      addedBy: params.actorUid,
      addedByName: params.actorName.slice(0, 60),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const created: ModerationDictionaryTerm = {
      id: termId,
      term: cleanTerm,
      category: params.category,
      severity: params.severity,
      matchMode: params.matchMode,
      enabled: true,
      addedBy: params.actorUid,
      addedByName: params.actorName,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await syncDictionaryToServer([...params.existingTerms, created]).catch(() => {});
    await appendModerationAuditLog({
      actorId: params.actorUid,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: 'dictionary_term_added',
      targetType: 'dictionary',
      targetId: termId,
      targetLabel: `Filter rule (${params.category})`,
      details: `Added ${params.severity} ${params.matchMode} rule.`,
    });
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `moderationDictionary/${termId}`);
  }
}

export async function toggleModerationDictionaryTerm(params: {
  term: ModerationDictionaryTerm;
  enabled: boolean;
  actorUid: string;
  actorName: string;
  actorRole: AdminRole;
  existingTerms: ModerationDictionaryTerm[];
}): Promise<ModerationDictionaryTerm> {
  try {
    await updateDoc(doc(db, 'moderationDictionary', params.term.id), {
      enabled: params.enabled,
      updatedAt: serverTimestamp(),
    });
    const updated: ModerationDictionaryTerm = {
      ...params.term,
      enabled: params.enabled,
      updatedAt: new Date().toISOString(),
    };
    await syncDictionaryToServer(
      params.existingTerms.map((t) => (t.id === updated.id ? updated : t))
    ).catch(() => {});
    await appendModerationAuditLog({
      actorId: params.actorUid,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: 'dictionary_term_updated',
      targetType: 'dictionary',
      targetId: updated.id,
      targetLabel: `Filter rule (${updated.category})`,
      details: `${params.enabled ? 'Enabled' : 'Disabled'} ${updated.matchMode} rule.`,
    });
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `moderationDictionary/${params.term.id}`);
  }
}

export async function deleteModerationDictionaryTerm(params: {
  term: ModerationDictionaryTerm;
  actorUid: string;
  actorName: string;
  actorRole: AdminRole;
  existingTerms: ModerationDictionaryTerm[];
}): Promise<void> {
  try {
    await deleteDoc(doc(db, 'moderationDictionary', params.term.id));
    await syncDictionaryToServer(
      params.existingTerms.filter((t) => t.id !== params.term.id)
    ).catch(() => {});
    await appendModerationAuditLog({
      actorId: params.actorUid,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: 'dictionary_term_deleted',
      targetType: 'dictionary',
      targetId: params.term.id,
      targetLabel: `Filter rule (${params.term.category})`,
      details: `Removed ${params.term.matchMode} rule.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `moderationDictionary/${params.term.id}`);
  }
}
