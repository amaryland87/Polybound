import React from 'react';

// Bottom tab bar icons. All five share one style: flat fills, one deep-indigo outline weight,
// a light band on the top edge of each shape and a small white gleam, all lit from the top left.
// Pieces use the game's own Crimson and Cobalt colors.

export type TabIconId = 'shop' | 'quick' | 'home' | 'daily' | 'profile' | 'locker' | 'awards';

export const INK = '#2a1660';
export const SW = 1.6; // outline width shared by every icon

export const RED = { fill: '#ff3d5a', light: '#ff9aa8' };
export const BLUE = { fill: '#1f9bff', light: '#8fd2ff' };
export const GOLD = { fill: '#ffc32e', light: '#fff0a8' };
export const GREEN = { fill: '#3ccf6e', light: '#a8f5be' };

type Tone = { fill: string; light: string };

// One polyomino square: outlined, with a light top band
const Cell: React.FC<{ x: number; y: number; s: number; tone: Tone }> = ({ x, y, s, tone }) => (
  <g>
    <rect x={x} y={y} width={s} height={s} rx={1.6} fill={tone.fill} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
    <rect x={x + 1.6} y={y + 1.5} width={s - 3.2} height={s * 0.26} rx={0.9} fill={tone.light} opacity={0.85} />
  </g>
);

// A piece drawn from grid cells [col, row]
const Piece: React.FC<{ cells: [number, number][]; x: number; y: number; s: number; tone: Tone }> = ({ cells, x, y, s, tone }) => (
  <g>
    {cells.map(([c, r]) => (
      <Cell key={`${c}-${r}`} x={x + c * s} y={y + r * s} s={s} tone={tone} />
    ))}
  </g>
);

