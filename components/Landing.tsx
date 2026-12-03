import React from 'react';
import { PIECES_TEMPLATE } from '../constants';
import { Mode, Prefs, Progress, SavedGame, Stats } from '../utils/storage';
import { DailyChallenge, currentStreak } from '../utils/daily';
import { PUZZLES } from '../utils/puzzles';
import { ACHIEVEMENTS, isAchieved } from '../utils/achievements';
import { LADDER } from '../utils/ladder';
import { CODE_LENGTH, normalizeCode } from '../utils/online';
import { PieceGlyph } from './PieceTray';
import { publicUrl, shareOrCopy } from '../utils/native';

const MODES: { id: Mode; label: string; blurb: string }[] = [
  { id: 'PvP', label: 'Local 1v1', blurb: 'Pass and play' },
  { id: 'Easy', label: 'Easy', blurb: 'Casual, loose play' },
  { id: 'Medium', label: 'Medium', blurb: 'Greedy and central' },
  { id: 'Hard', label: 'Hard', blurb: 'Blocks and looks ahead' },
  { id: 'Online', label: 'Online', blurb: 'Play a friend with a room code' },
];

const TIME_OPTIONS = [
  { label: '3m', val: 180 },
  { label: '6m', val: 360 },
  { label: '10m', val: 600 },
  { label: 'Off', val: null },
];

export const modeLabel = (mode: Mode) =>
  mode === 'PvP' ? 'Local 1v1' : mode === 'Online' ? 'Online' : mode === 'Ladder' ? 'Ladder' : mode === 'Daily' ? 'Daily challenge' : `${mode} AI`;

