import React from 'react';
import { BLUE, GOLD, GREEN, INK, RED, SW } from './TabIcons';
import { StarIcon } from './TopBar';

// Award icons, one per kind of goal, in the same outlined style as the tab bar icons
export type AwardKind = 'win' | 'games' | 'enclose' | 'core' | 'score' | 'level' | 'stars' | 'streak' | 'puzzle' | 'crown';

export const awardKind = (id: string): AwardKind => {
  if (id === 'first-win' || id.startsWith('wins-')) return 'win';
  if (id.startsWith('games-')) return 'games';
  if (id.startsWith('enclose-')) return 'enclose';
  if (id.startsWith('core-')) return 'core';
  if (id.startsWith('score-')) return 'score';
  if (id.startsWith('level-')) return 'level';
  if (id.startsWith('stars-')) return 'stars';
  if (id.startsWith('streak-')) return 'streak';
  if (id === 'puzzles') return 'puzzle';
  return 'crown';
};

const sq = (x: number, y: number, s: number, fill: string, light: string, key?: string) => (
  <g key={key}>
    <rect x={x} y={y} width={s} height={s} rx={1.5} fill={fill} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
    <rect x={x + 1.5} y={y + 1.4} width={s - 3} height={s * 0.26} rx={0.8} fill={light} opacity={0.85} />
  </g>
);

export const TrophyIcon: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden>
    <path d="M9 8.5H5.5v2.5c0 3.2 2.4 5.6 5.5 5.9M27 8.5h3.5v2.5c0 3.2-2.4 5.6-5.5 5.9" fill="none" stroke={INK} strokeWidth={4.4} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M9 8.5H5.5v2.5c0 3.2 2.4 5.6 5.5 5.9M27 8.5h3.5v2.5c0 3.2-2.4 5.6-5.5 5.9" fill="none" stroke={GOLD.fill} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    <rect x="15.5" y="20.5" width="5" height="6" fill="#e69a00" stroke={INK} strokeWidth={SW} />
    <rect x="10.5" y="26" width="15" height="5.5" rx="2" fill={GOLD.fill} stroke={INK} strokeWidth={SW} />
    <path d="M8.5 4.5h19v6.5c0 5.6-4.2 10-9.5 10s-9.5-4.4-9.5-10z" fill={GOLD.fill} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
    <path d="M10.6 6.6h14.8v2.2H10.6z" fill={GOLD.light} opacity={0.9} />
    <path d="M12.6 11v3.4" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
  </svg>
);

export const TargetIcon: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden>
    <circle cx="18" cy="18" r="14.5" fill={RED.fill} stroke={INK} strokeWidth={SW} />
    <circle cx="18" cy="18" r="10" fill="#fff6e6" stroke={INK} strokeWidth={1.3} />
    <circle cx="18" cy="18" r="5.5" fill={RED.fill} stroke={INK} strokeWidth={1.3} />
    <path d="M8 11.5a12.4 12.4 0 0 1 5-4.5" fill="none" stroke={RED.light} strokeWidth={2.2} strokeLinecap="round" />
  </svg>
);

const FlameIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden>
    <path d="M18 3c1.5 5.5 9.8 8.8 9.8 18.2 0 6.3-4.4 10.8-9.8 10.8S8.2 27.5 8.2 21.4c0-4.6 2.5-7.4 4.4-9.2.4 2.7 1.7 4.4 3.2 4.9C15.4 12 15.6 7.2 18 3z" fill="#ff7a1a" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
    <path d="M18 17c.9 3 5 4.7 5 9.1 0 3-2.2 5-5 5s-5-2-5-4.9c0-2.4 1.5-3.7 2.6-4.5.3 1.4 1 2.1 1.8 2.3-.4-2.6-.2-4.7.6-7z" fill={GOLD.fill} stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
  </svg>
);

const CrownIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden>
    <path d="M4.5 12l7 6 6.5-10.5L24.5 18l7-6-3 16h-21z" fill={GOLD.fill} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
    <rect x="7.5" y="26" width="21" height="4.5" rx="1.6" fill="#e69a00" stroke={INK} strokeWidth={SW} />
    <circle cx="18" cy="20.5" r="2.4" fill={RED.fill} stroke={INK} strokeWidth={1.2} />
    <circle cx="4.5" cy="11" r="2" fill={BLUE.fill} stroke={INK} strokeWidth={1.2} />
    <circle cx="31.5" cy="11" r="2" fill={BLUE.fill} stroke={INK} strokeWidth={1.2} />
    <circle cx="18" cy="6.5" r="2" fill={GREEN.fill} stroke={INK} strokeWidth={1.2} />
  </svg>
);

