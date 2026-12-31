export type PlatformType = 'PC' | 'Mobile' | 'Cross-Platform';

export type AccountRole = 'player' | 'developer';

export type PrimaryDevice = 'PC' | 'Mobile' | 'Both';

export type GameStage =
  | 'Prototype'
  | 'Playable Demo'
  | 'Closed Beta'
  | 'Early Access'
  | 'Released';

export type VerificationStatus =
  | 'draft'
  | 'pending'
  | 'under_review'
  | 'changes_requested'
  | 'approved'
  | 'rejected';

export type ReviewActionType =
  | 'approved'
  | 'rejected'
  | 'changes_requested'
  | 'under_review';

export type ChecklistValue = 'passed' | 'failed' | 'na';

export type ChecklistKey =
  | 'info_complete'
  | 'media_appropriate'
  | 'description_clear'
  | 'links_accessible'
  | 'install_clear'
  | 'platforms_accurate'
  | 'safe_links'
  | 'guidelines_ok'
  | 'required_fields';

export type ReviewChecklist = Partial<Record<ChecklistKey, ChecklistValue>>;

export const VERIFICATION_CHECKLIST_ITEMS: { key: ChecklistKey; label: string }[] = [
  { key: 'info_complete', label: 'Game information is complete.' },
  { key: 'media_appropriate', label: 'Cover artwork and screenshots are appropriate.' },
  { key: 'description_clear', label: 'Game description is clear.' },
  { key: 'links_accessible', label: 'Download links are provided and accessible.' },
  { key: 'install_clear', label: 'Installation instructions are understandable.' },
  { key: 'platforms_accurate', label: 'Supported platforms are accurately specified.' },
  { key: 'safe_links', label: 'Submission does not contain obvious malicious or deceptive links.' },
  { key: 'guidelines_ok', label: 'Submission does not violate Indie content guidelines.' },
  { key: 'required_fields', label: 'Creator has provided the required information.' },
];

export const VERIFICATION_STATUS_META: Record<
  VerificationStatus,
  { label: string; short: string; className: string; dotColor: string; description: string }
> = {
  draft: {
    label: 'Draft',
    short: 'Draft',
    className: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
    dotColor: 'bg-[#64748B]',
    description: 'Preparing submission. Not yet sent for review.',
  },
  pending: {
    label: 'Pending',
    short: 'Pending',
    className: 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]',
    dotColor: 'bg-[#F47B35]',
    description: 'Submitted and awaiting administrator review.',
  },
  under_review: {
    label: 'Under Review',
    short: 'In review',
    className: 'bg-[#EAF3FC] text-[#1D5EA6] border-[#93C5FD]',
    dotColor: 'bg-[#2878D0]',
    description: 'An Indie administrator is actively reviewing this game.',
  },
  changes_requested: {
    label: 'Changes Requested',
    short: 'Changes requested',
    className: 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]',
    dotColor: 'bg-[#CA8A04]',
    description: 'Updates are needed before approval. Review admin notes below.',
  },
  approved: {
    label: 'Approved',
    short: 'Approved',
    className: 'bg-[#ECFDF5] text-[#047857] border-[#6EE7B7]',
    dotColor: 'bg-[#10B981]',
    description: 'Verified and live in public Indie discovery.',
  },
  rejected: {
    label: 'Rejected',
    short: 'Rejected',
    className: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FCA5A5]',
    dotColor: 'bg-[#EF4444]',
    description: 'Declined during verification. Review the feedback to revise.',
  },
};

export const PLATFORM_OWNER_EMAIL = 'kevinmireku45@gmail.com';
export const PLATFORM_OWNER_EMAILS: readonly string[] = [
  'kevinmireku45@gmail.com',
  'kvnmireku@gmail.com',
];
export const ADMIN_REDIRECT_EMAIL = 'kvnmireku@gmail.com';

export type AdminRole = 'owner' | 'moderator' | 'assistant';

export type AdminStatus = 'active' | 'suspended';

export type ReviewRecommendation = '' | 'approve' | 'reject' | 'changes';

export const ADMIN_ROLE_META: Record<
  AdminRole,
  {
    label: string;
    short: string;
    description: string;
    badgeClass: string;
    permissions: string[];
  }
