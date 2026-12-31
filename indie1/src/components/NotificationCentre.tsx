import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageCircle,
  PencilLine,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import type { NotificationType, UserNotification } from '../types';
import { MASCOT_ASSET_PATH, MascotGuide, type MascotExpression } from './onboarding/MascotGuide';

interface NotificationCentreProps {
  open: boolean;
  notifications: UserNotification[];
  dmNotificationsEnabled: boolean;
  onToggleDmNotifications: (enabled: boolean) => void;
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onAction: (notif: UserNotification) => void;
}

type FilterMode = 'all' | 'unread' | 'messages' | 'decisions';

function formatRelativeOrDate(iso: string): string {
  try {
    const date = new Date(iso);
    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDays = Math.floor(diffHr / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
}

function getNotifMeta(type: NotificationType): {
  badge: string;
  badgeClass: string;
  accentBg: string;
  expression: MascotExpression;
  icon: typeof CheckCircle2;
  buttonClass: string;
  defaultLabel: string;
} {
  switch (type) {
    case 'game_approved':
      return {
        badge: 'Approved',
        badgeClass: 'bg-[#ECFDF5] text-[#047857] border-[#6EE7B7]',
        accentBg: 'bg-[#ECFDF5]/60',
        expression: 'celebrate',
        icon: CheckCircle2,
        buttonClass: 'bg-[#059669] hover:bg-[#047857] text-white border-b-2 border-[#047857]',
        defaultLabel: 'View Game',
      };
    case 'game_rejected':
      return {
        badge: 'Not approved',
        badgeClass: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FCA5A5]',
        accentBg: 'bg-[#FEF2F2]/60',
        expression: 'encourage',
        icon: XCircle,
        buttonClass: 'bg-[#2878D0] hover:bg-[#1E61AC] text-white border-b-2 border-[#1D5EA6]',
        defaultLabel: 'View Submission',
      };
    case 'changes_requested':
      return {
        badge: 'Updates needed',
        badgeClass: 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]',
        accentBg: 'bg-[#FFFBEB]',
        expression: 'thinking',
        icon: AlertTriangle,
        buttonClass: 'bg-[#F47B35] hover:bg-[#E06823] text-white border-b-2 border-[#C95C1E]',
        defaultLabel: 'Update My Game',
      };
    case 'new_message':
      return {
        badge: 'Direct message',
        badgeClass: 'bg-[#EAF3FC] text-[#1D5EA6] border-[#93C5FD]',
        accentBg: 'bg-[#EAF3FC]/70',
        expression: 'welcome',
        icon: MessageCircle,
        buttonClass: 'bg-[#2878D0] hover:bg-[#1E61AC] text-white border-b-2 border-[#1D5EA6]',
        defaultLabel: 'Open Chat',
      };
    case 'moderation_warning':
      return {
        badge: 'Safety notice',
        badgeClass: 'bg-[#FFF7ED] text-[#9A3412] border-[#FDBA74]',
        accentBg: 'bg-[#FFF7ED]',
        expression: 'thinking',
        icon: ShieldAlert,
        buttonClass: 'bg-[#172E4D] hover:bg-[#24436D] text-white border-b-2 border-[#0F2036]',
        defaultLabel: 'Got it',
      };
    default:
      return {
        badge: 'In review',
        badgeClass: 'bg-[#EAF3FC] text-[#1D5EA6] border-[#93C5FD]',
        accentBg: 'bg-[#EAF3FC]/60',
        expression: 'curious',
        icon: Clock,
        buttonClass: 'bg-[#2878D0] hover:bg-[#1E61AC] text-white border-b-2 border-[#1D5EA6]',
        defaultLabel: 'View Submission',
      };
  }
}

