import React from 'react';
import { Crown, Flame, Shield, Star, Zap } from 'lucide-react';
import { LogoStyle, Team } from '../types/cricket';

interface TeamLogoProps {
  team: Pick<Team, 'name' | 'shortName' | 'color' | 'logoStyle' | 'logoDataUrl'>;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<TeamLogoProps['size']>, string> = {
  sm: 'w-7 h-7 text-[10px]',
  md: 'w-10 h-10 text-xs',
  lg: 'w-12 h-12 text-sm',
  xl: 'w-16 h-16 text-base',
};

const ICON_SIZES: Record<NonNullable<TeamLogoProps['size']>, number> = {
  sm: 13,
  md: 18,
  lg: 22,
  xl: 28,
};

function renderCrestIcon(style: LogoStyle, size: number) {
  switch (style) {
    case 'crown':
      return <Crown size={size} strokeWidth={2.2} />;
    case 'star':
      return <Star size={size} strokeWidth={2.2} />;
    case 'flame':
      return <Flame size={size} strokeWidth={2.2} />;
    case 'bolt':
      return <Zap size={size} strokeWidth={2.2} />;
    case 'lion':
      return <Crown size={size} strokeWidth={2.2} />;
    case 'shield':
    default:
      return <Shield size={size} strokeWidth={2.2} />;
  }
}

export const TeamLogo: React.FC<TeamLogoProps> = ({ team, size = 'md', className = '' }) => {
  const dim = SIZE_CLASSES[size];
  const iconSize = ICON_SIZES[size];

  if (team.logoDataUrl) {
    return (
      <div
        className={`${dim} rounded-lg overflow-hidden shrink-0 border border-white/15 bg-slate-900 flex items-center justify-center ${className}`}
      >
        <img
          src={team.logoDataUrl}
          alt={`${team.name} logo`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dim} rounded-lg shrink-0 flex items-center justify-center font-display font-extrabold tracking-wider text-white border border-white/20 shadow-sm relative overflow-hidden ${className}`}
      style={{
        background: `linear-gradient(135deg, ${team.color} 0%, #09101d 140%)`,
      }}
      aria-label={`${team.name} crest`}
    >
      <span className="opacity-25 absolute inset-0 flex items-center justify-center">
        {renderCrestIcon(team.logoStyle, iconSize + 6)}
      </span>
      <span className="relative z-10 drop-shadow-sm">{team.shortName.slice(0, 3)}</span>
    </div>
  );
};
