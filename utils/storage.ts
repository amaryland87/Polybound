// Local persistence: the game in progress, win/loss records, progress (ladder, daily streak,
// unlocks) and menu preferences.
// Every access is guarded because storage can be unavailable (private mode, blocked site data).
import { GameState } from '../types';
import { unlockedIds } from './cosmetics';
import { achievedIds } from './achievements';
import type { BoosterId } from './boosters';

export type Mode = 'PvP' | 'Easy' | 'Medium' | 'Hard' | 'Online' | 'Ladder' | 'Daily';
export const ALL_MODES: Mode[] = ['PvP', 'Easy', 'Medium', 'Hard', 'Online', 'Ladder', 'Daily'];

export interface SavedGame {
  mode: Exclude<Mode, 'Online'>;
  state: GameState;
  undo: GameState[];
  ladder?: number; // rung of a ladder game
  daily?: string;  // date key of a daily challenge
  usedBoosters?: BoosterId[];
}

export interface Record3 {
  wins: number;
  losses: number;
  draws: number;
}
// For local 1v1 games, "wins" are Crimson wins and "losses" Cobalt wins
export type Stats = Record<Mode, Record3>;

export interface Prefs {
  mode: Mode;
  timeLimit: number | null;
  showHints: boolean;
  tutorialDone: boolean;
  theme: string;
  skin: string;
  reduceMotion: boolean; // calmer animations even when the device doesn't ask for it
}

export interface Progress {
  ladder: number;        // levels cleared in order; the next level to play is this index
  wins: number;          // wins against the AI or online
  games: number;
  enclosures: number;    // enemy pieces you enclosed
  coreSquares: number;   // Core squares held at the end of your games
  bestScore: number;
  dailyWins: string[];   // date keys of daily challenges won
  dailyTries: Record<string, { tries: number; best: number; won: boolean }>;
  seen: string[];        // cosmetics already announced as unlocked
  puzzles: string[];     // ids of puzzles solved
  achieved: string[];    // achievement ids already announced
  stars: Record<number, number>; // best stars per level index
}

const KEYS = { game: 'polybound-game-v1', stats: 'polybound-stats-v1', prefs: 'polybound-prefs-v1', progress: 'polybound-progress-v1' };
const MAX_UNDO = 30;

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or unavailable; the game still works without it
  }
}

export function loadGame(): SavedGame | null {
  const saved = read<SavedGame>(KEYS.game);
  if (!saved?.state?.board || saved.state.gameOver || !Array.isArray(saved.undo)) return null;
  return saved;
}

export const saveGame = (game: SavedGame | null) =>
  write(KEYS.game, game && { ...game, undo: game.undo.slice(-MAX_UNDO) });

const emptyRecord = (): Record3 => ({ wins: 0, losses: 0, draws: 0 });

export function loadStats(): Stats {
  const saved = read<Partial<Stats>>(KEYS.stats) ?? {};
  return Object.fromEntries(ALL_MODES.map(m => [m, { ...emptyRecord(), ...saved[m] }])) as Stats;
}

export function recordResult(mode: Mode, result: keyof Record3): Stats {
  const stats = loadStats();
  stats[mode] = { ...stats[mode], [result]: stats[mode][result] + 1 };
  write(KEYS.stats, stats);
  return stats;
}

export const DEFAULT_PREFS: Prefs = {
  mode: 'Medium',
  timeLimit: 360,
  showHints: true,
  tutorialDone: false,
  theme: 'midnight',
  skin: 'classic',
  reduceMotion: false,
};

export function loadPrefs(): Prefs {
  // Keep only known settings (older versions also stored a first-move choice)
  const saved = read<Record<string, unknown>>(KEYS.prefs) ?? {};
  const known = Object.fromEntries(Object.keys(DEFAULT_PREFS).filter(k => k in saved).map(k => [k, saved[k]]));
  const prefs = { ...DEFAULT_PREFS, ...known } as Prefs;
  // The daily and ladder modes are started from their own buttons, never from the setup screen
  if (prefs.mode === 'Ladder' || prefs.mode === 'Daily') prefs.mode = DEFAULT_PREFS.mode;
  return prefs;
}
export const savePrefs = (prefs: Prefs) => write(KEYS.prefs, prefs);

const EMPTY_PROGRESS: Progress = {
  ladder: 0, wins: 0, games: 0, enclosures: 0, coreSquares: 0, bestScore: 0, dailyWins: [], dailyTries: {}, seen: [], puzzles: [], achieved: [], stars: {},
};

