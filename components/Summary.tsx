import React, { useMemo, useState } from 'react';
import { GameState, Player } from '../types';
import { PLAYER_COLORS } from '../constants';
import { replay, turningPoint, Miss, ReplayStep } from '../utils/review';
import { RecordOutcome } from '../utils/storage';
import { cosmeticName } from '../utils/cosmetics';
import { currentStreak } from '../utils/daily';
import { Flame } from './Landing';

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
    <figure className="glass-card rounded-xl p-2 mb-3">
      <figcaption className="flex flex-wrap justify-between gap-x-2 text-[9px] uppercase tracking-widest text-slate-500 mb-1">
        <span>Lead over the game</span>
        <span className="normal-case tracking-normal text-slate-400" aria-live="polite">{readout}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto touch-none" role="img"
        aria-label={`Lead chart. Final lead: ${leads[leads.length - 1] === 0 ? 'level' : `${name(leads[leads.length - 1] > 0 ? 1 : 2)} by ${Math.abs(leads[leads.length - 1])}`}`}
        onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
        <defs>
          <clipPath id="lead-top"><rect x="0" y="0" width={W} height={H / 2} /></clipPath>
          <clipPath id="lead-bottom"><rect x="0" y={H / 2} width={W} height={H / 2} /></clipPath>
        </defs>
        <text x={PAD} y={11} fontSize={8} fill="#94a3b8">{name(1)} ahead</text>
        <text x={PAD} y={H - 4} fontSize={8} fill="#94a3b8">{name(2)} ahead</text>
        <line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke="rgba(148,163,184,0.3)" strokeWidth={1} />
        <path d={area} fill={PLAYER_COLORS[1].primary} fillOpacity={0.18} clipPath="url(#lead-top)" />
        <path d={area} fill={PLAYER_COLORS[2].primary} fillOpacity={0.18} clipPath="url(#lead-bottom)" />
        <path d={line} fill="none" stroke={PLAYER_COLORS[1].primary} strokeWidth={2} strokeLinejoin="round" clipPath="url(#lead-top)" />
        <path d={line} fill="none" stroke={PLAYER_COLORS[2].primary} strokeWidth={2} strokeLinejoin="round" clipPath="url(#lead-bottom)" />
        {turning !== null && (
          <g>
            <line x1={x(turning + 1)} x2={x(turning + 1)} y1={PAD} y2={H - PAD} stroke="#fbbf24" strokeWidth={1} strokeDasharray="2 2" />
            <circle cx={x(turning + 1)} cy={y(leads[turning + 1])} r={4} fill="#fbbf24" stroke="#020617" strokeWidth={2} />
          </g>
        )}
        {h !== null && (
          <g pointerEvents="none">
            <line x1={x(h)} x2={x(h)} y1={0} y2={H} stroke="rgba(255,255,255,0.35)" strokeWidth={1} />
            <circle cx={x(h)} cy={y(leads[h])} r={4} fill="white" stroke="#020617" strokeWidth={2} />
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
  color: ['#ef4444', '#3b82f6', '#fbbf24', '#34d399', '#f472b6', '#ffffff'][i % 6],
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
    const text = props.share();
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      // cancelled
    }
  };

  const streak = outcome && props.dailyKey ? currentStreak(outcome.progress.dailyWins, props.dailyKey) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto p-4 bg-slate-950/85 backdrop-blur-md fade-in">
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
      <div className="text-center p-2 sm:p-6 pop-in w-full max-w-sm my-auto">
        <p className="text-[10px] font-orbitron uppercase tracking-[0.4em] text-slate-500 mb-2">{props.subtitle}</p>
        <h2 className="text-4xl md:text-5xl font-orbitron font-bold mb-4 uppercase"
          style={{ color: props.titleColor, textShadow: `0 0 30px ${props.titleGlow}` }}>
          {props.title}
        </h2>

        {/* Rewards first: the reason to keep playing */}
        {(outcome?.dailyFirstWin || props.rewardLine || (outcome && outcome.unlocked.length > 0)) && (
          <div className="space-y-2 mb-3">
            {outcome?.dailyFirstWin && (
              <div className="reward-pop flex items-center justify-center gap-2 rounded-xl border border-orange-400/50 bg-orange-500/10 py-2 font-orbitron text-sm text-orange-200">
                <Flame lit className="w-5 h-5" /> {streak}-DAY STREAK
              </div>
            )}
            {props.rewardLine && (
              <div className="reward-pop rounded-xl border border-violet-400/50 bg-violet-500/10 py-2 px-3 text-xs text-violet-100 font-orbitron">{props.rewardLine}</div>
            )}
            {outcome?.unlocked.map((id, i) => (
              <div key={id} className="reward-pop rounded-xl border border-amber-300/60 bg-amber-400/10 py-2 px-3 text-xs text-amber-100" style={{ animationDelay: `${0.5 + i * 0.15}s` }}>
                <span className="font-orbitron text-amber-300">UNLOCKED</span> · {cosmeticName(id)} <span className="text-slate-400">(equip in the Locker)</span>
              </div>
            ))}
          </div>
        )}

        <table className="w-full text-xs mb-3 glass-card rounded-xl overflow-hidden">
          <thead>
            <tr className="text-[9px] uppercase tracking-widest text-slate-500">
              <th className="text-left p-2 font-normal"><span className="sr-only">Score</span></th>
              <th className="p-2 font-normal text-red-400">{playerName(1)}</th>
              <th className="p-2 font-normal text-blue-400">{playerName(2)}</th>
            </tr>
          </thead>
          <tbody className="text-slate-300">
            {([
              ['Squares placed', 'placed'],
              ['Core bonus', 'core'],
              ['Enclosures', 'surround'],
              ['All placed', 'allPlaced'],
            ] as const).map(([label, k]) => (
              <tr key={k} className="border-t border-white/5">
                <td className="text-left p-1.5 pl-2 text-slate-400">{label}</td>
                <td className="p-1.5 font-mono">{state.breakdown[1][k]}</td>
                <td className="p-1.5 font-mono">{state.breakdown[2][k]}</td>
              </tr>
            ))}
            <tr className="border-t border-white/15 font-orbitron font-bold">
              <td className="text-left p-2">Total</td>
              <td className="p-2 text-red-400">{state.scores[1]}</td>
              <td className="p-2 text-blue-400">{state.scores[2]}</td>
            </tr>
          </tbody>
        </table>

        {steps.length > 1 && <LeadChart steps={steps} name={playerName} turning={turning?.step.index ?? null} />}

        <ul className="text-left text-[12px] text-slate-300 space-y-1.5 mb-3">
          {turning && (
            <li><span className="text-amber-300 font-orbitron text-[10px] uppercase tracking-wider mr-1">Turning point</span>
              Move {turning.step.index + 1}: {playerName(turning.step.player)} {describe(turning.step)} (+{turning.step.gain}).</li>
          )}
          {biggest && biggest.gain > 0 && (
            <li><span className="text-emerald-300 font-orbitron text-[10px] uppercase tracking-wider mr-1">Biggest move</span>
              {playerName(biggest.player)} scored +{biggest.gain} on move {biggest.index + 1}.</li>
          )}
          {localPlayer !== null && misses === 'loading' && (
            <li className="text-slate-500">Reviewing your moves…</li>
          )}
          {localPlayer !== null && missInfo && (
            missInfo.total === 0 ? (
              <li><span className="text-sky-300 font-orbitron text-[10px] uppercase tracking-wider mr-1">Review</span>You took the best-scoring move every turn.</li>
            ) : (
              <li><span className="text-sky-300 font-orbitron text-[10px] uppercase tracking-wider mr-1">Review</span>
                You left <b>{missInfo.total}</b> points on the table. Biggest: move {missInfo.worst.index + 1}, you scored +{missInfo.worst.actual} where +{missInfo.worst.best} was possible.</li>
            )
          )}
        </ul>

        <p className="text-[10px] text-slate-400 font-mono mb-4 min-h-[1em]">{props.record}</p>
        <div className="flex flex-col gap-2.5">
          {props.share && (
            <button onClick={share} className="px-8 py-3 rounded-xl border border-orange-400/60 bg-orange-500/15 text-orange-200 font-orbitron font-bold text-sm">
              {copied ? 'COPIED!' : 'SHARE RESULT'}
            </button>
          )}
          {props.primary && (
            <button onClick={props.primary.onClick} disabled={props.primary.disabled}
              className="start-btn px-8 py-3 bg-white text-slate-950 font-orbitron font-bold rounded-xl transition-all disabled:opacity-50">
              {props.primary.label}
            </button>
          )}
          {props.secondary && (
            <button onClick={props.secondary.onClick} className="px-8 py-2.5 rounded-xl border border-white/20 text-slate-200 font-orbitron text-xs">
              {props.secondary.label}
            </button>
          )}
          <div className="flex justify-center gap-6">
            <button onClick={props.onPeek} className="text-slate-400 hover:text-white text-xs uppercase font-bold tracking-widest py-1">See board</button>
            <button onClick={props.onMenu} className="text-slate-400 hover:text-white text-xs uppercase font-bold tracking-widest py-1">Main Menu</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Summary;
