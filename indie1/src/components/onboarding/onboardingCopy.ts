import type { AccountRole } from '../../types';

export const ONBOARDING_DRAFT_KEY = 'indie_onboarding_draft_v2';

export interface AccountOption {
  role: AccountRole;
  title: string;
  subtitle: string;
  reaction: string;
}

export const ACCOUNT_ROLE_OPTIONS: AccountOption[] = [
  {
    role: 'player',
    title: 'Discover and play games.',
    subtitle: 'Find indie PC & mobile games, save favorites, and chat with developers.',
    reaction: 'Nice—I will help you keep track of every game that catches your eye.',
  },
  {
    role: 'developer',
    title: 'Develop, publish & share games.',
    subtitle: 'Upload your actual games, share gameplay clips, update pages, and engage with players.',
    reaction: 'Awesome! On indie, developers are creators too—cannot wait to see what you build.',
  },
];

export const GENRE_REACTIONS: Record<string, string> = {
  'Action Platformer': 'Tight jumps and crisp timing—solid taste.',
  'Narrative Mystery': 'A mystery sleuth! Great stories always stand out here.',
  'Tactics & Strategy': 'Big brain moves. Tactical players love this corner.',
  'Sci-Fi Exploration': 'Speed and open skies—count me in.',
  'Puzzle Architecture': 'Clever spatial puzzles always feel so rewarding.',
  'Cozy Exploration': 'Unrushed journeys with great atmosphere. Love that vibe.',
  Roguelike: 'One more run? Say less.',
  Deckbuilder: 'Synergies and combo chains—say goodbye to free time.',
  'Hand-Drawn Art': 'Hand-crafted frames always hit different.',
  Atmospheric: 'Lighting, mood, and sound design—my favorite combo.',
  'Short Sessions': 'Perfect for mobile breaks and quick late-night runs.',
  'Rhythm & Audio': 'Playing with headphones on is mandatory.',
};

export function getRoleCombinationReaction(roles: AccountRole[]): string {
  if (roles.length >= 2) {
    return 'Both player and developer/creator! Playing and building go hand in hand here.';
  }
  if (roles[0] === 'player') {
    return 'Ready to discover real indie games and cheer on small teams.';
  }
  return 'Ready to publish your game, update its page, and meet your first players.';
}

export interface MascotRoleIntro {
  bubbleHeadline: string;
  bubbleSubline: string;
  highlights: { title: string; copy: string }[];
}

export const MASCOT_ROLE_INTROS: Record<AccountRole, MascotRoleIntro> = {
  player: {
    bubbleHeadline: 'Here is how you will explore real indie games.',
    bubbleSubline:
      'No template filler—every game page comes straight from its developer with real art, screenshots, and links.',
    highlights: [
      {
        title: 'Direct from makers',
        copy: 'Browse genuine PC and mobile builds uploaded straight by independent teams.',
      },
      {
        title: 'Your saved shelf',
        copy: 'Bookmark games you love to check back for updates and downloads anytime.',
      },
      {
        title: 'Real feedback loops',
        copy: 'Leave comments on game pages and hear back directly from the creators.',
      },
    ],
  },
  developer: {
    bubbleHeadline: 'You are a developer and creator—own every detail of your game page.',
    bubbleSubline:
      'No pre-made templates. Submit your actual game with its own artwork, description, screenshots, and play links.',
    highlights: [
      {
        title: 'Publish real games',
        copy: 'Upload cover artwork, screenshots, descriptions, and direct download or play links.',
      },
      {
        title: 'Update anytime',
        copy: 'Edit your game page as your build grows from prototype to full release.',
      },
      {
        title: 'Engage with players',
        copy: 'Share gameplay clips and reply directly to player comments on your page.',
      },
    ],
  },
};
