import type { AccountRole, AvatarPreset, InterestOption } from '../types';

export const GAME_GENRES = [
  'Action Platformer',
  'Narrative Mystery',
  'Tactics & Strategy',
  'Sci-Fi Exploration',
  'Puzzle Architecture',
  'Cozy Exploration',
  'Roguelike',
  'Deckbuilder',
  'RPG',
  'Horror',
  'Arcade & Rhythm',
  'Other',
];

export const INTEREST_OPTIONS: InterestOption[] = [
  { id: 'Action Platformer', label: 'Action Platformer', category: 'Genre', description: 'Tight movement and precision combat' },
  { id: 'Narrative Mystery', label: 'Narrative Mystery', category: 'Genre', description: 'Character-driven worlds and intrigue' },
  { id: 'Tactics & Strategy', label: 'Tactics & Strategy', category: 'Genre', description: 'Turn-based systems and sharp planning' },
  { id: 'Sci-Fi Exploration', label: 'Sci-Fi Exploration', category: 'Genre', description: 'Momentum, exploration, and strange skies' },
  { id: 'Puzzle Architecture', label: 'Puzzle Architecture', category: 'Genre', description: 'Environmental logic and spatial craft' },
  { id: 'Cozy Exploration', label: 'Cozy Exploration', category: 'Genre', description: 'Unrushed journeys with quiet atmosphere' },
  { id: 'Roguelike', label: 'Roguelike', category: 'Genre', description: 'High-replay runs and emergent builds' },
  { id: 'Deckbuilder', label: 'Deckbuilder', category: 'Genre', description: 'Synergistic cards and clever combos' },
  { id: 'Hand-Drawn Art', label: 'Hand-Drawn Art', category: 'Style', description: 'Illustrated frames and painterly textures' },
  { id: 'Atmospheric', label: 'Atmospheric', category: 'Style', description: 'Lighting, mood, and environmental sound' },
  { id: 'Short Sessions', label: 'Short Sessions', category: 'Style', description: 'Crafted for 10 to 20 minute play' },
  { id: 'Rhythm & Audio', label: 'Rhythm & Audio', category: 'Style', description: 'Score-led mechanics and tactile sound' },
];

export const ROLE_DETAILS: Record<
  AccountRole,
  {
    title: string;
    shortLabel: string;
    summary: string;
    capabilities: string[];
    introHeadline: string;
    introBody: string;
    nextSteps: { label: string; detail: string }[];
  }
> = {
  player: {
    title: 'Player',
    shortLabel: 'Discover & play games',
    summary: 'Explore real indie PC and mobile games, save favorites to your shelf, and talk directly with developers.',
    capabilities: [
      'Discover games published straight by independent teams',
      'Save favorites and track updates across PC and mobile',
      'Comment on game pages and share feedback with creators',
    ],
    introHeadline: 'Your shelf stays full of real indie craft.',
    introBody:
      'Every game on indie is submitted directly by the people who made it. Browse authentic artwork, screenshots, and playable links—and leave feedback right on each game page.',
    nextSteps: [
      { label: 'Browse community games', detail: 'Explore published PC and mobile titles without template filler.' },
      { label: 'Save to your shelf', detail: 'Bookmark games you want to download or keep following.' },
      { label: 'Join the conversation', detail: 'Reply and share impressions directly with developers.' },
    ],
  },
  developer: {
    title: 'Developer / Creator',
    shortLabel: 'Publish, update & share',
    summary: 'Developers are creators on indie. Publish your actual game, update its page anytime, share clips, and engage directly with players.',
    capabilities: [
      'Publish real games with your own artwork, screenshots & links',
      'Update descriptions, build stages, and downloads anytime',
      'Share gameplay clips and reply to players on your page',
    ],
    introHeadline: 'Publish your actual game—no templates required.',
    introBody:
      'On indie, developers are also creators. Build each game page around your own cover artwork, honest description, screenshots, and download or play links. Update your page as your build evolves and talk directly with players in your comments.',
    nextSteps: [
      { label: 'Publish your game', detail: 'Upload your artwork, screenshots, and real download or play links.' },
      { label: 'Keep your page fresh', detail: 'Edit your game page anytime as you ship demos or updates.' },
      { label: 'Engage with players', detail: 'Share gameplay moments and respond directly to feedback.' },
    ],
  },
};

export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: 'indie-orange', label: 'Indie Orange', gradient: 'from-[#F47B35] to-[#DF621D]', ring: 'ring-[#F47B35]' },
  { id: 'indie-blue', label: 'Indie Blue', gradient: 'from-[#2878D0] to-[#1D5EA6]', ring: 'ring-[#2878D0]' },
  { id: 'deep-navy', label: 'Deep Navy', gradient: 'from-[#172E4D] to-[#274B7A]', ring: 'ring-[#172E4D]' },
  { id: 'sunrise-mix', label: 'Sunrise Blend', gradient: 'from-[#F47B35] to-[#2878D0]', ring: 'ring-[#F47B35]' },
  { id: 'sky-breeze', label: 'Sky Harbor', gradient: 'from-[#4A9BE8] to-[#2878D0]', ring: 'ring-[#4A9BE8]' },
  { id: 'warm-amber', label: 'Warm Apricot', gradient: 'from-[#F69A4D] to-[#F47B35]', ring: 'ring-[#F47B35]' },
];

export function normalizeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeImageSrc(src: string): boolean {
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/')) return true;
  if (trimmed.startsWith('/')) return true;
  return isSafeHttpUrl(trimmed);
}

export type ParsedVideo =
  | { kind: 'youtube'; embedUrl: string; thumbnailUrl: string }
  | { kind: 'vimeo'; embedUrl: string }
  | { kind: 'direct'; src: string }
  | { kind: 'external'; href: string }
  | null;

export function parseVideoUrl(raw?: string): ParsedVideo {
  const normalized = raw ? normalizeHttpUrl(raw) : '';
  if (!normalized || !isSafeHttpUrl(normalized)) return null;
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return {
          kind: 'youtube',
          embedUrl: `https://www.youtube.com/embed/${id}`,
          thumbnailUrl: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
        };
      }
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      let id = parsed.searchParams.get('v') ?? '';
      if (!id) {
        const parts = parsed.pathname.split('/').filter(Boolean);
        if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') {
          id = parts[1] ?? '';
        }
      }
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return {
          kind: 'youtube',
          embedUrl: `https://www.youtube.com/embed/${id}`,
          thumbnailUrl: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
        };
      }
    }

    if (host === 'vimeo.com') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      if (id && /^\d+$/.test(id)) {
        return {
          kind: 'vimeo',
          embedUrl: `https://player.vimeo.com/video/${id}`,
        };
      }
    }

    if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(parsed.pathname)) {
      return { kind: 'direct', src: normalized };
    }

    return { kind: 'external', href: normalized };
  } catch {
    return null;
  }
}
