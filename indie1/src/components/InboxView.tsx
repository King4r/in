import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Check,
  CheckCheck,
  Flag,
  Loader2,
  MessageCircle,
  Search,
  Send,
  ShieldAlert,
  SquarePen,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  BlockedUserEntry,
  ChatMessage,
  Conversation,
  ModerationReportType,
  UserProfile,
} from '../types';
import {
  blockUser,
  checkBlockStatusBetween,
  getConversationPeer,
  getOrCreateConversation,
  hideConversationForUser,
  markConversationRead,
  searchIndieMembers,
  sendModeratedMessage,
  submitModerationReport,
  subscribeToMessages,
  unblockUser,
} from '../lib/messagingStore';
import { getFriendlyError } from '../lib/imageUtils';
import { UserAvatar } from './UserAvatar';
import { MASCOT_ASSET_PATH, MascotGuide } from './onboarding/MascotGuide';
import { ConfirmSafetyModal, ReportSafetyModal } from './SafetyActionModals';

interface InboxViewProps {
  currentUid: string;
  profile: UserProfile;
  conversations: Conversation[];
  conversationsLoading: boolean;
  activeConversationId: string | null;
  blockedUsers: BlockedUserEntry[];
  onSelectConversation: (conversationId: string | null) => void;
  onBlockedUsersChange: (next: BlockedUserEntry[]) => void;
  onOpenUserProfile?: (uid: string) => void;
  onToast: (msg: string) => void;
}