export const TabIcon: React.FC<{ id: TabIconId; className?: string }> = ({ id, className = 'w-7 h-7' }) => {
  switch (id) {
    // Shop: a candy storefront awning with a bright gem badge
    case 'shop':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <rect x="6" y="14" width="24" height="17" rx="3" fill="#fff6e6" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <rect x="14" y="21" width="8" height="10" rx="1.8" fill={BLUE.fill} stroke={INK} strokeWidth={1.4} />
          <path d="M4.5 11.5L7.5 5h21l3 6.5v2.6a3.4 3.4 0 0 1-6.8 0 3.4 3.4 0 0 1-6.7 0 3.4 3.4 0 0 1-6.7 0 3.4 3.4 0 0 1-6.8 0z" fill={RED.fill} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M12.5 5l-1 6.5v2.6a3.4 3.4 0 0 0 6.5 0V5z" fill="#fff6e6" stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />
          <path d="M23.5 5l1 6.5v2.6a3.4 3.4 0 0 0 6.8 0v-2.6L28.5 5z" fill={GOLD.fill} stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />
          <rect x="8.5" y="6.8" width="19" height="2" rx="1" fill="#fff" opacity={0.5} />
        </svg>
      );

    // Profile: a gold trophy cup with a star crest
    case 'profile':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <path d="M9 8.5H5.5v2.5c0 3.2 2.4 5.6 5.5 5.9M27 8.5h3.5v2.5c0 3.2-2.4 5.6-5.5 5.9" fill="none" stroke={INK} strokeWidth={4.4} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9 8.5H5.5v2.5c0 3.2 2.4 5.6 5.5 5.9M27 8.5h3.5v2.5c0 3.2-2.4 5.6-5.5 5.9" fill="none" stroke={GOLD.fill} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          <rect x="15.5" y="20.5" width="5" height="6" fill="#e69a00" stroke={INK} strokeWidth={SW} />
          <rect x="10.5" y="26" width="15" height="5.5" rx="2" fill={GOLD.fill} stroke={INK} strokeWidth={SW} />
          <path d="M8.5 4.5h19v6.5c0 5.6-4.2 10-9.5 10s-9.5-4.4-9.5-10z" fill={GOLD.fill} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M10.6 6.6h14.8v2.2H10.6z" fill={GOLD.light} opacity={0.9} />
          <path d="M18 9.2l1.4 2.9 3.2.4-2.3 2.2.5 3.1L18 16.3l-2.8 1.5.5-3.1-2.3-2.2 3.2-.4z" fill="#fff6b0" stroke={INK} strokeWidth={1.1} strokeLinejoin="round" />
        </svg>
      );

    // Style: a paint swatch card behind a gold piece
    case 'locker':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <g transform="rotate(-16 13 17)">
            <rect x="5" y="4" width="13" height="26" rx="2.6" fill="#fff6e6" stroke={INK} strokeWidth={SW} />
            <rect x="7.3" y="6.4" width="8.4" height="6" rx="1.2" fill={RED.fill} stroke={INK} strokeWidth={1.2} />
            <rect x="7.3" y="13.8" width="8.4" height="6" rx="1.2" fill={GREEN.fill} stroke={INK} strokeWidth={1.2} />
            <rect x="7.3" y="21.2" width="8.4" height="6" rx="1.2" fill={BLUE.fill} stroke={INK} strokeWidth={1.2} />
          </g>
          <Piece cells={[[1, 0], [0, 1], [1, 1], [1, 2]]} x={17.6} y={10} s={6.8} tone={GOLD} />
          <circle cx="7" cy="7.5" r="1.3" fill="#fff" />
        </svg>
      );

    // Battle: a Crimson and a Cobalt piece meeting corner to corner, with a spark where they touch
    case 'quick':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <Piece cells={[[1, 0], [1, 1], [0, 1]]} x={18} y={3} s={7.5} tone={BLUE} />
          <Piece cells={[[0, 0], [1, 0], [0, 1]]} x={3} y={18} s={7.5} tone={RED} />
          <path
            d="M18 12.2l1.5 3.9 3.9 1.9-3.9 1.9-1.5 3.9-1.5-3.9-3.9-1.9 3.9-1.9z"
            fill="#fff6b0"
            stroke={INK}
            strokeWidth={1.3}
            strokeLinejoin="round"
          />
        </svg>
      );

    // Map: a winding path ending at a pin
    case 'home':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <ellipse cx="17" cy="30.5" rx="14" ry="3.6" fill={GREEN.fill} stroke={INK} strokeWidth={SW} />
          {/* Road: outline, cream fill, then a dashed center line */}
          <path d="M6 30c2-5 13-3 12-9s-9-5-7-10 9-4 13-4" fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" />
          <path d="M6 30c2-5 13-3 12-9s-9-5-7-10 9-4 13-4" fill="none" stroke="#fff1cf" strokeWidth={4} strokeLinecap="round" />
          <path d="M6 30c2-5 13-3 12-9s-9-5-7-10 9-4 13-4" fill="none" stroke="#e8a33a" strokeWidth={1.3} strokeDasharray="2 2.4" strokeLinecap="round" />
          {/* Pin */}
          <path
            d="M27 2.5c3.3 0 5.8 2.5 5.8 5.7 0 4.1-5.8 9.8-5.8 9.8s-5.8-5.7-5.8-9.8c0-3.2 2.5-5.7 5.8-5.7z"
            fill={RED.fill}
            stroke={INK}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          <circle cx="27" cy="8.2" r="2.1" fill="#fff" stroke={INK} strokeWidth={1.1} />
          <path d="M23.6 6.4c.4-1.1 1.2-1.9 2.2-2.3" stroke={RED.light} strokeWidth={1.4} strokeLinecap="round" fill="none" />
        </svg>
      );

    // Daily: a calendar page with a small Cobalt piece on it
    case 'daily':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <rect x="4" y="6.5" width="28" height="26" rx="4" fill="#fff6e6" stroke={INK} strokeWidth={SW} />
          <path d="M4 14V10.5a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4V14z" fill={RED.fill} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <rect x="7.5" y="8.4" width="14" height="1.8" rx="0.9" fill={RED.light} opacity={0.85} />
          <rect x="10" y="3" width="3.4" height="7" rx="1.7" fill="#fff" stroke={INK} strokeWidth={1.3} />
          <rect x="22.6" y="3" width="3.4" height="7" rx="1.7" fill="#fff" stroke={INK} strokeWidth={1.3} />
          <Piece cells={[[0, 0], [1, 0], [2, 0], [1, 1]]} x={8.75} y={17} s={6.2} tone={BLUE} />
        </svg>
      );

    // Awards: a plain gold cup
    case 'awards':
      return (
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
  }
};

export default TabIcon;
