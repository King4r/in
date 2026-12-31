import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Code2,
  Compass,
  Gamepad2,
  Layers,
  Monitor,
  Palette,
  PenLine,
  Rocket,
  Smartphone,
  Sparkles,
  Swords,
  Puzzle,
  Headphones,
  Clock,
  CloudMoon,
  Compass as ExploreIcon,
  Upload,
} from 'lucide-react';
import type { AccountRole, PrimaryDevice, UserProfile } from '../types';
import { AVATAR_PRESETS, INTEREST_OPTIONS, ROLE_DETAILS } from '../data/games';
import { compressImageFile } from '../lib/imageUtils';
import { UserAvatar } from './UserAvatar';
import { MascotGuide, type MascotExpression } from './onboarding/MascotGuide';
import { SpeechBubble } from './onboarding/SpeechBubble';
import { OnboardingProgress } from './onboarding/OnboardingProgress';
import {
  ACCOUNT_ROLE_OPTIONS,
  GENRE_REACTIONS,
  MASCOT_ROLE_INTROS,
  ONBOARDING_DRAFT_KEY,
  getRoleCombinationReaction,
} from './onboarding/onboardingCopy';

interface OnboardingFlowProps {
  open: boolean;
  initialRoles?: AccountRole[];
  existingProfile?: UserProfile | null;
  onClose: () => void;
  onComplete: (profile: UserProfile) => void;
}

interface OnboardingDraft {
  step: number;
  interests: string[];
  roles: string[];
  username: string;
  displayName: string;
  bio: string;
  avatarId: string;
  primaryDevice: PrimaryDevice;
}

const TOTAL_STEPS = 5;

const STEP_TITLES = [
  'Welcome',
  'Game interests',
  'How you join',
  'Your profile',
  'Meet your guide',
];

const ROLE_ICONS: Record<AccountRole, typeof Gamepad2> = {
  player: Gamepad2,
  developer: Code2,
};

const GENRE_ICONS: Record<string, typeof Gamepad2> = {
  'Action Platformer': Swords,
  'Narrative Mystery': Compass,
  'Tactics & Strategy': Layers,
  'Sci-Fi Exploration': Rocket,
  'Puzzle Architecture': Puzzle,
  'Cozy Exploration': ExploreIcon,
  Roguelike: Sparkles,
  Deckbuilder: Layers,
  'Hand-Drawn Art': Palette,
  Atmospheric: CloudMoon,
  'Short Sessions': Clock,
  'Rhythm & Audio': Headphones,
};

function normalizeRoles(raw?: string[]): AccountRole[] {
  if (!raw || !raw.length) return ['player'];
  const mapped: AccountRole[] = [];
  for (const r of raw) {
    if (r === 'player' && !mapped.includes('player')) mapped.push('player');
    if ((r === 'developer' || r === 'creator') && !mapped.includes('developer')) {
      mapped.push('developer');
    }
  }
  return mapped.length ? mapped : ['player'];
}

function readDraft(): OnboardingDraft | null {
  try {
    const raw = window.localStorage.getItem(ONBOARDING_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as OnboardingDraft) : null;
  } catch {
    return null;
  }
}

