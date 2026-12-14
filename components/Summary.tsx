import React, { useEffect, useState } from 'react';
import TabIcon from './TabIcons';
import { TrophyIcon } from './AwardIcons';
import { GameState, Player } from '../types';
import { RecordOutcome } from '../utils/storage';
import { cosmeticName } from '../utils/cosmetics';
import { currentStreak } from '../utils/daily';
import { Flame } from './Landing';
import { prefersReducedMotion, shareOrCopy } from '../utils/native';
import { achievementTitle } from '../utils/achievements';
import { useRollingNumber } from './ScoreCard';
import { buzz, sfx } from '../utils/sound';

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
  note?: string | null;         // daily tries left, under the score
  onWeekly?: () => void;        // open the daily week's leaderboard
  levelStars?: number | null;   // stars earned on a level (null outside levels)
  boosterReward?: string | null; // boosters awarded from this game
  dailyKey: string | null;
  onMenu: () => void;
  onPeek: () => void;
  onReplay?: () => void;        // step through the game move by move
  rating?: { rating: number; delta: number; tier: string } | null; // Quick Match against the AI
}

const CONFETTI = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 9) * 0.12,
  duration: 2.2 + (i % 5) * 0.35,
  color: ['#ff3d5a', '#1f9bff', '#ffd23f', '#2fbf3a', '#ee3fa0', '#ffffff'][i % 6],
  rotate: (i * 47) % 360,
}));

const STAR_SPARKS = Array.from({ length: 6 }, (_, i) => ({
  angle: `${i * 60}deg`,
  dist: `${i % 2 === 0 ? -30 : -24}px`,
  color: i % 2 === 0 ? '#fff59d' : '#ffd23f',
}));

