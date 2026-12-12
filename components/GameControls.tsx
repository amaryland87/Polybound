// Small controls for the game screen: the icon set and the buttons in the piece tray's header line
import React from 'react';

export const Icon = {
  rotate: <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />,
  flip: <path fillRule="evenodd" d="M10 2a1 1 0 011 1v14a1 1 0 11-2 0V3a1 1 0 011-1zM7.3 5.3a.75.75 0 01.2.5v8.4a.75.75 0 01-1.3.5L2.4 10.5a.75.75 0 010-1l3.8-4.2a.75.75 0 011.1 0zm5.4 0a.75.75 0 011.1 0l3.8 4.2a.75.75 0 010 1l-3.8 4.2a.75.75 0 01-1.3-.5V5.8a.75.75 0 01.2-.5z" clipRule="evenodd" />,
  undo: <path fillRule="evenodd" d="M7.7 3.3a1 1 0 010 1.4L5.4 7H11a6 6 0 010 12H9a1 1 0 110-2h2a4 4 0 000-8H5.4l2.3 2.3a1 1 0 11-1.4 1.4l-4-4a1 1 0 010-1.4l4-4a1 1 0 011.4 0z" clipRule="evenodd" />,
  spark: <path d="M10 1.5l1.9 4.6 4.6 1.9-4.6 1.9L10 14.5l-1.9-4.6L3.5 8l4.6-1.9L10 1.5zM15.5 13l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1z" />,
  hint: <path d="M10 2a6 6 0 00-3.5 10.9V15a1 1 0 001 1h5a1 1 0 001-1v-2.1A6 6 0 0010 2zM8 17.5a.5.5 0 01.5-.5h3a.5.5 0 01.5.5 1.5 1.5 0 01-1.5 1.5h-1A1.5 1.5 0 018 17.5z" />,
  check: <path fillRule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-8 8a1 1 0 01-1.4 0l-4-4a1 1 0 111.4-1.4L8 12.6l7.3-7.3a1 1 0 011.4 0z" clipRule="evenodd" />,
  cancel: <path fillRule="evenodd" d="M4.3 4.3a1 1 0 011.4 0L10 8.6l4.3-4.3a1 1 0 111.4 1.4L11.4 10l4.3 4.3a1 1 0 01-1.4 1.4L10 11.4l-4.3 4.3a1 1 0 01-1.4-1.4L8.6 10 4.3 5.7a1 1 0 010-1.4z" clipRule="evenodd" />,
  flag: <path fillRule="evenodd" d="M3 2a1 1 0 011 1v.3l1.3-.4a8 8 0 015.3.2l.2.1a6 6 0 004 .2l1.9-.6A1 1 0 0118 3.7v8a1 1 0 01-.7 1l-2.3.7a8 8 0 01-5.3-.2l-.2-.1a6 6 0 00-4-.2L4 13.4V18a1 1 0 11-2 0V3a1 1 0 011-1z" clipRule="evenodd" />,
};

export const Svg: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = 'h-5 w-5' }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden>{children}</svg>
);

// Tile colours shared with the menu's tab bar: [top, bottom, edge]
const TILE: Record<string, [string, string, string]> = {
  blue: ['#8fd8ff', '#2f9ff0', '#1a5ea3'],
  green: ['#a6f07a', '#36b04f', '#1c6e30'],
  purple: ['#c9a4ff', '#8152ff', '#4c24b8'],
  yellow: ['#fff071', '#ffbe0b', '#c27a00'],
  red: ['#ff9aa8', '#ff3d5a', '#a3112a'],
  white: ['#ffffff', '#dfe3ff', '#9ea6e3'],
};

// Game control that sits in the piece tray's header line; icon-only unless showLabel, so the status text keeps room
export const MiniBtn: React.FC<{
  onClick: () => void; icon?: React.ReactNode; emoji?: string; image?: string; label: string; color?: keyof typeof TILE; gradient?: readonly string[]; disabled?: boolean;
  showLabel?: boolean; title?: string; ariaLabel?: string; badge?: React.ReactNode; badgeDone?: boolean; pressed?: boolean; pulse?: boolean;
  coach?: string; // lets the lesson coach point at this button
}> = ({ onClick, icon, emoji, image, label, color = 'blue', gradient, disabled, showLabel, title, ariaLabel, badge, badgeDone, pressed, pulse, coach }) => {
  const [top, bottom, edge] = gradient ?? TILE[color];
  const dark = !gradient && color === 'white';
  return (
    <button onClick={onClick} disabled={disabled} title={title ?? label} aria-label={ariaLabel ?? label} aria-pressed={pressed}
      data-coach={coach} className="group relative shrink-0 min-h-[44px] min-w-[38px] -my-1 py-1 flex items-center justify-center disabled:opacity-40">
      <span className={`relative h-[38px] min-w-[38px] ${showLabel ? (image ? 'pl-1.5 pr-2.5' : 'px-2.5') : image ? 'px-0.5' : 'px-1.5'} rounded-[12px] flex items-center justify-center gap-1 transition-transform group-active:translate-y-[2px] ${pressed ? 'ring-2 ring-[#3b2fae]' : ''} ${pulse ? 'confirm-ready' : ''}`}
        style={{ background: `linear-gradient(180deg, ${top}, ${bottom})`, boxShadow: `0 3px 0 ${edge}, inset 0 1.5px 0 rgba(255,255,255,0.55)`, color: dark ? '#3b2fae' : 'white' }}>
        <span className="shrink-0 flex" aria-hidden>
          {image ? (
            <img src={image} alt="" draggable={false} className={`${showLabel ? 'w-[26px] h-[26px] rounded-[7px]' : 'w-[31px] h-[31px] rounded-[10px]'}`} />
          ) : emoji ? (
            <span className="text-[15px] leading-none">{emoji}</span>
          ) : (
            <Svg className="h-[18px] w-[18px]">{icon}</Svg>
          )}
        </span>
        {showLabel && <span className="font-display text-[12px] leading-none whitespace-nowrap" style={{ textShadow: dark ? 'none' : '0 1px 0 rgba(0,0,0,0.28)' }}>{label}</span>}
        {badge !== undefined && (
          <span className={`absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full font-display text-[9.5px] leading-[16px] text-center ${badgeDone ? 'bg-[#2fbf3a] text-white' : 'bg-[#ffbe0b] text-[#6e3b00]'}`}
            style={{ boxShadow: '0 1.5px 0 rgba(0,0,0,0.25)' }} aria-hidden>{badge}</span>
        )}
      </span>
    </button>
  );
};
