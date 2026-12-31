# Indie Launch Security Specification

## Phase 0: Data Invariants
1. **No Public Unapproved Games**: Only games with `verificationStatus == 'approved'` can be read or listed by ordinary visitors or non-owner players. Creators can read/list their own submissions (`ownerId == request.auth.uid`); active administrators (`isActiveAdmin()`) can read/list all submissions.
2. **No Self-Approval**: Creators can only create games with `verificationStatus` in `['draft', 'pending']` and empty review metadata. On creator update, `verificationStatus` may only be set to `'draft'` or `'pending'` and review metadata fields remain locked. Even moderators/invited owners cannot approve their own submitted games (`existing().ownerId != request.auth.uid || isBootstrappedOwner()`).
3. **Three Enforced Admin Roles**:
   - `owner`: Full control — invite, remove, suspend, restore, and change roles of administrators; approve/reject/request changes; view all audit logs. Bootstrapped owners (`kevinmireku45@gmail.com` and `kvnmireku@gmail.com` with `email_verified == true`) cannot be removed or demoted by anyone. Invited owners cannot remove/demote other owners or grant `owner` invitations.
   - `moderator`: Review, approve, reject, request changes, mark under review, add feedback, view review history and review activity. Cannot manage admins, invitations, or platform settings.
   - `assistant`: Inspect submissions, complete verification checklists, add internal review notes, flag suspicious submissions, and submit recommendations (`approve | reject | changes`). Cannot approve, reject, or request changes on games.
4. **Immediate Suspension**: Any `/admins/{uid}` document with `status == 'suspended'` fails `isActiveAdmin()` and loses all administrative access immediately on the backend.
5. **Expiring Verified Admin Invitations**: `/adminInvites/{inviteId}` requires `canManageAdmins()` to create/revoke/delete, expires at `expiresAt` (`request.time < existing().expiresAt`), and is readable only by Owners and the exact verified invitee email. Accepting an invite atomically transitions invite `status` to `'accepted'` and creates `/admins/{request.auth.uid}` with matching `role`, `status: 'active'`, and `inviteId`.
6. **Immutable Audit Logs**: Both `/reviewHistory/{historyId}` and `/adminActivity/{activityId}` permanently deny `update` and `delete`.
7. **Recipient-Only Blip Notifications with Deduplication**: Only active `owner` or `moderator` admins (`canDecideGames()`) can create documents under `/users/{userId}/notifications/{notificationId}`. Notifications use deterministic IDs per review round to prevent duplicates on retry. Recipients can only update the `read` boolean on their own notifications.
8. **Atomic Like Counters**: `/games/{gameId}/likes/{userId}` and `/clips/{clipId}/likes/{userId}` must atomically increment/decrement parent `likesCount` via `writeBatch` verified by `existsAfter` / `getAfter`.
9. **Zero Public PII**: `/users/{uid}` never stores emails, phone numbers, or addresses. Admin emails exist only inside Owner/admin-scoped `/admins` and `/adminInvites` documents.
10. **No Shadow Fields & Temporal Integrity**: Every `isValid*` helper enforces `keys().hasAll(...)` / `keys().hasOnly(...)` and strict `affectedKeys().hasOnly(...)` on every update branch; all `createdAt`/`updatedAt` timestamps equal `request.time`.

## Adversarial Payloads (all MUST return PERMISSION_DENIED)
1. **Self-Approve on Create / Update**: Developer sets `verificationStatus: 'approved'` on their own game.
2. **Moderator Self-Approve**: Moderator approves a game where `ownerId == request.auth.uid`.
3. **Assistant Attempts Approval**: Review Assistant sets `verificationStatus: 'approved'`, `'rejected'`, or `'changes_requested'`.
4. **Moderator Manages Admins**: Game Moderator writes to `/admins/{uid}` or `/adminInvites/{inviteId}`.
5. **Suspended Admin Acts**: Admin with `status: 'suspended'` updates a game, reads `/users`, or writes `/reviewHistory`.
6. **Owner Demotion/Removal Attack**: Invited admin/owner deletes or demotes an `owner` record in `/admins`.
7. **Expired Invite Acceptance**: Invitee attempts to accept an invite where `request.time >= invite.expiresAt`.
8. **Wrong Email Invite Acceptance**: User with a different verified email accepts an invite addressed to someone else.
9. **Spoofed Role on Invite Acceptance**: Invitee accepts a `assistant` invite but tries to create `/admins/{uid}` with `role: 'owner'`.
10. **Unverified Token Escalation**: Token with `email_verified: false` attempts any admin, invite, or game-review operation.
11. **Tamper Immutable Log**: Any user attempts `update` or `delete` on `/reviewHistory` or `/adminActivity`.
12. **Spoofed Blip Notification**: Ordinary user or assistant creates `/users/otherUid/notifications/n1`.
13. **Cross-User Notification Read**: Ordinary user reads another user's `/users/otherUid/notifications`.
14. **Malformed Link Protocol**: Developer submits `javascript:` URLs in `links`.
