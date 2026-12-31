import { AVATAR_PRESETS } from '../data/games';

interface UserAvatarProps {
  avatarId?: string;
  photoUrl?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: 'h-5 w-5 text-[10px] rounded-md',
  sm: 'h-6 w-6 text-xs rounded-md',
  md: 'h-10 w-10 text-sm rounded-lg',
  lg: 'h-14 w-14 text-xl rounded-xl',
  xl: 'h-16 w-16 text-2xl rounded-xl',
};

export function UserAvatar({
  avatarId,
  photoUrl,
  name,
  size = 'md',
  className = '',
}: UserAvatarProps) {
  const preset = AVATAR_PRESETS.find((p) => p.id === avatarId) ?? AVATAR_PRESETS[0];
  const initial = (name.trim() || 'I').charAt(0).toUpperCase();

  if (photoUrl && photoUrl.trim()) {
    return (
      <img
        src={photoUrl}
        alt={`${name} profile picture`}
        referrerPolicy="no-referrer"
        className={`shrink-0 object-cover border border-[#DCE4EE] bg-[#EAF3FC] ${SIZE_MAP[size]} ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-br font-display font-bold text-white ${preset.gradient} ${SIZE_MAP[size]} ${className}`}
    >
      {initial}
    </span>
  );
}