export const Flame: React.FC<{ lit: boolean; className?: string }> = ({ lit, className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 20 20" className={`${className} ${lit ? 'flame' : ''}`} aria-hidden>
    <path d="M10 1.5c.6 2.6 2.4 3.9 3.8 5.6 1.3 1.6 2.2 3.3 2.2 5.4A6 6 0 014 12.5c0-2 .9-3.6 2.1-4.8.3 1.3 1 2.3 2 2.8C8 7.6 8.5 4.3 10 1.5z"
      fill={lit ? '#ff7416' : 'rgba(255,255,255,0.35)'} />
    <path d="M10 9.5c.4 1.4 1.6 2 2 3.4A2.6 2.6 0 0110 16a2.6 2.6 0 01-2.6-2.6c0-1.3.9-2.2 1.6-2.8.1.6.4 1 .9 1.2-.2-1 .1-1.9.1-2.3z"
      fill={lit ? '#fff071' : 'rgba(255,255,255,0.5)'} />
  </svg>
);

export interface OnlineLobby {
  status: 'idle' | 'hosting' | 'joining' | 'playing' | 'closed';
  code?: string;
  error?: string;
  joinCode: string;
  setJoinCode: (code: string) => void;
  onHost: () => void;
  onJoin: () => void;
  onCancel: () => void;
}

export type HomeTab = 'locker' | 'puzzles' | 'home' | 'daily' | 'awards';

interface LandingProps {
  prefs: Prefs;
  onPrefs: (patch: Partial<Prefs>) => void;
  stats: Stats;
  saved: SavedGame | null;
  online: OnlineLobby;
  onStart: () => void;
  onResume: () => void;
  onTutorial: () => void;
  onRules: () => void;
  onSettings: () => void;
  progress: Progress;
  daily: DailyChallenge;
  onDaily: () => void;
  onLadderPlay: (rung: number) => void;
  tab: HomeTab;
  onTab: (tab: HomeTab) => void;
  // The other tabs' pages, built by the app (they need its state)
  pages: Record<Exclude<HomeTab, 'home'>, React.ReactNode>;
}

const sectionLabel = 'font-display text-[15px] text-white txt-soft';

// Decorative logo made of the game's own pieces
const LogoMark: React.FC = () => {
  const pieces = [PIECES_TEMPLATE[13], PIECES_TEMPLATE[16], PIECES_TEMPLATE[9]];
  return (
    <div className="flex items-end justify-center gap-2 mb-2 float-slow shorter:hidden [&_svg]:w-12 [&_svg]:h-12 sm:[&_svg]:w-16 sm:[&_svg]:h-16 drop-shadow-[0_6px_0_rgba(27,18,80,0.35)]" aria-hidden>
      <div className="rotate-[-14deg] translate-y-1"><PieceGlyph piece={pieces[0]} player={1} size={64} /></div>
      <div className="-translate-y-3"><PieceGlyph piece={pieces[1]} player={2} size={64} /></div>
      <div className="rotate-[12deg] translate-y-1"><PieceGlyph piece={pieces[2]} player={1} size={64} /></div>
    </div>
  );
};

// The title: chunky gold letters with a dark outline and a dropped shadow. Plain HTML text in three
// stacked layers (shadow, outline, gold fill), which renders the same in every browser.
const Wordmark: React.FC = () => (
  <h1 className="wordmark" aria-label="Polybound">
    <span className="wm-shadow" aria-hidden>POLYBOUND</span>
    <span className="wm-outline" aria-hidden>POLYBOUND</span>
    <span className="wm-fill" aria-hidden>POLYBOUND</span>
  </h1>
);

export function recordText(mode: Mode, stats: Stats): string | null {
  const r = stats[mode];
  if (r.wins + r.losses + r.draws === 0) return null;
  if (mode === 'PvP') return `Crimson ${r.wins} · Cobalt ${r.losses} · Draws ${r.draws}`;
  return `Your record: ${r.wins}W · ${r.losses}L · ${r.draws}D`;
}

const I = {
  play: <path d="M7 4.5v11a1 1 0 001.5.86l9-5.5a1 1 0 000-1.72l-9-5.5A1 1 0 007 4.5z" />,
  calendar: <path fillRule="evenodd" d="M6 2a1 1 0 011 1v1h6V3a1 1 0 112 0v1h1a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2h1V3a1 1 0 011-1zM4 8v8h12V8H4z" clipRule="evenodd" />,
  trophy: <path fillRule="evenodd" d="M5 2h10v1h2.5a.5.5 0 01.5.5V6a4 4 0 01-3.6 4A5 5 0 0111 12.9V15h2.5a1 1 0 011 1v2h-9v-2a1 1 0 011-1H9v-2.1A5 5 0 015.6 10 4 4 0 012 6V3.5a.5.5 0 01.5-.5H5V2zm0 3H4v1a2 2 0 001.2 1.8A5 5 0 015 7V5zm10 0v2c0 .3 0 .5-.2.8A2 2 0 0016 6V5h-1z" clipRule="evenodd" />,
  medal: <path d="M6 2h3l1 3 1-3h3l-2.4 5.2A5 5 0 1110 7c-.4 0-.9 0-1.3.2L6 2zm4 7a3 3 0 100 6 3 3 0 000-6z" />,
  puzzle: <path d="M8 2.5a2 2 0 013.9.6V4H15a1 1 0 011 1v3.1h-.9a2 2 0 100 3.8h.9V15a1 1 0 01-1 1h-3.1v-.9a2 2 0 10-3.8 0v.9H5a1 1 0 01-1-1v-3.1h.9a2 2 0 100-3.8H4V5a1 1 0 011-1h3.1v-.9c0-.2 0-.4-.1-.6z" />,
  book: <path d="M3 4.5A1.5 1.5 0 014.5 3H9v13H4.5A1.5 1.5 0 013 14.5v-10zM11 3h4.5A1.5 1.5 0 0117 4.5v10a1.5 1.5 0 01-1.5 1.5H11V3z" />,
  brush: <path fillRule="evenodd" d="M15.8 2.3a1 1 0 011.4 1.4l-6.6 8.1-1.7-1.7 6.9-7.8zM7.6 11.2l1.4 1.4c.4.4.4 1 0 1.4-1.2 1.6-2.6 3-5.5 3 .8-1 .8-2 1-3 .2-1.5 1.6-2.8 3.1-2.8z" clipRule="evenodd" />,
  school: <path d="M10 2l9 4.5-9 4.5-9-4.5L10 2zm-5.5 7.3L10 12l5.5-2.7V13c0 1.7-2.5 3-5.5 3s-5.5-1.3-5.5-3V9.3z" />,
};

const Ico: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={className} aria-hidden>{children}</svg>
);

