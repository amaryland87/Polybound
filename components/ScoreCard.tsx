// One player's card in the game's top bar: avatar, name, pieces left, clock and score
import React, { useEffect, useRef, useState } from 'react';
import { GameState, Player } from '../types';
import { PLAYER_COLORS } from '../constants';
import { formatTime } from '../utils/gameText';
import { prefersReducedMotion } from '../utils/native';

/** Smoothly counts a displayed integer up/down so every score gain feels tactile */
export function useRollingNumber(target: number, durationMs = 340): number {
  const [shown, setShown] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    if (prefersReducedMotion() || fromRef.current === target) {
      fromRef.current = target;
      setShown(target);
      return;
    }
    const startVal = fromRef.current;
    const diff = target - startVal;
    const startTime = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + diff * eased);
      setShown(next);
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        fromRef.current = target;
      }
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      fromRef.current = target;
    };
  }, [target, durationMs]);

  return shown;
}

const ScoreCard: React.FC<{
  state: GameState;
  p: Player;
  name: string;
  avatar?: string;
  localPlayer: Player | null;
  pulseKey?: number;
  reaction?: { text: string; key: number } | null;
}> = ({ state: gameState, p, name, avatar, localPlayer, pulseKey = 0, reaction = null }) => {
  const active = gameState.currentPlayer === p && !gameState.gameOver;
  const colors = PLAYER_COLORS[p];
  const pieces = p === 1 ? gameState.player1Pieces : gameState.player2Pieces;
  const lowTime = gameState.timeLimit !== null && gameState.timers[p] < 30;
  const totalPts = Math.max(1, gameState.scores[1] + gameState.scores[2]);
  const sharePct = Math.round((gameState.scores[p] / totalPts) * 100);
  const displayedScore = useRollingNumber(gameState.scores[p]);
  const emblem = p === 1
    ? <span className="w-2.5 h-2.5 rounded-full bg-white/90 shadow-[0_1px_2px_rgba(0,0,0,0.3)]" />
    : <span className="w-3 h-3 rounded-full border-[3px] border-white/90 shadow-[0_1px_2px_rgba(0,0,0,0.3)]" />;
  return (
    <div className={`score-card relative flex-1 min-w-0 flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-2xl ${p === 2 ? 'flex-row-reverse text-right' : ''} ${active ? 'active' : 'opacity-75'}`}
      style={{ ['--accent' as string]: colors.glow, ['--accent-solid' as string]: colors.primary }}
      aria-label={`${name}, ${colors.name}: ${gameState.scores[p]} points, ${pieces.length} pieces left${active ? ', to move' : ''}`}>
      {active && (
        <span className="turn-chip absolute -top-3 left-1/2 -translate-x-1/2 px-2.5 rounded-full font-display text-[10px] leading-[13px] text-white whitespace-nowrap z-10 tracking-wide"
          style={{ background: colors.primary, boxShadow: `0 2px 0 ${colors.dark}, inset 0 1px 0 rgba(255,255,255,0.45)` }} aria-hidden>
          {localPlayer === p ? 'YOUR TURN' : 'TURN'}
        </span>
      )}
      {avatar ? (
        <img key={`avatar-${pulseKey}`} src={avatar} alt="" aria-hidden draggable={false}
          className={`w-7 h-7 sm:w-9 sm:h-9 shrink-0 rounded-[9px] sm:rounded-[11px] shadow-[0_2px_4px_rgba(0,0,0,0.32)] ${pulseKey > 0 ? 'avatar-pop' : ''}`} />
      ) : (
        <span key={`avatar-${pulseKey}`} className={`w-7 h-7 sm:w-9 sm:h-9 shrink-0 rounded-[9px] sm:rounded-[11px] flex items-center justify-center ${pulseKey > 0 ? 'avatar-pop' : ''}`} aria-hidden
          style={{ background: `linear-gradient(180deg, ${colors.light}, ${colors.primary} 55%, ${colors.dark})`, boxShadow: `inset 0 -3px 0 ${colors.dark}, inset 0 2px 0 rgba(255,255,255,0.55), 0 2px 4px rgba(0,0,0,0.28)` }}>
          {emblem}
        </span>
      )}
      <div className="flex-1 min-w-0 flex flex-col gap-[3px]" aria-hidden>
        <div className={`flex items-center gap-1 text-[10px] sm:text-[11px] font-extrabold text-white/85 leading-none ${p === 2 ? 'justify-end' : ''}`}>
          <span className="truncate">{name}</span>
          <span className="hud-pieces shrink-0 text-[9.5px] leading-[13px] text-white/90 bg-white/15 px-1.5 rounded-full">{pieces.length}◼</span>
        </div>
        {gameState.timeLimit !== null && (
          <div className={`flex ${p === 2 ? 'justify-end' : ''}`}>
            <span className={`font-display text-[10.5px] leading-[15px] px-1.5 rounded-full tabular-nums ${lowTime ? 'bg-[#ff3d5a] text-white animate-pulse' : 'bg-[#1b1250]/80 text-white/95 ring-1 ring-white/15'}`}>
              {formatTime(gameState.timers[p])}
            </span>
          </div>
        )}
      </div>
      <span key={`score-${gameState.scores[p]}`} className="score-pop inline-block shrink-0 font-display text-[22px] sm:text-[28px] leading-none text-white txt-pop tabular-nums" aria-hidden>{displayedScore}</span>
      {/* Reactive rival micro speech bubble */}
      {reaction && (
        <span
          key={reaction.key}
          aria-hidden
          className={`rival-bubble pointer-events-none absolute -bottom-7 z-30 px-2.5 py-0.5 rounded-full bg-white text-[#2f2385] font-display text-[11px] leading-tight whitespace-nowrap shadow-[0_3px_0_rgba(25,10,75,0.28),0_6px_14px_rgba(15,6,55,0.35)] ${
            p === 2 ? 'right-1' : 'left-1'
          }`}
        >
          <span
            className={`absolute -top-1 w-2 h-2 bg-white rotate-45 ${p === 2 ? 'right-3' : 'left-3'}`}
          />
          <span className="relative z-[1]">{reaction.text}</span>
        </span>
      )}
      {/* Subtle territory share bar tucked along the bottom edge */}
      <span className="pointer-events-none absolute left-2.5 right-2.5 bottom-0.5 h-[3px] rounded-full bg-white/10 overflow-hidden" aria-hidden>
        <span
          className={`block h-full rounded-full transition-all duration-500 ${p === 2 ? 'ml-auto' : ''}`}
          style={{ width: `${sharePct}%`, background: `linear-gradient(90deg, ${colors.light}, ${colors.primary})` }}
        />
      </span>
    </div>
  );
};

export default ScoreCard;
