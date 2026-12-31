import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Loader2 } from 'lucide-react';
import type {
  AccountRole,
  AdminRole,
  BlockedUserEntry,
  Conversation,
  GameplayClip,
  IndieGame,
  ReviewHistoryEntry,
  UserNotification,
  UserProfile,
} from './types';
import {
  auth,
  deleteCurrentAuthUser,
  getAuthProviderKind,
  reauthenticateCurrentUser,
  refreshAuthUser,
  resendVerificationEmail,
  signOutUser,
} from './lib/firebase';
import {
  checkAdminStatus,
  createClip,
  deleteClip,
  deleteGame,
  deleteUserAccountData,
  fetchAllGamesForAdmin,
  fetchApprovedGames,
  fetchClips,
  fetchCreatorGames,
  fetchCreatorReviewHistory,
  fetchFollowedStudios,
  fetchSavedGameIds,
  fetchUserLikedClipIds,
  fetchUserLikedGameIds,
  fetchUserNotifications,
  fetchUserProfile,
  markAllNotificationsRead,
  markMascotWelcomeSeen,
  markNotificationRead,
  saveGame,
  saveUserProfile,
  shouldRedirectToAdmin,
  toggleClipLike,
  toggleFollowStudio,
  toggleGameLike,
  toggleSavedGame,
  type SaveGameInput,
} from './lib/indieStore';
import {
  fetchBlockedUsers,
  getConversationPeer,
  getOrCreateConversation,
  subscribeToConversations,
  updateDmNotificationPreference,
} from './lib/messagingStore';
import { getFriendlyError } from './lib/imageUtils';
import { IndieLaunchPage } from './components/IndieLaunchPage';
import { AuthModal, type AuthMode } from './components/AuthModal';
import { EmailVerificationGate } from './components/EmailVerificationGate';
import { MascotWelcomePage } from './components/MascotWelcomePage';
import { Navbar, type MainTab } from './components/Navbar';
import { IndieFeedView } from './components/IndieFeedView';
import { FeaturedGames } from './components/FeaturedGames';
import { CreatorsView } from './components/CreatorsView';
import { GameplayClipsSection, type CreateClipPayload } from './components/GameplayClipsSection';
import { ShelfView, StudioView } from './components/ShelfAndStudioView';
import { AdminPage } from './components/AdminPage';
import { GameDetailModal } from './components/GameDetailModal';
import { SubmitGameModal } from './components/SubmitGameModal';
import { ProfileModal } from './components/ProfileModal';
import { OnboardingFlow } from './components/OnboardingFlow';
import { InboxView } from './components/InboxView';
import { UserProfileModal } from './components/UserProfileModal';

function isAdminPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === '/admin';
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [continuingWelcome, setContinuingWelcome] = useState(false);
  const [checkingVerification, setCheckingVerification] = useState(false);
  const [emailVerifiedState, setEmailVerifiedState] = useState(false);
  const [authRefreshTick, setAuthRefreshTick] = useState(0);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthMode>('signup');
  const [authReasonMessage, setAuthReasonMessage] = useState<string | null>(null);
  const autoRedirectedUidRef = useRef<string | null>(null);

  const [isAdmin, setIsAdmin] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [isBootstrappedOwner, setIsBootstrappedOwner] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole | 'none'>('none');
  const [adminSuspended, setAdminSuspended] = useState(false);
  const [pendingReviewsCount, setPendingReviewsCount] = useState(0);

  const [approvedGames, setApprovedGames] = useState<IndieGame[]>([]);
  const [gamesLoading, setGamesLoading] = useState(true);
  const [myGames, setMyGames] = useState<IndieGame[]>([]);
  const [creatorHistory, setCreatorHistory] = useState<ReviewHistoryEntry[]>([]);

  const [clips, setClips] = useState<GameplayClip[]>([]);
  const [clipsLoading, setClipsLoading] = useState(true);

  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [followedStudios, setFollowedStudios] = useState<string[]>([]);
  const [likedGameIds, setLikedGameIds] = useState<string[]>([]);
  const [likedClipIds, setLikedClipIds] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUserEntry[]>([]);
  const [viewingProfileUid, setViewingProfileUid] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<MainTab>('feed');
  const [searchQuery, setSearchQuery] = useState('');
  const [discoverGenre, setDiscoverGenre] = useState<string>('All genres');

  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingInitialRoles, setOnboardingInitialRoles] = useState<AccountRole[] | undefined>(
    undefined
  );
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<IndieGame | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Public approved catalog & gameplay moments
  useEffect(() => {
    let active = true;
    setGamesLoading(true);
    setClipsLoading(true);

    fetchApprovedGames(60)
      .then((list) => {
        if (active) setApprovedGames(list);
      })
      .catch((err) => {
        if (active) showToast(getFriendlyError(err, 'Could not load games.'));
      })
      .finally(() => {
        if (active) setGamesLoading(false);
      });

    fetchClips(24)
      .then((list) => {
        if (active) setClips(list);
      })
      .catch((err) => {
        if (active) showToast(getFriendlyError(err, 'Could not load moments.'));
      })
      .finally(() => {
        if (active) setClipsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [showToast]);

  // Auth state & user library / RBAC loading
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      setUser(nextUser);

      if (!nextUser) {
        autoRedirectedUidRef.current = null;
        setEmailVerifiedState(false);
        setProfile(null);
        setIsAdmin(false);
        setIsOwner(false);
        setIsBootstrappedOwner(false);
        setAdminRole('none');
        setAdminSuspended(false);
        setPendingReviewsCount(0);
        setMyGames([]);
        setCreatorHistory([]);
        setSavedIds([]);
        setFollowedStudios([]);
        setLikedGameIds([]);
        setLikedClipIds([]);
        setNotifications([]);
        setConversations([]);
        setActiveConversationId(null);
        setBlockedUsers([]);
        setViewingProfileUid(null);
        setOnboardingOpen(false);
        setAuthLoading(false);
        return;
      }

      setEmailVerifiedState(Boolean(nextUser.emailVerified));
      if (!nextUser.emailVerified) {
        setProfile(null);
        setIsAdmin(false);
        setIsOwner(false);
        setIsBootstrappedOwner(false);
        setAdminRole('none');
        setAdminSuspended(false);
        setPendingReviewsCount(0);
        setMyGames([]);
        setCreatorHistory([]);
        setSavedIds([]);
        setFollowedStudios([]);
        setLikedGameIds([]);
        setLikedClipIds([]);
        setNotifications([]);
        setConversations([]);
        setActiveConversationId(null);
        setBlockedUsers([]);
        setViewingProfileUid(null);
        setOnboardingOpen(false);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      try {
        const [loadedProfile, adminState, loadedSaved, loadedStudios, loadedNotifs] =
          await Promise.all([
            fetchUserProfile(nextUser.uid),
            checkAdminStatus(nextUser.uid, nextUser.email, nextUser.emailVerified),
            fetchSavedGameIds(nextUser.uid),
            fetchFollowedStudios(nextUser.uid),
            fetchUserNotifications(nextUser.uid),
          ]);

        if (!active) return;
        setProfile(loadedProfile);
        setIsAdmin(adminState.isAdmin);
        setIsOwner(adminState.isOwner);
        setIsBootstrappedOwner(adminState.isBootstrappedOwner);
        setAdminRole(adminState.role);
        setAdminSuspended(adminState.suspended);
        setSavedIds(loadedSaved);
        setFollowedStudios(loadedStudios);
        setNotifications(loadedNotifs);

        if (
          shouldRedirectToAdmin(nextUser.email, nextUser.emailVerified) &&
          autoRedirectedUidRef.current !== nextUser.uid
        ) {
          autoRedirectedUidRef.current = nextUser.uid;
          if (!isAdminPath(window.location.pathname)) {
            window.history.replaceState({}, '', '/admin');
          }
          setPathname('/admin');
        }

        if (!loadedProfile) {
          setMyGames([]);
          setCreatorHistory([]);
          setOnboardingInitialRoles(undefined);
          setOnboardingOpen(true);
        } else {
          setOnboardingOpen(false);
          if (loadedProfile.roles.includes('developer')) {
            const [owned, history] = await Promise.all([
              fetchCreatorGames(nextUser.uid, 60),
              fetchCreatorReviewHistory(nextUser.uid),
            ]);
            if (active) {
              setMyGames(owned);
              setCreatorHistory(history);
            }
          } else {
            setMyGames([]);
            setCreatorHistory([]);
          }
        }

        if (adminState.isAdmin) {
          fetchAllGamesForAdmin(150)
            .then((all) => {
              if (!active) return;
              setPendingReviewsCount(
                all.filter(
                  (g) => g.verificationStatus === 'pending' || g.verificationStatus === 'under_review'
                ).length
              );
            })
            .catch(() => {
              if (active) setPendingReviewsCount(0);
            });
        } else {
          setPendingReviewsCount(0);
        }
      } catch (err) {
        if (active) showToast(getFriendlyError(err, 'Could not load your profile.'));
      } finally {
        if (active) setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [showToast, authRefreshTick]);

  // Fetch user's liked games once approved games and user are ready
  useEffect(() => {
    if (!user || approvedGames.length === 0) return;
    let active = true;
    fetchUserLikedGameIds(
      user.uid,
      approvedGames.map((g) => g.id)
    ).then((ids) => {
      if (active) setLikedGameIds(ids);
    });
    return () => {
      active = false;
    };
  }, [user, approvedGames.length]);

  // Fetch user's liked clips once clips and user are ready
  useEffect(() => {
    if (!user || clips.length === 0) return;
    let active = true;
    fetchUserLikedClipIds(
      user.uid,
      clips.map((c) => c.id)
    ).then((ids) => {
      if (active) setLikedClipIds(ids);
    });
    return () => {
      active = false;
    };
  }, [user, clips.length]);

  // Real-time direct message conversations & blocked user list
  useEffect(() => {
    if (!user || !emailVerifiedState || !profile) {
      setConversations([]);
      setConversationsLoading(false);
      setBlockedUsers([]);
      return;
    }
    let active = true;
    setConversationsLoading(true);
    const unsub = subscribeToConversations(
      user.uid,
      (list) => {
        if (!active) return;
        setConversations(list);
        setConversationsLoading(false);
      },
      () => {
        if (active) setConversationsLoading(false);
      }
    );
    fetchBlockedUsers(user.uid)
      .then((list) => {
        if (active) setBlockedUsers(list);
      })
      .catch(() => {
        if (active) setBlockedUsers([]);
      });
    return () => {
      active = false;
      unsub();
    };
  }, [user, emailVerifiedState, profile?.uid, profile?.username]);

  // Sync browser URL routing (supports direct /admin visits + back/forward)
  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const onAdminRoute = isAdminPath(pathname);

  const openAuthModal = useCallback(
    (mode: AuthMode = 'signup', reason: string | null = null) => {
      if (user && !emailVerifiedState) {
        return;
      }
      if (user && !profile) {
        setOnboardingInitialRoles(undefined);
        setOnboardingOpen(true);
        return;
      }
      setAuthModalMode(mode);
      setAuthReasonMessage(reason);
      setAuthModalOpen(true);
    },
    [user, emailVerifiedState, profile]
  );

  const handleJoinIndie = useCallback(() => {
    openAuthModal('signup', null);
  }, [openAuthModal]);

  const handleCheckEmailVerified = useCallback(async () => {
    setCheckingVerification(true);
    try {
      const refreshed = await refreshAuthUser();
      if (refreshed?.emailVerified) {
        setEmailVerifiedState(true);
        setAuthRefreshTick((t) => t + 1);
        showToast('Email verified! Let’s set up your Indie profile.');
      } else {
        showToast('Not verified yet. Open the link in your email inbox first.');
      }
    } catch (err) {
      showToast(getFriendlyError(err, 'Could not check verification status.'));
    } finally {
      setCheckingVerification(false);
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
      setEmailVerifiedState(false);
      setActiveTab('feed');
      setSelectedGameId(null);
      setProfileModalOpen(false);
      showToast('Signed out');
    } catch (err) {
      showToast(getFriendlyError(err, 'Could not sign out.'));
    }
  }, [showToast]);

  const handleDeleteAccount = useCallback(
    async (password?: string) => {
      if (!user) throw new Error('No signed-in account found.');
      const targetUid = user.uid;
      const verified = Boolean(user.emailVerified);

      // Re-authenticate BEFORE deleting any Firestore data to avoid partial deletion
      await reauthenticateCurrentUser(password);

      let deletedGameIds: string[] = [];
      let deletedClipIds: string[] = [];
      if (verified) {
        const result = await deleteUserAccountData(targetUid);
        deletedGameIds = result.deletedGameIds;
        deletedClipIds = result.deletedClipIds;
      }

      await deleteCurrentAuthUser();

      setProfileModalOpen(false);
      setSelectedGameId(null);
      setEditingGame(null);
      setSubmitOpen(false);
      setOnboardingOpen(false);
      setEmailVerifiedState(false);
      setProfile(null);
      setMyGames([]);
      setCreatorHistory([]);
      setSavedIds([]);
      setFollowedStudios([]);
      setLikedGameIds([]);
      setLikedClipIds([]);
      setNotifications([]);
      setConversations([]);
      setActiveConversationId(null);
      setBlockedUsers([]);
      setViewingProfileUid(null);
      if (deletedGameIds.length > 0) {
        setApprovedGames((prev) => prev.filter((g) => !deletedGameIds.includes(g.id)));
      }
      if (deletedClipIds.length > 0) {
        setClips((prev) => prev.filter((c) => !deletedClipIds.includes(c.id)));
      }
      setActiveTab('feed');
      if (window.location.pathname !== '/') {
        window.history.replaceState({}, '', '/');
        setPathname('/');
      }
      showToast('Your Indie account has been permanently deleted.');
    },
    [user, showToast]
  );

  const handleCompleteOnboarding = useCallback(
    async (draftProfile: UserProfile) => {
      if (!user) {
        showToast('Sign in with Google to save your Indie profile.');
        return;
      }
      const isExisting = Boolean(profile);
      try {
        const nextProfile: UserProfile = {
          ...draftProfile,
          mascotWelcomeSeen: isExisting ? Boolean(profile?.mascotWelcomeSeen) : false,
        };
        const saved = await saveUserProfile(user.uid, nextProfile, isExisting);
        setProfile(saved);
        setOnboardingOpen(false);

        if (saved.roles.includes('developer')) {
          const [owned, history] = await Promise.all([
            fetchCreatorGames(user.uid, 60),
            fetchCreatorReviewHistory(user.uid),
          ]);
          setMyGames(owned);
          setCreatorHistory(history);
        }

        if (isExisting) {
          showToast(`Profile updated for @${saved.username}`);
        } else {
          showToast(`Welcome to Indie, @${saved.username}!`);
        }
      } catch (err) {
        showToast(getFriendlyError(err, 'Could not save your profile.'));
      }
    },
    [user, profile, showToast]
  );

  const handleContinueFromWelcome = useCallback(async () => {
    if (!user || !profile) return;
    setContinuingWelcome(true);
    try {
      await markMascotWelcomeSeen(user.uid);
      setProfile((prev) => (prev ? { ...prev, mascotWelcomeSeen: true } : prev));
      setActiveTab('feed');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showToast(getFriendlyError(err, 'Could not continue right now. Please try again.'));
    } finally {
      setContinuingWelcome(false);
    }
  }, [user, profile, showToast]);

  const openPublishNew = useCallback(() => {
    if (!user) {
      showToast('Sign in to publish games.');
      void handleJoinIndie();
      return;
    }
    if (!profile) {
      setOnboardingInitialRoles(['developer']);
      setOnboardingOpen(true);
      return;
    }
    if (!profile.roles.includes('developer')) {
      showToast('Enable the Developer / Creator role in your profile to submit games.');
      setOnboardingInitialRoles(['developer']);
      setOnboardingOpen(true);
      return;
    }
    setEditingGame(null);
    setSubmitOpen(true);
  }, [user, profile, handleJoinIndie, showToast]);

  const openEditGame = useCallback(
    (game: IndieGame) => {
      if (!user || game.ownerId !== user.uid) {
        showToast('Only the creator who submitted this game can edit it.');
        return;
      }
      setSelectedGameId(null);
      setEditingGame(game);
      setSubmitOpen(true);
    },
    [user, showToast]
  );

  const handleSaveGame = useCallback(
    async (input: SaveGameInput, isEdit: boolean) => {
      if (!user || !profile || !profile.roles.includes('developer')) {
        throw new Error('Only registered Developer / Creator accounts can submit games.');
      }
      const saved = await saveGame(user.uid, profile.username, input, isEdit);

      setMyGames((prev) => {
        const exists = prev.some((g) => g.id === saved.id);
        return exists ? prev.map((g) => (g.id === saved.id ? saved : g)) : [saved, ...prev];
      });

      // Unapproved games or re-submitted edits must not stay in the public approved feed
      setApprovedGames((prev) => {
        if (saved.verificationStatus === 'approved') {
          const exists = prev.some((g) => g.id === saved.id);
          return exists ? prev.map((g) => (g.id === saved.id ? saved : g)) : [saved, ...prev];
        }
        return prev.filter((g) => g.id !== saved.id);
      });

      setSelectedGameId(saved.id);
      if (saved.verificationStatus === 'draft') {
        showToast(`Saved draft: ${saved.title}`);
      } else {
        showToast(
          isEdit
            ? `Submitted updated build of ${saved.title} for review`
            : `Submitted ${saved.title} for admin review`
        );
      }
    },
    [user, profile, showToast]
  );

  const handleDeleteGame = useCallback(
    async (gameId: string) => {
      await deleteGame(gameId);
      setMyGames((prev) => prev.filter((g) => g.id !== gameId));
      setApprovedGames((prev) => prev.filter((g) => g.id !== gameId));
      setClips((prev) => prev.filter((c) => c.gameId !== gameId));
      setSavedIds((prev) => prev.filter((id) => id !== gameId));
      setLikedGameIds((prev) => prev.filter((id) => id !== gameId));
      setSelectedGameId(null);
      showToast('Game submission removed');
    },
    [showToast]
  );

  const handleAdminGameUpdated = useCallback(
    (updated: IndieGame) => {
      setApprovedGames((prev) => {
        if (updated.verificationStatus === 'approved') {
          const exists = prev.some((g) => g.id === updated.id);
          return exists ? prev.map((g) => (g.id === updated.id ? updated : g)) : [updated, ...prev];
        }
        return prev.filter((g) => g.id !== updated.id);
      });

      if (user && updated.ownerId === user.uid) {
        setMyGames((prev) => {
          const exists = prev.some((g) => g.id === updated.id);
          return exists ? prev.map((g) => (g.id === updated.id ? updated : g)) : [updated, ...prev];
        });
        // Refresh creator notifications & history so the admin-creator sees their own updates live
        void fetchUserNotifications(user.uid).then(setNotifications).catch(() => {});
        void fetchCreatorReviewHistory(user.uid).then(setCreatorHistory).catch(() => {});
      }
    },
    [user]
  );

  const handleToggleSave = useCallback(
    async (gameId: string) => {
      if (!user || !profile) {
        showToast('Sign in to save games to your shelf.');
        void handleJoinIndie();
        return;
      }
      const currentlySaved = savedIds.includes(gameId);
      setSavedIds((prev) =>
        currentlySaved ? prev.filter((id) => id !== gameId) : [...prev, gameId]
      );
      try {
        await toggleSavedGame(user.uid, gameId, currentlySaved);
        const game = approvedGames.find((g) => g.id === gameId);
        if (game) {
          showToast(
            currentlySaved
              ? `Removed ${game.title} from shelf`
              : `Saved ${game.title} to your shelf`
          );
        }
      } catch (err) {
        setSavedIds((prev) =>
          currentlySaved ? [...prev, gameId] : prev.filter((id) => id !== gameId)
        );
        showToast(getFriendlyError(err, 'Could not update your shelf.'));
      }
    },
    [user, profile, savedIds, approvedGames, handleJoinIndie, showToast]
  );

  const handleToggleLikeGame = useCallback(
    async (game: IndieGame) => {
      if (!user || !profile) {
        showToast('Sign in to like games.');
        void handleJoinIndie();
        return;
      }
      if (game.verificationStatus !== 'approved') return;

      const currentlyLiked = likedGameIds.includes(game.id);
      const delta = currentlyLiked ? -1 : 1;

      setLikedGameIds((prev) =>
        currentlyLiked ? prev.filter((id) => id !== game.id) : [...prev, game.id]
      );
      setApprovedGames((prev) =>
        prev.map((g) =>
          g.id === game.id ? { ...g, likesCount: Math.max(0, g.likesCount + delta) } : g
        )
      );
      setMyGames((prev) =>
        prev.map((g) =>
          g.id === game.id ? { ...g, likesCount: Math.max(0, g.likesCount + delta) } : g
        )
      );

      try {
        await toggleGameLike(game.id, user.uid, currentlyLiked);
      } catch (err) {
        setLikedGameIds((prev) =>
          currentlyLiked ? [...prev, game.id] : prev.filter((id) => id !== game.id)
        );
        setApprovedGames((prev) =>
          prev.map((g) =>
            g.id === game.id ? { ...g, likesCount: Math.max(0, g.likesCount - delta) } : g
          )
        );
        setMyGames((prev) =>
          prev.map((g) =>
            g.id === game.id ? { ...g, likesCount: Math.max(0, g.likesCount - delta) } : g
          )
        );
        showToast(getFriendlyError(err, 'Could not update like.'));
      }
    },
    [user, profile, likedGameIds, handleJoinIndie, showToast]
  );

  const handleToggleFollowStudio = useCallback(
    async (studio: string) => {
      if (!user || !profile) {
        showToast('Sign in to follow studios.');
        void handleJoinIndie();
        return;
      }
      const currentlyFollowed = followedStudios.includes(studio);
      setFollowedStudios((prev) =>
        currentlyFollowed ? prev.filter((s) => s !== studio) : [...prev, studio]
      );
      try {
        await toggleFollowStudio(user.uid, studio, currentlyFollowed);
        showToast(currentlyFollowed ? `Unfollowed ${studio}` : `Following ${studio}`);
      } catch (err) {
        setFollowedStudios((prev) =>
          currentlyFollowed ? [...prev, studio] : prev.filter((s) => s !== studio)
        );
        showToast(getFriendlyError(err, 'Could not update studio follow.'));
      }
    },
    [user, profile, followedStudios, handleJoinIndie, showToast]
  );

  const handleCreateClip = useCallback(
    async (input: CreateClipPayload) => {
      if (!user || !profile) {
        throw new Error('Sign in to post gameplay moments.');
      }
      const created = await createClip({
        game: input.game,
        customGameTitle: input.customGameTitle,
        platform: input.platform,
        authorId: user.uid,
        creatorHandle: `@${profile.username}`,
        creatorRole: profile.roles.includes('developer') ? 'Developer / Creator' : 'Player',
        title: input.title,
        caption: input.caption,
        image: input.image,
        videoUrl: input.videoUrl,
      });
      setClips((prev) => [created, ...prev]);
      showToast(
        input.game
          ? `Shared moment from ${input.game.title}`
          : `Shared "${created.title}" to Gameplay Moments`
      );
    },
    [user, profile, showToast]
  );

  const handleDeleteClip = useCallback(
    async (clipId: string) => {
      try {
        await deleteClip(clipId);
        setClips((prev) => prev.filter((c) => c.id !== clipId));
        setLikedClipIds((prev) => prev.filter((id) => id !== clipId));
        showToast('Moment removed');
      } catch (err) {
        showToast(getFriendlyError(err, 'Could not remove moment.'));
      }
    },
    [showToast]
  );

  const handleToggleClipLike = useCallback(
    async (clip: GameplayClip) => {
      if (!user || !profile) {
        showToast('Sign in to like gameplay moments.');
        void handleJoinIndie();
        return;
      }
      const currentlyLiked = likedClipIds.includes(clip.id);
      const delta = currentlyLiked ? -1 : 1;

      setLikedClipIds((prev) =>
        currentlyLiked ? prev.filter((id) => id !== clip.id) : [...prev, clip.id]
      );
      setClips((prev) =>
        prev.map((c) =>
          c.id === clip.id ? { ...c, likesCount: Math.max(0, c.likesCount + delta) } : c
        )
      );

      try {
        await toggleClipLike(clip.id, user.uid, currentlyLiked);
      } catch (err) {
        setLikedClipIds((prev) =>
          currentlyLiked ? [...prev, clip.id] : prev.filter((id) => id !== clip.id)
        );
        setClips((prev) =>
          prev.map((c) =>
            c.id === clip.id ? { ...c, likesCount: Math.max(0, c.likesCount - delta) } : c
          )
        );
        showToast(getFriendlyError(err, 'Could not update like.'));
      }
    },
    [user, profile, likedClipIds, handleJoinIndie, showToast]
  );

  const handleCommentCountChanged = useCallback((gameId: string, delta: number) => {
    setApprovedGames((prev) =>
      prev.map((g) =>
        g.id === gameId ? { ...g, commentsCount: Math.max(0, g.commentsCount + delta) } : g
      )
    );
    setMyGames((prev) =>
      prev.map((g) =>
        g.id === gameId ? { ...g, commentsCount: Math.max(0, g.commentsCount + delta) } : g
      )
    );
  }, []);

  const handleMarkNotificationRead = useCallback(
    async (notifId: string) => {
      if (!user) return;
      setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)));
      try {
        await markNotificationRead(user.uid, notifId);
      } catch {
        setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, read: false } : n)));
      }
    },
    [user]
  );

  const handleMarkAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (!unreadIds.length) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await markAllNotificationsRead(user.uid, unreadIds);
    } catch (err) {
      showToast(getFriendlyError(err, 'Could not mark notifications as read.'));
    }
  }, [user, notifications, showToast]);

  const handleToggleDmNotifications = useCallback(
    async (enabled: boolean) => {
      if (!user || !profile) return;
      const prev = profile.dmNotificationsEnabled !== false;
      setProfile((p) => (p ? { ...p, dmNotificationsEnabled: enabled } : p));
      try {
        await updateDmNotificationPreference(user.uid, enabled);
        showToast(enabled ? 'Message alerts turned on' : 'Message alerts muted');
      } catch (err) {
        setProfile((p) => (p ? { ...p, dmNotificationsEnabled: prev } : p));
        showToast(getFriendlyError(err, 'Could not update message alert preference.'));
      }
    },
    [user, profile, showToast]
  );

  const handleStartMessageByUser = useCallback(
    async (target: {
      uid: string;
      username: string;
      displayName: string;
      avatarId?: string;
      photoUrl?: string;
    }) => {
      if (!user || !profile) {
        showToast('Sign in to send direct messages.');
        void handleJoinIndie();
        return;
      }
      if (target.uid === user.uid) {
        showToast('You cannot message yourself.');
        return;
      }
      try {
        const peerProfile: UserProfile & { uid: string } = {
          uid: target.uid,
          username: target.username,
          displayName: target.displayName || target.username,
          bio: '',
          avatarId: target.avatarId || 'indie-blue',
          photoUrl: target.photoUrl || '',
          primaryDevice: 'Both',
          interests: [],
          roles: ['player'],
          completedAt: '',
        };
        const conv = await getOrCreateConversation(
          { ...profile, uid: user.uid },
          peerProfile
        );
        setConversations((prev) =>
          prev.some((c) => c.id === conv.id) ? prev : [conv, ...prev]
        );
        setSelectedGameId(null);
        setViewingProfileUid(null);
        setActiveConversationId(conv.id);
        setActiveTab('messages');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        showToast(getFriendlyError(err, 'Could not open conversation.'));
      }
    },
    [user, profile, handleJoinIndie, showToast]
  );

  const handleOpenNotificationGame = useCallback(
    (notif: UserNotification) => {
      if (notif.type === 'new_message' || notif.actionTarget === 'open_conversation') {
        if (notif.conversationId || notif.gameId) {
          setActiveConversationId(notif.conversationId || notif.gameId);
        }
        setActiveTab('messages');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (notif.actionTarget === 'none') {
        return;
      }
      const target =
        myGames.find((g) => g.id === notif.gameId) ??
        approvedGames.find((g) => g.id === notif.gameId) ??
        null;
      if (notif.actionTarget === 'edit_game' && target && user && target.ownerId === user.uid) {
        setSelectedGameId(null);
        setEditingGame(target);
        setSubmitOpen(true);
        return;
      }
      if (target) {
        setSelectedGameId(target.id);
      } else if (profile?.roles.includes('developer')) {
        setActiveTab('studio');
      } else {
        setActiveTab('feed');
      }
    },
    [myGames, approvedGames, profile, user]
  );

  const handleBrowseDiscover = useCallback((genre?: string) => {
    setDiscoverGenre(genre && genre.trim() ? genre : 'All genres');
    setActiveTab('discover');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Look up both approved public games and the signed-in creator's own drafts/submissions
  const selectedGame = useMemo(
    () =>
      approvedGames.find((g) => g.id === selectedGameId) ??
      myGames.find((g) => g.id === selectedGameId) ??
      null,
    [approvedGames, myGames, selectedGameId]
  );

  const savedGames = useMemo(
    () => approvedGames.filter((g) => savedIds.includes(g.id)),
    [approvedGames, savedIds]
  );

  const publishedCount = useMemo(
    () => myGames.filter((g) => g.verificationStatus === 'approved').length,
    [myGames]
  );

  const unreadMessagesCount = useMemo(() => {
    if (!user) return 0;
    return conversations.reduce((total, conv) => {
      const peer = getConversationPeer(conv, user.uid);
      if (peer.isDeletedForMe) return total;
      return total + peer.myUnread;
    }, 0);
  }, [conversations, user]);

  // Determine exact user-journey screen (no unauthenticated feed access)
  const showWelcomeGate = !user;
  const showEmailVerifyGate = Boolean(user && !emailVerifiedState);
  const showOnboardingLanding = Boolean(user && emailVerifiedState && !profile);
  const showMascotWelcome = Boolean(user && emailVerifiedState && profile && !profile.mascotWelcomeSeen);

  const toastPortal = (
    <AnimatePresence>
      {toastMessage && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-lg bg-[#172E4D] px-4 py-2.5 text-sm font-medium text-white shadow-xl whitespace-nowrap"
        >
          <Check className="h-4 w-4 text-[#F47B35]" strokeWidth={2.5} />
          <span>{toastMessage}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (authLoading) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="flex min-h-screen flex-col items-center justify-center bg-white text-[#172E4D]">
          <span className="font-display text-3xl font-bold tracking-tight text-[#2878D0]">
            Indie
          </span>
          <div className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#4A5F7A]">
            <Loader2 className="h-4 w-4 animate-spin text-[#F47B35]" />
            <span>Loading Indie…</span>
          </div>
        </div>
      </MotionConfig>
    );
  }

  // Email verification gate for newly created email/Gmail password accounts
  if (showEmailVerifyGate && user) {
    return (
      <MotionConfig reducedMotion="user">
        <EmailVerificationGate
          email={user.email ?? 'your email address'}
          checking={checkingVerification}
          onCheckVerified={() => void handleCheckEmailVerified()}
          onResendEmail={resendVerificationEmail}
          onSignOut={() => void handleSignOut()}
        />
        {toastPortal}
      </MotionConfig>
    );
  }

  // Dedicated /admin page route (no button in the main app)
  if (onAdminRoute) {
    return (
      <MotionConfig reducedMotion="user">
        <AdminPage
          user={user}
          profile={profile}
          isAdmin={isAdmin}
          isOwner={isOwner}
          isBootstrappedOwner={isBootstrappedOwner}
          adminRole={adminRole}
          adminSuspended={adminSuspended}
          pendingReviewsCount={pendingReviewsCount}
          onGoHome={() => navigateTo('/')}
          onSignIn={() => {
            setAuthModalMode('login');
            setAuthReasonMessage('Sign in with an authorized Indie admin account.');
            setAuthModalOpen(true);
          }}
          onSignOut={() => void handleSignOut()}
          onInviteAccepted={() => setAuthRefreshTick((t) => t + 1)}
          onGameApprovedOrUpdated={handleAdminGameUpdated}
          onPendingCountChange={setPendingReviewsCount}
          onToast={showToast}
        />

        <AuthModal
          open={authModalOpen}
          initialMode={authModalMode}
          reasonMessage={authReasonMessage}
          onClose={() => setAuthModalOpen(false)}
        />

        {toastPortal}
      </MotionConfig>
    );
  }

  // Page 1 (Welcome Page) & Page 2 (Registration + Onboarding)
  if (showWelcomeGate || showOnboardingLanding) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen bg-white text-[#172E4D]">
          <IndieLaunchPage
            authLoading={authLoading}
            hasSignedInAccount={Boolean(user)}
            onJoinIndie={() => openAuthModal('signup', null)}
            onLogIn={() => openAuthModal('login', null)}
            onBrowseGames={() =>
              openAuthModal(
                'signup',
                'Sign up or log in to browse Indie games and join the community.'
              )
            }
          />

          <AuthModal
            open={authModalOpen}
            initialMode={authModalMode}
            reasonMessage={authReasonMessage}
            onClose={() => setAuthModalOpen(false)}
          />

          <OnboardingFlow
            open={onboardingOpen || Boolean(user && emailVerifiedState && !profile)}
            initialRoles={onboardingInitialRoles}
            existingProfile={profile}
            onClose={() => {
              if (user && emailVerifiedState && !profile) {
                showToast('Finish setting up your Indie profile to continue.');
                return;
              }
              setOnboardingOpen(false);
            }}
            onComplete={(draft) => void handleCompleteOnboarding(draft)}
          />

          {toastPortal}
        </div>
      </MotionConfig>
    );
  }

  // Page 3 (Mascot-Led Welcome — never skipped until user clicks Continue)
  if (showMascotWelcome && profile) {
    return (
      <MotionConfig reducedMotion="user">
        <MascotWelcomePage
          profile={profile}
          continuing={continuingWelcome}
          onContinue={() => void handleContinueFromWelcome()}
          onOpenProfile={() => setProfileModalOpen(true)}
        />

        <ProfileModal
          open={profileModalOpen}
          uid={user?.uid ?? null}
          profile={profile}
          email={user?.email ?? null}
          authProvider={getAuthProviderKind(user)}
          savedCount={savedIds.length}
          followedCount={followedStudios.length}
          publishedCount={publishedCount}
          onClose={() => setProfileModalOpen(false)}
          onEditOnboarding={() => {
            setOnboardingInitialRoles(undefined);
            setOnboardingOpen(true);
          }}
          onPublishGame={openPublishNew}
          onToggleDmNotifications={(enabled) => void handleToggleDmNotifications(enabled)}
          onSignOut={() => void handleSignOut()}
          onDeleteAccount={handleDeleteAccount}
        />

        <OnboardingFlow
          open={onboardingOpen}
          initialRoles={onboardingInitialRoles}
          existingProfile={profile}
          onClose={() => setOnboardingOpen(false)}
          onComplete={(draft) => void handleCompleteOnboarding(draft)}
        />

        {toastPortal}
      </MotionConfig>
    );
  }

  // Page 4 (Indie Feed & Full Launch Platform)
  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col bg-white text-[#172E4D]">
        <Navbar
          activeTab={activeTab}
          onChangeTab={(tab) => {
            if (tab === 'discover') {
              setDiscoverGenre('All genres');
            }
            setActiveTab(tab);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          user={user}
          profile={profile}
          savedCount={savedIds.length}
          unreadMessagesCount={unreadMessagesCount}
          notifications={notifications}
          authLoading={authLoading}
          onSignIn={() => void handleJoinIndie()}
          onOpenProfile={() => setProfileModalOpen(true)}
          onPublishGame={openPublishNew}
          onMarkNotificationRead={(id) => void handleMarkNotificationRead(id)}
          onMarkAllNotificationsRead={() => void handleMarkAllNotificationsRead()}
          onOpenNotificationGame={handleOpenNotificationGame}
          onToggleDmNotifications={(enabled) => void handleToggleDmNotifications(enabled)}
        />

        <main className="flex-1">
          {activeTab === 'feed' && (
            <IndieFeedView
              games={approvedGames}
              clips={clips}
              loading={gamesLoading}
              profile={profile}
              savedIds={savedIds}
              likedGameIds={likedGameIds}
              onToggleSave={(id) => void handleToggleSave(id)}
              onToggleLikeGame={(game) => void handleToggleLikeGame(game)}
              onSelectGame={(game) => setSelectedGameId(game.id)}
              onBrowseDiscover={handleBrowseDiscover}
              onOpenMoments={() => {
                setActiveTab('moments');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenStudio={() => {
                setActiveTab('studio');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onPublishGame={openPublishNew}
              onSignIn={() => void handleJoinIndie()}
            />
          )}

          {activeTab === 'discover' && (
            <FeaturedGames
              key={discoverGenre}
              games={approvedGames}
              loading={gamesLoading}
              profile={profile}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              initialGenre={discoverGenre}
              savedIds={savedIds}
              likedGameIds={likedGameIds}
              onToggleSave={(id) => void handleToggleSave(id)}
              onToggleLikeGame={(game) => void handleToggleLikeGame(game)}
              onSelectGame={(game) => setSelectedGameId(game.id)}
              onPublishGame={openPublishNew}
              onSignIn={() => void handleJoinIndie()}
            />
          )}

          {activeTab === 'creators' && (
            <CreatorsView
              games={approvedGames}
              loading={gamesLoading}
              currentUid={user?.uid ?? null}
              followedStudios={followedStudios}
              onToggleFollowStudio={(studio) => void handleToggleFollowStudio(studio)}
              onSelectGame={(game) => setSelectedGameId(game.id)}
              onMessageUser={(creator) => void handleStartMessageByUser(creator)}
            />
          )}

          {activeTab === 'moments' && (
            <GameplayClipsSection
              games={approvedGames}
              clips={clips}
              loading={clipsLoading}
              currentUid={user?.uid ?? null}
              profile={profile}
              likedIds={likedClipIds}
              onToggleLike={(clip) => void handleToggleClipLike(clip)}
              onCreateClip={handleCreateClip}
              onDeleteClip={handleDeleteClip}
              onSelectGame={(game) => setSelectedGameId(game.id)}
              onPublishGame={openPublishNew}
              onRequireSignIn={() => void handleJoinIndie()}
            />
          )}

          {activeTab === 'shelf' && (
            <ShelfView
              profile={profile}
              savedGames={savedGames}
              followedStudios={followedStudios}
              onSignIn={() => void handleJoinIndie()}
              onBrowseGames={() => handleBrowseDiscover('All genres')}
              onSelectGame={(game) => setSelectedGameId(game.id)}
              onToggleSave={(id) => void handleToggleSave(id)}
              onToggleFollowStudio={(studio) => void handleToggleFollowStudio(studio)}
            />
          )}

          {activeTab === 'studio' && (
            <StudioView
              myGames={myGames}
              reviewHistory={creatorHistory}
              onPublishGame={openPublishNew}
              onEditGame={openEditGame}
              onSelectGame={(game) => setSelectedGameId(game.id)}
            />
          )}

          {activeTab === 'messages' && user && profile && (
            <InboxView
              currentUid={user.uid}
              profile={profile}
              conversations={conversations}
              conversationsLoading={conversationsLoading}
              activeConversationId={activeConversationId}
              blockedUsers={blockedUsers}
              onSelectConversation={setActiveConversationId}
              onBlockedUsersChange={setBlockedUsers}
              onOpenUserProfile={(uid) => setViewingProfileUid(uid)}
              onToast={showToast}
            />
          )}
        </main>

        <footer className="mt-auto border-t border-[#E6ECF3] bg-[#F3F5F8] py-7">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
            <span className="font-display text-lg font-bold tracking-tight text-[#2878D0]">
              Indie
            </span>
            <p className="text-xs text-[#4A5F7A]">
              Made for independent games and the people behind them.
            </p>
          </div>
        </footer>

        <GameDetailModal
          game={selectedGame}
          currentUid={user?.uid ?? null}
          profile={profile}
          saved={selectedGame ? savedIds.includes(selectedGame.id) : false}
          liked={selectedGame ? likedGameIds.includes(selectedGame.id) : false}
          followedStudio={
            selectedGame ? followedStudios.includes(selectedGame.studio) : false
          }
          onClose={() => setSelectedGameId(null)}
          onToggleSave={(id) => void handleToggleSave(id)}
          onToggleLikeGame={(game) => void handleToggleLikeGame(game)}
          onToggleFollowStudio={(studio) => void handleToggleFollowStudio(studio)}
          onEditGame={openEditGame}
          onCommentCountChanged={handleCommentCountChanged}
          onMessageCreator={(owner) => void handleStartMessageByUser(owner)}
          onRequireSignIn={() => void handleJoinIndie()}
          onToast={showToast}
        />

        <SubmitGameModal
          open={submitOpen}
          ownerUid={user?.uid ?? null}
          editingGame={editingGame}
          profile={profile}
          onClose={() => setSubmitOpen(false)}
          onSaveGame={handleSaveGame}
          onDeleteGame={handleDeleteGame}
        />

        <ProfileModal
          open={profileModalOpen}
          uid={user?.uid ?? null}
          profile={profile}
          email={user?.email ?? null}
          authProvider={getAuthProviderKind(user)}
          savedCount={savedIds.length}
          followedCount={followedStudios.length}
          publishedCount={publishedCount}
          onClose={() => setProfileModalOpen(false)}
          onEditOnboarding={() => {
            setOnboardingInitialRoles(undefined);
            setOnboardingOpen(true);
          }}
          onPublishGame={openPublishNew}
          onToggleDmNotifications={(enabled) => void handleToggleDmNotifications(enabled)}
          onSignOut={() => void handleSignOut()}
          onDeleteAccount={handleDeleteAccount}
        />

        {user && profile && (
          <UserProfileModal
            open={Boolean(viewingProfileUid)}
            targetUid={viewingProfileUid}
            currentUid={user.uid}
            currentProfile={profile}
            blockedUsers={blockedUsers}
            onBlockedUsersChange={setBlockedUsers}
            onStartMessage={(member) => {
              if (member.uid) {
                void handleStartMessageByUser({
                  uid: member.uid,
                  username: member.username,
                  displayName: member.displayName || member.username,
                  avatarId: member.avatarId,
                  photoUrl: member.photoUrl,
                });
              }
            }}
            onClose={() => setViewingProfileUid(null)}
            onToast={showToast}
          />
        )}

        <OnboardingFlow
          open={onboardingOpen}
          initialRoles={onboardingInitialRoles}
          existingProfile={profile}
          onClose={() => setOnboardingOpen(false)}
          onComplete={(draft) => void handleCompleteOnboarding(draft)}
        />

        {toastPortal}
      </div>
    </MotionConfig>
  );
}
