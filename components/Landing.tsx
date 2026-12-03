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

const sectionLabel = 'font-display text-[15px] text-white txt-soft';

// Decorative logo made of the game's own pieces
const LogoMark: React.FC = () => {
  const pieces = [PIECES_TEMPLATE[13], PIECES_TEMPLATE[16], PIECES_TEMPLATE[9]];
  return (
    <div className="flex items-end justify-center gap-2 -mb-1 float-slow shorter:hidden [&_svg]:w-12 [&_svg]:h-12 sm:[&_svg]:w-16 sm:[&_svg]:h-16 drop-shadow-[0_6px_0_rgba(27,18,80,0.35)]" aria-hidden>
      <div className="rotate-[-14deg] translate-y-1"><PieceGlyph piece={pieces[0]} player={1} size={64} /></div>
      <div className="-translate-y-3"><PieceGlyph piece={pieces[1]} player={2} size={64} /></div>
      <div className="rotate-[12deg] translate-y-1"><PieceGlyph piece={pieces[2]} player={1} size={64} /></div>
    </div>
  );
};

// The title: chunky gold letters with a dark outline and a dropped shadow
const Wordmark: React.FC = () => (
  <svg viewBox="-10 -6 380 96" className="w-[290px] sm:w-[400px] short:w-[250px] h-auto mx-auto overflow-visible" role="img" aria-label="Polybound">
    <defs>
      <linearGradient id="wm-fill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fffbd0" />
        <stop offset="0.45" stopColor="#ffd23f" />
        <stop offset="1" stopColor="#ff8a00" />
      </linearGradient>
    </defs>
    <g fontFamily="'Lilita One', sans-serif" fontSize={76} textAnchor="middle">
      <text x={180} y={78} textLength={340} lengthAdjust="spacingAndGlyphs" fill="#1b1250" stroke="#1b1250" strokeWidth={14} strokeLinejoin="round">POLYBOUND</text>
      <text x={180} y={70} textLength={340} lengthAdjust="spacingAndGlyphs" fill="url(#wm-fill)" stroke="#1b1250" strokeWidth={10} strokeLinejoin="round" paintOrder="stroke">POLYBOUND</text>
    </g>
  </svg>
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
            <div className="panel-light rounded-2xl py-2 font-display text-4xl tracking-[0.3em] select-all">{lobby.code}</div>
            <button onClick={copy} className="btn3d btn-blue w-full py-3 rounded-2xl font-display text-lg">
              Share invite link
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
  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
    <path fillRule="evenodd" d="M11.5 1.9a1 1 0 00-1-.9h-1a1 1 0 00-1 .9l-.2 1.6a6.9 6.9 0 00-1.6.9l-1.5-.6a1 1 0 00-1.2.4l-.5.9a1 1 0 00.2 1.3l1.3 1a7 7 0 000 1.8l-1.3 1a1 1 0 00-.2 1.3l.5.9a1 1 0 001.2.4l1.5-.6c.5.4 1 .7 1.6.9l.2 1.6a1 1 0 001 .9h1a1 1 0 001-.9l.2-1.6c.6-.2 1.1-.5 1.6-.9l1.5.6a1 1 0 001.2-.4l.5-.9a1 1 0 00-.2-1.3l-1.3-1a7 7 0 000-1.8l1.3-1a1 1 0 00.2-1.3l-.5-.9a1 1 0 00-1.2-.4l-1.5.6a6.9 6.9 0 00-1.6-.9l-.2-1.6zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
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
      <button onClick={onSettings} className="btn3d btn-indigo btn-icon fixed right-4 z-10"
        style={{ top: 'calc(env(safe-area-inset-top, 0px) + 14px)' }} aria-label="Settings">{Gear}</button>
    <div className="w-full max-w-md my-auto text-center">
      <div className="mb-4 short:mb-2 rise-in">
        <LogoMark />
        <Wordmark />
        <p className="inline-block mt-1 px-3 py-0.5 rounded-full bg-[#1b1250]/35 text-[12px] font-extrabold text-white/90 shorter:hidden">Claim the Core · Box them in</p>
      </div>

      <div className="stagger space-y-3.5 short:space-y-3">
      {saved ? (
        <button onClick={onResume} className={`${tile} btn-green`}>
          <Badge><Ico>{I.play}</Ico></Badge>
          <span className="flex-1 min-w-0">
            <span className="block font-display text-xl leading-tight">Resume game</span>
            <span className="block text-[12px] font-bold text-white/90" style={{ textShadow: 'none' }}>
              {modeLabel(saved.mode)} · move {saved.state.placedHistory.length + 1} · {saved.state.scores[1]}–{saved.state.scores[2]}
            </span>
          </span>
        </button>
      ) : nudgeTutorial && (
        <button onClick={onTutorial} className={`${tile} btn-yellow`}>
          <Badge><Ico className="w-6 h-6 text-[#8a4b00]">{I.school}</Ico></Badge>
          <span className="flex-1 min-w-0">
            <span className="block font-display text-xl leading-tight">New here?</span>
            <span className="block text-[12px] font-bold text-[#8a4b00]" style={{ textShadow: 'none' }}>Learn the rules in five quick practice puzzles.</span>
          </span>
        </button>
      )}

      <button onClick={onDaily} className={`${tile} ${wonToday ? 'btn-green' : 'btn-orange'}`}>
        <Badge>
          <span className="relative flex items-center justify-center">
            <Ico className="w-8 h-8">{I.calendar}</Ico>
            <span className="absolute top-[13px] font-display text-[11px] leading-none text-[#b5430a]" style={{ textShadow: 'none' }}>{daily.number}</span>
          </span>
        </Badge>
        <span className="flex-1 min-w-0">
          <span className="block font-display text-xl leading-tight">Daily Mini #{daily.number}</span>
          <span className="block text-[12px] font-bold text-white/90 truncate" style={{ textShadow: 'none' }}>
            {wonToday
              ? 'Won today ✓ New board tomorrow'
              : `${daily.size}×${daily.size} · ${daily.pieces.length} pieces · vs ${daily.rival.name}${today ? ` · try ${today.tries + 1}` : ''}`}
          </span>
        </span>
        <span className="flex items-center gap-1 pl-1.5 pr-2.5 py-1 rounded-full bg-[#1b1250]/30 font-display text-xl" aria-label={`${streak}-day streak`}>
          <Flame lit={streak > 0} className="w-6 h-6" />{streak}
        </span>
      </button>

      <button onClick={onLadder} className={`${tile} btn-purple`}>
        <Badge><Ico className="w-7 h-7">{I.trophy}</Ico></Badge>
        <span className="flex-1 min-w-0">
          <span className="block font-display text-xl leading-tight">Ladder</span>
          <span className="block text-[12px] font-bold text-white/90 truncate" style={{ textShadow: 'none' }}>
            {ladderDone ? 'Champion! Replay any rival' : <>Next: <span className="font-extrabold text-[#fff071]">{rival.name}</span> · {rival.title}</>}
          </span>
        </span>
        <span className="flex flex-col items-end gap-1">
          <span className="font-display text-xl leading-none">{Math.min(progress.ladder, LADDER.length)}/{LADDER.length}</span>
          <span className="flex gap-[3px]" aria-hidden>
            {LADDER.map((_, i) => <span key={i} className={`w-1.5 h-1.5 rounded-full ${i < progress.ladder ? 'bg-[#fff071]' : 'bg-white/30'}`} />)}
          </span>
        </span>
      </button>

      <button onClick={() => setScreen('setup')}
        className="btn3d btn-green shine w-full py-4 short:py-3 font-display text-3xl rounded-[24px] flex items-center justify-center gap-2">
        <Ico className="w-7 h-7">{I.play}</Ico> NEW GAME
      </button>

      <div className="grid grid-cols-2 gap-3">
        <button onClick={onRules} className="btn3d btn-white py-2.5 rounded-2xl font-display text-[17px] flex items-center justify-center gap-2">
          <Ico className="w-5 h-5">{I.book}</Ico> How to Play
        </button>
        <button onClick={onLocker} className="btn3d btn-pink py-2.5 rounded-2xl font-display text-[17px] flex items-center justify-center gap-2">
          <Ico className="w-5 h-5">{I.brush}</Ico> Locker
        </button>
      </div>
      </div>
    </div>
    </>
  );
};

export default Landing;
