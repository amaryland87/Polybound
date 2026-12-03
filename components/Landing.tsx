import React from 'react';
import { PIECES_TEMPLATE } from '../constants';
import { Mode, Prefs, Progress, SavedGame, Stats } from '../utils/storage';
import { DailyChallenge, currentStreak } from '../utils/daily';
import { LADDER } from '../utils/ladder';
import { CODE_LENGTH, normalizeCode } from '../utils/online';
import { PieceGlyph } from './PieceTray';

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
      fill={lit ? '#f97316' : '#475569'} />
    <path d="M10 9.5c.4 1.4 1.6 2 2 3.4A2.6 2.6 0 0110 16a2.6 2.6 0 01-2.6-2.6c0-1.3.9-2.2 1.6-2.8.1.6.4 1 .9 1.2-.2-1 .1-1.9.1-2.3z"
      fill={lit ? '#fde047' : '#64748b'} />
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
  onLadder: () => void;
  onLocker: () => void;
}

const sectionLabel = 'text-[10px] font-orbitron text-slate-500 uppercase tracking-widest';

// Decorative logo made of the game's own pieces
const LogoMark: React.FC = () => {
  const pieces = [PIECES_TEMPLATE[13], PIECES_TEMPLATE[16], PIECES_TEMPLATE[9]];
  return (
    <div className="flex items-end justify-center gap-3 mb-1 sm:mb-2 float-slow shorter:hidden [&_svg]:w-10 [&_svg]:h-10 sm:[&_svg]:w-[54px] sm:[&_svg]:h-[54px]" aria-hidden>
      <div className="rotate-[-12deg]"><PieceGlyph piece={pieces[0]} player={1} size={54} /></div>
      <div className="-translate-y-2"><PieceGlyph piece={pieces[1]} player={2} size={54} /></div>
      <div className="rotate-[10deg]"><PieceGlyph piece={pieces[2]} player={1} size={54} /></div>
    </div>
  );
};

export function recordText(mode: Mode, stats: Stats): string | null {
  const r = stats[mode];
  if (r.wins + r.losses + r.draws === 0) return null;
  if (mode === 'PvP') return `Crimson ${r.wins} · Cobalt ${r.losses} · Draws ${r.draws}`;
  return `Your record: ${r.wins}W · ${r.losses}L · ${r.draws}D`;
}

const OnlinePanel: React.FC<{ lobby: OnlineLobby }> = ({ lobby }) => {
  const inviteLink = lobby.code ? `${location.origin}${location.pathname}?join=${lobby.code}` : '';
  const copy = () => {
    const shareData = { title: 'Polybound', text: `Join my Polybound game: ${lobby.code}`, url: inviteLink };
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      navigator.share(shareData).catch(() => {});
    } else {
      navigator.clipboard?.writeText(inviteLink).catch(() => {});
    }
  };

  if (lobby.status === 'hosting') {
    return (
      <div className="text-center space-y-3" aria-live="polite">
        {lobby.code ? (
          <>
            <div className={sectionLabel}>Room code</div>
            <div className="font-orbitron text-4xl tracking-[0.3em] text-white select-all">{lobby.code}</div>
            <button onClick={copy} className="w-full py-3 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 font-orbitron text-xs text-white">
              Share invite link
            </button>
            <p className="text-xs text-slate-400 flex items-center justify-center gap-2">
              <span className="thinking-dot" /> Waiting for your friend to join…
            </p>
          </>
        ) : (
          <p className="text-xs text-slate-400">Creating a room…</p>
        )}
        <button onClick={lobby.onCancel} className="text-xs font-orbitron text-slate-500 hover:text-white uppercase tracking-widest py-1">Cancel</button>
      </div>
    );
  }

  if (lobby.status === 'joining') {
    return (
      <div className="text-center space-y-3" aria-live="polite">
        <p className="text-xs text-slate-400 flex items-center justify-center gap-2">
          <span className="thinking-dot" /> Connecting to {lobby.joinCode}…
        </p>
        <button onClick={lobby.onCancel} className="text-xs font-orbitron text-slate-500 hover:text-white uppercase tracking-widest py-1">Cancel</button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <button onClick={lobby.onHost} className="start-btn w-full py-3 sm:py-4 bg-white text-slate-950 font-orbitron font-bold text-lg rounded-2xl transition-all active:scale-95">
        CREATE GAME
      </button>
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); lobby.onJoin(); }}>
        <label htmlFor="join-code" className="sr-only">Room code</label>
        <input id="join-code" value={lobby.joinCode} onChange={e => lobby.setJoinCode(normalizeCode(e.target.value))}
          placeholder="Room code" autoComplete="off" spellCheck={false} maxLength={CODE_LENGTH}
          className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-white/5 border border-white/15 font-orbitron tracking-[0.3em] uppercase text-white placeholder:tracking-normal placeholder:text-slate-500" />
        <button type="submit" disabled={lobby.joinCode.length !== CODE_LENGTH}
          className="px-5 rounded-xl border border-blue-400/60 bg-blue-500/20 text-blue-200 font-orbitron text-xs disabled:opacity-30">
          JOIN
        </button>
      </form>
      {lobby.error && <p role="alert" className="text-xs text-red-300">{lobby.error}</p>}
      <p className="text-[10px] text-slate-500">Moves go directly between your browsers. The time limit above is set by whoever creates the game.</p>
    </div>
  );
};