export const AwardIcon: React.FC<{ kind: AwardKind; className?: string }> = ({ kind, className = 'w-8 h-8' }) => {
  switch (kind) {
    case 'win':
      return <TrophyIcon className={className} />;
    case 'games':
      // A small board with pieces on it
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <rect x="4" y="4" width="28" height="28" rx="4" fill="#4a3cc9" stroke={INK} strokeWidth={SW} />
          {sq(8, 8, 6.5, RED.fill, RED.light, 'a')}
          {sq(14.5, 14.5, 6.5, RED.fill, RED.light, 'b')}
          {sq(21.5, 8, 6.5, BLUE.fill, BLUE.light, 'c')}
          {sq(21.5, 21.5, 6.5, BLUE.fill, BLUE.light, 'd')}
          {sq(8, 21.5, 6.5, GOLD.fill, GOLD.light, 'e')}
        </svg>
      );
    case 'enclose':
      // A Cobalt square boxed in by Crimson squares
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          {[[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]].map(([c, r]) => sq(4 + c * 9.3, 4 + r * 9.3, 9.3, RED.fill, RED.light, `${c}${r}`))}
          {sq(13.3, 13.3, 9.3, BLUE.fill, BLUE.light)}
        </svg>
      );
    case 'core':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <rect x="3.5" y="3.5" width="29" height="29" rx="4" fill="#ffe680" stroke={INK} strokeWidth={SW} />
          {sq(8, 8, 10, GOLD.fill, GOLD.light, 'a')}
          {sq(18, 8, 10, GOLD.fill, GOLD.light, 'b')}
          {sq(8, 18, 10, GOLD.fill, GOLD.light, 'c')}
          {sq(18, 18, 10, GOLD.fill, GOLD.light, 'd')}
        </svg>
      );
    case 'score':
      // A rosette
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <path d="M11 19l-4 13 5-2 3 4 3-11M25 19l4 13-5-2-3 4-3-11" fill={BLUE.fill} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <circle cx="18" cy="14" r="11" fill={GREEN.fill} stroke={INK} strokeWidth={SW} />
          <circle cx="18" cy="14" r="7.2" fill="none" stroke={GREEN.light} strokeWidth={1.4} strokeDasharray="2 1.6" />
          <path d="M18 9.5v9M13.5 14h9" stroke="#fff" strokeWidth={3} strokeLinecap="round" />
        </svg>
      );
    case 'level':
      // A map pin
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <ellipse cx="18" cy="31" rx="9" ry="2.8" fill={GREEN.fill} stroke={INK} strokeWidth={SW} />
          <path d="M18 3c5.5 0 9.6 4.1 9.6 9.4C27.6 19.2 18 29 18 29S8.4 19.2 8.4 12.4C8.4 7.1 12.5 3 18 3z" fill={RED.fill} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <circle cx="18" cy="12.4" r="3.6" fill="#fff" stroke={INK} strokeWidth={1.3} />
          <path d="M12.4 9.4c.6-1.8 2-3.1 3.7-3.7" stroke={RED.light} strokeWidth={2} strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'stars':
      return <StarIcon className={className} />;
    case 'streak':
      return <FlameIcon className={className} />;
    case 'puzzle':
      // A piece with a question mark
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          {sq(4, 13, 9.5, BLUE.fill, BLUE.light, 'a')}
          {sq(13.5, 13, 9.5, BLUE.fill, BLUE.light, 'b')}
          {sq(23, 13, 9.5, BLUE.fill, BLUE.light, 'c')}
          {sq(13.5, 3.5, 9.5, BLUE.fill, BLUE.light, 'd')}
          {sq(13.5, 22.5, 9.5, GOLD.fill, GOLD.light, 'e')}
          <text x="18.25" y="30.4" textAnchor="middle" fontFamily="'Lilita One', sans-serif" fontSize="8.5" fill={INK}>?</text>
        </svg>
      );
    case 'crown':
      return <CrownIcon className={className} />;
  }
};

export default AwardIcon;