// White-glass square that holds a tile's icon
const Badge: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="w-12 h-12 short:w-10 short:h-10 shrink-0 rounded-2xl flex items-center justify-center bg-white/25 shadow-[inset_0_2px_0_rgba(255,255,255,0.45),inset_0_-3px_0_rgba(0,0,0,0.12)] text-white">
    {children}
  </span>
);

const tile = 'btn3d w-full rounded-[22px] px-3 py-3 short:py-2 flex items-center gap-3 text-left';

const OnlinePanel: React.FC<{ lobby: OnlineLobby }> = ({ lobby }) => {
  const inviteLink = lobby.code ? `${publicUrl()}?join=${lobby.code}` : '';
  const [copied, setCopied] = React.useState(false);
  const copy = async () => {
    const result = await shareOrCopy({ title: 'Polybound', text: `Join my Polybound game: ${lobby.code}`, url: inviteLink });
    if (result === 'copied') {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  if (lobby.status === 'hosting') {
    return (
      <div className="text-center space-y-3" aria-live="polite">
        {lobby.code ? (
          <>
            <div className={sectionLabel}>Room code</div>
            <div className="panel-light rounded-2xl py-2 font-display text-4xl tracking-[0.3em] select-all">{lobby.code}</div>
            <button onClick={copy} className="btn3d btn-blue w-full py-3 rounded-2xl font-display text-lg">
              {copied ? 'Link copied!' : 'Share invite link'}
            </button>
            <p className="text-xs text-slate-200 flex items-center justify-center gap-2">
              <span className="thinking-dot" /> Waiting for your friend to join…
            </p>
          </>
        ) : (
          <p className="text-xs text-slate-200">Creating a room…</p>
        )}
        <button onClick={lobby.onCancel} className="font-display text-sm text-slate-200 hover:text-white py-1">Cancel</button>
      </div>
    );
  }

  if (lobby.status === 'joining') {
    return (
      <div className="text-center space-y-3" aria-live="polite">
        <p className="text-xs text-slate-200 flex items-center justify-center gap-2">
          <span className="thinking-dot" /> Connecting to {lobby.joinCode}…
        </p>
        <button onClick={lobby.onCancel} className="font-display text-sm text-slate-200 hover:text-white py-1">Cancel</button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <button onClick={lobby.onHost} className="btn3d btn-green shine w-full py-3 sm:py-4 font-display text-2xl rounded-2xl">
        CREATE GAME
      </button>
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); lobby.onJoin(); }}>
        <label htmlFor="join-code" className="sr-only">Room code</label>
        <input id="join-code" value={lobby.joinCode} onChange={e => lobby.setJoinCode(normalizeCode(e.target.value))}
          placeholder="Room code" autoComplete="off" spellCheck={false} maxLength={CODE_LENGTH}
          className="flex-1 min-w-0 px-4 py-3 rounded-2xl bg-white text-[#3b2fae] font-display text-lg tracking-[0.3em] uppercase shadow-[inset_0_3px_0_rgba(59,47,174,0.18)] placeholder:tracking-normal placeholder:text-[#a59ee8]" />
        <button type="submit" disabled={lobby.joinCode.length !== CODE_LENGTH}
          className="btn3d btn-blue px-5 rounded-2xl font-display text-lg">
          JOIN
        </button>
      </form>
      {lobby.error && <p role="alert" className="text-xs font-extrabold text-[#ffb3bd]">{lobby.error}</p>}
      <p className="text-[11px] text-slate-300">Moves go directly between your browsers. The time limit above is set by whoever creates the game.</p>
    </div>
  );
};

