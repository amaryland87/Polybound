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

interface LandingProps {
  prefs: Prefs;
  onPrefs: (patch: Partial<Prefs>) => void;
  stats: Stats;
  saved: SavedGame | null;
  online: OnlineLobby;
  onStart: () => void;
  onResume: () => void;
  onTutorial: () => void;
  onPuzzles: () => void;
  onWeekly: () => void;
  onAwards: () => void;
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

const Landing: React.FC<LandingProps> = ({
  prefs, onPrefs, stats, saved, online, onStart, onResume, onTutorial, onPuzzles, onWeekly, onAwards, onRules, onSettings, progress, daily, onDaily, onLadder, onLocker,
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
  const achievedCount = ACHIEVEMENTS.filter(a => isAchieved(a, progress)).length;
  const puzzlesSolved = PUZZLES.filter(p => progress.puzzles.includes(p.id)).length;
  // One banner at a time: resuming wins over the tutorial nudge
  const nudgeTutorial = !prefs.tutorialDone && !saved;

  if (screen === 'setup') {
    return <Setup prefs={prefs} onPrefs={onPrefs} stats={stats} online={online} onStart={onStart} onBack={() => setScreen('home')} />;
  }

  return (
    <div className="w-full max-w-md flex flex-col flex-1">
      <div className="flex justify-end shrink-0">
        <button onClick={onSettings} className="btn3d btn-indigo btn-icon" aria-label="Settings">{Gear}</button>
      </div>
    <div className="w-full my-auto text-center">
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
            <span className="block text-[12px] font-bold text-[#8a4b00]" style={{ textShadow: 'none' }}>Learn the rules in six quick lessons.</span>
          </span>
        </button>
      )}

      <div className="relative">
      <button onClick={onDaily} className={`${tile} ${wonToday ? 'btn-green' : 'btn-orange'} pr-[92px]`}>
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
      </button>
      {/* The streak doubles as the way into the week's leaderboard */}
      <button onClick={onWeekly} aria-label={`${streak}-day streak. Open this week's leaderboard`}
        className="absolute right-3 top-1/2 -translate-y-[calc(50%+3px)] flex flex-col items-center px-2.5 py-1 rounded-2xl bg-[#1b1250]/30 hover:bg-[#1b1250]/45 text-white">
        <span className="flex items-center gap-1 font-display text-xl leading-none"><Flame lit={streak > 0} className="w-6 h-6" />{streak}</span>
        <span className="font-display text-[10px] leading-none mt-0.5 tracking-wide opacity-90">WEEK ›</span>
      </button>
      </div>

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

      <button onClick={onPuzzles} className={`${tile} btn-blue`}>
        <Badge><Ico className="w-7 h-7">{I.puzzle}</Ico></Badge>
        <span className="flex-1 min-w-0">
          <span className="block font-display text-xl leading-tight">Puzzles</span>
          <span className="block text-[12px] font-bold text-white/90 truncate" style={{ textShadow: 'none' }}>
            {puzzlesSolved === PUZZLES.length ? 'All solved! Replay any puzzle' : 'Hit the goal in one or two moves'}
          </span>
        </span>
        <span className="font-display text-xl leading-none">{puzzlesSolved}/{PUZZLES.length}</span>
      </button>

      <button onClick={() => setScreen('setup')}
        className="btn3d btn-green shine w-full py-4 short:py-3 font-display text-3xl rounded-[24px] flex items-center justify-center gap-2">
        <Ico className="w-7 h-7">{I.play}</Ico> NEW GAME
      </button>

      <div className="grid grid-cols-3 gap-2.5">
        <button onClick={onRules} className="btn3d btn-white py-2 rounded-2xl font-display text-[15px] flex flex-col items-center justify-center gap-0.5">
          <Ico className="w-5 h-5">{I.book}</Ico> How to Play
        </button>
        <button onClick={onAwards} className="btn3d btn-yellow py-2 rounded-2xl font-display text-[15px] flex flex-col items-center justify-center gap-0.5">
          <Ico className="w-5 h-5">{I.medal}</Ico> Awards {achievedCount}/{ACHIEVEMENTS.length}
        </button>
        <button onClick={onLocker} className="btn3d btn-pink py-2 rounded-2xl font-display text-[15px] flex flex-col items-center justify-center gap-0.5">
          <Ico className="w-5 h-5">{I.brush}</Ico> Locker
        </button>
      </div>
      </div>
    </div>
    </div>
  );
};

export default Landing;