const Summary: React.FC<SummaryProps> = props => {
  const { state, playerName, localPlayer, outcome } = props;
  const won = localPlayer !== null && state.winner === localPlayer;
  const lost = localPlayer !== null && state.winner !== 'Draw' && state.winner !== localPlayer;
  const [copied, setCopied] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const earnedStars = props.levelStars ?? 0;
  const [revealedStars, setRevealedStars] = useState(() => (prefersReducedMotion() ? earnedStars : 0));
  const [scoreTarget, setScoreTarget] = useState(() => (prefersReducedMotion() ? [state.scores[1], state.scores[2]] : [0, 0]));
  const score1 = useRollingNumber(scoreTarget[0], 620);
  const score2 = useRollingNumber(scoreTarget[1], 620);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setRevealedStars(earnedStars);
      setScoreTarget([state.scores[1], state.scores[2]]);
      return;
    }
    const timers: number[] = [];
    timers.push(window.setTimeout(() => setScoreTarget([state.scores[1], state.scores[2]]), 180));
    for (let s = 1; s <= earnedStars; s++) {
      timers.push(window.setTimeout(() => {
        setRevealedStars(s);
        sfx.core(s);
        buzz(s === 3 ? 'heavy' : 'medium', s === 3 ? 28 : 14);
      }, 280 + (s - 1) * 320));
    }
    return () => timers.forEach(clearTimeout);
  }, [earnedStars, state.scores]);

  const share = async () => {
    if (!props.share) return;
    if (await shareOrCopy({ text: props.share() }) === 'copied') {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const streak = outcome && props.dailyKey ? currentStreak(outcome.progress.dailyWins, props.dailyKey) : 0;

  // Consolidate all rewards into a single compact row of chips so the screen fits comfortably on iPhone SE
  const rewardChips: { key: string; icon: React.ReactNode; label: string; bg: string; text: string }[] = [];
  if (outcome?.dailyFirstWin) {
    rewardChips.push({
      key: 'streak',
      icon: <Flame lit className="w-3.5 h-3.5" />,
      label: `${streak}-day streak`,
      bg: 'bg-gradient-to-b from-[#ffc062] to-[#ff7416]',
      text: 'text-white',
    });
  }
  if (props.rewardLine) {
    rewardChips.push({
      key: 'progress',
      icon: <TabIcon id="home" className="w-5 h-5 shrink-0" />,
      label: props.rewardLine,
      bg: 'bg-gradient-to-b from-[#c29cff] to-[#8152ff]',
      text: 'text-white',
    });
  }
  if (props.boosterReward) {
    rewardChips.push({
      key: 'booster',
      icon: <img src="./ui/gift.png" alt="" aria-hidden draggable={false} className="w-5 h-5 shrink-0 rounded-[5px]" />,
      label: props.boosterReward,
      bg: 'bg-gradient-to-b from-[#ff9ed8] to-[#f23d9b]',
      text: 'text-white',
    });
  }
  outcome?.unlocked.forEach(id => {
    rewardChips.push({
      key: `unlock-${id}`,
      icon: <TabIcon id="locker" className="w-5 h-5 shrink-0" />,
      label: cosmeticName(id),
      bg: 'bg-gradient-to-b from-[#fff071] to-[#ffbe0b]',
      text: 'text-[#6e3b00]',
    });
  });
  outcome?.achieved.forEach(id => {
    rewardChips.push({
      key: `ach-${id}`,
      icon: <TrophyIcon className="w-5 h-5 shrink-0" />,
      label: achievementTitle(id),
      bg: 'bg-gradient-to-b from-[#7fd6ff] to-[#2f8fe0]',
      text: 'text-white',
    });
  });

  // Draw Defeat / Goal missed in a muted slate-lavender rather than the rival's bright blue
  const headingColor = won
    ? '#ffd23f'
    : lost || props.title === 'Goal missed'
      ? '#c9c2dc'
      : props.titleColor === '#cbd5e1'
        ? '#ffffff'
        : props.titleColor;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overflow-x-hidden px-4 bg-[#1c1552]/75 backdrop-blur-sm fade-in"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 10px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)',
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
      <div className="relative text-center pt-1 pop-in w-full max-w-sm my-auto">
        {won && <div className="rays" style={{ top: 20 }} aria-hidden />}
        <h2 className="relative z-10 font-display text-4xl sm:text-5xl leading-none mb-1 txt-pop"
          style={{ color: headingColor }}>
          {props.title}
        </h2>
        <p className="relative z-10 inline-block mb-1.5 px-3 py-0.5 rounded-full bg-[#1b1250]/45 text-[11px] font-extrabold text-white/90">{props.subtitle}</p>
        {props.levelStars !== undefined && props.levelStars !== null && (
          <div className="relative z-10 flex justify-center items-end gap-2 mt-1 mb-2.5" aria-label={`${props.levelStars} of 3 stars`}>
            {[0, 1, 2].map(i => {
              const lit = i < revealedStars;
              return (
                <span key={i} className={`relative inline-flex items-center justify-center ${i === 1 ? '-translate-y-2' : ''}`}>
                  {lit && (
                    <>
                      <span className="level-ring-burst pointer-events-none absolute -inset-2 rounded-full border-2 border-[#ffd23f]" aria-hidden />
                      {STAR_SPARKS.map((sp, k) => (
                        <span
                          key={k}
                          className="level-spark pointer-events-none absolute left-1/2 top-1/2 w-1.5 h-1.5 rounded-full"
                          style={{
                            background: sp.color,
                            ['--ang' as string]: sp.angle,
                            ['--dist' as string]: sp.dist,
                          }}
                          aria-hidden
                        />
                      ))}
                    </>
                  )}
                  <svg
                    viewBox="0 0 20 20"
                    className={`${lit ? 'star-slam' : ''} ${i === 1 ? 'w-12 h-12' : 'w-9 h-9'} drop-shadow-[0_3px_4px_rgba(20,8,65,0.4)]`}
                    aria-hidden
                  >
                    <path
                      d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8L10 1.8z"
                      fill={lit ? '#ffd23f' : 'rgba(255,255,255,0.16)'}
                      stroke={lit ? '#a85a00' : 'rgba(255,255,255,0.32)'}
                      strokeWidth={1.3}
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              );
            })}
          </div>
        )}

        <div className="relative z-10 panel rounded-[24px] p-3 text-left space-y-2">
          {/* Compact merged Rewards row */}
          {rewardChips.length > 0 && (
            <div className="well rounded-2xl p-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-300 mb-1.5 px-0.5">
                Rewards
              </div>
              <div className="flex flex-wrap gap-1.5">
                {rewardChips.map((chip, idx) => (
                  <span
                    key={chip.key}
                    style={{ animationDelay: `${0.55 + idx * 0.12}s` }}
                    className={`reward-pop inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-extrabold leading-tight shadow-[0_2px_0_rgba(0,0,0,0.22)] ${chip.bg} ${chip.text}`}
                  >
                    {chip.icon}
                    <span>{chip.label}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Compact total score header + expandable Details table */}
          <div className="well rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display text-xs text-[#ff8a9a] truncate max-w-[72px]">{playerName(1)}</span>
                <span className="font-display text-2xl leading-none text-white txt-pop tabular-nums">{score1}</span>
              </div>
              <span className="font-display text-xs text-white/50">VS</span>
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display text-2xl leading-none text-white txt-pop tabular-nums">{score2}</span>
                <span className="font-display text-xs text-[#7cc8ff] truncate max-w-[72px]">{playerName(2)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowDetails(v => !v)}
              aria-expanded={showDetails}
              className="w-full py-1.5 border-t border-white/10 text-center text-[11.5px] font-extrabold text-slate-200 hover:text-white transition-colors"
            >
              {showDetails ? 'Hide details ▴' : 'Details ▾'}
            </button>

            {showDetails && (
              <table className="w-full text-xs border-t border-white/10">
                <tbody className="text-white font-bold">
                  {([
                    ['Squares placed', 'placed'],
                    ['Core bonus', 'core'],
                    ['Enclosures', 'surround'],
                    ['Gems', 'bonus'],
                    ['Double squares', 'double'],
                    ['All placed', 'allPlaced'],
                  ] as const).filter(([, k]) => k !== 'bonus' && k !== 'double' || (state.breakdown[1][k] ?? 0) + (state.breakdown[2][k] ?? 0) > 0).map(([label, k]) => (
                    <tr key={k} className="border-t border-white/5 first:border-t-0">
                      <td className="text-left py-1 pl-3 pr-2 text-slate-200">{label}</td>
                      <td className="py-1 px-2 text-center w-12">{state.breakdown[1][k] ?? 0}</td>
                      <td className="py-1 px-2 text-center w-12">{state.breakdown[2][k] ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {props.rating && (
          <p className="relative z-10 mt-2 mb-0.5 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#1b1250]/55 font-display text-[13px] text-white"
            aria-label={`Rating ${props.rating.rating}, ${props.rating.delta >= 0 ? 'up' : 'down'} ${Math.abs(props.rating.delta)}`}>
            <span className="text-white/75">Rating</span>
            <span className="tabular-nums">{props.rating.rating}</span>
            <span className={`tabular-nums ${props.rating.delta >= 0 ? 'text-[#7dff8a]' : 'text-[#ff9aa8]'}`}>
              {props.rating.delta >= 0 ? '+' : '−'}{Math.abs(props.rating.delta)}
            </span>
            <span className="text-[11px] text-[#fff3a6]">· {props.rating.tier}</span>
          </p>
        )}
        {props.record && (
          <p className="relative z-10 text-[11px] text-white/80 font-extrabold mt-1.5 mb-1.5">{props.record}</p>
        )}
        {props.note && (
          <p className="relative z-10 inline-block px-3 py-0.5 mb-1.5 rounded-full bg-gradient-to-b from-[#ffc062] to-[#ff7416] text-[12px] font-extrabold text-white shadow-[0_2px_0_rgba(0,0,0,0.22)]">
            {props.note}
          </p>
        )}
        <div className={`relative z-10 flex flex-col gap-2 ${props.record || props.note ? '' : 'mt-3'}`}>
          {props.primary && (
            <button onClick={props.primary.onClick} disabled={props.primary.disabled}
              className="btn3d btn-green shine px-6 py-3 rounded-2xl font-display text-2xl tracking-wide">
              {props.primary.label}
            </button>
          )}
          {(props.share || props.onWeekly || props.secondary) && (
            <div className={`grid gap-2 ${[props.share, props.onWeekly, props.secondary].filter(Boolean).length >= 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {props.secondary && (
                <button onClick={props.secondary.onClick} className="btn3d btn-blue px-4 py-2 rounded-2xl font-display text-[15px]">
                  {props.secondary.label}
                </button>
              )}
              {props.share && (
                <button onClick={share} className={`btn3d btn-orange px-4 rounded-2xl font-display ${props.primary ? 'py-2 text-[15px]' : 'shine py-2.5 text-xl'}`}>
                  {copied ? 'COPIED!' : 'SHARE'}
                </button>
              )}
              {props.onWeekly && (
                <button onClick={props.onWeekly} className="btn3d btn-purple px-4 py-2 rounded-2xl font-display text-[15px]">WEEKLY BOARD</button>
              )}
            </div>
          )}
          <div className={`grid ${props.onReplay ? 'grid-cols-3' : 'grid-cols-2'} gap-2`}>
            <button onClick={props.onPeek} className="btn3d btn-white py-2 rounded-2xl font-display text-[14px]">Board</button>
            {props.onReplay && (
              <button onClick={props.onReplay} className="btn3d btn-yellow py-2 rounded-2xl font-display text-[14px]">Replay</button>
            )}
            <button onClick={props.onMenu} className="btn3d btn-indigo py-2 rounded-2xl font-display text-[14px]">Map</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Summary;
