import React from 'react';
import { INK, RED, GOLD, SW } from './TabIcons';

/** Crisp illustrated coin icon backed by ./ui/coins.png */
export const CoinIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <img
    src="./ui/coins.png"
    alt=""
    aria-hidden
    draggable={false}
    className={`inline-block shrink-0 align-[-0.18em] object-contain ${className}`}
  />
);

/** Compact ink-outlined heart matching TopBar's HeartIcon */
export const InlineHeart: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 36 36" className={`inline-block shrink-0 align-[-0.18em] ${className}`} aria-hidden>
    <path
      d="M18 31.5l-2.2-2C8.2 22.6 3.5 18.3 3.5 12.9 3.5 8.6 6.9 5.2 11.2 5.2c2.5 0 4.9 1.2 6.8 3.1 1.9-1.9 4.3-3.1 6.8-3.1 4.3 0 7.7 3.4 7.7 7.7 0 5.4-4.7 9.7-12.3 16.6z"
      fill={RED.fill}
      stroke={INK}
      strokeWidth={SW + 0.4}
      strokeLinejoin="round"
    />
    <path d="M7.6 12.4c0-2.3 1.7-4 3.9-4.2" fill="none" stroke={RED.light} strokeWidth={2.6} strokeLinecap="round" />
  </svg>
);

/** Custom stopwatch icon for time continues */
export const TimerIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 36 36" className={`inline-block shrink-0 ${className}`} aria-hidden>
    <rect x="14" y="3" width="8" height="3.5" rx="1.6" fill={GOLD.fill} stroke={INK} strokeWidth={2} />
    <circle cx="18" cy="20" r="12.5" fill="#ffffff" stroke={INK} strokeWidth={2.6} />
    <circle cx="18" cy="20" r="9.5" fill="#e6f2ff" />
    <path d="M18 12.5V20l5 3" fill="none" stroke="#2b5be0" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="18" cy="20" r="2" fill={INK} />
  </svg>
);

/** Custom warning icon for low-moves alert */
export const WarnIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`inline-block shrink-0 align-[-0.15em] ${className}`} aria-hidden>
    <path
      d="M12 2.8L21.5 19.5a1.5 1.5 0 0 1-1.3 2.25H3.8a1.5 1.5 0 0 1-1.3-2.25L12 2.8z"
      fill="#ff3d5a"
      stroke={INK}
      strokeWidth={2}
      strokeLinejoin="round"
    />
    <path d="M12 8.8v5.5" stroke="#ffffff" strokeWidth={2.4} strokeLinecap="round" />
    <circle cx="12" cy="17.3" r="1.4" fill="#ffffff" />
  </svg>
);
