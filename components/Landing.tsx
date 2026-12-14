import React from 'react';
import { Mode, Prefs, Progress, SavedGame, Stats } from '../utils/storage';
import { DailyChallenge, currentStreak } from '../utils/daily';
import { LEVEL_COUNT, WORLDS } from '../utils/levels';
import LevelMap, { LevelUpAnim } from './LevelMap';
import { WorldRibbon } from './MapScenery';
import { CODE_LENGTH, normalizeCode } from '../utils/online';
import { publicUrl, shareOrCopy } from '../utils/native';
import { LivesSnapshot } from '../utils/lives';
import { DAILY_TRIES, dailyShareText, dailyStatus, myWeek, weekTotal } from '../utils/weekly';
import { PIECES_TEMPLATE, QUICK_BOARD_SIZES, QUICK_HAND_SIZES } from '../constants';
import TabBar, { HomeTab } from './TabBar';
import TopBar, { WheelIcon } from './TopBar';
import { InlineHeart } from './UiIcons';
import PageTitle from './PageTitle';
import { isRatedMode, loadRating, ratingTier } from '../utils/rating';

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

export type { HomeTab };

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
  coins: number;
  onCoins: () => void;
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

  // Kept to two short rows so the whole Battle tab still fits on one phone screen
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

const BOARD_MODES = [
  { id: 'classic', label: 'Classic' },
  { id: 'shaped', label: 'Shaped' },
  { id: 'water-ice', label: 'Water+Ice' },
  { id: 'mix', label: 'All Mix' },
] as const;

const choice = (on: boolean) => `btn3d rounded-2xl text-left ${on ? 'btn-yellow' : 'btn-indigo'}`;

