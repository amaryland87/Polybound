import React from 'react';
import Modal from './Modal';
import { LivesSnapshot, MAX_LIVES, formatLifeTimer } from '../utils/lives';

const HeartIcon: React.FC<{ on: boolean; className?: string }> = ({ on, className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden>
    <path
      d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
      fill={on ? '#ff3d68' : 'rgba(255,255,255,0.2)'}
      stroke={on ? '#9e0b2c' : 'rgba(255,255,255,0.35)'}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {on && (
      <path
        d="M6.8 7.6c.5-1.1 1.6-1.8 2.8-1.8"
        fill="none"
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    )}
  </svg>
);

const LivesModal: React.FC<{
  lives: LivesSnapshot;
  onClose: () => void;
}> = ({ lives, onClose }) => (
  <Modal title="Lives" onClose={onClose}>
    <div className="flex flex-col items-center text-center">
      {/* 5 Hearts row */}
      <div className="flex items-center justify-center gap-1.5 my-2" aria-label={`${lives.count} of ${MAX_LIVES} lives`}>
        {Array.from({ length: MAX_LIVES }, (_, i) => (
          <HeartIcon key={i} on={i < lives.count} className="w-10 h-10 drop-shadow-[0_3px_2px_rgba(25,10,65,0.35)]" />
        ))}
      </div>

      <div className="font-display text-2xl text-white txt-pop mt-1">
        {lives.full ? 'Full! (5 / 5)' : `${lives.count} / ${MAX_LIVES} Lives`}
      </div>

      <div className="mt-1 mb-4 px-3.5 py-1 rounded-full bg-[#1b1250]/45 font-display text-[14px] text-[#fff071]" aria-live="polite">
        {lives.full
          ? 'Ready to play!'
          : `Next life in ${formatLifeTimer(lives.msToNext)}`}
      </div>

      <p className="text-[12.5px] font-bold text-slate-200 leading-snug mb-4">
        You regenerate <span className="text-white">1 life every 15 minutes</span> up to 5. Beating your rival keeps your life — you only lose one if you are defeated or resign.
      </p>

      {/* Active life recovery guidance */}
      <div className="w-full p-3 rounded-2xl well mb-4 text-left flex items-center gap-3">
        <span className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center bg-gradient-to-b from-[#ff7a98] to-[#e01e41] shadow-[0_3px_0_#8f0b23]">
          <HeartIcon on className="w-6 h-6" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-display text-[16px] text-white leading-tight">Earn a free life</span>
          <span className="block text-[11.5px] font-bold text-slate-200 leading-snug">
            Win today&apos;s Daily Challenge or spin the Bonus Wheel for +1 life!
          </span>
        </span>
        <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#ff3d68]/30 border border-[#ff7a98]/40 font-display text-[12px] text-[#fff071]">
          +1 ♥
        </span>
      </div>

      <button onClick={onClose} className="btn3d btn-green shine w-full py-3 rounded-2xl font-display text-2xl">
        GOT IT
      </button>
    </div>
  </Modal>
);

export default LivesModal;