> = {
  owner: {
    label: 'Owner / Super Admin',
    short: 'Owner',
    description: 'Full control over Indie administration, roles, settings, and game approvals.',
    badgeClass: 'bg-[#FFF4EC] text-[#C95C1E] border-[#FDBA74]',
    permissions: [
      'Invite, suspend, restore, and remove administrators',
      'Assign and change administrator permissions',
      'Approve, reject, and request changes on games',
      'Access all activity logs and review history',
    ],
  },
  moderator: {
    label: 'Game Moderator',
    short: 'Moderator',
    description: 'Reviews game submissions and makes verification decisions with creator feedback.',
    badgeClass: 'bg-[#EAF3FC] text-[#1D5EA6] border-[#93C5FD]',
    permissions: [
      'Review submitted games and checklists',
      'Approve, reject, and request changes on games',
      'Send Blip feedback notifications to creators',
      'View submission and review history',
    ],
  },
  assistant: {
    label: 'Review Assistant',
    short: 'Assistant',
    description: 'Inspects submissions, completes checklists, flags issues, and recommends decisions.',
    badgeClass: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
    permissions: [
      'Inspect submitted games and download links',
      'Complete verification checklists',
      'Add internal notes and flag suspicious games',
      'Recommend approval, changes, or rejection',
    ],
  },
};

export interface GameLink {
  id: string;
  label: string;
  url: string;
}

export interface GameComment {
  id: string;
  gameId: string;
  authorId: string;
  authorHandle: string;
  authorRole: 'Player' | 'Developer';
  text: string;
  createdAt: string;
}