export function NotificationCentre({
  open,
  notifications,
  dmNotificationsEnabled,
  onToggleDmNotifications,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onAction,
}: NotificationCentreProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [activeId, setActiveId] = useState<string | null>(null);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const filtered = useMemo(() => {
    if (filter === 'unread') return notifications.filter((n) => !n.read);
    if (filter === 'messages') {
      return notifications.filter((n) => n.type === 'new_message');
    }
    if (filter === 'decisions') {
      return notifications.filter(
        (n) =>
          n.type === 'game_approved' ||
          n.type === 'game_rejected' ||
          n.type === 'changes_requested' ||
          n.type === 'moderation_warning'
      );
    }
    return notifications;
  }, [notifications, filter]);

  const activeNotif = useMemo(
    () => notifications.find((n) => n.id === activeId) ?? null,
    [notifications, activeId]
  );

  const handleOpenNotif = (notif: UserNotification) => {
    setActiveId(notif.id);
    if (!notif.read) {
      onMarkRead(notif.id);
    }
  };

  const handleClose = () => {
    setActiveId(null);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-end bg-[#172E4D]/35 backdrop-blur-[2px]"
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-label="Blip Notification Centre"
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col border-l border-[#DCE4EE] bg-white shadow-2xl"
          >
            {/* Header with Blip */}
            <div className="flex items-center justify-between gap-3 border-b border-[#E5ECF4] bg-[#F8FAFD] px-5 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#172E4D] ring-2 ring-[#F47B35]/35">
                  <img
                    src={MASCOT_ASSET_PATH}
                    alt="Blip, Indie's fox mascot"
                    draggable={false}
                    className="h-10 w-10 object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate font-display text-lg font-bold text-[#172E4D]">
                      Blip Notifications
                    </h2>
                    {unreadCount > 0 && (
                      <span className="rounded-full bg-[#F47B35] px-2 py-0.5 font-mono text-[11px] font-bold leading-none text-white tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B]">
                    Review updates &amp; creator messages from Blip
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close notifications"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE4EE] bg-white text-[#4A5F7A] hover:border-[#2878D0] hover:text-[#172E4D] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeNotif ? (
              /* Full Blip Message Detail View */
              <div className="flex flex-1 flex-col overflow-y-auto">
                <div className="border-b border-[#EDF1F6] px-5 py-3">
                  <button
                    type="button"
                    onClick={() => setActiveId(null)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2878D0] hover:text-[#F47B35] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>All messages</span>
                  </button>
                </div>

                {(() => {
                  const meta = getNotifMeta(activeNotif.type);
                  const Icon = meta.icon;
                  const actionLabel = activeNotif.actionLabel || meta.defaultLabel;
                  const isEdit = activeNotif.actionTarget === 'edit_game';
                  return (
                    <div className="flex flex-1 flex-col gap-5 p-5">
                      <div className={`flex flex-col items-center rounded-2xl border border-[#DCE4EE] p-6 text-center ${meta.accentBg}`}>
                        <MascotGuide
                          expression={meta.expression}
                          size="md"
                          theme="light"
                          showParticles={activeNotif.type === 'game_approved'}
                        />
                        <span
                          className={`mt-4 inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{meta.badge}</span>
                        </span>
                        <h3 className="mt-2.5 font-display text-xl font-bold leading-snug text-[#172E4D]">
                          {activeNotif.title}
                        </h3>
                        <p className="mt-1 text-xs font-medium text-[#64748B]">
                          {activeNotif.gameTitle} · {formatRelativeOrDate(activeNotif.createdAt)}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#DCE4EE] bg-white p-5">
                        <p className="whitespace-pre-line text-sm leading-relaxed text-[#2A3F59]">
                          {activeNotif.message}
                        </p>
                      </div>

                      <div className="mt-auto flex flex-col gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            onAction(activeNotif);
                            handleClose();
                          }}
                          className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition-colors cursor-pointer ${meta.buttonClass}`}
                        >
                          {isEdit ? (
                            <PencilLine className="h-4 w-4" />
                          ) : (
                            <ExternalLink className="h-4 w-4" />
                          )}
                          <span>{actionLabel}</span>
                        </button>

                        <p className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#64748B]">
                          <Check className="h-3.5 w-3.5 text-[#10B981]" />
                          <span>Marked as read</span>
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : (
              /* Notification List View */
              <>
                <div className="flex items-center justify-between gap-2 border-b border-[#EDF1F6] px-5 py-3">
                  <div className="flex gap-1">
                    {(
                      [
                        { id: 'all', label: `All (${notifications.length})` },
                        { id: 'unread', label: `Unread (${unreadCount})` },
                        { id: 'messages', label: 'Messages' },
                        { id: 'decisions', label: 'Updates' },
                      ] as { id: FilterMode; label: string }[]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilter(tab.id)}
                        className={`min-h-[30px] rounded-lg px-2.5 text-xs font-bold transition-colors cursor-pointer ${
                          filter === tab.id
                            ? 'bg-[#2878D0] text-white'
                            : 'bg-[#F3F5F8] text-[#4A5F7A] hover:text-[#172E4D]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#2878D0] hover:text-[#F47B35] cursor-pointer"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span>Read all</span>
                    </button>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto">
                  {filtered.length === 0 ? (
                    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                      <MascotGuide expression="curious" size="md" theme="light" />
                      <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#2878D0]">
                        <Bell className="h-3.5 w-3.5" />
                        <span>All caught up</span>
                      </div>
                      <h3 className="mt-1 font-display text-lg font-bold text-[#172E4D]">
                        {filter === 'unread'
                          ? 'No unread Blip messages'
                          : 'No messages from Blip yet'}
                      </h3>
                      <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#64748B]">
                        When an Indie moderator reviews your game submission, Blip will deliver the update and feedback right here.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#EDF1F6]">
                      {filtered.map((n) => {
                        const meta = getNotifMeta(n.type);
                        const Icon = meta.icon;
                        return (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => handleOpenNotif(n)}
                              className={`flex w-full items-start gap-3 px-5 py-4 text-left transition-colors hover:bg-[#F8FAFD] cursor-pointer ${
                                !n.read ? 'bg-[#EAF3FC]/55' : ''
                              }`}
                            >
                              <div
                                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${meta.badgeClass}`}
                              >
                                <Icon className="h-4 w-4" />
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-xs font-bold leading-snug text-[#172E4D]">
                                    {n.title}
                                  </p>
                                  {!n.read && (
                                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#F47B35]" />
                                  )}
                                </div>

                                <p className="mt-0.5 text-[11px] font-semibold text-[#2878D0]">
                                  {n.gameTitle}
                                </p>

                                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#4A5F7A]">
                                  {n.feedback || n.message}
                                </p>

                                <div className="mt-2 flex items-center justify-between gap-2">
                                  <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}>
                                    {meta.badge}
                                  </span>
                                  <span className="text-[10px] font-medium text-[#64748B]">
                                    {formatRelativeOrDate(n.createdAt)}
                                  </span>
                                </div>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Message Notification Preferences Footer */}
                <div className="flex items-center justify-between gap-3 border-t border-[#E5ECF4] bg-[#F8FAFD] px-5 py-3">
                  <div>
                    <p className="text-xs font-bold text-[#172E4D]">Message alerts</p>
                    <p className="text-[11px] text-[#64748B]">
                      Notify me when I receive a new direct message
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={dmNotificationsEnabled}
                    onClick={() => onToggleDmNotifications(!dmNotificationsEnabled)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      dmNotificationsEnabled ? 'bg-[#2878D0]' : 'bg-[#CBD7E5]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        dmNotificationsEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