const Gear = (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path fillRule="evenodd" d="M11.08 2.25c-.92 0-1.7.66-1.85 1.57l-.18 1.07c-.02.12-.12.26-.32.36a7.6 7.6 0 00-.98.57c-.18.12-.35.13-.47.09l-1.02-.38a1.88 1.88 0 00-2.28.82l-.92 1.59a1.88 1.88 0 00.43 2.39l.84.69c.1.08.17.24.15.45a7.6 7.6 0 000 1.13c.02.21-.06.37-.15.45l-.84.69a1.88 1.88 0 00-.43 2.39l.92 1.59c.46.79 1.42 1.14 2.28.82l1.02-.38c.12-.04.29-.03.47.09.31.21.64.4.98.57.2.1.3.24.32.36l.18 1.07c.15.9.93 1.57 1.85 1.57h1.84c.92 0 1.7-.66 1.85-1.57l.18-1.07c.02-.12.12-.26.32-.36.34-.17.67-.36.98-.57.18-.12.35-.13.47-.09l1.02.38c.86.32 1.82-.03 2.28-.82l.92-1.59a1.88 1.88 0 00-.43-2.39l-.84-.69c-.1-.08-.17-.24-.15-.45a7.6 7.6 0 000-1.13c-.02-.21.06-.37.15-.45l.84-.69c.71-.58.9-1.6.43-2.39l-.92-1.59a1.88 1.88 0 00-2.28-.82l-1.02.38c-.12.04-.29.03-.47-.09a7.6 7.6 0 00-.98-.57c-.2-.1-.3-.24-.32-.36l-.18-1.07a1.88 1.88 0 00-1.85-1.57h-1.84zM12 15.75a3.75 3.75 0 100-7.5 3.75 3.75 0 000 7.5z" clipRule="evenodd" />
  </svg>
);

const Back = (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
    <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
  </svg>
);

const choice = (on: boolean) => `btn3d rounded-2xl text-left ${on ? 'btn-yellow' : 'btn-indigo'}`;

// Step two of "New game": pick the opponent and the clock, then start (or open an online room)
const Setup: React.FC<{
  prefs: Prefs;
  onPrefs: (patch: Partial<Prefs>) => void;
  stats: Stats;
  online: OnlineLobby;
  onStart: () => void;
  onBack: () => void;
}> = ({ prefs, onPrefs, stats, online, onStart, onBack }) => {
  const lobbyBusy = prefs.mode === 'Online' && (online.status === 'hosting' || online.status === 'joining');
  const record = recordText(prefs.mode, stats);
  return (
    <div className="w-full max-w-xl my-auto rise-in">
      <div className="flex items-center gap-3 mb-4 sm:mb-5">
        <button onClick={onBack} disabled={lobbyBusy} className="btn3d btn-indigo btn-icon" aria-label="Back to the menu">{Back}</button>
        <h1 className="font-display text-4xl text-white txt-pop">New Game</h1>
      </div>
      <div className="panel p-4 sm:p-6 rounded-[28px] space-y-4 sm:space-y-6 text-left">
        <fieldset className="space-y-2" disabled={lobbyBusy}>
          <legend className={`${sectionLabel} mb-2`}>Opponent</legend>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {MODES.map(m => (
              <button key={m.id} aria-pressed={prefs.mode === m.id} onClick={() => onPrefs({ mode: m.id })}
                className={`py-2.5 px-3 sm:py-3 sm:px-4 ${choice(prefs.mode === m.id)} ${m.id === 'Online' ? 'col-span-2' : ''}`}>
                <div className="font-display text-[17px] leading-tight">{m.label}</div>
                <div className={`text-[11px] font-bold mt-0.5 ${prefs.mode === m.id ? 'text-[#8a4b00]' : 'text-white/70'}`} style={{ textShadow: 'none' }}>{m.blurb}</div>
              </button>
            ))}
          </div>
          <p className="text-[12px] text-slate-200 font-extrabold min-h-[1.2em] pt-1">{record}</p>
        </fieldset>

        <fieldset className="space-y-2" disabled={lobbyBusy}>
          <legend className={`${sectionLabel} mb-2`}>Time limit (per player)</legend>
          <div className="grid grid-cols-4 gap-2.5">
            {TIME_OPTIONS.map(t => (
              <button key={t.label} aria-pressed={prefs.timeLimit === t.val} onClick={() => onPrefs({ timeLimit: t.val })}
                className={`py-2.5 sm:py-3 font-display text-lg ${choice(prefs.timeLimit === t.val)} !text-center`}>
                {t.label}
              </button>
            ))}
          </div>
        </fieldset>

        <p className="text-[12px] text-slate-200 text-center">A coin flip decides who moves first.</p>

        {prefs.mode === 'Online'
          ? <OnlinePanel lobby={online} />
          : <button onClick={onStart} className="btn3d btn-green shine w-full py-3 sm:py-4 font-display text-3xl rounded-[22px]">PLAY!</button>}
      </div>
    </div>
  );
};