export interface IndieGame {
  id: string;
  ownerId: string;
  ownerUsername: string;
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
  coverAlt: string;
  tagline: string;
  description: string;
  installInstructions: string;
  systemRequirements: string;
  importantNotes: string;
  screenshots: string[];
  links: GameLink[];
  verificationStatus: VerificationStatus;
  submittedAt: string;
  reviewedAt: string;
  reviewedBy: string;
  reviewedByName: string;
  reviewNotes: string;
  checklist: ReviewChecklist;
  flagged?: boolean;
  flagReason?: string;
  internalNotes?: string;
  recommendation?: ReviewRecommendation;
  recommendedBy?: string;
  recommendedByName?: string;
  recommendedAt?: string;
  commentsCount: number;
  likesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewHistoryEntry {
  id: string;
  gameId: string;
  gameTitle: string;
  ownerId: string;
  adminId: string;
  adminName: string;
  previousStatus: VerificationStatus;
  newStatus: VerificationStatus;
  action: ReviewActionType;
  notes: string;
  checklist: ReviewChecklist;
  createdAt: string;
}

export type NotificationType =
  | 'game_approved'
  | 'game_rejected'
  | 'changes_requested'
  | 'game_under_review'
  | 'new_message'
  | 'moderation_warning';

export type NotificationActionTarget =
  | 'view_game'
  | 'view_submission'
  | 'edit_game'
  | 'open_conversation'
  | 'none';

export interface UserNotification {
  id: string;
  userId: string;
  type: NotificationType;
  gameId: string;
  gameTitle: string;
  conversationId?: string;
  senderId?: string;
  senderUsername?: string;
  title: string;
  message: string;
  sender?: 'blip';
  actionLabel?: string;
  actionTarget?: NotificationActionTarget;
  feedback?: string;
  dedupeKey?: string;
  read: boolean;
  createdAt: string;
}

export interface AdminRecord {
  uid: string;
  label: string;
  email?: string;
  role: AdminRole;
  status: AdminStatus;
  inviteId?: string;
  addedBy: string;
  createdAt: string;
  updatedAt?: string;
}

export type AdminInviteStatus = 'pending' | 'accepted' | 'revoked';

export interface AdminInvite {
  id: string;
  email: string;
  label: string;
  role: AdminRole;
  token: string;
  status: AdminInviteStatus;
  invitedBy: string;
  invitedByName: string;
  acceptedBy: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export type AdminActivityAction =
  | 'invite_created'
  | 'invite_accepted'
  | 'invite_revoked'
  | 'admin_granted'
  | 'admin_role_changed'
  | 'admin_suspended'
  | 'admin_restored'
  | 'admin_removed'
  | 'game_approved'
  | 'game_rejected'
  | 'game_changes_requested'
  | 'game_under_review'
  | 'game_flagged'
  | 'game_recommended'
  | 'game_notes_updated'
  | 'report_flagged'
  | 'report_dismissed'
  | 'user_warned'
  | 'user_restricted'
  | 'user_suspended'
  | 'user_restored'
  | 'dictionary_term_added'
  | 'dictionary_term_updated'
  | 'dictionary_term_deleted';

export interface AdminActivityEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: AdminRole | 'invitee';
  action: AdminActivityAction;
  targetType: 'admin' | 'invite' | 'game' | 'report' | 'user' | 'dictionary';
  targetId: string;
  targetLabel: string;
  details: string;
  createdAt: string;
}

export interface GameplayClip {
  id: string;
  gameId: string;
  gameTitle: string;
  authorId: string;
  title: string;
  creatorHandle: string;
  creatorRole: 'Player' | 'Developer / Creator';
  platform: PlatformType;
  image: string;
  videoUrl?: string;
  caption: string;
  likesCount: number;
  createdAt: string;
}

export interface InterestOption {
  id: string;
  label: string;
  category: 'Genre' | 'Style';
  description: string;
}

export interface AvatarPreset {
  id: string;
  label: string;
  gradient: string;
  ring: string;
}

export type UserAccountStatus = 'active' | 'restricted' | 'suspended';

export interface UserProfile {
  uid?: string;
  username: string;
  displayName: string;
  bio: string;
  avatarId: string;
  photoUrl?: string;
  primaryDevice: PrimaryDevice;
  interests: string[];
  roles: AccountRole[];
  mascotWelcomeSeen?: boolean;
  dmNotificationsEnabled?: boolean;
  accountStatus?: UserAccountStatus;
  messagingRestrictedUntil?: string;
  warningCount?: number;
  moderationNotes?: string;
  completedAt: string;
}

// ---- Direct Messaging & Safety Types ----
export type MessageDeliveryStatus = 'sent' | 'delivered' | 'read';

export interface Conversation {
  id: string;
  participantIds: string[];
  participantAId: string;
  participantBId: string;
  participantAName: string;
  participantBName: string;
  participantAUsername: string;
  participantBUsername: string;
  participantAAvatarId: string;
  participantBAvatarId: string;
  participantAPhotoUrl: string;
  participantBPhotoUrl: string;
  lastMessageText: string;
  lastMessageSenderId: string;
  lastMessageAt: string;
  unreadCountA: number;
  unreadCountB: number;
  lastReadAtA: string;
  lastReadAtB: string;
  deletedByA: boolean;
  deletedByB: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  recipientId: string;
  text: string;
  status: MessageDeliveryStatus;
  moderationChecked: boolean;
  readAt: string;
  createdAt: string;
}

export interface BlockedUserEntry {
  blockerId: string;
  blockedUid: string;
  blockedUsername: string;
  blockedDisplayName: string;
  createdAt: string;
}

export type ModerationCategory =
  | 'profanity'
  | 'insult'
  | 'slur'
  | 'harassment'
  | 'threat'
  | 'spam';

export type ModerationSeverity = 'mild' | 'severe';

export interface ModerationDictionaryTerm {
  id: string;
  term: string;
  category: ModerationCategory;
  severity: ModerationSeverity;
  matchMode: 'word' | 'phrase';
  enabled: boolean;
  addedBy: string;
  addedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface ModerationEventEntry {
  id: string;
  userId: string;
  username: string;
  conversationId: string;
  category: ModerationCategory;
  severity: ModerationSeverity;
  eventCode: string;
  actionTaken: 'blocked' | 'rate_limited';
  createdAt: string;
}

export type ModerationReportType = 'message' | 'user';
export type ModerationReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';
export type ModerationEnforcementAction =
  | ''
  | 'dismissed'
  | 'warned'
  | 'restricted_24h'
  | 'restricted_7d'
  | 'suspended'
  | 'restored';

export interface ModerationReport {
  id: string;
  reporterId: string;
  reporterUsername: string;
  targetUserId: string;
  targetUsername: string;
  reportType: ModerationReportType;
  conversationId: string;
  messageId: string;
  reportedMessageText: string;
  reportedMessageSentAt: string;
  reason: string;
  details: string;
  status: ModerationReportStatus;
  assistantFlagged: boolean;
  assistantNotes: string;
  reviewedBy: string;
  reviewedByName: string;
  reviewedAt: string;
  actionTaken: ModerationEnforcementAction;
  resolutionNotes: string;
  createdAt: string;
  updatedAt: string;
}

export const REPORT_REASONS: readonly string[] = [
  'Harassment or bullying',
  'Offensive or abusive language',
  'Threats or intimidation',
  'Spam or scam',
  'Inappropriate content',
  'Impersonation or other',
];

