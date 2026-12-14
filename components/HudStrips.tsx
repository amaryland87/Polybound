// Strips under the score cards: who holds the Core, and on levels the level number, goal and stars so far
import React from 'react';
import { GameState, Player } from '../types';
import { PLAYER_COLORS } from '../constants';
import { GoalStatus, Level, WORLDS, goalProgress, goalText, isYesNoGoal } from '../utils/levels';

export const CoreBar: React.FC<{ state: GameState; playerName: (p: Player) => string }> = ({ state: gameState, playerName }) => {
  const c1 = gameState.breakdown[1].core, c2 = gameState.breakdown[2].core;
  return (
    <div className="w-full max-w-[560px] mt-2 flex items-center gap-1.5 shrink-0 font-display text-[11px] leading-none"
      role="img" aria-label={`Core: ${playerName(1)} ${c1} squares, ${playerName(2)} ${c2} squares, out of 16`}>
      <span className="w-4 text-right text-white txt-pop tabular-nums" aria-hidden>{c1}</span>
      <div className="well flex-1 flex gap-[2px] h-[9px] p-[2px] rounded-full" aria-hidden>
        {Array.from({ length: 16 }, (_, i) => {
          const owner = i < c1 ? 1 : i >= 16 - c2 ? 2 : null;
          const col = owner ? PLAYER_COLORS[owner] : null;
          return (
            <span key={i} className="flex-1 rounded-full transition-all duration-500"
              style={col
                ? { background: `linear-gradient(180deg, ${col.light}, ${col.primary})`, boxShadow: `inset 0 -1px 0 ${col.dark}, 0 0 6px ${col.glow}` }
                : { background: 'rgba(255, 210, 63, 0.16)' }} />
          );
        })}
      </div>
      <span className="w-4 text-white txt-pop tabular-nums" aria-hidden>{c2}</span>
      <span className={`px-1.5 rounded-full text-[10px] leading-[15px] text-[#5a2b00] bg-gradient-to-b from-[#fff071] to-[#ffbe0b] shadow-[0_1.5px_0_#c27a00,inset_0_1px_0_rgba(255,255,255,0.65)] ${c1 + c2 > 0 ? 'ring-1 ring-[#fff7b8]/80' : ''}`} aria-hidden>CORE ×2</span>
    </div>
  );
};

export const LevelStrip: React.FC<{ level: Level; state: GameState; goalStatus: GoalStatus }> = ({ level, state: gameState, goalStatus }) => {
  const progress = level.goal ? goalProgress(level.goal, goalStatus) : null;
  const met = progress ? progress[0] >= progress[1] : false;
  return (
    <div className="w-full max-w-[560px] mt-1.5 flex items-center gap-1.5 font-display text-[11px] text-white" aria-live="polite">
      <span className="px-2 py-0.5 rounded-full shrink-0 txt-pop" style={{ background: `linear-gradient(180deg, rgba(16,8,54,0.35), rgba(16,8,54,0.45)), linear-gradient(180deg, ${WORLDS[level.world].sky[0]}, ${WORLDS[level.world].sky[1]})`, boxShadow: '0 0 0 1.5px rgba(255,255,255,0.85)' }}>
        {level.boss ? 'BOSS ' : ''}LVL {level.number}
      </span>
      {level.goal && progress ? (
        <span className={`flex-1 min-w-0 truncate px-2 py-0.5 rounded-full ${met ? 'bg-[#2fbf3a]' : 'bg-[#1b1250]/50'}`}>
          {goalText(level.goal)} · {isYesNoGoal(level.goal) ? (level.goal.kind === 'safe' ? (met ? 'safe' : 'missed') : met ? 'done' : 'not yet') : `${Math.min(progress[0], progress[1])}/${progress[1]}`}{met ? ' ✓' : ''}
        </span>
      ) : <span className="flex-1" />}
      {(() => {
        const lead = gameState.scores[1] - gameState.scores[2];
        const s2 = Math.max(1, level.stars[0]);
        const s3 = Math.max(s2 + 1, level.stars[1]);
        const lit = lead >= s3 ? 3 : lead >= s2 ? 2 : lead > 0 ? 1 : 0;
        const pct = Math.max(0, Math.min(100, lead <= 0 ? 0 : Math.round((lead / s3) * 100)));
        const nextNeed = lit === 0 ? Math.max(1, 1 - lead) : lit === 1 ? s2 - lead : lit === 2 ? s3 - lead : 0;
        return (
          <span
            className="shrink-0 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#1b1250]/55 ring-1 ring-white/15"
            title={`1★: win · 2★: win by ${s2}+ · 3★: win by ${s3}+`}
            aria-label={`${lit} of 3 stars at current score. 2 stars at +${s2}, 3 stars at +${s3}.`}
          >
            <span className="relative w-12 h-2 rounded-full bg-white/15 overflow-hidden" aria-hidden>
              <span
                className="block h-full rounded-full transition-all duration-400"
                style={{
                  width: `${pct}%`,
                  background: lit >= 3
                    ? 'linear-gradient(90deg, #ffd23f, #fff59d)'
                    : 'linear-gradient(90deg, #ff9d00, #ffd23f)',
                }}
              />
              {/* 2★ milestone tick */}
              <span
                className="absolute top-0 bottom-0 w-[1.5px] bg-white/55"
                style={{ left: `${Math.round((s2 / s3) * 100)}%` }}
              />
            </span>
            <span className="inline-flex items-center gap-0.5" aria-hidden>
              {[1, 2, 3].map(s => (
                <svg key={s} viewBox="0 0 24 24" className={`w-3.5 h-3.5 transition-transform duration-300 ${s <= lit ? 'scale-110' : 'opacity-40'}`} aria-hidden>
                  <path
                    d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3 6.2 20.4l1.1-6.5-4.7-4.6 6.5-.9z"
                    fill={s <= lit ? '#ffd23f' : 'rgba(255,255,255,0.28)'}
                    stroke={s <= lit ? '#a85d00' : 'rgba(255,255,255,0.4)'}
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                </svg>
              ))}
            </span>
            {lit < 3 && nextNeed > 0 && nextNeed <= 6 && (
              <span className="text-[9.5px] leading-none text-[#fff3a6] tabular-nums" aria-hidden>
                +{nextNeed}
              </span>
            )}
          </span>
        );
      })()}
    </div>
  );
};
