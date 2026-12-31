import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  Bookmark,
  Compass,
  Film,
  Home,
  LayoutGrid,
  Menu,
  MessageCircle,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { UserNotification, UserProfile } from '../types';
import { UserAvatar } from './UserAvatar';
import { NotificationCentre } from './NotificationCentre';

export type MainTab =
  | 'feed'
  | 'discover'
  | 'creators'
  | 'moments'
  | 'messages'
  | 'shelf'
  | 'studio';

interface NavbarProps {
  activeTab: MainTab;
  onChangeTab: (tab: MainTab) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  user: User | null;
  profile: UserProfile | null;
  savedCount: number;
  unreadMessagesCount: number;
  notifications: UserNotification[];
  authLoading: boolean;
  onSignIn: () => void;
  onOpenProfile: () => void;
  onPublishGame: () => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onOpenNotificationGame: (notif: UserNotification) => void;
  onToggleDmNotifications: (enabled: boolean) => void;
}

export function Navbar({
  activeTab,
  onChangeTab,
  searchQuery,
  onSearchChange,
  user,
  profile,
  savedCount,
  unreadMessagesCount,
  notifications,
  authLoading,
  onSignIn,
  onOpenProfile,
  onPublishGame,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onOpenNotificationGame,
  onToggleDmNotifications,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const isDeveloper = Boolean(profile?.roles.includes('developer'));
  const unreadCount = notifications.filter((n) => !n.read).length;

  const tabs: { id: MainTab; label: string; icon: typeof Compass; badge?: number }[] = [
    { id: 'feed', label: 'Home', icon: Home },
    { id: 'discover', label: 'Discover', icon: Compass },
    { id: 'creators', label: 'Creators', icon: Users },
    { id: 'moments', label: 'Moments', icon: Film },
    {
      id: 'messages',
      label: 'Inbox',
      icon: MessageCircle,
      badge: unreadMessagesCount > 0 ? unreadMessagesCount : undefined,
    },
    { id: 'shelf', label: 'Shelf', icon: Bookmark, badge: savedCount > 0 ? savedCount : undefined },
    ...(isDeveloper ? [{ id: 'studio' as MainTab, label: 'Studio', icon: LayoutGrid }] : []),
  ];

  const handleNavClick = (tab: MainTab) => {
    setMobileMenuOpen(false);
    setNotifOpen(false);
    onChangeTab(tab);
  };

  return (
    <header className="sticky inset-x-0 top-0 z-40 border-b border-[#E5ECF4] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Clean Indie Wordmark + Tabs */}
        <div className="flex min-w-0 items-center gap-4 lg:gap-6">
          <button
            type="button"
            onClick={() => handleNavClick('feed')}
            className="shrink-0 whitespace-nowrap font-display text-2xl font-bold tracking-tight text-[#2878D0] transition-colors hover:text-[#F47B35] cursor-pointer"
          >
            Indie
          </button>

          <nav aria-label="Primary navigation" className="hidden items-center gap-0.5 xl:gap-1 lg:flex">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleNavClick(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#EAF3FC] text-[#2878D0]'
                      : 'text-[#425A78] hover:bg-[#F3F5F8] hover:text-[#172E4D]'
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={2} />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span className="ml-0.5 rounded-md bg-[#F47B35] px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: Search + Notifications + Publish + Profile */}
        <div className="flex flex-1 items-center justify-end gap-2 sm:gap-2.5">
          <div className="relative hidden max-w-[200px] flex-1 xl:block">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8EA6]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (activeTab !== 'discover') onChangeTab('discover');
              }}
              placeholder="Search games..."
              aria-label="Search games or studios"
              className="min-h-[36px] w-full rounded-lg border border-[#DCE4EE] bg-[#F8FAFD] pl-9 pr-3 text-sm text-[#172E4D] placeholder:text-[#7A8EA6] focus:border-[#2878D0] focus:bg-white focus:outline-none"
            />
          </div>

          {user && profile && (
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Open Blip Notification Centre"
              aria-expanded={notifOpen}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE4EE] bg-[#F8FAFD] text-[#425A78] transition-colors hover:border-[#2878D0] hover:text-[#2878D0] cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F47B35] px-1 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
          )}

          {isDeveloper && (
            <button
              type="button"
              onClick={onPublishGame}
              className="hidden min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-3 py-1.5 text-sm font-bold text-white transition-colors hover:bg-[#E06823] sm:inline-flex cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              <span>Submit</span>
            </button>
          )}

          {user && profile ? (
            <button
              type="button"
              onClick={onOpenProfile}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg border border-[#DCE4EE] bg-[#F8FAFD] px-2 py-1 text-sm font-semibold text-[#172E4D] transition-colors hover:border-[#2878D0] cursor-pointer whitespace-nowrap"
            >
              <UserAvatar
                avatarId={profile.avatarId}
                photoUrl={profile.photoUrl}
                name={profile.displayName || profile.username}
                size="sm"
              />
              <span className="hidden max-w-[100px] truncate sm:inline">
                @{profile.username}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={authLoading}
              onClick={onSignIn}
              className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg bg-[#2878D0] px-4 py-1.5 text-sm font-bold text-white transition-colors hover:bg-[#1E61AC] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {authLoading ? 'Loading...' : user ? 'Finish profile' : 'Join Indie'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE4EE] bg-white text-[#172E4D] lg:hidden cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="border-t border-[#E5ECF4] bg-white px-4 pb-5 pt-3 lg:hidden"
          >
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8EA6]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activeTab !== 'discover') onChangeTab('discover');
                }}
                placeholder="Search games or studios..."
                className="min-h-[42px] w-full rounded-lg border border-[#DCE4EE] bg-[#F8FAFD] pl-9 pr-3 text-sm text-[#172E4D] focus:border-[#2878D0] focus:bg-white focus:outline-none"
              />
            </div>

            <nav className="flex flex-col gap-1">
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleNavClick(tab.id)}
                    className={`flex min-h-[44px] items-center justify-between rounded-lg px-3 py-2 text-sm font-semibold cursor-pointer ${
                      active
                        ? 'bg-[#EAF3FC] text-[#2878D0]'
                        : 'text-[#172E4D] hover:bg-[#F3F5F8]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      <span>{tab.label}</span>
                    </span>
                    {tab.badge !== undefined && (
                      <span className="rounded-md bg-[#F47B35] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {isDeveloper && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onPublishGame();
                }}
                className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-4 text-sm font-bold text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Submit a game</span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {user && profile && (
        <NotificationCentre
          open={notifOpen}
          notifications={notifications}
          dmNotificationsEnabled={profile.dmNotificationsEnabled !== false}
          onToggleDmNotifications={onToggleDmNotifications}
          onClose={() => setNotifOpen(false)}
          onMarkRead={onMarkNotificationRead}
          onMarkAllRead={onMarkAllNotificationsRead}
          onAction={onOpenNotificationGame}
        />
      )}
    </header>
  );
}