export function OnboardingFlow({
  open,
  initialRoles,
  existingProfile,
  onClose,
  onComplete,
}: OnboardingFlowProps) {
  const [step, setStep] = useState(1);
  const [interests, setInterests] = useState<string[]>([]);
  const [roles, setRoles] = useState<AccountRole[]>(['player']);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarId, setAvatarId] = useState(AVATAR_PRESETS[0].id);
  const [photoUrl, setPhotoUrl] = useState('');
  const [primaryDevice, setPrimaryDevice] = useState<PrimaryDevice>('Both');
  const [activeIntroRole, setActiveIntroRole] = useState<AccountRole>('player');
  const [profileError, setProfileError] = useState('');
  const [direction, setDirection] = useState(1);
  const [reactionKey, setReactionKey] = useState(0);
  const [lastGenrePicked, setLastGenrePicked] = useState<string | null>(null);
  const [lastRolePicked, setLastRolePicked] = useState<AccountRole | null>(null);
  const [focusedField, setFocusedField] = useState<'username' | 'display' | 'bio' | null>(null);
  const [hopTimerActive, setHopTimerActive] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDirection(1);
    setProfileError('');
    setLastGenrePicked(null);
    setLastRolePicked(null);

    if (existingProfile) {
      const nextRoles = initialRoles?.length
        ? normalizeRoles([...existingProfile.roles, ...initialRoles])
        : normalizeRoles(existingProfile.roles);
      setStep(1);
      setInterests(existingProfile.interests);
      setRoles(nextRoles);
      setActiveIntroRole(nextRoles[0]);
      setUsername(existingProfile.username);
      setDisplayName(existingProfile.displayName);
      setBio(existingProfile.bio);
      setAvatarId(
        AVATAR_PRESETS.some((p) => p.id === existingProfile.avatarId)
          ? existingProfile.avatarId
          : AVATAR_PRESETS[0].id
      );
      setPhotoUrl(existingProfile.photoUrl ?? '');
      setPrimaryDevice(existingProfile.primaryDevice);
      return;
    }

    const draft = readDraft();
    if (draft && !initialRoles?.length) {
      setStep(Math.min(Math.max(draft.step, 1), TOTAL_STEPS));
      setInterests(draft.interests ?? []);
      const safeRoles = normalizeRoles(draft.roles);
      setRoles(safeRoles);
      setActiveIntroRole(safeRoles[0]);
      setUsername(draft.username ?? '');
      setDisplayName(draft.displayName ?? '');
      setBio(draft.bio ?? '');
      setAvatarId(
        AVATAR_PRESETS.some((p) => p.id === draft.avatarId)
          ? draft.avatarId
          : AVATAR_PRESETS[0].id
      );
      setPrimaryDevice(draft.primaryDevice || 'Both');
    } else {
      const nextRoles = normalizeRoles(initialRoles);
      setStep(1);
      setInterests([]);
      setRoles(nextRoles);
      setActiveIntroRole(nextRoles[0]);
      setUsername('');
      setDisplayName('');
      setBio('');
      setAvatarId(AVATAR_PRESETS[0].id);
      setPhotoUrl('');
      setPrimaryDevice('Both');
    }
  }, [open, initialRoles, existingProfile]);

  useEffect(() => {
    if (!open || existingProfile) return;
    try {
      const draft: OnboardingDraft = {
        step,
        interests,
        roles,
        username,
        displayName,
        bio,
        avatarId,
        primaryDevice,
      };
      window.localStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage errors
    }
  }, [open, existingProfile, step, interests, roles, username, displayName, bio, avatarId, primaryDevice]);

  const triggerHop = () => {
    setReactionKey((k) => k + 1);
    setHopTimerActive(true);
  };

  useEffect(() => {
    if (!hopTimerActive) return;
    const t = window.setTimeout(() => setHopTimerActive(false), 720);
    return () => window.clearTimeout(t);
  }, [hopTimerActive, reactionKey]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!roles.includes(activeIntroRole) && roles.length > 0) {
      setActiveIntroRole(roles[0]);
    }
  }, [roles, activeIntroRole]);

  const toggleInterest = (id: string) => {
    setInterests((prev) => {
      const exists = prev.includes(id);
      if (!exists) {
        setLastGenrePicked(id);
        triggerHop();
        return [...prev, id];
      }
      const next = prev.filter((item) => item !== id);
      if (lastGenrePicked === id) {
        setLastGenrePicked(next[next.length - 1] ?? null);
      }
      return next;
    });
  };

  const toggleRole = (role: AccountRole) => {
    setRoles((prev) => {
      if (prev.includes(role)) {
        if (prev.length === 1) return prev;
        return prev.filter((r) => r !== role);
      }
      setLastRolePicked(role);
      triggerHop();
      return [...prev, role];
    });
  };

  const sanitizedUsername = username
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 20);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 360);
      setPhotoUrl(compressed);
      setProfileError('');
      triggerHop();
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not load that image.');
    }
  };

  const currentExpression: MascotExpression = useMemo(() => {
    if (step === 1) return 'welcome';
    if (profileError) return 'encourage';
    if (hopTimerActive) return 'excited';
    if (step === 2) return interests.length >= 3 ? 'proud' : 'curious';
    if (step === 3) return roles.length >= 2 ? 'proud' : 'curious';
    if (step === 4) {
      if (sanitizedUsername.length >= 3 && !focusedField) return 'proud';
      return 'thinking';
    }
    if (step === 5) return 'proud';
    return 'curious';
  }, [step, hopTimerActive, profileError, interests.length, roles.length, sanitizedUsername.length, focusedField]);

  const getStepBubble = (): {
    message: string;
    subMessage?: string;
    tone: 'default' | 'orange' | 'blue' | 'amber' | 'celebrate';
  } => {
    if (step === 2) {
      if (interests.length === 0) {
        return {
          message: 'What kind of games are you into?',
          subMessage: 'Pick as many as you like—we will personalize your experience from here.',
          tone: 'default',
        };
      }
      if (lastGenrePicked && GENRE_REACTIONS[lastGenrePicked]) {
        return {
          message: 'What kind of games are you into?',
          subMessage: GENRE_REACTIONS[lastGenrePicked],
          tone: 'orange',
        };
      }
      return {
        message: 'What kind of games are you into?',
        subMessage: `${interests.length} picked—nice taste so far!`,
        tone: 'orange',
      };
    }

    if (step === 3) {
      const pickedOption = lastRolePicked
        ? ACCOUNT_ROLE_OPTIONS.find((opt) => opt.role === lastRolePicked)
        : null;
      return {
        message: 'How do you want to be part of indie?',
        subMessage:
          roles.length >= 2
            ? getRoleCombinationReaction(roles)
            : pickedOption?.reaction ?? 'Choose Player, Developer / Creator, or both.',
        tone: roles.includes('developer') ? 'blue' : 'orange',
      };
    }

    if (step === 4) {
      if (profileError) {
        return {
          message: 'Almost there—give me a handle to call you!',
          subMessage: profileError,
          tone: 'amber',
        };
      }
      if (sanitizedUsername.length >= 3) {
        return {
          message: `Nice to meet you, @${sanitizedUsername}!`,
          subMessage: 'Add a display name, bio, or favorite platform if you like—or keep going.',
          tone: 'blue',
        };
      }
      if (focusedField === 'bio') {
        return {
          message: 'Tell everyone what you love playing or building.',
          subMessage: 'Totally optional—keep it short and friendly.',
          tone: 'default',
        };
      }
      return {
        message: 'What should everyone call you on indie?',
        subMessage: 'Pick a unique @username and your favorite emblem color.',
        tone: 'default',
      };
    }

    const intro = MASCOT_ROLE_INTROS[activeIntroRole];
    return {
      message: intro.bubbleHeadline,
      subMessage: intro.bubbleSubline,
      tone: activeIntroRole === 'developer' ? 'blue' : 'orange',
    };
  };

  const canProceed = () => {
    if (step === 2) return interests.length > 0;
    if (step === 3) return roles.length > 0;
    if (step === 4) return sanitizedUsername.length >= 3;
    return true;
  };

  const finishOnboarding = () => {
    try {
      window.localStorage.removeItem(ONBOARDING_DRAFT_KEY);
    } catch {
      // Ignore storage error
    }
    const finalProfile: UserProfile = {
      username: sanitizedUsername,
      displayName: displayName.trim() || sanitizedUsername,
      bio: bio.trim(),
      avatarId,
      photoUrl,
      primaryDevice,
      interests,
      roles,
      mascotWelcomeSeen: existingProfile ? Boolean(existingProfile.mascotWelcomeSeen) : false,
      completedAt: existingProfile?.completedAt || new Date().toISOString(),
    };
    onComplete(finalProfile);
  };

  const goNext = () => {
    if (step === 4) {
      if (sanitizedUsername.length < 3) {
        setProfileError('Pick at least 3 characters using letters, numbers, or underscores.');
        triggerHop();
        return;
      }
      setProfileError('');
    }
    if (step < TOTAL_STEPS) {
      setDirection(1);
      setStep((s) => s + 1);
    } else {
      finishOnboarding();
    }
  };

  const goBack = () => {
    if (step > 1) {
      setDirection(-1);
      setProfileError('');
      setStep((s) => s - 1);
    }
  };

  const stepBubble = getStepBubble();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex flex-col bg-white text-[#172E4D]"
          role="dialog"
          aria-modal="true"
          aria-label="indie mascot onboarding"
        >
          <OnboardingProgress
            step={step}
            totalSteps={TOTAL_STEPS}
            stepTitle={STEP_TITLES[step - 1]}
            onBack={goBack}
            onClose={onClose}
          />

          <main className="relative z-10 flex-1 overflow-y-auto bg-[#F8FAFD] px-4 py-6 sm:px-8 sm:py-10">
            <div className="mx-auto flex min-h-full max-w-4xl flex-col justify-center">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={step}
                  custom={direction}
                  initial={{ opacity: 0, x: direction * 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -20 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full"
                >
                  {/* STEP 1: WELCOME */}
                  {step === 1 && (
                    <div className="mx-auto flex max-w-xl flex-col items-center py-4 text-center">
                      <SpeechBubble
                        message="Hey! Welcome to indie. Ready to discover some amazing games?"
                        subMessage="I am your guide—it takes about a minute to set up your profile."
                        tail="bottom"
                        tone="blue"
                        align="center"
                        className="mb-7 max-w-md"
                      />

                      <MascotGuide
                        expression="welcome"
                        reactionKey={reactionKey}
                        size="xl"
                        theme="light"
                      />

                      <div className="mt-8 w-full max-w-xs">
                        <motion.button
                          type="button"
                          onClick={goNext}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.97 }}
                          className="group flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#C95C1E] bg-[#F47B35] px-8 py-3.5 text-base font-bold text-white transition-colors hover:bg-[#E06823] cursor-pointer"
                        >
                          <span>Let&apos;s go!</span>
                          <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
                        </motion.button>
                      </div>
                    </div>
                  )}

                  {/* STEP 2: GAME INTERESTS */}
                  {step === 2 && (
                    <div className="space-y-8">
                      <div className="flex flex-col items-center gap-5 lg:flex-row lg:items-center lg:gap-8">
                        <MascotGuide
                          expression={currentExpression}
                          reactionKey={reactionKey}
                          size="md"
                          theme="light"
                          className="shrink-0"
                        />
                        <SpeechBubble
                          message={stepBubble.message}
                          subMessage={stepBubble.subMessage}
                          tail="left"
                          tone={stepBubble.tone}
                          className="w-full max-w-xl"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {INTEREST_OPTIONS.map((option) => {
                          const selected = interests.includes(option.id);
                          const Icon = GENRE_ICONS[option.id] ?? Gamepad2;
                          return (
                            <motion.button
                              key={option.id}
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              aria-pressed={selected}
                              onClick={() => toggleInterest(option.id)}
                              className={`group flex min-h-[100px] flex-col items-start justify-between rounded-xl border-2 p-4 text-left transition-all duration-150 cursor-pointer ${
                                selected
                                  ? 'border-[#F47B35] bg-[#FFF4EC]'
                                  : 'border-[#DCE4EE] bg-white hover:border-[#2878D0]'
                              }`}
                            >
                              <div className="flex w-full items-center justify-between">
                                <span
                                  className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                                    selected
                                      ? 'bg-[#F47B35] text-white'
                                      : 'bg-[#EAF3FC] text-[#2878D0]'
                                  }`}
                                >
                                  <Icon className="h-4 w-4" strokeWidth={2} />
                                </span>
                                <span
                                  className={`flex h-5 w-5 items-center justify-center rounded-full border-2 transition-colors ${
                                    selected
                                      ? 'border-[#F47B35] bg-[#F47B35] text-white'
                                      : 'border-[#CBD7E5] bg-white'
                                  }`}
                                  aria-hidden="true"
                                >
                                  {selected && <Check className="h-3 w-3" strokeWidth={3} />}
                                </span>
                              </div>
                              <p className="mt-3 font-display text-sm font-bold leading-tight text-[#172E4D]">
                                {option.label}
                              </p>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* STEP 3: UNIFIED ACCOUNT INTERESTS (Player / Developer / Creator / Both) */}
                  {step === 3 && (
                    <div className="space-y-8">
                      <div className="flex flex-col items-center gap-5 lg:flex-row lg:items-center lg:gap-8">
                        <MascotGuide
                          expression={currentExpression}
                          reactionKey={reactionKey}
                          size="md"
                          theme="light"
                          className="shrink-0"
                        />
                        <SpeechBubble
                          message={stepBubble.message}
                          subMessage={stepBubble.subMessage}
                          tail="left"
                          tone={stepBubble.tone}
                          className="w-full max-w-xl"
                        />
                      </div>

                      <div className="mx-auto flex max-w-2xl flex-col gap-4">
                        {ACCOUNT_ROLE_OPTIONS.map((option) => {
                          const Icon = ROLE_ICONS[option.role];
                          const selected = roles.includes(option.role);
                          const isDev = option.role === 'developer';

                          return (
                            <motion.button
                              key={option.role}
                              type="button"
                              whileTap={{ scale: 0.98 }}
                              aria-pressed={selected}
                              onClick={() => toggleRole(option.role)}
                              className={`flex w-full items-center gap-4 rounded-xl border-2 p-5 text-left transition-all duration-150 cursor-pointer sm:gap-5 sm:p-6 ${
                                selected
                                  ? isDev
                                    ? 'border-[#2878D0] bg-[#EAF3FC]'
                                    : 'border-[#F47B35] bg-[#FFF4EC]'
                                  : 'border-[#DCE4EE] bg-white hover:border-[#2878D0]'
                              }`}
                            >
                              <span
                                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl transition-colors ${
                                  selected
                                    ? isDev
                                      ? 'bg-[#2878D0] text-white'
                                      : 'bg-[#F47B35] text-white'
                                    : 'bg-[#F3F5F8] text-[#172E4D]'
                                }`}
                              >
                                <Icon className="h-6 w-6" strokeWidth={1.9} />
                              </span>

                              <div className="min-w-0 flex-1">
                                <h2 className="font-display text-lg font-bold text-[#172E4D] sm:text-xl">
                                  {option.title}
                                </h2>
                                <p className="mt-1 text-sm text-[#4A5F7A]">
                                  {option.subtitle}
                                </p>
                              </div>

                              <span
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                  selected
                                    ? isDev
                                      ? 'border-[#2878D0] bg-[#2878D0] text-white'
                                      : 'border-[#F47B35] bg-[#F47B35] text-white'
                                    : 'border-[#CBD7E5] bg-white'
                                }`}
                                aria-hidden="true"
                              >
                                {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                              </span>
                            </motion.button>
                          );
                        })}
                        <p className="pt-1 text-center text-xs font-medium text-[#64748B]">
                          Choose Player, Developer / Creator, or both · Selected:{' '}
                          <span className="font-semibold text-[#172E4D]">
                            {roles.map((r) => ROLE_DETAILS[r].title).join(' & ')}
                          </span>
                        </p>
                      </div>
                    </div>
                  )}

                  {/* STEP 4: PROFILE CREATION */}
                  {step === 4 && (
                    <div className="space-y-7">
                      <div className="flex flex-col items-center gap-5 lg:flex-row lg:items-center lg:gap-8">
                        <MascotGuide
                          expression={currentExpression}
                          reactionKey={reactionKey}
                          size="md"
                          theme="light"
                          className="shrink-0"
                        />
                        <SpeechBubble
                          message={stepBubble.message}
                          subMessage={stepBubble.subMessage}
                          tail="left"
                          tone={stepBubble.tone}
                          className="w-full max-w-xl"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                        <div className="space-y-5 rounded-xl border border-[#DCE4EE] bg-white p-6 sm:p-7 lg:col-span-7">
                          <div>
                            <label
                              htmlFor="indie-mascot-username"
                              className="block text-sm font-bold text-[#172E4D]"
                            >
                              Your handle
                            </label>
                            <div
                              className={`mt-2 flex items-center rounded-xl border-2 bg-[#F8FAFD] px-4 transition-colors ${
                                profileError
                                  ? 'border-[#E68A00]'
                                  : 'border-[#DCE4EE] focus-within:border-[#2878D0] focus-within:bg-white'
                              }`}
                            >
                              <span className="text-base font-bold text-[#2878D0]" aria-hidden="true">
                                @
                              </span>
                              <input
                                id="indie-mascot-username"
                                type="text"
                                autoComplete="username"
                                placeholder="pixel_fox"
                                value={username}
                                onFocus={() => setFocusedField('username')}
                                onBlur={() => setFocusedField(null)}
                                onChange={(e) => {
                                  setUsername(e.target.value);
                                  if (profileError) setProfileError('');
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && sanitizedUsername.length >= 3) {
                                    goNext();
                                  }
                                }}
                                className="min-h-[50px] w-full bg-transparent px-2 text-base font-semibold text-[#172E4D] placeholder:font-normal placeholder:text-[#94A3B8] focus:outline-none"
                              />
                              {sanitizedUsername.length >= 3 && (
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2878D0] text-white">
                                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                                </span>
                              )}
                            </div>
                            <div className="mt-1.5 flex items-center justify-between text-xs">
                              <span className={profileError ? 'font-medium text-[#C05600]' : 'text-[#64748B]'}>
                                {profileError || '3–20 characters · letters, numbers & underscores'}
                              </span>
                              <span className="font-mono tabular-nums text-[#64748B]">
                                {sanitizedUsername.length}/20
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                              <label
                                htmlFor="indie-mascot-display"
                                className="block text-sm font-semibold text-[#172E4D]"
                              >
                                Display name <span className="font-normal text-[#64748B]">(optional)</span>
                              </label>
                              <input
                                id="indie-mascot-display"
                                type="text"
                                maxLength={32}
                                placeholder="Maya Lin"
                                value={displayName}
                                onFocus={() => setFocusedField('display')}
                                onBlur={() => setFocusedField(null)}
                                onChange={(e) => setDisplayName(e.target.value)}
                                className="mt-2 min-h-[46px] w-full rounded-xl border-2 border-[#DCE4EE] bg-[#F8FAFD] px-3.5 text-sm font-medium text-[#172E4D] placeholder:font-normal placeholder:text-[#94A3B8] focus:border-[#2878D0] focus:bg-white focus:outline-none"
                              />
                            </div>

                            <div>
                              <p className="text-sm font-semibold text-[#172E4D]">Main platform</p>
                              <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-[#DCE4EE] bg-[#F3F5F8] p-1">
                                {(
                                  [
                                    { id: 'PC', icon: Monitor },
                                    { id: 'Mobile', icon: Smartphone },
                                    { id: 'Both', icon: Layers },
                                  ] as { id: PrimaryDevice; icon: typeof Monitor }[]
                                ).map((dev) => {
                                  const selected = primaryDevice === dev.id;
                                  const DevIcon = dev.icon;
                                  return (
                                    <button
                                      key={dev.id}
                                      type="button"
                                      onClick={() => {
                                        setPrimaryDevice(dev.id);
                                        triggerHop();
                                      }}
                                      className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                        selected
                                          ? 'bg-[#2878D0] text-white'
                                          : 'text-[#4A5F7A] hover:text-[#172E4D]'
                                      }`}
                                    >
                                      <DevIcon className="h-3.5 w-3.5" />
                                      <span>{dev.id}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="indie-mascot-bio"
                              className="flex items-center gap-1.5 text-sm font-semibold text-[#172E4D]"
                            >
                              <PenLine className="h-3.5 w-3.5 text-[#64748B]" />
                              <span>Short bio</span>
                              <span className="font-normal text-[#64748B]">(optional)</span>
                            </label>
                            <textarea
                              id="indie-mascot-bio"
                              rows={2}
                              maxLength={140}
                              placeholder="Playing and building creative PC and mobile games."
                              value={bio}
                              onFocus={() => setFocusedField('bio')}
                              onBlur={() => setFocusedField(null)}
                              onChange={(e) => setBio(e.target.value)}
                              className="mt-2 w-full resize-none rounded-xl border-2 border-[#DCE4EE] bg-[#F8FAFD] px-3.5 py-2.5 text-sm font-medium text-[#172E4D] placeholder:font-normal placeholder:text-[#94A3B8] focus:border-[#2878D0] focus:bg-white focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="flex flex-col justify-between rounded-xl border border-[#D4E4F5] bg-[#EAF3FC] p-6 lg:col-span-5">
                          <div>
                            <p className="text-xs font-semibold text-[#2878D0]">Your member card</p>
                            <div className="mt-4 flex items-center gap-4">
                              <UserAvatar
                                avatarId={avatarId}
                                photoUrl={photoUrl}
                                name={displayName || sanitizedUsername || 'i'}
                                size="xl"
                                className="shadow-sm"
                              />
                              <div className="min-w-0">
                                <p className="truncate font-display text-xl font-bold text-[#172E4D]">
                                  {displayName.trim() || sanitizedUsername || 'Your Name'}
                                </p>
                                <p className="truncate text-sm text-[#4A5F7A]">
                                  @{sanitizedUsername || 'username'} · {primaryDevice}
                                </p>
                              </div>
                            </div>

                            <p className="mt-4 text-sm leading-relaxed text-[#38506D]">
                              {bio.trim() || 'Ready to explore and share independent games.'}
                            </p>

                            <p className="mt-4 border-t border-[#C9DCF2] pt-4 text-xs text-[#4A5F7A]">
                              Roles:{' '}
                              <span className="font-semibold text-[#172E4D]">
                                {roles.map((r) => ROLE_DETAILS[r].title).join(' & ')}
                              </span>
                            </p>
                          </div>

                          <div className="mt-6 space-y-4">
                            <div>
                              <p className="text-xs font-semibold text-[#4A5F7A]">Profile picture</p>
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#2878D0] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E61AC]">
                                  <Upload className="h-3.5 w-3.5" />
                                  <span>{photoUrl ? 'Change photo' : 'Upload photo'}</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handlePhotoUpload}
                                    className="sr-only"
                                  />
                                </label>
                                {photoUrl && (
                                  <button
                                    type="button"
                                    onClick={() => setPhotoUrl('')}
                                    className="min-h-[36px] rounded-lg border border-[#C9DCF2] bg-white px-3 text-xs font-semibold text-[#4A5F7A] hover:text-rose-600 cursor-pointer"
                                  >
                                    Use emblem
                                  </button>
                                )}
                              </div>
                            </div>

                            <div>
                              <p className="text-xs font-semibold text-[#4A5F7A]">Emblem color</p>
                              <div className="mt-2.5 flex flex-wrap gap-2.5">
                                {AVATAR_PRESETS.map((preset) => {
                                  const selected = avatarId === preset.id && !photoUrl;
                                  return (
                                    <button
                                      key={preset.id}
                                      type="button"
                                      aria-label={preset.label}
                                      aria-pressed={selected}
                                      onClick={() => {
                                        setAvatarId(preset.id);
                                        setPhotoUrl('');
                                        triggerHop();
                                      }}
                                      className={`h-9 w-9 rounded-lg bg-gradient-to-br transition-transform cursor-pointer ${preset.gradient} ${
                                        selected
                                          ? `scale-110 ring-2 ${preset.ring} ring-offset-2 ring-offset-[#EAF3FC]`
                                          : 'opacity-75 hover:opacity-100'
                                      }`}
                                    />
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* STEP 5: ROLE-SPECIFIC INTRODUCTION */}
                  {step === 5 && (
                    <div className="space-y-8">
                      <div className="flex flex-col items-center gap-5 lg:flex-row lg:items-center lg:gap-8">
                        <MascotGuide
                          expression={currentExpression}
                          reactionKey={reactionKey}
                          size="lg"
                          theme="light"
                          className="shrink-0"
                        />
                        <div className="w-full max-w-xl space-y-4">
                          <SpeechBubble
                            message={stepBubble.message}
                            subMessage={stepBubble.subMessage}
                            tail="left"
                            tone={stepBubble.tone}
                          />

                          {roles.length > 1 && (
                            <div
                              role="tablist"
                              aria-label="Switch selected role introduction"
                              className="inline-flex flex-wrap gap-1.5 rounded-xl border border-[#DCE4EE] bg-white p-1"
                            >
                              {roles.map((r) => {
                                const active = activeIntroRole === r;
                                const RoleIcon = ROLE_ICONS[r];
                                return (
                                  <button
                                    key={r}
                                    role="tab"
                                    type="button"
                                    aria-selected={active}
                                    onClick={() => {
                                      setActiveIntroRole(r);
                                      triggerHop();
                                    }}
                                    className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                                      active
                                        ? r === 'developer'
                                          ? 'bg-[#2878D0] text-white'
                                          : 'bg-[#F47B35] text-white'
                                        : 'text-[#4A5F7A] hover:text-[#172E4D]'
                                    }`}
                                  >
                                    <RoleIcon className="h-4 w-4" />
                                    <span>{ROLE_DETAILS[r].title}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>

                      <AnimatePresence mode="wait">
                        <motion.div
                          key={activeIntroRole}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
                        >
                          {MASCOT_ROLE_INTROS[activeIntroRole].highlights.map((item, idx) => (
                            <div
                              key={item.title}
                              className="rounded-xl border border-[#DCE4EE] bg-white p-5 sm:p-6"
                            >
                              <span
                                className={`font-mono text-xs font-semibold tabular-nums ${
                                  activeIntroRole === 'developer'
                                    ? 'text-[#2878D0]'
                                    : 'text-[#F47B35]'
                                }`}
                              >
                                0{idx + 1}
                              </span>
                              <h3 className="mt-2 font-display text-lg font-bold text-[#172E4D]">
                                {item.title}
                              </h3>
                              <p className="mt-1.5 text-sm leading-relaxed text-[#4A5F7A]">
                                {item.copy}
                              </p>
                            </div>
                          ))}
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  )}

                  {/* STEP 5 finishes directly into dedicated Page 3: Mascot-Led Welcome */}
                </motion.div>
              </AnimatePresence>
            </div>
          </main>

          {step > 1 && (
            <footer className="relative z-20 shrink-0 border-t border-[#E6ECF3] bg-white px-4 py-4 sm:px-8">
              <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
                <p className="hidden text-xs font-medium text-[#64748B] sm:block">
                  {step === 2 && interests.length === 0 && 'Choose at least 1 genre to continue.'}
                  {step === 2 && interests.length > 0 && `${interests.length} selected`}
                  {step === 3 && `${roles.length} ${roles.length === 1 ? 'role' : 'roles'} selected`}
                  {step === 4 && sanitizedUsername.length < 3 && 'Enter a username (3+ chars) to continue.'}
                  {step === 4 && sanitizedUsername.length >= 3 && `Handle ready: @${sanitizedUsername}`}
                  {step === 5 &&
                    (roles.length > 1
                      ? 'Switch tabs above to preview both roles.'
                      : `Viewing your ${ROLE_DETAILS[activeIntroRole].title} guide`)}
                </p>

                <motion.button
                  type="button"
                  onClick={goNext}
                  disabled={!canProceed()}
                  whileHover={canProceed() ? { scale: 1.015 } : undefined}
                  whileTap={canProceed() ? { scale: 0.97 } : undefined}
                  className="group ml-auto flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#C95C1E] bg-[#F47B35] px-8 py-3 text-sm font-bold text-white transition-colors hover:bg-[#E06823] disabled:cursor-not-allowed disabled:border-[#CBD7E5] disabled:bg-[#DCE4EE] disabled:text-[#64748B] sm:w-auto cursor-pointer whitespace-nowrap"
                >
                  <span>{step === TOTAL_STEPS ? 'Complete setup' : 'Continue'}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </motion.button>
              </div>
            </footer>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
