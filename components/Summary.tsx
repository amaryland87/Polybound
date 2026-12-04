import React, { useState } from 'react';
import { GameState, Player } from '../types';
import { RecordOutcome } from '../utils/storage';
import { cosmeticName } from '../utils/cosmetics';
import { currentStreak } from '../utils/daily';
import { Flame } from './Landing';
import { shareOrCopy } from '../utils/native';
import { achievementTitle } from '../utils/achievements';

export interface SummaryProps {
  state: GameState;
  title: string;
  subtitle: string;
  titleColor: string;
  titleGlow: string;
  playerName: (p: Player) => string;
  localPlayer: Player | null;
  record: string | null;
  outcome: RecordOutcome | null;
  rewardLine: string | null;  // e.g. ladder progress
  primary: { label: string; onClick: () => void; disabled?: boolean } | null;
  secondary: { label: string; onClick: () => void } | null;
  share: (() => string) | null; // daily share text
  onWeekly?: () => void;        // open the daily week's leaderboard
  levelStars?: number | null;   // stars earned on a level (null outside levels)
  boosterReward?: string | null; // boosters awarded from this game
  dailyKey: string | null;
  onMenu: () => void;
  onPeek: () => void;
}

const CONFETTI = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 9) * 0.12,
  duration: 2.2 + (i % 5) * 0.35,
  color: ['#ff3d5a', '#1f9bff', '#ffd23f', '#2fbf3a', '#ee3fa0', '#ffffff'][i % 6],
  rotate: (i * 47) % 360,
}));