function formatMessageTime(iso: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    const diffMs = Date.now() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Now';
    if (diffMin < 60) return `${diffMin}m`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d`;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

function formatBubbleTime(iso: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function InboxView({
  currentUid,
  profile,
  conversations,
  conversationsLoading,
  activeConversationId,
  blockedUsers,
  onSelectConversation,
  onBlockedUsersChange,
  onOpenUserProfile,
  onToast,
}: InboxViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState('');

  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [blipWarning, setBlipWarning] = useState('');
  const [sendCooldownUntil, setSendCooldownUntil] = useState(0);

  const [peerBlockState, setPeerBlockState] = useState({
    iBlockedThem: false,
    theyBlockedMe: false,
  });

  // New conversation picker modal
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberResults, setMemberResults] = useState<UserProfile[]>([]);
  const [memberLoading, setMemberLoading] = useState(false);
  const [startingChatUid, setStartingChatUid] = useState<string | null>(null);
  const [newChatError, setNewChatError] = useState('');

  // Safety confirmation & report dialogs
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    variant: 'block' | 'delete_conversation';
  }>({ open: false, variant: 'block' });
  const [safetyBusy, setSafetyBusy] = useState(false);
  const [reportState, setReportState] = useState<{
    open: boolean;
    reportType: ModerationReportType;
    messageId?: string;
    messageText?: string;
    messageSentAt?: string;
  }>({ open: false, reportType: 'user' });

  const [showBlockedList, setShowBlockedList] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const visibleConversations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase().replace(/^@/, '');
    return conversations.filter((conv) => {
      const peer = getConversationPeer(conv, currentUid);
      if (peer.isDeletedForMe && conv.id !== activeConversationId) return false;
      if (!q) return true;
      return (
        peer.peerName.toLowerCase().includes(q) ||
        peer.peerUsername.toLowerCase().includes(q) ||
        conv.lastMessageText.toLowerCase().includes(q)
      );
    });
  }, [conversations, currentUid, searchTerm, activeConversationId]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const activePeer = useMemo(
    () => (activeConversation ? getConversationPeer(activeConversation, currentUid) : null),
    [activeConversation, currentUid]
  );

  const accountRestricted = useMemo(() => {
    if (profile.accountStatus === 'suspended') {
      return 'Your account is currently suspended from sending direct messages.';
    }
    if (profile.messagingRestrictedUntil) {
      const until = new Date(profile.messagingRestrictedUntil);
      if (!Number.isNaN(until.getTime()) && until.getTime() > Date.now()) {
        return `Your messaging privileges are paused until ${until.toLocaleString()}.`;
      }
    }
    return '';
  }, [profile.accountStatus, profile.messagingRestrictedUntil]);

  // Real-time messages listener for the active conversation
  useEffect(() => {
    setBlipWarning('');
    setMessagesError('');
    if (!activeConversationId) {
      setMessages([]);
      setMessagesLoading(false);
      return;
    }

    setMessagesLoading(true);
    const unsub = subscribeToMessages(
      activeConversationId,
      (list) => {
        setMessages(list);
        setMessagesLoading(false);
      },
      (err) => {
        setMessagesError(getFriendlyError(err, 'Could not load conversation messages.'));
        setMessagesLoading(false);
      }
    );

    return () => unsub();
  }, [activeConversationId]);

  // Check directional block status whenever active peer changes
  useEffect(() => {
    if (!activePeer?.peerId) {
      setPeerBlockState({ iBlockedThem: false, theyBlockedMe: false });
      return;
    }
    const localBlocked = blockedUsers.some((b) => b.blockedUid === activePeer.peerId);
    setPeerBlockState((prev) => ({ ...prev, iBlockedThem: localBlocked }));
    let active = true;
    void checkBlockStatusBetween(currentUid, activePeer.peerId).then((status) => {
      if (active) setPeerBlockState(status);
    });
    return () => {
      active = false;
    };
  }, [currentUid, activePeer?.peerId, blockedUsers]);

  // Auto mark unread messages read while viewing conversation
  useEffect(() => {
    if (!activeConversation || messages.length === 0) return;
    const unreadIncoming = messages.filter(
      (m) => m.recipientId === currentUid && m.status !== 'read'
    );
    const peer = getConversationPeer(activeConversation, currentUid);
    if (unreadIncoming.length > 0 || peer.myUnread > 0) {
      void markConversationRead(activeConversation, currentUid, unreadIncoming);
    }
  }, [activeConversation?.id, activeConversation?.unreadCountA, activeConversation?.unreadCountB, messages.length, currentUid]);

  // Auto-scroll to latest message
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, activeConversationId]);

  // Search members when new chat modal is open
  useEffect(() => {
    if (!newChatOpen) return;
    let active = true;
    setMemberLoading(true);
    setNewChatError('');
    const timer = window.setTimeout(() => {
      void searchIndieMembers(memberSearch, currentUid, 40)
        .then((list) => {
          if (active) setMemberResults(list);
        })
        .catch((err) => {
          if (active) setNewChatError(getFriendlyError(err, 'Could not load members.'));
        })
        .finally(() => {
          if (active) setMemberLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [newChatOpen, memberSearch, currentUid]);

  const handleStartConversation = async (member: UserProfile) => {
    if (!member.uid || startingChatUid) return;
    setStartingChatUid(member.uid);
    setNewChatError('');
    try {
      const conv = await getOrCreateConversation(
        { ...profile, uid: currentUid },
        { ...member, uid: member.uid }
      );
      setNewChatOpen(false);
      setMemberSearch('');
      onSelectConversation(conv.id);
      window.setTimeout(() => inputRef.current?.focus(), 100);
    } catch (err) {
      setNewChatError(getFriendlyError(err, 'Could not start conversation.'));
    } finally {
      setStartingChatUid(null);
    }
  };

  const handleSendMessage = useCallback(async () => {
    if (!activeConversation || !activePeer || sending) return;
    const trimmed = draftText.trim();
    if (!trimmed) return;
    if (Date.now() < sendCooldownUntil) {
      setBlipWarning('Blip: Slow down a little! Please wait a moment before sending again.');
      return;
    }

    setSending(true);
    setBlipWarning('');
    setMessagesError('');

    try {
      const result = await sendModeratedMessage({
        conversation: activeConversation,
        sender: { ...profile, uid: currentUid },
        text: trimmed,
      });

      if (!result.sent) {
        setBlipWarning(
          result.warning ||
            "Blip: Let's keep Indie friendly! Your message contains language that isn't allowed. Please rewrite it."
        );
        if (result.retryAfterMs && result.retryAfterMs > 0) {
          setSendCooldownUntil(Date.now() + result.retryAfterMs);
        }
        return;
      }

      setDraftText('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    } catch (err) {
      setMessagesError(
        getFriendlyError(err, 'Could not send your message. Please try again.')
      );
    } finally {
      setSending(false);
    }
  }, [activeConversation, activePeer, draftText, sending, sendCooldownUntil, profile, currentUid]);

  const handleToggleBlock = async () => {
    if (!activePeer) return;
    setSafetyBusy(true);
    try {
      if (peerBlockState.iBlockedThem) {
        await unblockUser(currentUid, activePeer.peerId);
        onBlockedUsersChange(blockedUsers.filter((b) => b.blockedUid !== activePeer.peerId));
        setPeerBlockState((prev) => ({ ...prev, iBlockedThem: false }));
        onToast(`Unblocked @${activePeer.peerUsername}`);
      } else {
        const entry = await blockUser(currentUid, {
          uid: activePeer.peerId,
          username: activePeer.peerUsername,
          displayName: activePeer.peerName,
        });
        onBlockedUsersChange([entry, ...blockedUsers.filter((b) => b.blockedUid !== entry.blockedUid)]);
        setPeerBlockState((prev) => ({ ...prev, iBlockedThem: true }));
        setConfirmState({ open: false, variant: 'block' });
        onToast(`Blocked @${activePeer.peerUsername}`);
      }
    } catch (err) {
      onToast(getFriendlyError(err, 'Could not update block status.'));
    } finally {
      setSafetyBusy(false);
    }
  };

  const handleDeleteConversation = async () => {
    if (!activeConversation || !activePeer) return;
    setSafetyBusy(true);
    try {
      await hideConversationForUser(activeConversation, currentUid);
      setConfirmState({ open: false, variant: 'delete_conversation' });
      onSelectConversation(null);
      onToast(`Removed chat with @${activePeer.peerUsername} from your inbox`);
    } catch (err) {
      onToast(getFriendlyError(err, 'Could not delete conversation.'));
    } finally {
      setSafetyBusy(false);
    }
  };

  const handleSubmitReport = async (reason: string, details: string) => {
    if (!activeConversation || !activePeer) return;
    await submitModerationReport({
      reporterId: currentUid,
      reporterUsername: profile.username,
      targetUserId: activePeer.peerId,
      targetUsername: activePeer.peerUsername,
      reportType: reportState.reportType,
      conversationId: activeConversation.id,
      messageId: reportState.messageId || '',
      reportedMessageText: reportState.messageText || '',
      reportedMessageSentAt: reportState.messageSentAt || '',
      reason,
      details,
    });
    onToast('Report sent privately to the Indie moderation team.');
  };

  const handleUnblockFromList = async (entry: BlockedUserEntry) => {
    try {
      await unblockUser(currentUid, entry.blockedUid);
      onBlockedUsersChange(blockedUsers.filter((b) => b.blockedUid !== entry.blockedUid));
      onToast(`Unblocked @${entry.blockedUsername}`);
    } catch (err) {
      onToast(getFriendlyError(err, 'Could not unblock user.'));
    }
  };

  const totalUnread = useMemo(
    () =>
      conversations.reduce((acc, conv) => {
        const peer = getConversationPeer(conv, currentUid);
        return acc + (peer.isDeletedForMe ? 0 : peer.myUnread);
      }, 0),
    [conversations, currentUid]
  );

  const composerBlocked = Boolean(
    accountRestricted || peerBlockState.iBlockedThem || peerBlockState.theyBlockedMe
  );

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#172E4D] sm:text-3xl">
              Inbox
            </h1>
            {totalUnread > 0 && (
              <span className="rounded-full bg-[#F47B35] px-2.5 py-0.5 font-mono text-xs font-bold text-white tabular-nums">
                {totalUnread} unread
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-[#4A5F7A]">
            Private messages protected by Blip moderation and safety controls.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBlockedList((v) => !v)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer ${
              showBlockedList
                ? 'border-[#2878D0] bg-[#EAF3FC] text-[#2878D0]'
                : 'border-[#DCE4EE] bg-white text-[#4A5F7A] hover:border-[#2878D0] hover:text-[#172E4D]'
            }`}
          >
            <Ban className="h-3.5 w-3.5" />
            <span>Blocked ({blockedUsers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setNewChatOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-4 text-xs font-bold text-white transition-colors hover:bg-[#E06823] cursor-pointer"
          >
            <SquarePen className="h-3.5 w-3.5" />
            <span>New message</span>
          </button>
        </div>
      </div>

      {/* Blocked Users Drawer */}
      <AnimatePresence>
        {showBlockedList && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="mb-5 rounded-2xl border border-[#DCE4EE] bg-[#F8FAFD] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#172E4D]">
                Blocked accounts ({blockedUsers.length})
              </p>
              <button
                type="button"
                onClick={() => setShowBlockedList(false)}
                className="text-xs font-semibold text-[#64748B] hover:text-[#172E4D] cursor-pointer"
              >
                Close
              </button>
            </div>
            {blockedUsers.length === 0 ? (
              <p className="mt-2 text-xs text-[#64748B]">
                You haven&apos;t blocked anyone.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#DCE4EE] rounded-xl border border-[#DCE4EE] bg-white">
                {blockedUsers.map((entry) => (
                  <li
                    key={entry.blockedUid}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#172E4D]">
                        {entry.blockedDisplayName || `@${entry.blockedUsername}`}
                      </span>
                      <span className="ml-1.5 text-[#64748B]">@{entry.blockedUsername}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleUnblockFromList(entry)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#CBD7E5] bg-[#F8FAFD] px-2.5 py-1 text-[11px] font-bold text-[#2878D0] hover:bg-[#EAF3FC] cursor-pointer"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>Unblock</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Split-Pane Messenger */}
      <div className="grid h-[min(74svh,720px)] min-h-[500px] grid-cols-1 overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white shadow-sm lg:grid-cols-[340px_1fr]">
        {/* Left: Conversations List */}
        <aside
          className={`flex min-h-0 flex-col border-r border-[#E5ECF4] bg-[#F8FAFD] ${
            activeConversation ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="border-b border-[#E5ECF4] p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8EA6]" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search conversations..."
                aria-label="Search conversations"
                className="min-h-[38px] w-full rounded-lg border border-[#DCE4EE] bg-white pl-9 pr-3 text-xs text-[#172E4D] placeholder:text-[#7A8EA6] focus:border-[#2878D0] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {conversationsLoading ? (
              <div className="flex flex-col items-center justify-center py-14 text-[#64748B]">
                <Loader2 className="h-5 w-5 animate-spin text-[#2878D0]" />
                <p className="mt-2 text-xs">Loading inbox...</p>
              </div>
            ) : visibleConversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <MascotGuide expression="curious" size="sm" theme="light" />
                <p className="mt-3 font-display text-base font-bold text-[#172E4D]">
                  {searchTerm ? 'No matching chats' : 'Your inbox is quiet'}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  {searchTerm
                    ? 'Try searching another username or message.'
                    : 'Say hello to a creator or player to start your first chat.'}
                </p>
                {!searchTerm && (
                  <button
                    type="button"
                    onClick={() => setNewChatOpen(true)}
                    className="mt-4 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#2878D0] px-4 text-xs font-bold text-white hover:bg-[#1E61AC] cursor-pointer"
                  >
                    <SquarePen className="h-3.5 w-3.5" />
                    <span>Start a chat</span>
                  </button>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-[#E5ECF4]">
                {visibleConversations.map((conv) => {
                  const peer = getConversationPeer(conv, currentUid);
                  const active = conv.id === activeConversationId;
                  const isMine = conv.lastMessageSenderId === currentUid;
                  return (
                    <li key={conv.id}>
                      <button
                        type="button"
                        onClick={() => onSelectConversation(conv.id)}
                        className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#EAF3FC]'
                            : 'hover:bg-white'
                        }`}
                      >
                        <UserAvatar
                          avatarId={peer.peerAvatarId}
                          photoUrl={peer.peerPhotoUrl}
                          name={peer.peerName || peer.peerUsername}
                          size="md"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-bold text-[#172E4D]">
                              {peer.peerName || `@${peer.peerUsername}`}
                            </p>
                            <span className="shrink-0 text-[10px] font-medium text-[#64748B]">
                              {formatMessageTime(conv.lastMessageAt)}
                            </span>
                          </div>
                          <p className="truncate text-[11px] font-medium text-[#2878D0]">
                            @{peer.peerUsername}
                          </p>
                          <div className="mt-0.5 flex items-center justify-between gap-2">
                            <p className="truncate text-xs text-[#64748B]">
                              {conv.lastMessageText
                                ? `${isMine ? 'You: ' : ''}${conv.lastMessageText}`
                                : 'No messages yet — say hi!'}
                            </p>
                            {peer.myUnread > 0 && (
                              <span className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[#F47B35] px-1.5 font-mono text-[10px] font-bold text-white tabular-nums">
                                {peer.myUnread}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Right: Active Chat Panel */}
        <div
          className={`flex min-h-0 flex-col bg-white ${
            activeConversation ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {!activeConversation || !activePeer ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <MascotGuide expression="welcome" size="lg" theme="light" />
              <h2 className="mt-5 font-display text-2xl font-bold text-[#172E4D]">
                Chat with Indie creators &amp; players
              </h2>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#4A5F7A]">
                Pick a conversation from your inbox or start a new private message. Blip helps keep every chat friendly and safe.
              </p>
              <button
                type="button"
                onClick={() => setNewChatOpen(true)}
                className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-xl border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-5 text-sm font-bold text-white hover:bg-[#E06823] cursor-pointer"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Start a new conversation</span>
              </button>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="flex items-center justify-between gap-3 border-b border-[#E5ECF4] bg-white px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectConversation(null)}
                    aria-label="Back to conversations"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE4EE] text-[#172E4D] lg:hidden cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenUserProfile?.(activePeer.peerId)}
                    className="flex min-w-0 items-center gap-3 text-left cursor-pointer"
                  >
                    <UserAvatar
                      avatarId={activePeer.peerAvatarId}
                      photoUrl={activePeer.peerPhotoUrl}
                      name={activePeer.peerName || activePeer.peerUsername}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-bold text-[#172E4D] hover:text-[#2878D0]">
                        {activePeer.peerName || `@${activePeer.peerUsername}`}
                      </p>
                      <p className="truncate text-xs font-medium text-[#2878D0]">
                        @{activePeer.peerUsername}
                      </p>
                    </div>
                  </button>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      peerBlockState.iBlockedThem
                        ? void handleToggleBlock()
                        : setConfirmState({ open: true, variant: 'block' })
                    }
                    title={peerBlockState.iBlockedThem ? 'Unblock user' : 'Block user'}
                    className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      peerBlockState.iBlockedThem
                        ? 'border-[#2878D0] bg-[#EAF3FC] text-[#2878D0]'
                        : 'border-[#DCE4EE] bg-[#F8FAFD] text-[#4A5F7A] hover:border-rose-300 hover:text-rose-600'
                    }`}
                  >
                    {peerBlockState.iBlockedThem ? (
                      <>
                        <UserCheck className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Unblock</span>
                      </>
                    ) : (
                      <>
                        <Ban className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Block</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setReportState({ open: true, reportType: 'user' })}
                    title="Report user"
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#DCE4EE] bg-[#F8FAFD] px-2.5 text-xs font-semibold text-[#4A5F7A] transition-colors hover:border-[#F47B35] hover:text-[#C95C1E] cursor-pointer"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Report</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmState({ open: true, variant: 'delete_conversation' })}
                    title="Delete conversation"
                    aria-label="Delete conversation"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE4EE] bg-[#F8FAFD] text-[#4A5F7A] transition-colors hover:border-rose-300 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Messages Stream */}
              <div className="flex-1 overflow-y-auto bg-[#FAFCFF] px-4 py-5 sm:px-6">
                {messagesLoading ? (
                  <div className="flex h-full items-center justify-center text-[#64748B]">
                    <Loader2 className="h-6 w-6 animate-spin text-[#2878D0]" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <MascotGuide expression="curious" size="md" theme="light" />
                    <h3 className="mt-4 font-display text-lg font-bold text-[#172E4D]">
                      Say hi to @{activePeer.peerUsername}!
                    </h3>
                    <p className="mt-1 max-w-xs text-xs text-[#64748B]">
                      This is the beginning of your private chat. Keep it friendly and creative!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {messages.map((msg) => {
                      const isMine = msg.senderId === currentUid;
                      return (
                        <div
                          key={msg.id}
                          className={`group flex ${isMine ? 'justify-end' : 'justify-start'}`}
                        >
                          <div className={`flex max-w-[82%] items-end gap-1.5 sm:max-w-[70%] ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                            <div
                              className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs ${
                                isMine
                                  ? 'rounded-br-sm bg-[#2878D0] text-white'
                                  : 'rounded-bl-sm border border-[#DCE4EE] bg-white text-[#172E4D]'
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                              <div
                                className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                                  isMine ? 'text-white/80' : 'text-[#64748B]'
                                }`}
                              >
                                <span>{formatBubbleTime(msg.createdAt)}</span>
                                {isMine &&
                                  (msg.status === 'read' ? (
                                    <CheckCheck className="h-3.5 w-3.5 text-[#BAE6FD]" aria-label="Read" />
                                  ) : (
                                    <Check className="h-3.5 w-3.5 text-white/75" aria-label="Delivered" />
                                  ))}
                              </div>
                            </div>

                            {!isMine && (
                              <button
                                type="button"
                                onClick={() =>
                                  setReportState({
                                    open: true,
                                    reportType: 'message',
                                    messageId: msg.id,
                                    messageText: msg.text,
                                    messageSentAt: msg.createdAt,
                                  })
                                }
                                title="Report this message"
                                aria-label="Report this message"
                                className="mb-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] opacity-60 transition-opacity hover:bg-[#FFF4EC] hover:text-[#C95C1E] hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                              >
                                <Flag className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={endRef} />
                  </div>
                )}
              </div>

              {/* Blip Friendly Moderation Warning Banner */}
              <AnimatePresence>
                {blipWarning && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    role="alert"
                    className="mx-4 mb-2 mt-2 flex items-start gap-3 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] px-4 py-3"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#172E4D]">
                      <img
                        src={MASCOT_ASSET_PATH}
                        alt="Blip"
                        className="h-8 w-8 object-contain"
                      />
                    </div>
                    <p className="flex-1 text-xs font-semibold leading-relaxed text-[#9A3412]">
                      {blipWarning}
                    </p>
                    <button
                      type="button"
                      onClick={() => setBlipWarning('')}
                      aria-label="Dismiss warning"
                      className="text-[#C95C1E] hover:text-[#9A3412] cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {messagesError && (
                <div role="alert" className="mx-4 mb-2 mt-1 flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{messagesError}</span>
                </div>
              )}

              {/* Composer or Safety Restriction Banner */}
              <div className="border-t border-[#E5ECF4] bg-white px-4 py-3 sm:px-5">
                {composerBlocked ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] px-4 py-3 text-xs font-medium text-[#4A5F7A]">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 shrink-0 text-[#F47B35]" />
                      <span>
                        {accountRestricted
                          ? accountRestricted
                          : peerBlockState.iBlockedThem
                          ? `You blocked @${activePeer.peerUsername}. Unblock them to continue chatting.`
                          : `You cannot send messages to @${activePeer.peerUsername} right now.`}
                      </span>
                    </div>
                    {!accountRestricted && peerBlockState.iBlockedThem && (
                      <button
                        type="button"
                        onClick={() => void handleToggleBlock()}
                        className="rounded-lg bg-[#2878D0] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1E61AC] cursor-pointer"
                      >
                        Unblock
                      </button>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSendMessage();
                    }}
                    className="flex items-end gap-2"
                  >
                    <div className="relative flex-1">
                      <textarea
                        ref={inputRef}
                        rows={1}
                        maxLength={1000}
                        value={draftText}
                        onChange={(e) => {
                          setDraftText(e.target.value);
                          if (blipWarning) setBlipWarning('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void handleSendMessage();
                          }
                        }}
                        placeholder={`Message @${activePeer.peerUsername}...`}
                        aria-label="Type a message"
                        className="max-h-28 min-h-[44px] w-full resize-none rounded-xl border border-[#CBD7E5] bg-[#F8FAFD] px-3.5 py-2.5 pr-14 text-sm text-[#172E4D] placeholder:text-[#7A8EA6] focus:border-[#2878D0] focus:bg-white focus:outline-none"
                      />
                      <span className="pointer-events-none absolute bottom-2 right-3 font-mono text-[10px] text-[#94A3B8]">
                        {draftText.length}/1000
                      </span>
                    </div>

                    <button
                      type="submit"
                      disabled={sending || !draftText.trim()}
                      aria-label="Send message"
                      className="inline-flex h-[44px] shrink-0 items-center gap-1.5 rounded-xl border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-4 text-sm font-bold text-white transition-colors hover:bg-[#E06823] disabled:opacity-45 cursor-pointer"
                    >
                      {sending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      <span className="hidden sm:inline">Send</span>
                    </button>
                  </form>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* New Message Member Picker Modal */}
      <AnimatePresence>
        {newChatOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Start a new message"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setNewChatOpen(false)}
              className="absolute inset-0 bg-[#172E4D]/55 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="relative z-10 flex max-h-[82svh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#E5ECF4] px-5 py-4">
                <h2 className="font-display text-lg font-bold text-[#172E4D]">
                  New message
                </h2>
                <button
                  type="button"
                  onClick={() => setNewChatOpen(false)}
                  aria-label="Close new message dialog"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE4EE] text-[#4A5F7A] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="border-b border-[#E5ECF4] p-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8EA6]" />
                  <input
                    type="search"
                    autoFocus
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Search Indie users by @username or name..."
                    className="min-h-[40px] w-full rounded-lg border border-[#CBD7E5] bg-[#F8FAFD] pl-9 pr-3 text-sm text-[#172E4D] focus:border-[#2878D0] focus:bg-white focus:outline-none"
                  />
                </div>
                {newChatError && (
                  <p role="alert" className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {newChatError}
                  </p>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-2">
                {memberLoading ? (
                  <div className="flex items-center justify-center py-10 text-xs text-[#64748B]">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#2878D0]" />
                    Finding members...
                  </div>
                ) : memberResults.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[#64748B]">
                    No registered users match your search.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {memberResults.map((member) => {
                      const isBlocked = blockedUsers.some((b) => b.blockedUid === member.uid);
                      const busy = startingChatUid === member.uid;
                      return (
                        <li key={member.uid}>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleStartConversation(member)}
                            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#EAF3FC] disabled:opacity-50 cursor-pointer"
                          >
                            <UserAvatar
                              avatarId={member.avatarId}
                              photoUrl={member.photoUrl}
                              name={member.displayName || member.username}
                              size="md"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold text-[#172E4D]">
                                {member.displayName || member.username}
                              </p>
                              <p className="truncate text-xs text-[#2878D0]">
                                @{member.username}
                                {member.roles.includes('developer') ? ' · Creator' : ''}
                              </p>
                            </div>
                            {busy ? (
                              <Loader2 className="h-4 w-4 animate-spin text-[#2878D0]" />
                            ) : isBlocked ? (
                              <span className="rounded bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                Blocked
                              </span>
                            ) : (
                              <span className="text-xs font-bold text-[#2878D0]">Message</span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Safety Modals */}
      <ConfirmSafetyModal
        open={confirmState.open}
        variant={confirmState.variant}
        targetLabel={activePeer ? `@${activePeer.peerUsername}` : 'this user'}
        busy={safetyBusy}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false }))}
        onConfirm={() => {
          if (confirmState.variant === 'block') {
            void handleToggleBlock();
          } else {
            void handleDeleteConversation();
          }
        }}
      />

      <ReportSafetyModal
        open={reportState.open}
        reportType={reportState.reportType}
        targetUsername={activePeer?.peerUsername || 'user'}
        reportedMessageText={reportState.messageText}
        onClose={() => setReportState((prev) => ({ ...prev, open: false }))}
        onSubmit={handleSubmitReport}
      />
    </section>
  );
}