// Battle tab: pick the opponent and the clock, then start (or open an online room)
const Setup: React.FC<{
  prefs: Prefs;
  onPrefs: (patch: Partial<Prefs>) => void;
  stats: Stats;
  online: OnlineLobby;
  onStart: () => void;
}> = ({ prefs, onPrefs, stats, online, onStart }) => {
  const lobbyBusy = prefs.mode === 'Online' && (online.status === 'hosting' || online.status === 'joining');
  const record = recordText(prefs.mode, stats);
  const [rulesOpen, setRulesOpen] = React.useState(false);
  const rulesSummary = [
    TIME_OPTIONS.find(t => t.val === prefs.timeLimit)?.label ?? 'Off',
    `${prefs.boardSize}×${prefs.boardSize}`,
    prefs.handSize >= PIECES_TEMPLATE.length ? 'All pieces' : `${prefs.handSize} pieces`,
    BOARD_MODES.find(m => m.id === prefs.boardMode)?.label ?? 'Classic',
  ].join(' · ');
  return (
    <div className="w-full max-w-xl mx-auto rise-in">
      <PageTitle icon="quick" title="Battle" subtitle="Pick an opponent, then play" />
      <div className="panel p-3 tall:p-5 rounded-[26px] space-y-3 tall:space-y-4 text-left">
        <fieldset className="space-y-1.5" disabled={lobbyBusy}>
          <legend className={`${sectionLabel} mb-1`}>Opponent</legend>
          <div className="grid grid-cols-2 gap-2 tall:gap-2.5">
            {MODES.map(m => (
              <button key={m.id} aria-pressed={prefs.mode === m.id} onClick={() => onPrefs({ mode: m.id })}
                className={`py-2 px-3 tall:py-2.5 tall:px-3.5 ${choice(prefs.mode === m.id)} ${m.id === 'Online' ? 'col-span-2' : ''}`}>
                <div className="font-display text-[16px] tall:text-[17px] leading-tight">{m.label}</div>
                <div className={`text-[12px] font-bold mt-0.5 leading-tight ${prefs.mode === m.id ? 'text-[#8a4b00]' : 'text-white/75'}`} style={{ textShadow: 'none' }}>{m.blurb}</div>
              </button>
            ))}
          </div>
          {record && <p className="text-[12.5px] text-slate-200 font-extrabold pt-0.5">{record}</p>}
          {isRatedMode(prefs.mode) && (() => {
            const r = loadRating();
            return (
              <p className="text-[12.5px] font-extrabold pt-0.5 text-[#fff3a6]">
                Your rating: {r.rating} · {ratingTier(r.rating)}{r.games ? ` · best ${r.best}` : ' · play to get rated'}
              </p>
            );
          })()}
        </fieldset>

        <button
          onClick={() => setRulesOpen(o => !o)}
          aria-expanded={rulesOpen}
          aria-controls="battle-rules"
          disabled={lobbyBusy}
          className="well w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left hover:brightness-110 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd23f]"
        >
          <span className="flex-1 min-w-0">
            <span className="block font-display text-[16px] text-white leading-tight">Rules</span>
            <span className="block text-[13px] font-bold text-[#fff3a6] truncate">{rulesSummary}</span>
          </span>
          <span className="text-[12px] font-display text-white/75">{rulesOpen ? 'Done' : 'Change'}</span>
          <svg viewBox="0 0 20 20" className={`w-5 h-5 text-white/75 transition-transform ${rulesOpen ? 'rotate-180' : ''}`} fill="currentColor" aria-hidden>
            <path fillRule="evenodd" d="M5.3 7.3a1 1 0 011.4 0L10 10.6l3.3-3.3a1 1 0 111.4 1.4l-4 4a1 1 0 01-1.4 0l-4-4a1 1 0 010-1.4z" clipRule="evenodd" />
          </svg>
        </button>

        {rulesOpen && (
        <div id="battle-rules" className="space-y-3">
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
            {BOARD_MODES.map(opt => (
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

        </div>
        )}

        <p className="text-[12.5px] text-slate-200 text-center">
          {prefs.mode === 'Online'
            ? 'Whoever creates the game picks these settings.'
            : 'A coin flip decides who moves first. In a rematch, whoever lost goes first.'}
        </p>

        {prefs.mode === 'Online'
          ? <OnlinePanel lobby={online} />
          : <button onClick={onStart} className="btn3d btn-green shine w-full py-2 tall:py-3.5 font-display text-2xl tall:text-3xl rounded-[20px]">PLAY!</button>}
      </div>
    </div>
  );
};

// ---- Daily tab ----

const DailyCard: React.FC<{ daily: DailyChallenge; progress: Progress; saved: SavedGame | null; onPlay: () => void }> = ({ daily, progress, saved, onPlay }) => {
  const streak = currentStreak(progress.dailyWins, daily.key);
  const today = progress.dailyTries[daily.key];
  const won = !!today?.won || progress.dailyWins.includes(daily.key);
  const p = daily.puzzle;
  const status = dailyStatus(today);
  // A started try that was left for the menu can still be finished
  const inProgress = !p && saved?.mode === 'Daily' && saved.daily === daily.key && !saved.state.gameOver;
  const finished = status.done && !inProgress;
  const [copied, setCopied] = React.useState(false);
  const share = async () => {
    if (await shareOrCopy({ text: dailyShareText(progress, daily.key, p ? `Puzzle: ${p.title}` : `vs ${daily.rival.name}`, publicUrl()) }) === 'copied') {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };
  // One pip per try: ✓ won, ✕ lost or drawn, • under way, empty if still to play
  const pips = Array.from({ length: DAILY_TRIES }, (_, i) => {
    const r = status.results[i];
    if (r) return r[0] === 'W' ? 'win' : 'loss';
    if (i < status.used) return inProgress && i === status.used - 1 ? 'live' : 'loss';
    return 'open';
  });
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
      {p && <p className="text-[13px] font-bold text-white/90 mt-3">{p.goal}</p>}
      <div className="flex items-center gap-2 mt-3">
        <span className="flex gap-1" aria-label={`${status.used} of ${DAILY_TRIES} tries used`}>
          {pips.map((k, i) => (
            <span
              key={i}
              aria-hidden
              className={`w-6 h-6 rounded-lg flex items-center justify-center font-display text-[13px] leading-none ${
                k === 'win' ? 'bg-[#2fbf3a] text-white shadow-[0_2px_0_#16771f]'
                  : k === 'loss' ? 'bg-[#1b1250]/45 text-white/80'
                    : k === 'live' ? 'bg-white text-[#d9480f] shadow-[0_2px_0_rgba(120,45,0,0.35)]'
                      : 'border-2 border-white/60'
              }`}
            >
              {k === 'win' ? '✓' : k === 'loss' ? '✕' : k === 'live' ? '•' : ''}
            </span>
          ))}
        </span>
        <span className="text-[13px] font-bold text-white/90">
          {status.won
            ? `${p ? 'Solved' : 'Won'} in ${status.used}/${DAILY_TRIES}${today && !p ? ` · ${today.best} pts` : ''}`
            : inProgress ? `Try ${status.used} of ${DAILY_TRIES} under way`
              : status.left === 0 ? `Out of tries · New ${p ? 'puzzle' : 'board'} tomorrow`
                : status.used ? `${status.left} ${status.left === 1 ? 'try' : 'tries'} left to ${p ? 'solve' : 'win'}`
                  : p ? `${DAILY_TRIES} tries to solve it` : `${DAILY_TRIES} tries to win · Same board for everyone`}
        </span>
      </div>
      {finished ? (
        <button onClick={share} className="btn3d btn-white w-full mt-4 py-3.5 rounded-2xl font-display text-2xl">
          {copied ? 'COPIED!' : 'SHARE RESULT'}
        </button>
      ) : (
        <button onClick={onPlay} className={`btn3d ${won ? 'btn-white' : 'btn-green shine txt-pop'} w-full mt-4 py-3.5 rounded-2xl font-display text-2xl`}>
          {p
            ? (status.used ? `TRY AGAIN (${status.left} LEFT)` : 'PLAY TODAY')
            : inProgress ? `RESUME TRY ${Math.max(1, status.used)}`
              : status.used ? `TRY AGAIN (${status.left} LEFT)` : 'PLAY TODAY'}
        </button>
      )}
    </section>
  );
};

const Landing: React.FC<LandingProps> = ({
  prefs, onPrefs, stats, saved, online, onStart, onResume, onSettings, canSpin, onSpin, lives, onLives, coins, onCoins, progress, daily, onDaily, onLadderPlay,
  tab, onTab, levelUpAnim, onLevelUpDone, pages,
}) => {
  const currentWorldInit = Math.floor(Math.min(progress.ladder, LEVEL_COUNT - 1) / 10);
  const [visibleWorld, setVisibleWorld] = React.useState<number>(currentWorldInit);
  const [offCurrentDir, setOffCurrentDir] = React.useState<'up' | 'down' | null>(null);
  const [scrollToCurrentTick, setScrollToCurrentTick] = React.useState(0);
  const nextLevelIndex = Math.min(progress.ladder, LEVEL_COUNT - 1);

  const level1Cleared = progress.ladder > 0 || (progress.stars[0] ?? 0) > 0;
  const wonToday = !!progress.dailyTries[daily.key]?.won || progress.dailyWins.includes(daily.key);
  const dailyOpen = !wonToday && !dailyStatus(progress.dailyTries[daily.key]).done;
  const dailyBadge = level1Cleared && (dailyOpen || canSpin) ? '!' : null;
  const totalStars = React.useMemo(
    () => Object.values(progress.stars).reduce((acc, s) => acc + s, 0),
    [progress.stars]
  );

  const activeWorld = WORLDS[visibleWorld] ?? WORLDS[0];
  const worldCleared = Math.max(0, Math.min(10, progress.ladder - visibleWorld * 10));

  const topBar = (
    <TopBar lives={lives} totalStars={totalStars} coins={coins} onCoins={onCoins} canSpin={canSpin} showSpinDot={level1Cleared} onLives={onLives} onSpin={onSpin} onSettings={onSettings} />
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
          onCurrentOffscreen={setOffCurrentDir}
          scrollToCurrentTick={scrollToCurrentTick}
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

        {/* Persistent floating Play CTA + optional Find-Current pill above the TabBar */}
        {!levelUpAnim && (
          <div
            className="pointer-events-none fixed left-0 right-0 z-30 flex flex-col items-center gap-2 px-4"
            style={{ bottom: 'calc(84px + max(0px, env(safe-area-inset-bottom, 0px) - 14px))' }}
          >
            {offCurrentDir && (
              <button
                type="button"
                onClick={() => setScrollToCurrentTick(t => t + 1)}
                className="pointer-events-auto pop-in btn3d btn-white px-3.5 py-1.5 rounded-full font-display text-[13px] flex items-center gap-1.5"
              >
                <span aria-hidden>{offCurrentDir === 'up' ? '↑' : '↓'}</span>
                <span>Jump to Level {nextLevelIndex + 1}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onLadderPlay(nextLevelIndex)}
              className="pointer-events-auto btn3d btn-green shine px-7 py-2.5 rounded-full font-display text-[20px] leading-none tracking-wide flex items-center gap-2 border-2 border-white/80"
              style={{ boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.55), 0 5px 0 #126b1e, 0 12px 24px rgba(15, 6, 60, 0.45)' }}
            >
              <Ico className="w-5 h-5">{I.play}</Ico>
              <span>PLAY · LVL {nextLevelIndex + 1}</span>
            </button>
          </div>
        )}

        <TabBar tab={tab} onTab={onTab} badges={{ daily: dailyBadge }} />
      </div>
    );
  }

  // Other tabs (Locker, Quick Match, Daily, Awards) keep the clean padded layout
  const weekDays = tab === 'daily' ? myWeek(progress, daily.key) : [];
  const dailyStreak = currentStreak(progress.dailyWins, daily.key);
  const weekLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return (
    <div className="w-full max-w-md flex flex-col flex-1 min-h-0">
      <div className="w-full px-3 sm:px-4 shrink-0 z-20">
        {topBar}
      </div>
      <div
        className="w-full flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y no-scrollbar px-3.5 sm:px-4 pt-3"
        style={{
          WebkitOverflowScrolling: 'touch',
          paddingBottom: 'calc(96px + max(0px, env(safe-area-inset-bottom, 0px) - 14px))',
        }}
      >
        {tab === 'daily' ? (
          <div className="space-y-3">
            <PageTitle
              icon="daily"
              title="Daily"
              subtitle={dailyStreak > 0 ? `${dailyStreak}-day streak · a new board every day` : 'A new board every day, the same for everyone'}
              className="!mb-0"
            />
            <DailyCard daily={daily} progress={progress} saved={saved} onPlay={onDaily} />
            <button
              onClick={onSpin}
              className="well w-full rounded-2xl px-3 py-2 flex items-center gap-3 text-left hover:brightness-110 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd23f]"
            >
              <WheelIcon className={`w-9 h-9 shrink-0 ${canSpin ? 'wheel-nudge' : 'opacity-70'}`} />
              <span className="flex-1 min-w-0">
                <span className="block font-display text-[16px] leading-tight text-white">Bonus wheel</span>
                <span className="block text-[12.5px] font-bold text-slate-200 truncate">
                  {canSpin ? 'Free spin ready: a booster or a life' : 'Spun today · back tomorrow'}
                </span>
              </span>
              {canSpin ? (
                <span className="btn3d btn-yellow px-3 py-1.5 rounded-xl font-display text-[15px] shrink-0">SPIN</span>
              ) : (
                <span className="font-display text-[13px] text-white/70 shrink-0">View</span>
              )}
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
                      <span className="text-[11px] font-extrabold text-slate-300">{weekLabels[i]}</span>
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
              <p className="text-[12.5px] font-bold text-slate-200 leading-snug">
                Win today&apos;s Daily for a free booster + 1 <InlineHeart className="w-3.5 h-3.5" /> life, and keep your streak alive.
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