export function loadProgress(): Progress {
  const saved = read<Partial<Progress>>(KEYS.progress) ?? {};
  const p = { ...EMPTY_PROGRESS, ...saved };
  // Whatever is unlocked on first load (e.g. the defaults) isn't news
  if (!saved.seen) p.seen = unlockedIds(p);
  if (!saved.achieved) p.achieved = achievedIds(p);
  return p;
}

export const saveProgress = (p: Progress) => write(KEYS.progress, p);

// Marks achievements reached since they were last announced, and returns their ids
function newAchievements(p: Progress): string[] {
  const fresh = achievedIds(p).filter(id => !p.achieved.includes(id));
  p.achieved = [...p.achieved, ...fresh];
  return fresh;
}

// Records a solved puzzle; returns the updated progress and any achievement it completed
export function markPuzzleSolved(id: string): { progress: Progress; achieved: string[] } {
  const p = loadProgress();
  if (!p.puzzles.includes(id)) p.puzzles = [...p.puzzles, id];
  const achieved = newAchievements(p);
  saveProgress(p);
  return { progress: p, achieved };
}

// Marks Level 1 (the 6-lesson interactive tutorial) as cleared with 3 stars, unlocking Level 2
export function completeTutorialLevel(): { progress: Progress; ladderUp: boolean; achieved: string[] } {
  const p = loadProgress();
  const ladderUp = p.ladder === 0;
  if (ladderUp) p.ladder = 1;
  p.stars = { ...p.stars, 0: Math.max(p.stars[0] ?? 0, 3) };
  const achieved = newAchievements(p);
  saveProgress(p);
  return { progress: p, ladderUp, achieved };
}

export interface GameRecord {
  won: boolean;
  score: number;
  enclosures: number;
  core: number;
  ladder?: number; // level index played
  levelStars?: number; // stars earned on that level (0: lost or goal missed)
  daily?: string;  // date key played
}

export interface RecordOutcome {
  progress: Progress;
  unlocked: string[];   // cosmetics unlocked by this game
  achieved: string[];   // achievements reached by this game
  ladderUp: boolean;    // cleared the next level for the first time
  dailyFirstWin: boolean;
  firstThreeStar: boolean; // earned 3 stars on this level for the first time
}

// Folds a finished game into the player's progress and reports anything new
export function recordGame(g: GameRecord): RecordOutcome {
  const before = loadProgress();
  const p: Progress = {
    ...before,
    games: before.games + 1,
    wins: before.wins + (g.won ? 1 : 0),
    enclosures: before.enclosures + g.enclosures,
    coreSquares: before.coreSquares + g.core,
    bestScore: Math.max(before.bestScore, g.score),
    dailyWins: [...before.dailyWins],
    dailyTries: { ...before.dailyTries },
  };
  // A level counts as cleared when it earned at least one star (won, with its goal met)
  const cleared = g.ladder !== undefined && (g.levelStars ?? (g.won ? 1 : 0)) > 0;
  const ladderUp = cleared && g.ladder === before.ladder;
  const firstThreeStar = cleared && g.ladder !== undefined && (g.levelStars ?? 0) >= 3 && (before.stars[g.ladder] ?? 0) < 3;
  if (ladderUp) p.ladder = before.ladder + 1;
  if (cleared && g.ladder !== undefined) {
    p.stars = { ...before.stars, [g.ladder]: Math.max(before.stars[g.ladder] ?? 0, g.levelStars ?? 1) };
  }
  let dailyFirstWin = false;
  if (g.daily) {
    const t = p.dailyTries[g.daily] ?? { tries: 0, best: 0, won: false };
    dailyFirstWin = g.won && !t.won;
    p.dailyTries[g.daily] = { tries: t.tries + 1, best: Math.max(t.best, g.score), won: t.won || g.won };
    if (dailyFirstWin) p.dailyWins.push(g.daily);
    // Keep the per-day notes small; wins are kept for streaks
    const days = Object.keys(p.dailyTries).sort();
    for (const d of days.slice(0, Math.max(0, days.length - 60))) delete p.dailyTries[d];
    p.dailyWins = p.dailyWins.slice(-800);
  }
  const unlocked = unlockedIds(p).filter(id => !before.seen.includes(id));
  p.seen = [...before.seen, ...unlocked];
  const achieved = newAchievements(p);
  saveProgress(p);
  return { progress: p, unlocked, achieved, ladderUp, dailyFirstWin, firstThreeStar };
}