const Gear = (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
    <path fillRule="evenodd" d="M11.5 1.9a1 1 0 00-1-.9h-1a1 1 0 00-1 .9l-.2 1.6a6.9 6.9 0 00-1.6.9l-1.5-.6a1 1 0 00-1.2.4l-.5.9a1 1 0 00.2 1.3l1.3 1a7 7 0 000 1.8l-1.3 1a1 1 0 00-.2 1.3l.5.9a1 1 0 001.2.4l1.5-.6c.5.4 1 .7 1.6.9l.2 1.6a1 1 0 001 .9h1a1 1 0 001-.9l.2-1.6c.6-.2 1.1-.5 1.6-.9l1.5.6a1 1 0 001.2-.4l.5-.9a1 1 0 00-.2-1.3l-1.3-1a7 7 0 000-1.8l1.3-1a1 1 0 00.2-1.3l-.5-.9a1 1 0 00-1.2-.4l-1.5.6a6.9 6.9 0 00-1.6-.9l-.2-1.6zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
  </svg>
);

const Back = (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
    <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
  </svg>
);

const choice = (on: boolean) => `rounded-2xl border transition-all text-left ${
  on ? 'bg-white/10 border-white/40 text-white shadow-[0_0_24px_rgba(255,255,255,0.12)]' : 'bg-white/[0.03] border-white/5 text-slate-400 hover:bg-white/10'
}`;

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
      <div className="flex items-center gap-3 mb-3 sm:mb-5">
        <button onClick={onBack} disabled={lobbyBusy} className="p-2 glass-card rounded-xl text-slate-400 hover:text-white disabled:opacity-30" aria-label="Back to the menu">{Back}</button>
        <h1 className="font-orbitron font-bold text-2xl text-white tracking-tight">NEW GAME</h1>
      </div>
      <div className="glass-card p-4 sm:p-6 rounded-3xl space-y-4 sm:space-y-6 text-left">
        <fieldset className="space-y-2" disabled={lobbyBusy}>
          <legend className={`${sectionLabel} mb-2`}>Opponent</legend>
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            {MODES.map(m => (
              <button key={m.id} aria-pressed={prefs.mode === m.id} onClick={() => onPrefs({ mode: m.id })}
                className={`py-2.5 px-3 sm:py-3 sm:px-4 ${choice(prefs.mode === m.id)} ${m.id === 'Online' ? 'col-span-2' : ''}`}>
                <div className="font-orbitron text-xs">{m.label}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{m.blurb}</div>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-400 font-mono min-h-[1.2em]">{record}</p>
        </fieldset>

        <fieldset className="space-y-2" disabled={lobbyBusy}>
          <legend className={`${sectionLabel} mb-2`}>Time limit (per player)</legend>
          <div className="grid grid-cols-4 gap-2">
            {TIME_OPTIONS.map(t => (
              <button key={t.label} aria-pressed={prefs.timeLimit === t.val} onClick={() => onPrefs({ timeLimit: t.val })}
                className={`py-2.5 sm:py-3 rounded-xl font-orbitron text-xs border transition-all ${
                  prefs.timeLimit === t.val ? 'bg-blue-500/20 border-blue-400 text-blue-300' : 'bg-white/[0.03] border-white/5 text-slate-500 hover:bg-white/10'
                }`}>
                {t.label}
              </button>
            ))}
          </div>
        </fieldset>

        <p className="text-[11px] text-slate-500 text-center">A coin flip decides who moves first.</p>

        {prefs.mode === 'Online'
          ? <OnlinePanel lobby={online} />
          : <button onClick={onStart} className="start-btn w-full py-3 sm:py-4 bg-white text-slate-950 font-orbitron font-bold text-lg rounded-2xl transition-all active:scale-95">START</button>}
      </div>
    </div>
  );
};

const Landing: React.FC<LandingProps> = ({
  prefs, onPrefs, stats, saved, online, onStart, onResume, onTutorial, onRules, onSettings, progress, daily, onDaily, onLadder, onLocker,
}) => {
  // An invite link, or an online room being set up, opens straight on the setup screen
  const [screen, setScreen] = React.useState<'home' | 'setup'>(
    () => (prefs.mode === 'Online' && (online.joinCode || online.status !== 'idle') ? 'setup' : 'home')
  );
  const streak = currentStreak(progress.dailyWins, daily.key);
  const today = progress.dailyTries[daily.key];
  const wonToday = !!today?.won;
  const rival = LADDER[Math.min(progress.ladder, LADDER.length - 1)];
  const ladderDone = progress.ladder >= LADDER.length;
  // One banner at a time: resuming wins over the tutorial nudge
  const nudgeTutorial = !prefs.tutorialDone && !saved;

  if (screen === 'setup') {
    return <Setup prefs={prefs} onPrefs={onPrefs} stats={stats} online={online} onStart={onStart} onBack={() => setScreen('home')} />;
  }

  return (
    <>
    {/* Outside the animated column, which would otherwise pin a fixed element to itself */}
      <button onClick={onSettings} className="fixed right-4 z-10 p-2.5 glass-card rounded-xl text-slate-400 hover:text-white transition-colors"
        style={{ top: 'calc(env(safe-area-inset-top, 0px) + 14px)' }} aria-label="Settings">{Gear}</button>
    <div className="w-full max-w-md my-auto text-center space-y-4 sm:space-y-6 short:space-y-3 rise-in">
      <div className="space-y-1 sm:space-y-3 short:space-y-1">
        <LogoMark />
        <h1 className="title-glow text-5xl sm:text-6xl md:text-7xl short:text-4xl font-orbitron font-bold tracking-tighter bg-clip-text text-transparent bg-gradient-to-br from-red-400 via-white to-blue-400 uppercase">
          POLYBOUND
        </h1>
        <p className="text-slate-400 uppercase tracking-[0.5em] text-xs shorter:hidden">Tactical Spatial Conquest</p>
      </div>

      {saved ? (
        <button onClick={onResume}
          className="w-full glass-card rounded-2xl px-4 py-3 sm:px-5 sm:py-4 short:py-2.5 flex items-center justify-between text-left hover:bg-white/10 transition-all border !border-emerald-400/40">
          <span>
            <span className="block font-orbitron text-sm text-emerald-300">RESUME GAME</span>
            <span className="block text-[11px] text-slate-400 mt-0.5">
              {modeLabel(saved.mode)} · move {saved.state.placedHistory.length + 1} · {saved.state.scores[1]}–{saved.state.scores[2]}
            </span>
          </span>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-emerald-300" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
            <path fillRule="evenodd" d="M7.3 4.3a1 1 0 011.4 0l5 5a1 1 0 010 1.4l-5 5a1 1 0 01-1.4-1.4L11.6 10 7.3 5.7a1 1 0 010-1.4z" clipRule="evenodd" />
          </svg>
        </button>
      ) : nudgeTutorial && (
        <button onClick={onTutorial}
          className="w-full rounded-2xl px-4 py-2.5 sm:px-5 sm:py-3 text-left border border-amber-400/40 bg-amber-500/10 hover:bg-amber-500/20 transition-all">
          <span className="block font-orbitron text-xs text-amber-300">NEW HERE?</span>
          <span className="block text-[11px] text-slate-300 mt-0.5">Learn the rules in five quick practice puzzles.</span>
        </button>
      )}

      <button onClick={onDaily}
        className={`daily-tile w-full glass-card rounded-2xl px-4 py-3 sm:px-5 sm:py-4 short:py-2.5 text-left transition-all hover:bg-white/10 border ${wonToday ? '!border-emerald-400/40' : '!border-orange-400/50'}`}>
        <span className="flex items-center justify-between gap-2">
          <span>
            <span className="block font-orbitron text-sm text-orange-300">DAILY MINI #{daily.number}</span>
            <span className="block text-[11px] text-slate-400 mt-0.5">
              {wonToday
                ? 'Won today ✓ New board tomorrow'
                : `${daily.size}×${daily.size} · ${daily.pieces.length} pieces · vs ${daily.rival.name}${today ? ` · try ${today.tries + 1}` : ''}`}
            </span>
          </span>
          <span className="flex items-center gap-1 font-orbitron text-xl text-white" aria-label={`${streak}-day streak`}>
            <Flame lit={streak > 0} className="w-6 h-6" />{streak}
          </span>
        </span>
      </button>

      <button onClick={onLadder}
        className="w-full glass-card rounded-2xl px-4 py-3 sm:px-5 sm:py-4 short:py-2.5 text-left transition-all hover:bg-white/10 border !border-violet-400/40">
        <span className="flex items-center justify-between gap-2">
          <span>
            <span className="block font-orbitron text-sm text-violet-300">LADDER</span>
            <span className="block text-[11px] text-slate-400 mt-0.5">
              {ladderDone ? 'Champion! Replay any rival' : <>Next: <span style={{ color: rival.color }}>{rival.name}</span> · {rival.title}</>}
            </span>
          </span>
          <span className="font-orbitron text-xl text-white">{Math.min(progress.ladder, LADDER.length)}/{LADDER.length}</span>
        </span>
      </button>

      <button onClick={() => setScreen('setup')}
        className="start-btn w-full py-4 short:py-3 bg-white text-slate-950 font-orbitron font-bold text-lg rounded-2xl transition-all active:scale-95">
        NEW GAME
      </button>

      <div className="flex justify-center gap-8">
        <button onClick={onRules} className="text-xs font-orbitron text-slate-400 hover:text-white uppercase tracking-widest py-2">How to Play</button>
        <button onClick={onLocker} className="text-xs font-orbitron text-amber-300/80 hover:text-amber-200 uppercase tracking-widest py-2">Locker</button>
      </div>
    </div>
    </>
  );
};

export default Landing;
