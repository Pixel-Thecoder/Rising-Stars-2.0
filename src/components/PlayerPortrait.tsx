import React from 'react';
import { PlayerAppearance } from '../types/game';

interface PlayerPortraitProps {
  appearance: PlayerAppearance;
  primaryColor?: string;
  secondaryColor?: string;
  shirtNumber?: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const PlayerPortrait: React.FC<PlayerPortraitProps> = ({
  appearance,
  primaryColor = '#10B981',
  secondaryColor = '#FFFFFF',
  shirtNumber,
  size = 'md',
  className = '',
}) => {
  const dims =
    size === 'sm'
      ? 'w-10 h-10'
      : size === 'md'
        ? 'w-16 h-16'
        : size === 'lg'
          ? 'w-24 h-24'
          : 'w-32 h-32';

  const renderHair = () => {
    const c = appearance.hairColor;
    switch (appearance.hairStyle) {
      case 'Curly':
        return (
          <g fill={c}>
            <circle cx="34" cy="24" r="7" />
            <circle cx="44" cy="20" r="8" />
            <circle cx="56" cy="20" r="8" />
            <circle cx="66" cy="24" r="7" />
            <circle cx="50" cy="18" r="9" />
          </g>
        );
      case 'Long':
        return (
          <g fill={c}>
            <path d="M27 42 C25 22, 36 14, 50 14 C64 14, 75 22, 73 42 L73 58 L66 56 L66 34 C60 28, 40 28, 34 34 L34 56 L27 58 Z" />
          </g>
        );
      case 'Buzz':
        return <path d="M32 34 C32 20, 68 20, 68 34 C62 28, 38 28, 32 34 Z" fill={c} opacity="0.8" />;
      case 'Braids':
        return (
          <g fill={c}>
            <path d="M31 35 C31 18, 69 18, 69 35 C63 26, 37 26, 31 35 Z" />
            <rect x="29" y="34" width="4" height="18" rx="2" />
            <rect x="67" y="34" width="4" height="18" rx="2" />
          </g>
        );
      case 'Slick':
        return <path d="M31 36 C30 16, 56 12, 70 25 C69 30, 68 34, 68 36 C60 26, 38 27, 31 36 Z" fill={c} />;
      case 'Fade':
        return <path d="M32 34 C33 17, 67 17, 68 34 C62 25, 38 25, 32 34 Z" fill={c} />;
      case 'Short':
      default:
        return <path d="M31 36 C31 17, 69 17, 69 36 C63 26, 37 26, 31 36 Z" fill={c} />;
    }
  };

  const renderFacial = () => {
    const c = appearance.hairColor;
    if (appearance.facialStyle === 'Clean') return null;
    if (appearance.facialStyle === 'Stubble') {
      return <path d="M36 49 C38 61, 62 61, 64 49 C60 56, 40 56, 36 49 Z" fill={c} opacity="0.28" />;
    }
    if (appearance.facialStyle === 'Goatee') {
      return <path d="M44 52 C45 60, 55 60, 56 52 Z" fill={c} opacity="0.75" />;
    }
    return <path d="M35 47 C36 63, 64 63, 65 47 C61 55, 39 55, 35 47 Z" fill={c} opacity="0.82" />;
  };

  return (
    <div className={`relative rounded-xl overflow-hidden bg-[#0D1627] border border-white/10 shrink-0 ${dims} ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id={`bg_${primaryColor.replace('#', '')}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#13213A" />
            <stop offset="100%" stopColor="#09101D" />
          </linearGradient>
        </defs>
        <rect width="100" height="100" fill={`url(#bg_${primaryColor.replace('#', '')})`} />

        {/* Shoulders / Jersey */}
        <path d="M16 100 C18 76, 34 68, 50 68 C66 68, 82 76, 84 100 Z" fill={primaryColor} />
        <path d="M38 69 L50 79 L62 69" fill="none" stroke={secondaryColor} strokeWidth="3.5" strokeLinecap="round" />

        {/* Neck */}
        <rect x="43" y="56" width="14" height="15" rx="4" fill={appearance.skinTone} />

        {/* Ears */}
        <circle cx="33" cy="43" r="4" fill={appearance.skinTone} />
        <circle cx="67" cy="43" r="4" fill={appearance.skinTone} />

        {/* Head */}
        <rect x="34" y="23" width="32" height="38" rx="15" fill={appearance.skinTone} />

        {/* Eyes & Brows */}
        <path d="M39 37 Q42 35 45 37" stroke="#1E1B18" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <path d="M55 37 Q58 35 61 37" stroke="#1E1B18" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <circle cx="42" cy="41" r="2.2" fill={appearance.eyeColor} />
        <circle cx="58" cy="41" r="2.2" fill={appearance.eyeColor} />

        {/* Nose & Mouth */}
        <path d="M50 42 L49 48 L52 48" stroke="rgba(0,0,0,0.22)" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <path d="M45 53 Q50 56 55 53" stroke="rgba(0,0,0,0.38)" strokeWidth="1.6" fill="none" strokeLinecap="round" />

        {renderFacial()}
        {renderHair()}

        {shirtNumber !== undefined && (
          <text
            x="50"
            y="93"
            textAnchor="middle"
            fill={secondaryColor}
            fontSize="11"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {shirtNumber}
          </text>
        )}
      </svg>
    </div>
  );
};

export const ClubCrest: React.FC<{
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}> = ({ shortName, primaryColor, secondaryColor, size = 'md' }) => {
  const cls =
    size === 'xs'
      ? 'w-6 h-6'
      : size === 'sm'
        ? 'w-8 h-8'
        : size === 'md'
          ? 'w-11 h-11'
          : 'w-14 h-14';
  return (
    <svg viewBox="0 0 40 44" className={`${cls} shrink-0`} aria-hidden="true">
      <path
        d="M4 6 L20 2 L36 6 L36 22 C36 33, 20 42, 20 42 C20 42, 4 33, 4 22 Z"
        fill={primaryColor}
        stroke={secondaryColor}
        strokeWidth="2.4"
      />
      <path d="M20 4 L34 7.5 L34 22 C34 30.5, 20 39, 20 39 Z" fill="rgba(0,0,0,0.16)" />
      <text
        x="20"
        y="25"
        textAnchor="middle"
        fill={secondaryColor}
        fontSize="10.5"
        fontWeight="700"
        fontFamily="Outfit, sans-serif"
      >
        {shortName.slice(0, 3)}
      </text>
    </svg>
  );
};