// ---- Home tab: the ladder as a winding path ----

// Where each ladder stop sits, in percent of the path area: rung 1 at the bottom, the last at the top
const stopAt = (i: number, n: number) => ({ x: 50 + 27 * Math.sin(i * 1.3 + 0.4), y: 100 - ((i + 0.5) / n) * 100 });

// A smooth line through the stops (Catmull-Rom turned into cubic curves)
function roadPath(points: { x: number; y: number }[]): string {
  if (!points.length) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i], p1 = points[i], p2 = points[i + 1], p3 = points[i + 2] ?? p2;
    d += ` C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6}, ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6}, ${p2.x} ${p2.y}`;
  }
  return d;
}

const Lock = <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />;

const LadderPath: React.FC<{ beaten: number; onPlay: (rung: number) => void }> = ({ beaten, onPlay }) => {
  const n = LADDER.length;
  const points = LADDER.map((_, i) => stopAt(i, n));
  const done = points.slice(0, Math.min(beaten, n - 1) + 1);
  return (
    <div className="relative w-full flex-1 min-h-[300px] my-2" role="list" aria-label="The ladder">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden>
        <path d={roadPath(points)} fill="none" stroke="#1b1250" strokeOpacity={0.35} strokeWidth={30} strokeLinecap="round" vectorEffect="non-scaling-stroke" transform="translate(0 1.2)" />
        <path d={roadPath(points)} fill="none" stroke="#c9c3ff" strokeWidth={24} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {done.length > 1 && (
          <path d={roadPath(done)} fill="none" stroke="#ffd23f" strokeWidth={24} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        )}
        <path d={roadPath(points)} fill="none" stroke="white" strokeOpacity={0.85} strokeWidth={3} strokeDasharray="2 10" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {LADDER.map((r, i) => {
        const { x, y } = points[i];
        const isDone = i < beaten, isNext = i === beaten, locked = i > beaten;
        const size = isNext ? 66 : 52;
        const left = x < 50;
        return (
          <div key={r.name} role="listitem" className="absolute" style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%, -50%)' }}>
            {i === n - 1 && <span className="absolute left-1/2 -translate-x-1/2 -top-7 text-2xl" aria-hidden>👑</span>}
            <button disabled={locked} onClick={() => onPlay(i)}
              aria-label={locked ? `${r.name}, locked. Beat ${LADDER[i - 1].name} to unlock` : `${isDone ? 'Replay' : 'Play'} ${r.name}, ${r.title}`}
              className={`relative rounded-full flex items-center justify-center font-display text-white transition-transform active:scale-95 ${isNext ? 'text-3xl' : 'text-xl'}`}
              style={{
                width: size, height: size,
                background: locked ? 'linear-gradient(180deg,#8d88b8,#5d578f)' : isDone ? 'linear-gradient(180deg,#fff071,#ffbe0b)' : `linear-gradient(180deg, color-mix(in srgb, ${r.color} 55%, white), ${r.color})`,
                boxShadow: `0 5px 0 ${locked ? '#3c3670' : isDone ? '#c27a00' : `color-mix(in srgb, ${r.color} 60%, black)`}, inset 0 3px 0 rgba(255,255,255,0.5), 0 0 0 4px white`,
                textShadow: '0 2px 0 rgba(0,0,0,0.25)',
                color: isDone ? '#8a4b00' : 'white',
              }}>
              {isNext && <span className="ladder-ping absolute inset-[-8px] rounded-full border-4 border-white/70" aria-hidden />}
              {locked ? <Ico className="w-5 h-5 opacity-80">{Lock}</Ico> : isDone ? '✓' : i + 1}
            </button>
            <span className={`absolute top-1/2 -translate-y-1/2 whitespace-nowrap ${left ? 'left-full ml-3' : 'right-full mr-3'} ${isNext ? '' : 'opacity-85'}`}>
              <span className={`block font-display leading-tight txt-soft ${isNext ? 'text-[17px] text-white' : 'text-[13px] text-white/90'}`}>{r.name}</span>
              {isNext && <span className="block text-[11px] font-extrabold text-[#fff071]" style={{ textShadow: '0 1px 0 rgba(0,0,0,0.3)' }}>{r.title}</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
};

// ---- Daily tab ----

const DailyCard: React.FC<{ daily: DailyChallenge; progress: Progress; onPlay: () => void }> = ({ daily, progress, onPlay }) => {
  const streak = currentStreak(progress.dailyWins, daily.key);
  const today = progress.dailyTries[daily.key];
  const won = !!today?.won;
  return (
    <section className="w-full max-w-lg mx-auto rounded-[28px] p-4 text-white text-left bg-gradient-to-b from-[#ffc062] to-[#ff7416] shadow-[0_6px_0_#b5430a,inset_0_3px_0_rgba(255,255,255,0.45)] rise-in">
      <div className="flex items-center gap-3">
        <span className="relative w-14 h-14 shrink-0 rounded-2xl flex items-center justify-center bg-white/25 shadow-[inset_0_2px_0_rgba(255,255,255,0.45)]">
          <Ico className="w-9 h-9">{I.calendar}</Ico>
          <span className="absolute top-[22px] font-display text-[12px] leading-none text-[#b5430a]">{daily.number}</span>
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-display text-2xl leading-tight txt-soft">Daily Mini #{daily.number}</span>
          <span className="block text-[12px] font-bold text-white/95">{daily.size}×{daily.size} board · {daily.pieces.length} pieces · vs {daily.rival.name}</span>
        </span>
        <span className="flex items-center gap-1 pl-1.5 pr-2.5 py-1 rounded-full bg-[#1b1250]/30 font-display text-xl" aria-label={`${streak}-day streak`}>
          <Flame lit={streak > 0} className="w-6 h-6" />{streak}
        </span>
      </div>
      <p className="text-[12px] font-bold text-white/90 mt-3">Same board for everyone today. Win to keep your streak going{today ? ` · ${today.tries} ${today.tries === 1 ? 'try' : 'tries'}, best ${today.best}` : ''}.</p>
      <button onClick={onPlay} className={`btn3d ${won ? 'btn-white' : 'btn-green shine'} w-full mt-3 py-3 rounded-2xl font-display text-2xl`}>
        {won ? 'WON TODAY ✓ PLAY AGAIN' : today ? 'TRY AGAIN' : 'PLAY TODAY'}
      </button>
    </section>
  );
};

// ---- Bottom tab bar ----

const TABS: { id: HomeTab; label: string; icon: React.ReactNode; colors: [string, string, string] }[] = [
  { id: 'locker', label: 'Locker', icon: I.brush, colors: ['#ff9ad5', '#ff4fa3', '#b51d6c'] },
  { id: 'puzzles', label: 'Puzzles', icon: I.puzzle, colors: ['#8fd8ff', '#2f9ff0', '#1a5ea3'] },
  { id: 'home', label: 'Play', icon: I.play, colors: ['#a6f07a', '#36b04f', '#1c6e30'] },
  { id: 'daily', label: 'Daily', icon: I.calendar, colors: ['#ffc062', '#ff7416', '#b5430a'] },
  { id: 'awards', label: 'Awards', icon: I.medal, colors: ['#fff071', '#ffbe0b', '#c27a00'] },
];

const TabBar: React.FC<{ tab: HomeTab; onTab: (t: HomeTab) => void; badges: Partial<Record<HomeTab, string | null>> }> = ({ tab, onTab, badges }) => (
  <nav className="tab-bar fixed left-0 right-0 bottom-0 z-40 flex justify-center pointer-events-none" aria-label="Menu">
    <div className="pointer-events-auto w-full max-w-md flex items-end justify-around px-2 pt-2 rounded-t-[26px] bg-gradient-to-b from-[#4a3cc9] to-[#2e2296] shadow-[0_-4px_0_rgba(255,255,255,0.18),0_-10px_30px_rgba(20,8,80,0.35)]">
      {TABS.map(t => {
        const on = tab === t.id;
        const big = t.id === 'home';
        const size = on ? (big ? 62 : 54) : big ? 52 : 44;
        return (
          <button key={t.id} onClick={() => onTab(t.id)} aria-current={on ? 'page' : undefined}
            className="relative flex-1 flex flex-col items-center gap-1 pb-1 min-w-0">
            <span className="relative flex items-center justify-center rounded-2xl text-white transition-all duration-200"
              style={{
                width: size, height: size,
                transform: on ? 'translateY(-14px)' : 'none',
                background: `linear-gradient(180deg, ${t.colors[0]}, ${t.colors[1]})`,
                boxShadow: `0 ${on ? 5 : 3}px 0 ${t.colors[2]}, inset 0 2px 0 rgba(255,255,255,0.5)${on ? ', 0 0 0 3px white' : ''}`,
                opacity: on ? 1 : 0.85,
              }}>
              <Ico className={on ? 'w-7 h-7' : 'w-6 h-6'}>{t.icon}</Ico>
              {badges[t.id] && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ff3d5a] text-white font-display text-[11px] leading-[18px] text-center shadow-[0_2px_0_#a3112a]" aria-hidden>
                  {badges[t.id]}
                </span>
              )}
            </span>
            <span className={`font-display text-[12px] leading-none transition-all ${on ? 'text-white -mt-3' : 'text-white/70'}`}>{t.label}</span>
          </button>
        );
      })}
    </div>
  </nav>
);

const Landing: React.FC<LandingProps> = ({
  prefs, onPrefs, stats, saved, online, onStart, onResume, onTutorial, onRules, onSettings, progress, daily, onDaily, onLadderPlay,
  tab, onTab, pages,
}) => {
  // An invite link, or an online room being set up, opens straight on the setup screen
  const [screen, setScreen] = React.useState<'home' | 'setup'>(
    () => (prefs.mode === 'Online' && (online.joinCode || online.status !== 'idle') ? 'setup' : 'home')
  );
  const streak = currentStreak(progress.dailyWins, daily.key);
  const wonToday = !!progress.dailyTries[daily.key]?.won;
  const ladderDone = progress.ladder >= LADDER.length;
  const rival = LADDER[Math.min(progress.ladder, LADDER.length - 1)];
  const puzzlesLeft = PUZZLES.filter(p => !progress.puzzles.includes(p.id)).length;
  const achievedCount = ACHIEVEMENTS.filter(a => isAchieved(a, progress)).length;
  // One banner at a time: resuming wins over the tutorial nudge
  const nudgeTutorial = !prefs.tutorialDone && !saved;

  if (screen === 'setup') {
    return <Setup prefs={prefs} onPrefs={onPrefs} stats={stats} online={online} onStart={onStart} onBack={() => setScreen('home')} />;
  }

  const topBar = (
    <div className="flex items-center justify-between gap-2 shrink-0 w-full">
      <button onClick={() => onTab('daily')} className="flex items-center gap-1 pl-1.5 pr-3 py-1 rounded-full bg-[#1b1250]/35 font-display text-lg text-white"
        aria-label={`${streak}-day daily streak. Open the daily challenge`}>
        <Flame lit={streak > 0} className="w-6 h-6" />{streak}
      </button>
      <span className="flex items-center gap-1 px-3 py-1 rounded-full bg-[#1b1250]/35 font-display text-[15px] text-white" aria-label={`${achievedCount} of ${ACHIEVEMENTS.length} awards`}>
        <Ico className="w-5 h-5 text-[#ffd23f]">{I.medal}</Ico>{achievedCount}/{ACHIEVEMENTS.length}
      </span>
      <span className="flex-1" />
      <button onClick={onRules} className="btn3d btn-white btn-icon font-display text-xl !text-[#3b2fae]" aria-label="How to play">?</button>
      <button onClick={onSettings} className="btn3d btn-indigo btn-icon" aria-label="Settings">{Gear}</button>
    </div>
  );

  const home = (
    <div className="w-full flex flex-col flex-1 min-h-0">
      <div className="mt-1 mb-1 scale-[0.72] -my-3 origin-center"><Wordmark /></div>
      {saved ? (
        <button onClick={onResume} className="btn3d btn-green w-full rounded-2xl px-3 py-2 flex items-center gap-3 text-left">
          <Ico className="w-6 h-6">{I.play}</Ico>
          <span className="flex-1 min-w-0">
            <span className="block font-display text-lg leading-tight">Resume game</span>
            <span className="block text-[12px] font-bold text-white/90 truncate" style={{ textShadow: 'none' }}>
              {modeLabel(saved.mode)} · move {saved.state.placedHistory.length + 1} · {saved.state.scores[1]}–{saved.state.scores[2]}
            </span>
          </span>
        </button>
      ) : nudgeTutorial && (
        <button onClick={onTutorial} className="btn3d btn-yellow w-full rounded-2xl px-3 py-2 flex items-center gap-3 text-left">
          <Ico className="w-6 h-6 text-[#8a4b00]">{I.school}</Ico>
          <span className="flex-1 min-w-0">
            <span className="block font-display text-lg leading-tight">New here?</span>
            <span className="block text-[12px] font-bold text-[#8a4b00]" style={{ textShadow: 'none' }}>Learn the rules in six quick lessons.</span>
          </span>
        </button>
      )}
      <LadderPath beaten={progress.ladder} onPlay={onLadderPlay} />
      <div className="flex gap-2.5 shrink-0">
        <button onClick={() => (ladderDone ? setScreen('setup') : onLadderPlay(progress.ladder))}
          className="btn3d btn-green shine flex-[2] min-w-0 py-3 rounded-[22px] font-display leading-none flex flex-col items-center justify-center">
          <span className="text-3xl">PLAY</span>
          <span className="text-[13px] text-white/90 mt-0.5 truncate max-w-full px-2">{ladderDone ? 'Quick match' : `vs ${rival.name} · stop ${progress.ladder + 1}`}</span>
        </button>
        <button onClick={() => setScreen('setup')} className="btn3d btn-blue flex-1 min-w-0 py-3 rounded-[22px] font-display leading-tight flex flex-col items-center justify-center">
          <span className="text-lg">Quick</span>
          <span className="text-lg">Match</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-md flex flex-col flex-1 min-h-0 pb-[96px]">
      {topBar}
      {tab === 'home' ? home : (
        <div className="w-full pt-3">
          {tab === 'daily' && <div className="mb-6"><DailyCard daily={daily} progress={progress} onPlay={onDaily} /></div>}
          {pages[tab]}
        </div>
      )}
      <TabBar tab={tab} onTab={onTab} badges={{ daily: wonToday ? null : '!', puzzles: puzzlesLeft ? String(puzzlesLeft) : null }} />
    </div>
  );
};

export default Landing;
