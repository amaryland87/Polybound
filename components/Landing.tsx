import React from 'react';
import { Mode, Prefs, Progress, SavedGame, Stats } from '../utils/storage';
import { DailyChallenge, currentStreak } from '../utils/daily';
import { LEVEL_COUNT, WORLDS } from '../utils/levels';
import LevelMap, { LevelUpAnim } from './LevelMap';
import { WorldRibbon } from './MapScenery';
import { CODE_LENGTH, normalizeCode } from '../utils/online';
import { publicUrl, shareOrCopy } from '../utils/native';
import { LivesSnapshot, formatLifeTimer } from '../utils/lives';
import { myWeek, weekTotal } from '../utils/weekly';
import { PIECES_TEMPLATE, QUICK_BOARD_SIZES, QUICK_HAND_SIZES } from '../constants';

const MODES: { id: Mode; label: string; blurb: string }[] = [
  { id: 'PvP', label: 'Local 1v1', blurb: 'Pass and play' },
  { id: 'Easy', label: 'Pip · Easy', blurb: 'Casual, loose play' },
  { id: 'Medium', label: 'Bastion · Medium', blurb: 'Greedy and central' },
  { id: 'Hard', label: 'Oracle · Hard', blurb: 'Blocks and looks ahead' },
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
  <svg viewBox="0 0 20 20" className={`${className} ${lit ? 'flame' : ''}`} overflow="visible" aria-hidden>
    {/* Glow drawn as a soft stroke behind the flame, instead of a drop-shadow filter re-rendered every frame */}
    {lit && (
      <path d="M10 1.5c.6 2.6 2.4 3.9 3.8 5.6 1.3 1.6 2.2 3.3 2.2 5.4A6 6 0 014 12.5c0-2 .9-3.6 2.1-4.8.3 1.3 1 2.3 2 2.8C8 7.6 8.5 4.3 10 1.5z"
        fill="none" stroke="rgba(255,190,11,0.45)" strokeWidth={3.5} strokeLinejoin="round" />
    )}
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

export type HomeTab = 'locker' | 'quick' | 'home' | 'daily' | 'awards';

interface LandingProps {
  prefs: Prefs;
  onPrefs: (patch: Partial<Prefs>) => void;
  stats: Stats;
  saved: SavedGame | null;
  online: OnlineLobby;
  onStart: () => void;
  onResume: () => void;
  onSettings: () => void;
  canSpin: boolean;
  onSpin: () => void;
  lives: LivesSnapshot;
  onLives: () => void;
  progress: Progress;
  daily: DailyChallenge;
  onDaily: () => void;
  onLadderPlay: (rung: number) => void;
  tab: HomeTab;
  onTab: (tab: HomeTab) => void;
  levelUpAnim?: LevelUpAnim | null;
  onLevelUpDone?: () => void;
  // The other tabs' pages, built by the app (they need its state)
  pages: Record<Exclude<HomeTab, 'home' | 'quick' | 'daily'>, React.ReactNode>;
}

const sectionLabel = 'font-display text-[15px] text-white txt-soft';

export function recordText(mode: Mode, stats: Stats): string | null {
  const r = stats[mode];
  if (r.wins + r.losses + r.draws === 0) return null;
  if (mode === 'PvP') return `Crimson ${r.wins} · Cobalt ${r.losses} · Draws ${r.draws}`;
  return `Your record: ${r.wins}W · ${r.losses}L · ${r.draws}D`;
}

const I = {
  play: <path d="M7 4.5v11a1 1 0 001.5.86l9-5.5a1 1 0 000-1.72l-9-5.5A1 1 0 007 4.5z" />,
  bolt: <path d="M11.3 1.7a.75.75 0 01.7.75V8h4.25a.75.75 0 01.6 1.2l-7.5 10a.75.75 0 01-1.35-.45V12H3.75a.75.75 0 01-.6-1.2l7.5-10a.75.75 0 01.65-.1z" />,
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

  // Kept to two short rows so the whole Quick Match tab still fits on one phone screen
  if (lobby.status === 'hosting') {
    return (
      <div className="text-center space-y-2" aria-live="polite">
        {lobby.code ? (
          <>
            <div className="flex gap-2">
              <div className="flex-1 min-w-0 panel-light rounded-2xl py-2 font-display text-3xl tracking-[0.3em] select-all" aria-label={`Room code ${lobby.code}`}>{lobby.code}</div>
              <button onClick={copy} className="btn3d btn-blue px-4 rounded-2xl font-display text-lg shrink-0">
                {copied ? 'Copied!' : 'Share link'}
              </button>
            </div>
            <p className="text-xs text-slate-200 flex items-center justify-center gap-2">
              <span className="thinking-dot" /> Waiting for your friend to join…
              <button onClick={lobby.onCancel} className="font-display text-sm text-slate-200 hover:text-white underline underline-offset-2">Cancel</button>
            </p>
          </>
        ) : (
          <p className="text-xs text-slate-200">Creating a room…</p>
        )}
      </div>
    );
  }

  if (lobby.status === 'joining') {
    return (
      <div className="text-center space-y-2" aria-live="polite">
        <p className="text-xs text-slate-200 flex items-center justify-center gap-2">
          <span className="thinking-dot" /> Connecting to {lobby.joinCode}…
        </p>
        <button onClick={lobby.onCancel} className="font-display text-sm text-slate-200 hover:text-white py-1">Cancel</button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <button onClick={lobby.onHost} className="btn3d btn-green shine px-3.5 py-3 font-display text-lg sm:text-xl rounded-2xl shrink-0">
          CREATE
        </button>
        <form className="flex gap-2 flex-1 min-w-0" onSubmit={e => { e.preventDefault(); lobby.onJoin(); }}>
          <label htmlFor="join-code" className="sr-only">Room code</label>
          <input id="join-code" value={lobby.joinCode} onChange={e => lobby.setJoinCode(normalizeCode(e.target.value))}
            placeholder="Code" autoComplete="off" spellCheck={false} maxLength={CODE_LENGTH}
            className="flex-1 min-w-0 px-3 py-3 rounded-2xl bg-white text-[#3b2fae] font-display text-lg tracking-[0.2em] uppercase shadow-[inset_0_3px_0_rgba(59,47,174,0.18)] placeholder:tracking-normal placeholder:text-[#a59ee8]" />
          <button type="submit" disabled={lobby.joinCode.length !== CODE_LENGTH}
            className="btn3d btn-blue px-3.5 rounded-2xl font-display text-lg shrink-0">
            JOIN
          </button>
        </form>
      </div>
      {lobby.error && <p role="alert" className="text-xs font-extrabold text-[#ffb3bd]">{lobby.error}</p>}
    </div>
  );
};

const Gear = (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path fillRule="evenodd" d="M11.08 2.25c-.92 0-1.7.66-1.85 1.57l-.18 1.07c-.02.12-.12.26-.32.36a7.6 7.6 0 00-.98.57c-.18.12-.35.13-.47.09l-1.02-.38a1.88 1.88 0 00-2.28.82l-.92 1.59a1.88 1.88 0 00.43 2.39l.84.69c.1.08.17.24.15.45a7.6 7.6 0 000 1.13c.02.21-.06.37-.15.45l-.84.69a1.88 1.88 0 00-.43 2.39l.92 1.59c.46.79 1.42 1.14 2.28.82l1.02-.38c.12-.04.29-.03.47.09.31.21.64.4.98.57.2.1.3.24.32.36l.18 1.07c.15.9.93 1.57 1.85 1.57h1.84c.92 0 1.7-.66 1.85-1.57l.18-1.07c.02-.12.12-.26.32-.36.34-.17.67-.36.98-.57.18-.12.35-.13.47-.09l1.02.38c.86.32 1.82-.03 2.28-.82l.92-1.59a1.88 1.88 0 00-.43-2.39l-.84-.69c-.1-.08-.17-.24-.15-.45a7.6 7.6 0 000-1.13c-.02-.21.06-.37.15-.45l.84-.69c.71-.58.9-1.6.43-2.39l-.92-1.59a1.88 1.88 0 00-2.28-.82l-1.02.38c-.12.04-.29.03-.47-.09a7.6 7.6 0 00-.98-.57c-.2-.1-.3-.24-.32-.36l-.18-1.07a1.88 1.88 0 00-1.85-1.57h-1.84zM12 15.75a3.75 3.75 0 100-7.5 3.75 3.75 0 000 7.5z" clipRule="evenodd" />
  </svg>
);

const choice = (on: boolean) => `btn3d rounded-2xl text-left ${on ? 'btn-yellow' : 'btn-indigo'}`;

// Quick Match tab: pick the opponent and the clock, then start (or open an online room)
const Setup: React.FC<{
  prefs: Prefs;
  onPrefs: (patch: Partial<Prefs>) => void;
  stats: Stats;
  online: OnlineLobby;
  onStart: () => void;
}> = ({ prefs, onPrefs, stats, online, onStart }) => {
  const lobbyBusy = prefs.mode === 'Online' && (online.status === 'hosting' || online.status === 'joining');
  const record = recordText(prefs.mode, stats);
  return (
    <div className="w-full max-w-xl mx-auto rise-in">
      <div className="flex items-center justify-between mb-1.5 short:sr-only">
        <h1 className="font-display text-[22px] tall:text-3xl text-white txt-pop">Quick Match</h1>
      </div>
      <div className="panel p-3 tall:p-5 rounded-[26px] space-y-2 tall:space-y-4 shorter:space-y-1 shorter:py-2 text-left">
        <fieldset className="space-y-1.5" disabled={lobbyBusy}>
          <legend className={`${sectionLabel} mb-1`}>Opponent</legend>
          <div className="grid grid-cols-2 gap-2 tall:gap-2.5">
            {MODES.map(m => (
              <button key={m.id} aria-pressed={prefs.mode === m.id} onClick={() => onPrefs({ mode: m.id })}
                className={`py-1 px-3 tall:py-2.5 tall:px-3.5 ${choice(prefs.mode === m.id)} ${m.id === 'Online' ? 'col-span-2' : ''}`}>
                <div className="font-display text-[15.5px] tall:text-[17px] leading-tight">{m.label}</div>
                <div className={`text-[10.5px] tall:text-[11px] font-bold mt-0.5 leading-tight [@media(max-height:680px)]:hidden ${prefs.mode === m.id ? 'text-[#8a4b00]' : 'text-white/70'}`} style={{ textShadow: 'none' }}>{m.blurb}</div>
              </button>
            ))}
          </div>
          {record && <p className="text-[11.5px] text-slate-200 font-extrabold pt-0.5">{record}</p>}
        </fieldset>

        <fieldset className="space-y-1.5" disabled={lobbyBusy}>
          <legend className={`${sectionLabel} mb-1`}>Time limit (per player)</legend>
          <div className="grid grid-cols-4 gap-2">
            {TIME_OPTIONS.map(t => (
              <button key={t.label} aria-pressed={prefs.timeLimit === t.val} onClick={() => onPrefs({ timeLimit: t.val })}
                className={`py-1.5 tall:py-2.5 font-display text-base tall:text-lg ${choice(prefs.timeLimit === t.val)} !text-center`}>
                {t.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-[3fr_4fr] gap-3">
          <fieldset className="space-y-1.5 min-w-0" disabled={lobbyBusy}>
            <legend className={`${sectionLabel} mb-1`}>Board</legend>
            <div className="grid grid-cols-3 gap-1.5 tall:gap-2">
              {QUICK_BOARD_SIZES.map(n => (
                <button key={n} aria-pressed={prefs.boardSize === n} aria-label={`${n} by ${n} board`} onClick={() => onPrefs({ boardSize: n })}
                  className={`py-1.5 tall:py-2.5 font-display text-base tall:text-lg ${choice(prefs.boardSize === n)} !text-center`}>
                  {n}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="space-y-1.5 min-w-0" disabled={lobbyBusy}>
            <legend className={`${sectionLabel} mb-1`}>Pieces each</legend>
            <div className="grid grid-cols-4 gap-1.5 tall:gap-2">
              {QUICK_HAND_SIZES.map(n => {
                const all = n >= PIECES_TEMPLATE.length;
                return (
                  <button key={n} aria-pressed={prefs.handSize === n} aria-label={all ? 'All pieces' : `${n} pieces`} onClick={() => onPrefs({ handSize: n })}
                    className={`py-1.5 tall:py-2.5 font-display text-base tall:text-lg ${choice(prefs.handSize === n)} !text-center`}>
                    {all ? 'All' : n}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        <fieldset className="space-y-1.5" disabled={lobbyBusy}>
          <legend className={`${sectionLabel} mb-1`}>Obstacles &amp; Shape</legend>
          <div className="grid grid-cols-4 gap-1.5 tall:gap-2">
            {([
              { id: 'classic', label: 'Classic' },
              { id: 'shaped', label: 'Shaped' },
              { id: 'water-ice', label: 'Water+Ice' },
              { id: 'mix', label: 'All Mix' },
            ] as const).map(opt => (
              <button
                key={opt.id}
                aria-pressed={prefs.boardMode === opt.id}
                onClick={() => onPrefs({ boardMode: opt.id })}
                className={`py-1.5 px-1 font-display text-[13px] tall:text-sm ${choice(prefs.boardMode === opt.id)} !text-center`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </fieldset>

        <p className="text-[11.5px] text-slate-200 text-center short:hidden">
          {prefs.mode === 'Online'
            ? 'Whoever creates the game picks these settings.'
            : 'A coin flip decides who moves first.'}
        </p>

        {prefs.mode === 'Online'
          ? <OnlinePanel lobby={online} />
          : <button onClick={onStart} className="btn3d btn-green shine w-full py-2 tall:py-3.5 font-display text-2xl tall:text-3xl rounded-[20px]">PLAY!</button>}
      </div>
    </div>
  );
};

// ---- Daily tab ----

const DailyCard: React.FC<{ daily: DailyChallenge; progress: Progress; onPlay: () => void }> = ({ daily, progress, onPlay }) => {
  const streak = currentStreak(progress.dailyWins, daily.key);
  const today = progress.dailyTries[daily.key];
  const won = !!today?.won || progress.dailyWins.includes(daily.key);
  const p = daily.puzzle;
  return (
    <section
      className={`w-full max-w-lg mx-auto rounded-[28px] p-5 text-white text-left rise-in ${
        p
          ? 'bg-gradient-to-b from-[#6ec6ff] to-[#2678e8] shadow-[0_6px_0_#144ca3,inset_0_3px_0_rgba(255,255,255,0.45)]'
          : 'bg-gradient-to-b from-[#ffc062] to-[#ff7416] shadow-[0_6px_0_#b5430a,inset_0_3px_0_rgba(255,255,255,0.45)]'
      }`}
    >
      <div className="flex items-center gap-3">
        {p ? (
          <span className="w-14 h-14 shrink-0 rounded-2xl flex items-center justify-center bg-white/25 shadow-[inset_0_2px_0_rgba(255,255,255,0.45)]">
            <Ico className="w-9 h-9">{I.puzzle}</Ico>
          </span>
        ) : (
          <span className="w-14 h-14 shrink-0 rounded-2xl overflow-hidden flex flex-col bg-white shadow-[0_3px_0_rgba(120,45,0,0.35)]" aria-hidden>
            <span className="h-4 bg-[#d9480f] flex items-center justify-center text-[8px] font-extrabold tracking-widest text-white/95 uppercase">
              DAY
            </span>
            <span className="flex-1 flex items-center justify-center font-display text-[17px] leading-none text-[#b5430a] tabular-nums">
              {daily.number}
            </span>
          </span>
        )}
        <span className="flex-1 min-w-0">
          <span className="block font-display text-[22px] sm:text-2xl leading-tight txt-soft">
            {p ? `Daily Puzzle #${daily.number}` : `Daily Mini #${daily.number}`}
          </span>
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] font-bold text-white/95 mt-0.5">
            {p ? (
              <>
                <span>{p.title}</span>
                <span aria-hidden>·</span>
                <span className="whitespace-nowrap">{p.moves} {p.moves === 1 ? 'move' : 'moves'}</span>
              </>
            ) : (
              <>
                <span className="whitespace-nowrap">{daily.size}×{daily.size} board</span>
                <span aria-hidden>·</span>
                <span className="whitespace-nowrap">{daily.pieces.length} pieces</span>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <img src={daily.rival.avatar} alt="" aria-hidden draggable={false} className="w-4 h-4 rounded-[4px] shrink-0" />
                  vs {daily.rival.name}
                </span>
              </>
            )}
          </span>
        </span>
        <span
          className="flex items-center gap-1 pl-1.5 pr-2.5 py-1 rounded-full bg-[#1b1250]/30 font-display text-xl shrink-0"
          aria-label={`${streak}-day daily streak`}
        >
          <Flame lit={streak > 0} className="w-6 h-6" />
          <span>{streak}</span>
        </span>
      </div>
      <p className="text-[13px] font-bold text-white/90 mt-3">
        {p
          ? p.goal
          : `Same board for everyone today${today ? ` · ${today.tries} ${today.tries === 1 ? 'try' : 'tries'}, best ${today.best}` : ''}.`}
      </p>
      <button onClick={onPlay} className={`btn3d ${won ? 'btn-white' : 'btn-green shine txt-pop'} w-full mt-4 py-3.5 rounded-2xl font-display text-2xl`}>
        {won ? (p ? 'SOLVED TODAY ✓ PLAY AGAIN' : 'WON TODAY ✓ PLAY AGAIN') : today ? 'TRY AGAIN' : 'PLAY TODAY'}
      </button>
    </section>
  );
};

// ---- Bottom tab bar ----

// Rich multi-gradient glossy 3D dock icons matching Polybound's candy-arcade aesthetic
const DockIcon3D: React.FC<{ id: HomeTab; className?: string }> = ({ id, className = 'w-7 h-7' }) => {
  switch (id) {
    case 'locker':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <defs>
            <linearGradient id="dk-wood" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff3b0" />
              <stop offset="50%" stopColor="#ffbe0b" />
              <stop offset="100%" stopColor="#c26d00" />
            </linearGradient>
            <linearGradient id="dk-ferrule" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#cbd5f5" />
              <stop offset="100%" stopColor="#6474a8" />
            </linearGradient>
            <linearGradient id="dk-tip" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#72f5ff" />
              <stop offset="55%" stopColor="#26a9ff" />
              <stop offset="100%" stopColor="#1b4fd6" />
            </linearGradient>
          </defs>
          {/* Soft cast shadow */}
          <ellipse cx="18" cy="31.5" rx="11" ry="2.6" fill="rgba(80,8,45,0.28)" />
          {/* Brush handle */}
          <path d="M28.5 5.2c1.4 1.4 1.4 3.6 0 5L17.4 21.3l-4.7-4.7L23.5 5.2c1.4-1.4 3.6-1.4 5 0z"
            fill="url(#dk-wood)" stroke="#6e2e00" strokeWidth="1.6" strokeLinejoin="round" />
          {/* Handle specular streak */}
          <path d="M25.6 7.4l-9.2 9.2" stroke="rgba(255,255,255,0.75)" strokeWidth="1.8" strokeLinecap="round" />
          {/* Metallic ferrule */}
          <path d="M12.7 16.6l4.7 4.7-2.6 2.6-4.7-4.7 2.6-2.6z"
            fill="url(#dk-ferrule)" stroke="#334175" strokeWidth="1.4" strokeLinejoin="round" />
          {/* Glossy paint-dipped bristle tip */}
          <path d="M10.1 19.2c-2.6 1.2-3.7 3.8-4.1 6.7-.2 1.2-.8 2.1-1.6 2.8 2.9 1.3 7.5 1.1 9.8-1.2 1.5-1.5 1.8-3.8.6-5.7l-4.7-2.6z"
            fill="url(#dk-tip)" stroke="#0f328c" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M9.6 22.4c-.7.9-1.1 2-1.3 3.1" stroke="rgba(255,255,255,0.8)" strokeWidth="1.5" strokeLinecap="round" />
          {/* Tiny sparkle */}
          <path d="M8.5 9l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="#fff7b8" />
        </svg>
      );
    case 'quick':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <defs>
            <linearGradient id="dk-bolt-face" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fffce0" />
              <stop offset="45%" stopColor="#ffe14d" />
              <stop offset="100%" stopColor="#ff9900" />
            </linearGradient>
          </defs>
          {/* 3D extruded bevel shadow */}
          <path d="M20.8 4.6L8.8 19.8h7.4l-2.1 12.6L28 16.2h-7.4l2.1-11.6z"
            fill="#8a3c00" transform="translate(0.5, 2.2)" opacity="0.55" />
          {/* Main chunky bolt */}
          <path d="M20.6 3.8L8.4 19.2h7.6l-2.2 12.6L27.8 15.6h-7.4l2.2-11.8z"
            fill="url(#dk-bolt-face)" stroke="#8a3e00" strokeWidth="1.7" strokeLinejoin="round" />
          {/* Crisp specular highlight */}
          <path d="M18.8 7.5L12.1 16.8h4.2" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Sparkle */}
          <path d="M28.5 7.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z" fill="#ffffff" />
        </svg>
      );
    case 'home':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <defs>
            <linearGradient id="dk-play-face" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#fff6cc" />
              <stop offset="100%" stopColor="#ffd24d" />
            </linearGradient>
          </defs>
          {/* 3D extruded gold base */}
          <path d="M11.2 7.2c0-2.1 2.3-3.4 4.1-2.3l14.6 9.3c1.6 1 1.6 3.4 0 4.4l-14.6 9.3c-1.8 1.1-4.1-.2-4.1-2.3V7.2z"
            fill="#b56700" transform="translate(0, 2.4)" opacity="0.65" />
          {/* Main glossy play triangle */}
          <path d="M11.2 6.8c0-2.1 2.3-3.4 4.1-2.3l14.6 9.3c1.6 1 1.6 3.4 0 4.4l-14.6 9.3c-1.8 1.1-4.1-.2-4.1-2.3V6.8z"
            fill="url(#dk-play-face)" stroke="#9e5a00" strokeWidth="1.7" strokeLinejoin="round" />
          {/* Top gloss sheen */}
          <path d="M14.2 9.4l10.2 6.5" stroke="rgba(255,255,255,0.95)" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'daily':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <defs>
            <linearGradient id="dk-cal-top" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff7a8a" />
              <stop offset="100%" stopColor="#d91e3a" />
            </linearGradient>
            <linearGradient id="dk-cal-body" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e8e2ff" />
            </linearGradient>
            <linearGradient id="dk-cal-star" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff380" />
              <stop offset="100%" stopColor="#ff9f00" />
            </linearGradient>
          </defs>
          {/* 3D shadow slab */}
          <rect x="5" y="10.5" width="26" height="22" rx="6" fill="#7a2a00" opacity="0.45" />
          {/* Calendar body */}
          <rect x="5" y="8.5" width="26" height="22" rx="6" fill="url(#dk-cal-body)" stroke="#7a3200" strokeWidth="1.6" />
          {/* Red header band */}
          <path d="M5 14.5a6 6 0 016-6h14a6 6 0 016 6v1.5H5v-1.5z" fill="url(#dk-cal-top)" stroke="#7a3200" strokeWidth="1.6" />
          {/* Glossy spiral rings */}
          <rect x="10.5" y="4.5" width="3.6" height="7" rx="1.8" fill="#ffffff" stroke="#7a3200" strokeWidth="1.3" />
          <rect x="21.9" y="4.5" width="3.6" height="7" rx="1.8" fill="#ffffff" stroke="#7a3200" strokeWidth="1.3" />
          {/* Golden star emblem */}
          <path d="M18 18.2l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z"
            fill="url(#dk-cal-star)" stroke="#b35c00" strokeWidth="1.1" strokeLinejoin="round" />
        </svg>
      );
    case 'awards':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden>
          <defs>
            <linearGradient id="dk-cup" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff8b8" />
              <stop offset="45%" stopColor="#ffd23f" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
            <linearGradient id="dk-base" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9c4a1a" />
              <stop offset="100%" stopColor="#522106" />
            </linearGradient>
          </defs>
          {/* Cup handles */}
          <path d="M10 9.5H6.8c0 4.8 2.2 7.5 5.4 7.8M26 9.5h3.2c0 4.8-2.2 7.5-5.4 7.8"
            fill="none" stroke="#ffd23f" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M10 9.5H6.8c0 4.8 2.2 7.5 5.4 7.8M26 9.5h3.2c0 4.8-2.2 7.5-5.4 7.8"
            fill="none" stroke="#8a4200" strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />
          {/* Pedestal base */}
          <rect x="15.8" y="21.5" width="4.4" height="5" fill="#e69500" stroke="#7a3b00" strokeWidth="1.2" />
          <rect x="11" y="26.2" width="14" height="4.8" rx="2" fill="url(#dk-base)" stroke="#3d1702" strokeWidth="1.4" />
          {/* Main golden cup */}
          <path d="M9.5 6.5h17v6.8c0 5.4-3.6 9.2-8.5 9.2s-8.5-3.8-8.5-9.2V6.5z"
            fill="url(#dk-cup)" stroke="#8a4200" strokeWidth="1.6" strokeLinejoin="round" />
          {/* Cup specular gleam */}
          <path d="M12.5 9.2v4.2" stroke="rgba(255,255,255,0.85)" strokeWidth="2" strokeLinecap="round" />
          {/* Embossed star */}
          <path d="M18 10.6l1.2 2.4 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z"
            fill="#fff9d6" stroke="#b55d00" strokeWidth="0.9" strokeLinejoin="round" />
        </svg>
      );
  }
};

const TABS: { id: HomeTab; label: string; ariaLabel?: string; colors: [string, string, string] }[] = [
  { id: 'locker', label: 'Locker', colors: ['#ff9ed8', '#f23d9b', '#a81965'] },
  { id: 'quick', label: 'Quick', ariaLabel: 'Quick Match', colors: ['#8fd8ff', '#2f9ff0', '#1a5ea3'] },
  { id: 'home', label: 'Play', colors: ['#a6f572', '#2eb844', '#187528'] },
  { id: 'daily', label: 'Daily', colors: ['#ffc466', '#ff7416', '#b5430a'] },
  { id: 'awards', label: 'Awards', colors: ['#fff075', '#ffba08', '#bd7400'] },
];

const TabBar: React.FC<{ tab: HomeTab; onTab: (t: HomeTab) => void; badges: Partial<Record<HomeTab, string | null>> }> = ({ tab, onTab, badges }) => (
  <nav className="tab-bar fixed left-0 right-0 bottom-0 z-40 flex justify-center pointer-events-none" aria-label="Menu">
    <div
      className="pointer-events-auto w-full max-w-md flex items-end justify-around px-2 pt-2 rounded-t-[28px] border-t-2 border-white/40"
      style={{
        background: 'linear-gradient(180deg, #5e44d6 0%, #3d28ab 55%, #2b1a85 100%)',
        boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.28), 0 -8px 28px rgba(25, 10, 75, 0.38)',
      }}
    >
      {TABS.map(t => {
        const on = tab === t.id;
        const big = t.id === 'home';
        const size = on ? (big ? 58 : 50) : big ? 48 : 42;
        return (
          <button
            key={t.id}
            onClick={() => onTab(t.id)}
            aria-current={on ? 'page' : undefined}
            aria-label={t.ariaLabel}
            title={t.ariaLabel ?? t.label}
            className="relative flex-1 flex flex-col items-center gap-1 pb-0.5 min-w-0 group"
          >
            <span
              className="relative flex items-center justify-center rounded-[18px] text-white transition-transform duration-200 overflow-visible"
              style={{
                width: size,
                height: size,
                transform: on ? 'translateY(-11px)' : 'none',
                background: `linear-gradient(180deg, ${t.colors[0]}, ${t.colors[1]})`,
                boxShadow: on
                  ? `0 5px 0 ${t.colors[2]}, 0 0 0 3px #ffffff, 0 10px 18px rgba(20, 8, 70, 0.38), inset 0 3px 0 rgba(255,255,255,0.55)`
                  : `0 3px 0 ${t.colors[2]}, inset 0 2px 0 rgba(255,255,255,0.45)`,
                opacity: on ? 1 : 0.9,
              }}
            >
              {/* Glossy top dome highlight */}
              <span
                className="pointer-events-none absolute top-[3px] left-[6px] right-[6px] h-[38%] rounded-t-[13px] rounded-b-full"
                style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.48), rgba(255,255,255,0.04))' }}
                aria-hidden
              />
              <DockIcon3D id={t.id} className={`relative z-[1] drop-shadow-[0_2px_1px_rgba(0,0,0,0.22)] ${on ? 'w-9 h-9' : big ? 'w-8 h-8' : 'w-7 h-7'}`} />
              {badges[t.id] && (
                <span
                  className="absolute -top-2 -right-2 z-[2] min-w-[20px] h-[20px] px-1 rounded-full bg-gradient-to-b from-[#ff5e78] to-[#e01e41] text-white font-display text-[11px] leading-[20px] text-center"
                  style={{ boxShadow: '0 2px 0 #8f0b23, 0 0 0 2px #ffffff' }}
                  aria-hidden
                >
                  {badges[t.id]}
                </span>
              )}
            </span>
            <span
              className={`font-display text-[11px] leading-none transition-all whitespace-nowrap ${
                on ? 'text-[#fff7b8] -mt-3 drop-shadow-[0_1.5px_0_rgba(20,8,70,0.6)]' : 'text-white/80'
              }`}
            >
              {t.label}
            </span>
          </button>
        );
      })}
    </div>
  </nav>
);

const StarGlyph: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden>
    <path
      d="M12 2.2l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.1l-5.9 3.1 1.2-6.5L2.5 9.1l6.6-.9L12 2.2z"
      fill="#ffd43b"
      stroke="#b86200"
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
  </svg>
);

const HeartGlyph: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden>
    <defs>
      <linearGradient id="hud-heart-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ff7a98" />
        <stop offset="48%" stopColor="#f0244a" />
        <stop offset="100%" stopColor="#b80d2d" />
      </linearGradient>
    </defs>
    <path
      d="M12 21.1l-1.4-1.28C5.5 15.2 2.3 12.25 2.3 8.65 2.3 5.7 4.6 3.4 7.55 3.4c1.68 0 3.28.78 4.45 2.02 1.17-1.24 2.77-2.02 4.45-2.02 2.95 0 5.25 2.3 5.25 5.25 0 3.6-3.2 6.55-8.3 11.17L12 21.1z"
      fill="url(#hud-heart-grad)"
      stroke="#7a0820"
      strokeWidth={1.6}
      strokeLinejoin="round"
    />
    <path
      d="M5.6 8.3c0-1.35 1.05-2.45 2.35-2.55"
      fill="none"
      stroke="rgba(255,255,255,0.68)"
      strokeWidth={1.8}
      strokeLinecap="round"
    />
  </svg>
);

const Landing: React.FC<LandingProps> = ({
  prefs, onPrefs, stats, saved, online, onStart, onResume, onSettings, canSpin, onSpin, lives, onLives, progress, daily, onDaily, onLadderPlay,
  tab, onTab, levelUpAnim, onLevelUpDone, pages,
}) => {
  const currentWorldInit = Math.floor(Math.min(progress.ladder, LEVEL_COUNT - 1) / 10);
  const [visibleWorld, setVisibleWorld] = React.useState<number>(currentWorldInit);

  const wonToday = !!progress.dailyTries[daily.key]?.won || progress.dailyWins.includes(daily.key);
  const dailyBadge = !wonToday || canSpin ? '!' : null;
  const totalStars = React.useMemo(
    () => Object.values(progress.stars).reduce((acc, s) => acc + s, 0),
    [progress.stars]
  );

  const activeWorld = WORLDS[visibleWorld] ?? WORLDS[0];
  const worldCleared = Math.max(0, Math.min(10, progress.ladder - visibleWorld * 10));

  const pillStyle: React.CSSProperties = {
    background: 'linear-gradient(180deg, rgba(24, 16, 82, 0.86) 0%, rgba(15, 10, 56, 0.92) 100%)',
    boxShadow: '0 2.5px 0 rgba(10, 5, 38, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 0 0 1.5px rgba(255, 255, 255, 0.22)',
    textShadow: '0 1.5px 0 rgba(10, 5, 38, 0.7)',
  };

  const topBar = (
    <div className="flex items-center justify-between gap-1.5 sm:gap-2 shrink-0 w-full">
      <button
        onClick={onLives}
        className="inline-flex items-center min-h-[44px] pl-1.5 rounded-full active:translate-y-0.5 transition-transform shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd23f]"
        aria-label={lives.full ? `${lives.count} of ${lives.max} lives, full` : `${lives.count} of ${lives.max} lives, next life in ${formatLifeTimer(lives.msToNext)}`}
      >
        <span
          className="relative flex items-center gap-1.5 pl-6 pr-2.5 sm:pr-3 h-8 rounded-full font-display text-[14px] sm:text-[15px] text-white"
          style={pillStyle}
        >
          <HeartGlyph className="w-7 h-7 sm:w-[30px] sm:h-[30px] absolute -left-2 top-1/2 -translate-y-1/2 drop-shadow-[0_2px_2px_rgba(12,6,48,0.55)] shrink-0" />
          <span className="leading-none">{lives.count}</span>
          {!lives.full && (
            <>
              <span
                className="text-[10px] sm:text-[11px] font-sans font-extrabold text-[#c7bfff] leading-none tabular-nums tracking-tight"
                style={{ textShadow: 'none' }}
              >
                {formatLifeTimer(lives.msToNext)}
              </span>
              <span
                className="w-[18px] h-[18px] -mr-1 rounded-full bg-gradient-to-b from-[#69f062] to-[#1db93c] text-white font-display text-[13px] leading-none flex items-center justify-center shadow-[0_1.5px_0_#0f6e22,inset_0_1px_0_rgba(255,255,255,0.55)] shrink-0"
                aria-hidden
              >
                +
              </span>
            </>
          )}
        </span>
      </button>

      {totalStars > 0 && (
        <span
          className="relative flex items-center gap-1 pl-6 pr-2.5 h-8 ml-1.5 rounded-full font-display text-[13px] sm:text-[14px] text-[#ffe875] shrink-0"
          style={pillStyle}
          aria-label={`${totalStars} stars earned`}
        >
          <StarGlyph className="w-6 h-6 sm:w-[26px] sm:h-[26px] absolute -left-1.5 top-1/2 -translate-y-1/2 drop-shadow-[0_2px_2px_rgba(12,6,48,0.55)] shrink-0" />
          <span className="leading-none">{totalStars}</span>
        </span>
      )}

      <span className="flex-1 min-w-0" />

      {canSpin && (
        <button
          onClick={onSpin}
          className="relative w-11 h-11 rounded-full inline-flex items-center justify-center shrink-0 transition-transform duration-100 hover:scale-105 active:scale-95 active:translate-y-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd23f]"
          aria-label="Daily Bonus Wheel — free spin ready!"
          title="Daily Bonus Wheel"
        >
          <img
            src="./ui/wheel.png"
            alt=""
            aria-hidden
            draggable={false}
            className="wheel-nudge w-11 h-11 shrink-0 object-contain [filter:drop-shadow(0_3px_4px_rgba(12,6,48,0.55))_drop-shadow(0_0_6px_rgba(255,210,63,0.38))]"
          />
          <span
            className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-0.5 rounded-full bg-gradient-to-b from-[#ff5e78] to-[#e01e41] text-white font-display text-[10px] leading-[16px] text-center"
            style={{ boxShadow: '0 1.5px 0 #8f0b23, 0 0 0 2px #ffffff' }}
            aria-hidden
          >
            !
          </span>
        </button>
      )}
      <button
        onClick={onSettings}
        className="group w-11 h-11 rounded-full inline-flex items-center justify-center shrink-0 active:translate-y-0.5 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd23f]"
        aria-label="Settings"
      >
        <span
          className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[#e6e0ff] group-hover:text-white transition-colors"
          style={pillStyle}
        >
          <span className="inline-flex transition-transform duration-200 group-hover:rotate-45 [&>svg]:w-5 [&>svg]:h-5">
            {Gear}
          </span>
        </span>
      </button>
    </div>
  );

  // Full-bleed Polybound 3D Saga Map view
  if (tab === 'home') {
    return (
      <div className="relative w-full max-w-md flex flex-col flex-1 min-h-0 overflow-hidden sm:rounded-[32px] sm:shadow-[0_18px_48px_rgba(18,6,68,0.48),0_0_0_4px_rgba(255,255,255,0.28)]">
        {/* Full-bleed scrolling illustrated 3D saga map */}
        <LevelMap
          cleared={progress.ladder}
          stars={progress.stars}
          onPick={onLadderPlay}
          onWorldChange={setVisibleWorld}
          levelUpAnim={levelUpAnim}
          onLevelUpDone={onLevelUpDone}
        />

        {/* Atmospheric 3D horizon mist + Floating Top HUD + World Ribbon + Resume Banner */}
        <div
          className="map-top-hud pointer-events-none absolute top-0 left-0 right-0 z-20 px-3 pb-10 flex flex-col items-center gap-1.5"
          style={{
            background:
              'linear-gradient(180deg, rgba(24, 18, 84, 0.84) 0%, rgba(38, 28, 118, 0.56) 62%, rgba(38, 28, 118, 0) 100%)',
          }}
        >
          <div className="pointer-events-auto w-full">{topBar}</div>

          {/* Floating Candy-Crush-style World Ribbon */}
          <div>
            <WorldRibbon
              worldIndex={visibleWorld}
              name={activeWorld.name}
              progressText={`${worldCleared}/10`}
              compact
            />
          </div>

          {/* Sleek floating Resume pill (only when a game is in progress) */}
          {saved && (
            <button
              onClick={onResume}
              className="pointer-events-auto btn3d btn-green w-full rounded-2xl px-3 py-1.5 flex items-center gap-2.5 text-left"
            >
              <span className="w-8 h-8 rounded-xl bg-white/25 flex items-center justify-center shrink-0">
                <Ico className="w-5 h-5">{I.play}</Ico>
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-display text-[15px] leading-tight">Resume game</span>
                <span className="block text-[11px] font-bold text-white/90 truncate" style={{ textShadow: 'none' }}>
                  {modeLabel(saved.mode)} · move {saved.state.placedHistory.length + 1} · {saved.state.scores[1]}–{saved.state.scores[2]}
                </span>
              </span>
            </button>
          )}
        </div>

        <TabBar tab={tab} onTab={onTab} badges={{ daily: dailyBadge }} />
      </div>
    );
  }

  // Other tabs (Locker, Quick Match, Daily, Awards) keep the clean padded layout
  const weekDays = tab === 'daily' ? myWeek(progress, daily.key) : [];
  const weekLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return (
    <div className="w-full max-w-md flex flex-col flex-1 min-h-0" style={{ paddingBottom: 'calc(90px + max(0px, env(safe-area-inset-bottom, 0px) - 18px))' }}>
      {topBar}
      <div className="w-full pt-3 flex-1 min-h-0 overflow-y-auto overscroll-contain">
        {tab === 'daily' ? (
          <div className="space-y-3">
            <DailyCard daily={daily} progress={progress} onPlay={onDaily} />
            <button
              onClick={onSpin}
              className={`btn3d ${canSpin ? 'btn-yellow shine' : 'btn-indigo'} w-full rounded-2xl px-4 py-3 flex items-center gap-3 text-left`}
            >
              <img src="./ui/wheel.png" alt="" aria-hidden draggable={false} className="w-11 h-11 shrink-0 object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.28)]" />
              <span className="flex-1 min-w-0">
                <span className="block font-display text-lg leading-tight">Daily Bonus Wheel</span>
                <span className={`block text-[12px] font-bold ${canSpin ? 'text-[#8a4b00]' : 'text-white/80'}`} style={{ textShadow: 'none' }}>
                  {canSpin ? 'Free daily spin ready — booster + 1 ♥ life!' : 'Already spun today · Come back tomorrow'}
                </span>
              </span>
              <span className="font-display text-base shrink-0">{canSpin ? 'SPIN!' : 'VIEW'}</span>
            </button>

            {/* Weekly Daily Progress Card */}
            <section className="panel rounded-[24px] p-4 text-left space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-lg text-white txt-soft">This Week</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#1b1250]/45 font-display text-sm text-[#fff071]">
                  {weekTotal(weekDays)} pts
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {weekDays.map((d, i) => {
                  const isToday = d.key === daily.key;
                  return (
                    <div
                      key={d.key}
                      className={`flex flex-col items-center py-2 rounded-xl ${
                        isToday
                          ? 'bg-white/20 ring-2 ring-[#ffd23f]'
                          : 'bg-[#1b1250]/40'
                      } ${d.future ? 'opacity-45' : ''}`}
                    >
                      <span className="text-[10px] font-extrabold text-slate-300">{weekLabels[i]}</span>
                      <span className="font-display text-sm mt-0.5 leading-none text-white">
                        {d.future ? '·' : d.score === null ? '—' : d.won ? '✓' : '×'}
                      </span>
                      <span className="text-[10px] font-extrabold text-[#fff071] mt-0.5 tabular-nums">
                        {d.score ?? ''}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11.5px] font-bold text-slate-200 leading-snug">
                Win today&apos;s Daily for a free booster + 1 ♥ life, and keep your streak alive.
              </p>
            </section>
          </div>
        ) : tab === 'quick' ? (
          <Setup prefs={prefs} onPrefs={onPrefs} stats={stats} online={online} onStart={onStart} />
        ) : (
          pages[tab]
        )}
      </div>
      <TabBar tab={tab} onTab={onTab} badges={{ daily: dailyBadge }} />
    </div>
  );
};

export default Landing;