const Summary: React.FC<SummaryProps> = props => {
  const { state, playerName, localPlayer, outcome } = props;
  const won = localPlayer !== null && state.winner === localPlayer;
  const [copied, setCopied] = useState(false);

  const share = async () => {
    if (!props.share) return;
    if (await shareOrCopy({ text: props.share() }) === 'copied') {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const streak = outcome && props.dailyKey ? currentStreak(outcome.progress.dailyWins, props.dailyKey) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overflow-x-hidden px-4 bg-[#1c1552]/75 backdrop-blur-sm fade-in"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
      }}
    >
      {won && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden>
          {CONFETTI.map((c, i) => (
            <span key={i} className="confetti" style={{
              left: `${c.left}%`, background: c.color, animationDelay: `${c.delay}s`, animationDuration: `${c.duration}s`,
              ['--spin' as string]: `${c.rotate + 540}deg`,
            }} />
          ))}
        </div>
      )}
      <div className="relative text-center pt-2 pop-in w-full max-w-sm my-auto">
        {won && <div className="rays" style={{ top: 24 }} aria-hidden />}
        <h2 className="relative z-10 font-display text-4xl sm:text-5xl leading-none mb-1 txt-pop"
          style={{ color: won ? '#ffd23f' : props.titleColor === '#cbd5e1' ? '#ffffff' : props.titleColor }}>
          {props.title}
        </h2>
        <p className="relative z-10 inline-block mb-2 px-3 py-0.5 rounded-full bg-[#1b1250]/45 text-[11px] font-extrabold text-white/90">{props.subtitle}</p>
        {props.levelStars !== undefined && props.levelStars !== null && (
          // Level result: three big stars that pop in one by one
          <div className="relative z-10 flex justify-center items-end gap-1 mt-1 mb-2.5" aria-label={`${props.levelStars} of 3 stars`}>
            {[0, 1, 2].map(i => (
              <svg key={i} viewBox="0 0 20 20" className={`star-pop ${i === 1 ? 'w-12 h-12 -translate-y-2' : 'w-9 h-9'}`} style={{ animationDelay: `${0.35 + i * 0.25}s` }} aria-hidden>
                <path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8L10 1.8z"
                  fill={i < (props.levelStars ?? 0) ? '#ffd23f' : 'rgba(255,255,255,0.18)'}
                  stroke={i < (props.levelStars ?? 0) ? '#c27a00' : 'rgba(255,255,255,0.35)'} strokeWidth={1.2} strokeLinejoin="round" />
              </svg>
            ))}
          </div>
        )}
        <div className="relative z-10 panel rounded-[24px] p-3 text-left">

        {/* Rewards first: the reason to keep playing */}
        {(outcome?.dailyFirstWin || props.rewardLine || props.boosterReward || (outcome && (outcome.unlocked.length > 0 || outcome.achieved.length > 0))) && (
          <div className="space-y-1.5 mb-2.5">
            {outcome?.dailyFirstWin && (
              <div className="reward-pop flex items-center justify-center gap-1.5 rounded-xl py-1.5 font-display text-base text-white bg-gradient-to-b from-[#ffc062] to-[#ff7416] shadow-[0_3px_0_#b5430a]" style={{ textShadow: '0 2px 0 rgba(0,0,0,0.2)' }}>
                <Flame lit className="w-4 h-4" /> {streak}-DAY STREAK
              </div>
            )}
            {props.rewardLine && (
              <div className="reward-pop rounded-xl py-1.5 px-3 text-[13.5px] text-white font-display text-center bg-gradient-to-b from-[#c29cff] to-[#8152ff] shadow-[0_3px_0_#4c24b8]">{props.rewardLine}</div>
            )}
            {props.boosterReward && (
              <div className="reward-pop rounded-xl py-1.5 px-3 text-[12.5px] font-bold text-white text-center bg-gradient-to-b from-[#ff9ed8] to-[#f23d9b] shadow-[0_3px_0_#a81965]" style={{ animationDelay: '0.35s' }}>
                <span className="font-display text-[13.5px]">🎁 BOOSTER REWARD!</span> {props.boosterReward}
              </div>
            )}
            {outcome?.unlocked.map((id, i) => (
              <div key={id} className="reward-pop rounded-xl py-1.5 px-3 text-[12.5px] font-bold text-[#6e3b00] text-center bg-gradient-to-b from-[#fff071] to-[#ffbe0b] shadow-[0_3px_0_#c27a00]" style={{ animationDelay: `${0.5 + i * 0.15}s` }}>
                <span className="font-display text-[13.5px]">UNLOCKED!</span> {cosmeticName(id)} <span className="opacity-75">(equip in the Locker)</span>
              </div>
            ))}
            {outcome?.achieved.map((id, i) => (
              <div key={id} className="reward-pop rounded-xl py-1.5 px-3 text-[12.5px] font-bold text-white text-center bg-gradient-to-b from-[#7fd6ff] to-[#2f8fe0] shadow-[0_3px_0_#1a5ea3]" style={{ animationDelay: `${0.6 + (outcome.unlocked.length + i) * 0.15}s` }}>
                <span className="font-display text-[13.5px]">🏆 ACHIEVEMENT</span> {achievementTitle(id)}
              </div>
            ))}
          </div>
        )}

        <table className="w-full text-xs well rounded-2xl overflow-hidden">
          <thead>
            <tr className="font-display text-[12.5px]">
              <th className="text-left py-1.5 px-2 font-normal"><span className="sr-only">Score</span></th>
              <th className="py-1.5 px-2 font-normal text-[#ff8a9a]">{playerName(1)}</th>
              <th className="py-1.5 px-2 font-normal text-[#7cc8ff]">{playerName(2)}</th>
            </tr>
          </thead>
          <tbody className="text-white font-bold">
            {([
              ['Squares placed', 'placed'],
              ['Core bonus', 'core'],
              ['Enclosures', 'surround'],
              ['All placed', 'allPlaced'],
            ] as const).map(([label, k]) => (
              <tr key={k} className="border-t border-white/5">
                <td className="text-left py-1 pl-3 pr-2 text-slate-200">{label}</td>
                <td className="py-1 px-2 text-center">{state.breakdown[1][k]}</td>
                <td className="py-1 px-2 text-center">{state.breakdown[2][k]}</td>
              </tr>
            ))}
            <tr className="border-t border-white/15 font-display text-lg">
              <td className="text-left py-1.5 pl-3 pr-2 font-normal">Total</td>
              <td className="py-1.5 px-2 text-center text-white txt-pop">{state.scores[1]}</td>
              <td className="py-1.5 px-2 text-center text-white txt-pop">{state.scores[2]}</td>
            </tr>
          </tbody>
        </table>

        </div>
        {props.record && (
          <p className="relative z-10 text-[11px] text-white/80 font-extrabold mt-2 mb-2">{props.record}</p>
        )}
        <div className={`relative z-10 flex flex-col gap-2 ${props.record ? '' : 'mt-2.5'}`}>
          {props.share && (
            <button onClick={share} className="btn3d btn-orange px-6 py-2 rounded-2xl font-display text-base">
              {copied ? 'COPIED!' : 'SHARE RESULT'}
            </button>
          )}
          {props.onWeekly && (
            <button onClick={props.onWeekly} className="btn3d btn-purple px-6 py-2 rounded-2xl font-display text-base">THIS WEEK'S BOARD</button>
          )}
          {props.primary && (
            <button onClick={props.primary.onClick} disabled={props.primary.disabled}
              className="btn3d btn-green shine px-6 py-2.5 rounded-2xl font-display text-xl">
              {props.primary.label}
            </button>
          )}
          {props.secondary && (
            <button onClick={props.secondary.onClick} className="btn3d btn-blue px-6 py-2 rounded-2xl font-display text-base">
              {props.secondary.label}
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={props.onPeek} className="btn3d btn-white py-2 rounded-2xl font-display text-[15px]">See board</button>
            <button onClick={props.onMenu} className="btn3d btn-indigo py-2 rounded-2xl font-display text-[15px]">Main menu</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Summary;
