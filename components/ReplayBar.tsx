import React, { useEffect, useState } from 'react';
import { Player } from '../types';
import { PLAYER_COLORS } from '../constants';

// Controls for stepping through a finished game move by move. Sits over the piece tray, which is done with.
const ReplayBar: React.FC<{
  at: number;            // moves shown so far
  total: number;         // moves in the game
  scores: { 1: number; 2: number };
  mover: Player | null;  // who made the move on screen
  playerName: (p: Player) => string;
  onSeek: (at: number) => void;
  onClose: () => void;
}> = ({ at, total, scores, mover, playerName, onSeek, onClose }) => {
  const [playing, setPlaying] = useState(false);

  // Auto-play steps forward about once a second and stops at the end
  useEffect(() => {
    if (!playing) return;
    if (at >= total) { setPlaying(false); return; }
    const t = window.setTimeout(() => onSeek(at + 1), 900);
    return () => clearTimeout(t);
  }, [playing, at, total, onSeek]);

  const go = (n: number) => { setPlaying(false); onSeek(Math.max(0, Math.min(total, n))); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(at - 1);
      else if (e.key === 'ArrowRight') go(at + 1);
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const btn = 'btn3d btn-indigo w-11 h-10 rounded-xl flex items-center justify-center font-display text-lg disabled:opacity-40';
  return (
    <div className="fixed left-1/2 -translate-x-1/2 z-50 w-[min(560px,calc(100%-16px))] panel rounded-3xl px-3 pt-2.5 pb-3 pop-in"
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }} role="group" aria-label="Game replay">
      <div className="flex items-center justify-between gap-2 mb-2 font-display text-white">
        <span className="text-[13px] txt-soft">
          {at === 0 ? 'Start' : `Move ${at} of ${total}`}
          {mover && at > 0 && <span className="ml-1.5 text-[12px]" style={{ color: PLAYER_COLORS[mover].light }}>· {playerName(mover)}</span>}
        </span>
        <span className="text-[15px] tabular-nums" aria-live="polite">
          <span style={{ color: PLAYER_COLORS[1].light }}>{scores[1]}</span>
          <span className="text-white/50 mx-1.5">–</span>
          <span style={{ color: PLAYER_COLORS[2].light }}>{scores[2]}</span>
        </span>
      </div>
      <input type="range" min={0} max={total} value={at} onChange={e => go(Number(e.target.value))}
        className="w-full mb-2 accent-[#ffd23f]" aria-label="Move" />
      <div className="flex items-center justify-center gap-1.5">
        <button className={btn} onClick={() => go(0)} disabled={at === 0} aria-label="First move">⏮</button>
        <button className={`${btn} !text-2xl`} onClick={() => go(at - 1)} disabled={at === 0} aria-label="Previous move">‹</button>
        <button className="btn3d btn-yellow w-14 h-10 rounded-xl flex items-center justify-center font-display text-lg"
          onClick={() => { if (at >= total) onSeek(0); setPlaying(p => !p); }} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? '❚❚' : '▶'}
        </button>
        <button className={`${btn} !text-2xl`} onClick={() => go(at + 1)} disabled={at >= total} aria-label="Next move">›</button>
        <button className={btn} onClick={() => go(total)} disabled={at >= total} aria-label="Last move">⏭</button>
        <button className="btn3d btn-white h-10 px-3.5 rounded-xl font-display text-[15px] ml-1" onClick={onClose}>Done</button>
      </div>
    </div>
  );
};

export default ReplayBar;
