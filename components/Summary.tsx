import React, { useMemo, useState } from 'react';
import { GameState, Player } from '../types';
import { PLAYER_COLORS } from '../constants';
import { replay, turningPoint, Miss, ReplayStep } from '../utils/review';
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
  misses: Miss[] | null | 'loading';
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

// Lead over the game: one signed series. Above the zero line Crimson leads, below it Cobalt.
const LeadChart: React.FC<{ steps: ReplayStep[]; name: (p: Player) => string; turning: number | null }> = ({ steps, name, turning }) => {
  const [hover, setHover] = useState<number | null>(null);
  const W = 300, H = 84, PAD = 6;
  const leads = [0, ...steps.map(s => s.scores[1] - s.scores[2])];
  const max = Math.max(4, ...leads.map(Math.abs));
  const x = (i: number) => PAD + (i / Math.max(1, leads.length - 1)) * (W - 2 * PAD);
  const y = (v: number) => H / 2 - (v / max) * (H / 2 - PAD);
  const line = leads.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(leads.length - 1)},${H / 2} L${x(0)},${H / 2} Z`;
  const h = hover !== null ? hover : null;
  const lead = h !== null ? leads[h] : null;
  const readout = h === null
    ? 'Drag across to see each move'
    : h === 0 ? 'Start: level'
      : `Move ${h}: ${lead === 0 ? 'level' : `${name(lead! > 0 ? 1 : 2)} ahead by ${Math.abs(lead!)}`}`;
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const t = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(leads.length - 1, Math.round(((t - PAD) / (W - 2 * PAD)) * (leads.length - 1)))));
  };
  return (
    <figure className="well rounded-2xl p-2 mb-3">
      <figcaption className="flex flex-wrap justify-between gap-x-2 text-[11px] font-display text-slate-200 mb-1">
        <span>Lead over the game</span>
        <span className="font-sans font-bold text-slate-300" aria-live="polite">{readout}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto touch-none" role="img"
        aria-label={`Lead chart. Final lead: ${leads[leads.length - 1] === 0 ? 'level' : `${name(leads[leads.length - 1] > 0 ? 1 : 2)} by ${Math.abs(leads[leads.length - 1])}`}`}
        onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
        <defs>
          <clipPath id="lead-top"><rect x="0" y="0" width={W} height={H / 2} /></clipPath>
          <clipPath id="lead-bottom"><rect x="0" y={H / 2} width={W} height={H / 2} /></clipPath>
        </defs>
        <text x={PAD} y={12} fontSize={10} fontWeight={800} fill="#cbc5fa">{name(1)} ahead</text>
        <text x={PAD} y={H - 4} fontSize={10} fontWeight={800} fill="#cbc5fa">{name(2)} ahead</text>
        <line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke="rgba(148,163,184,0.3)" strokeWidth={1} />
        <path d={area} fill={PLAYER_COLORS[1].primary} fillOpacity={0.35} clipPath="url(#lead-top)" />
        <path d={area} fill={PLAYER_COLORS[2].primary} fillOpacity={0.35} clipPath="url(#lead-bottom)" />
        <path d={line} fill="none" stroke={PLAYER_COLORS[1].primary} strokeWidth={3} strokeLinejoin="round" clipPath="url(#lead-top)" />
        <path d={line} fill="none" stroke={PLAYER_COLORS[2].primary} strokeWidth={3} strokeLinejoin="round" clipPath="url(#lead-bottom)" />
        {turning !== null && (
          <g>
            <line x1={x(turning + 1)} x2={x(turning + 1)} y1={PAD} y2={H - PAD} stroke="#fbbf24" strokeWidth={1} strokeDasharray="2 2" />
            <circle cx={x(turning + 1)} cy={y(leads[turning + 1])} r={4} fill="#fbbf24" stroke="#1b1250" strokeWidth={2} />
          </g>
        )}
        {h !== null && (
          <g pointerEvents="none">
            <line x1={x(h)} x2={x(h)} y1={0} y2={H} stroke="rgba(255,255,255,0.35)" strokeWidth={1} />
            <circle cx={x(h)} cy={y(leads[h])} r={4} fill="white" stroke="#1b1250" strokeWidth={2} />
          </g>
        )}
      </svg>
    </figure>
  );
};

const CONFETTI = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 9) * 0.12,
  duration: 2.2 + (i % 5) * 0.35,
  color: ['#ff3d5a', '#1f9bff', '#ffd23f', '#2fbf3a', '#ee3fa0', '#ffffff'][i % 6],
  rotate: (i * 47) % 360,
}));

const describe = (s: ReplayStep) => {
  if (s.enclosed) return `enclosed ${s.enclosed > 1 ? `${s.enclosed} pieces` : 'a piece'}`;
  if (s.core >= 2) return `took ${s.core} Core squares`;
  if (s.gift > 0) return 'boxed in their own piece';
  return `placed a ${s.piece.shape.length}-square piece`;
};

const Summary: React.FC<SummaryProps> = props => {
  const { state, playerName, localPlayer, outcome, misses } = props;
  const steps = useMemo(() => replay(state), [state]);
  const turning = useMemo(() => turningPoint(steps, state.winner), [steps, state.winner]);
  const biggest = steps.reduce<ReplayStep | null>((best, s) => (!best || s.gain > best.gain ? s : best), null);
  const won = localPlayer !== null && state.winner === localPlayer;
  const [copied, setCopied] = useState(false);

  const missInfo = Array.isArray(misses) && misses.length ? (() => {
    const total = misses.reduce((acc, m) => acc + Math.max(0, m.best - m.actual), 0);
    const worst = misses.reduce((a, b) => (b.best - b.actual > a.best - a.actual ? b : a));
    return { total, worst };
  })() : null;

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
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto overflow-x-hidden px-4 bg-[#1c1552]/75 backdrop-blur-sm fade-in"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 28px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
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
      <div className="relative text-center pt-8 pop-in w-full max-w-sm my-auto">
        {won && <div className="rays" style={{ top: 40 }} aria-hidden />}
        <h2 className="relative z-10 font-display text-5xl md:text-6xl leading-none mb-1 txt-pop"
          style={{ color: won ? '#ffd23f' : props.titleColor === '#cbd5e1' ? '#ffffff' : props.titleColor }}>
          {props.title}
        </h2>
        <p className="relative z-10 inline-block mb-4 px-3 py-0.5 rounded-full bg-[#1b1250]/45 text-[12px] font-extrabold text-white/90">{props.subtitle}</p>
        {props.levelStars !== undefined && props.levelStars !== null && (
          // Level result: three big stars that pop in one by one
          <div className="relative z-10 flex justify-center items-end gap-1 -mt-1 mb-4" aria-label={`${props.levelStars} of 3 stars`}>
            {[0, 1, 2].map(i => (
              <svg key={i} viewBox="0 0 20 20" className={`star-pop ${i === 1 ? 'w-16 h-16 -translate-y-3' : 'w-12 h-12'}`} style={{ animationDelay: `${0.35 + i * 0.25}s` }} aria-hidden>
                <path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8L10 1.8z"
                  fill={i < (props.levelStars ?? 0) ? '#ffd23f' : 'rgba(255,255,255,0.18)'}
                  stroke={i < (props.levelStars ?? 0) ? '#c27a00' : 'rgba(255,255,255,0.35)'} strokeWidth={1.2} strokeLinejoin="round" />
              </svg>
            ))}
          </div>
        )}
        <div className="relative z-10 panel rounded-[28px] p-4 text-left">

        {/* Rewards first: the reason to keep playing */}
        {(outcome?.dailyFirstWin || props.rewardLine || props.boosterReward || (outcome && (outcome.unlocked.length > 0 || outcome.achieved.length > 0))) && (
          <div className="space-y-2.5 mb-4">
            {outcome?.dailyFirstWin && (
              <div className="reward-pop flex items-center justify-center gap-2 rounded-2xl py-2 font-display text-lg text-white bg-gradient-to-b from-[#ffc062] to-[#ff7416] shadow-[0_4px_0_#b5430a]" style={{ textShadow: '0 2px 0 rgba(0,0,0,0.2)' }}>
                <Flame lit className="w-5 h-5" /> {streak}-DAY STREAK
              </div>
            )}
            {props.rewardLine && (
              <div className="reward-pop rounded-2xl py-2 px-3 text-[15px] text-white font-display text-center bg-gradient-to-b from-[#c29cff] to-[#8152ff] shadow-[0_4px_0_#4c24b8]">{props.rewardLine}</div>
            )}
            {props.boosterReward && (
              <div className="reward-pop rounded-2xl py-2 px-3 text-[13px] font-bold text-white text-center bg-gradient-to-b from-[#ff9ed8] to-[#f23d9b] shadow-[0_4px_0_#a81965]" style={{ animationDelay: '0.35s' }}>
                <span className="font-display text-[15px]">🎁 BOOSTER REWARD!</span> {props.boosterReward}
              </div>
            )}
            {outcome?.unlocked.map((id, i) => (
              <div key={id} className="reward-pop rounded-2xl py-2 px-3 text-[13px] font-bold text-[#6e3b00] text-center bg-gradient-to-b from-[#fff071] to-[#ffbe0b] shadow-[0_4px_0_#c27a00]" style={{ animationDelay: `${0.5 + i * 0.15}s` }}>
                <span className="font-display text-[15px]">UNLOCKED!</span> {cosmeticName(id)} <span className="opacity-75">(equip in the Locker)</span>
              </div>
            ))}
            {outcome?.achieved.map((id, i) => (
              <div key={id} className="reward-pop rounded-2xl py-2 px-3 text-[13px] font-bold text-white text-center bg-gradient-to-b from-[#7fd6ff] to-[#2f8fe0] shadow-[0_4px_0_#1a5ea3]" style={{ animationDelay: `${0.6 + (outcome.unlocked.length + i) * 0.15}s` }}>
                <span className="font-display text-[15px]">🏆 ACHIEVEMENT</span> {achievementTitle(id)}
              </div>
            ))}
          </div>
        )}

        <table className="w-full text-xs mb-3 well rounded-2xl overflow-hidden">
          <thead>
            <tr className="font-display text-[13px]">
              <th className="text-left p-2 font-normal"><span className="sr-only">Score</span></th>
              <th className="p-2 font-normal text-[#ff8a9a]">{playerName(1)}</th>
              <th className="p-2 font-normal text-[#7cc8ff]">{playerName(2)}</th>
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
                <td className="text-left p-1.5 pl-3 text-slate-200">{label}</td>
                <td className="p-1.5 text-center">{state.breakdown[1][k]}</td>
                <td className="p-1.5 text-center">{state.breakdown[2][k]}</td>
              </tr>
            ))}
            <tr className="border-t border-white/15 font-display text-xl">
              <td className="text-left p-2 pl-3 font-normal">Total</td>
              <td className="p-2 text-center text-white txt-pop">{state.scores[1]}</td>
              <td className="p-2 text-center text-white txt-pop">{state.scores[2]}</td>
            </tr>
          </tbody>
        </table>

        {steps.length > 1 && <LeadChart steps={steps} name={playerName} turning={turning?.step.index ?? null} />}

        <ul className="text-left text-[12.5px] text-slate-100 space-y-1.5 mb-1">
          {turning && (
            <li><span className="font-display text-[13px] text-[#ffd23f] mr-1">Turning point</span>
              Move {turning.step.index + 1}: {playerName(turning.step.player)} {describe(turning.step)} (+{turning.step.gain}).</li>
          )}
          {biggest && biggest.gain > 0 && (
            <li><span className="font-display text-[13px] text-[#a6f07a] mr-1">Biggest move</span>
              {playerName(biggest.player)} scored +{biggest.gain} on move {biggest.index + 1}.</li>
          )}
          {localPlayer !== null && misses === 'loading' && (
            <li className="text-slate-300">Reviewing your moves…</li>
          )}
          {localPlayer !== null && missInfo && (
            missInfo.total === 0 ? (
              <li><span className="font-display text-[13px] text-[#8fd2ff] mr-1">Review</span>You took the best-scoring move every turn.</li>
            ) : (
              <li><span className="font-display text-[13px] text-[#8fd2ff] mr-1">Review</span>
                You left <b>{missInfo.total}</b> points on the table. Biggest: move {missInfo.worst.index + 1}, you scored +{missInfo.worst.actual} where +{missInfo.worst.best} was possible.</li>
            )
          )}
        </ul>

        </div>
        <p className="relative z-10 text-[11px] text-white/80 font-extrabold mt-3 mb-4 min-h-[1em]">{props.record}</p>
        <div className="relative z-10 flex flex-col gap-3.5">
          {props.share && (
            <button onClick={share} className="btn3d btn-orange px-8 py-3 rounded-2xl font-display text-xl">
              {copied ? 'COPIED!' : 'SHARE RESULT'}
            </button>
          )}
          {props.onWeekly && (
            <button onClick={props.onWeekly} className="btn3d btn-purple px-8 py-2.5 rounded-2xl font-display text-lg">THIS WEEK'S BOARD</button>
          )}
          {props.primary && (
            <button onClick={props.primary.onClick} disabled={props.primary.disabled}
              className="btn3d btn-green shine px-8 py-3.5 rounded-2xl font-display text-2xl">
              {props.primary.label}
            </button>
          )}
          {props.secondary && (
            <button onClick={props.secondary.onClick} className="btn3d btn-blue px-8 py-2.5 rounded-2xl font-display text-lg">
              {props.secondary.label}
            </button>
          )}
          <div className="grid grid-cols-2 gap-3">
            <button onClick={props.onPeek} className="btn3d btn-white py-2.5 rounded-2xl font-display text-[17px]">See board</button>
            <button onClick={props.onMenu} className="btn3d btn-indigo py-2.5 rounded-2xl font-display text-[17px]">Main menu</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Summary;
