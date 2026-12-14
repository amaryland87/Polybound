// Local persistence: the game in progress, win/loss records, progress (ladder, daily streak,
// unlocks) and menu preferences.
// Every access is guarded because storage can be unavailable (private mode, blocked site data).
import { GameState, Piece, PlacedPiece, Player, ROCK, VOID, WATER, ICE, Square } from '../types';
import { isTerrainCell } from './gameLogic';
import type { QuickBoardMode } from './levels';
import { PIECES_TEMPLATE, QUICK_BOARD_SIZES, QUICK_HAND_SIZES } from '../constants';
import { replayEnclosures, withScores } from './gameLogic';
import { unlockedIds } from './cosmetics';
import { achievedIds } from './achievements';
import type { BoosterId } from './boosters';
import { kvGet, kvRemove, kvSet } from './kv';

export type Mode = 'PvP' | 'Easy' | 'Medium' | 'Hard' | 'Online' | 'Ladder' | 'Daily';
export const ALL_MODES: Mode[] = ['PvP', 'Easy', 'Medium', 'Hard', 'Online', 'Ladder', 'Daily'];

export const SAVE_SCHEMA_VERSION = 1;

export interface SavedGame {
  schemaVersion?: number;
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
  boardSize: number; // Quick Match board side length
  handSize: number;  // Quick Match pieces per player
  boardMode: QuickBoardMode; // Quick Match board shape & obstacle preset
  showHints: boolean;
  tutorialDone: boolean;
  theme: string;
  skin: string;
  reduceMotion: boolean; // calmer animations even when the device doesn't ask for it
}

// One day of the daily challenge. A try counts as soon as the game starts, so leaving a losing game
// can't win back a try. `results` holds each finished game as "W41-30", "L28-33" or "D30-30", and
// `moves` the share row of the last one. A Daily Puzzle try is just "W" or "L".
export interface DailyDay {
  tries: number;
  best: number;
  won: boolean;
  results?: string[];
  moves?: string;
}

export interface Progress {
  ladder: number;        // levels cleared in order; the next level to play is this index
  wins: number;          // wins against the AI or online
  games: number;
  enclosures: number;    // enemy pieces you enclosed
  coreSquares: number;   // Core squares held at the end of your games
  bestScore: number;
  dailyWins: string[];   // date keys of daily challenges won
  dailyTries: Record<string, DailyDay>;
  seen: string[];        // cosmetics already announced as unlocked
  puzzles: string[];     // ids of puzzles solved
  achieved: string[];    // achievement ids already announced
  stars: Record<number, number>; // best stars per level index
}

const KEYS = { game: 'polybound-game-v1', stats: 'polybound-stats-v1', prefs: 'polybound-prefs-v1', progress: 'polybound-progress-v1', seenMechanics: 'polybound-seen-mechanics-v1', online: 'polybound-online-v1' };
const MAX_UNDO = 30;
const FALLBACK_UNDO = 5;
const VALID_SAVE_MODES = new Set<string>(['PvP', 'Easy', 'Medium', 'Hard', 'Ladder', 'Daily']);
const TEMPLATE_BY_ID = new Map(PIECES_TEMPLATE.map(p => [p.id, p]));

// Compact representation of an undo snapshot that is a clean prefix of state.placedHistory
interface CompactUndoEntry {
  _c: 1;
  h: number; // placedHistory length
  p: Player;
  t: number;
  m: { 1: number; 2: number };
  s: Player | null;
  l: number | null;
  i?: { 1: number; 2: number }; // cracked ice shattered so far
}

type PersistedUndo = CompactUndoEntry | GameState;

interface PersistedGame extends Omit<SavedGame, 'undo'> {
  schemaVersion: number;
  undo: PersistedUndo[];
}

function read<T>(key: string): T | null {
  try {
    const raw = kvGet(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    if (value === null) return kvRemove(key);
    return kvSet(key, JSON.stringify(value));
  } catch {
    return false;
  }
}

function isValidPiece(p: unknown): p is Piece {
  if (!p || typeof p !== 'object') return false;
  const o = p as Record<string, unknown>;
  return typeof o.id === 'string' && typeof o.size === 'number' && Array.isArray(o.shape);
}

function isValidPlacedPiece(p: unknown): p is PlacedPiece {
  if (!p || typeof p !== 'object') return false;
  const o = p as Record<string, unknown>;
  return (
    typeof o.id === 'string' &&
    (o.playerId === 1 || o.playerId === 2) &&
    typeof o.instanceId === 'string' &&
    !!o.origin && typeof o.origin === 'object' &&
    typeof (o.origin as Record<string, unknown>).x === 'number' &&
    typeof (o.origin as Record<string, unknown>).y === 'number' &&
    Array.isArray(o.shape)
  );
}

function isValidBoard(b: unknown): b is Square[][] {
  if (!Array.isArray(b) || b.length < 4 || b.length > 32) return false;
  const n = b.length;
  return b.every(
    row =>
      Array.isArray(row) &&
      row.length === n &&
      row.every(cell => cell === null || cell === ROCK || cell === VOID || cell === WATER || cell === ICE || cell === 1 || cell === 2)
  );
}

function isValidGameState(s: unknown): s is GameState {
  if (!s || typeof s !== 'object') return false;
  const g = s as Record<string, unknown>;
  if (!isValidBoard(g.board)) return false;
  if (g.currentPlayer !== 1 && g.currentPlayer !== 2) return false;
  if (typeof g.turn !== 'number' || !Number.isFinite(g.turn) || g.turn < 0) return false;
  if (typeof g.gameOver !== 'boolean') return false;
  if (!Array.isArray(g.player1Pieces) || !g.player1Pieces.every(isValidPiece)) return false;
  if (!Array.isArray(g.player2Pieces) || !g.player2Pieces.every(isValidPiece)) return false;
  if (!Array.isArray(g.placedHistory) || !g.placedHistory.every(isValidPlacedPiece)) return false;
  if (!Array.isArray(g.surrounded) || !g.surrounded.every(id => typeof id === 'string')) return false;
  // Saves from before sealed pieces existed have no list: treat it as empty
  if (g.sealed === undefined) g.sealed = [];
  if (!Array.isArray(g.sealed) || !g.sealed.every(id => typeof id === 'string')) return false;
  if (!g.timers || typeof g.timers !== 'object') return false;
  const timers = g.timers as Record<string, unknown>;
  if (typeof timers[1] !== 'number' || typeof timers[2] !== 'number') return false;
  if (g.timeLimit !== null && typeof g.timeLimit !== 'number') return false;
  return true;
}

function isCompactUndo(u: unknown): u is CompactUndoEntry {
  if (!u || typeof u !== 'object') return false;
  const c = u as Record<string, unknown>;
  if (c._c !== 1) return false;
  if (typeof c.h !== 'number' || c.h < 0 || !Number.isInteger(c.h)) return false;
  if (c.p !== 1 && c.p !== 2) return false;
  if (typeof c.t !== 'number' || c.t < 0) return false;
  if (!c.m || typeof c.m !== 'object') return false;
  const m = c.m as Record<string, unknown>;
  if (typeof m[1] !== 'number' || typeof m[2] !== 'number') return false;
  if (c.s !== null && c.s !== 1 && c.s !== 2) return false;
  if (c.l !== null && typeof c.l !== 'number') return false;
  return true;
}

function replayBoard(baseBoard: Square[][], history: PlacedPiece[]): Square[][] {
  const board = baseBoard.map(row => row.map(cell => (isTerrainCell(cell) ? cell : null) as Square));
  for (const placed of history) {
    for (const c of placed.shape) {
      const x = c.x + placed.origin.x;
      const y = c.y + placed.origin.y;
      if (board[y]?.[x] === null) board[y][x] = placed.playerId;
    }
  }
  return board;
}

function boardsEqual(a: Square[][], b: Square[][]): boolean {
  if (a.length !== b.length) return false;
  for (let y = 0; y < a.length; y++) {
    for (let x = 0; x < a[y].length; x++) {
      if (a[y][x] !== b[y][x]) return false;
    }
  }
  return true;
}

function canCompactSnapshot(snap: GameState, current: GameState): boolean {
  const h = snap.placedHistory.length;
  if (h > current.placedHistory.length || snap.gameOver) return false;
  for (let i = 0; i < h; i++) {
    if (snap.placedHistory[i].instanceId !== current.placedHistory[i].instanceId) return false;
  }
  // Ensure any pieces removed after `snap` can be restored cleanly from PIECES_TEMPLATE
  for (let i = h; i < current.placedHistory.length; i++) {
    if (!TEMPLATE_BY_ID.has(current.placedHistory[i].id)) return false;
  }
  const replayed = replayBoard(current.board, current.placedHistory.slice(0, h));
  return boardsEqual(replayed, snap.board);
}

function rehydrateUndo(entry: CompactUndoEntry, current: GameState): GameState | null {
  if (entry.h > current.placedHistory.length) return null;
  const history = current.placedHistory.slice(0, entry.h);
  const board = replayBoard(current.board, history);
  const p1 = [...current.player1Pieces];
  const p2 = [...current.player2Pieces];
  const p1Ids = new Set(p1.map(p => p.id));
  const p2Ids = new Set(p2.map(p => p.id));
  // Restore pieces played after this snapshot back into their owner's hand
  for (let i = current.placedHistory.length - 1; i >= entry.h; i--) {
    const placed = current.placedHistory[i];
    const tpl = TEMPLATE_BY_ID.get(placed.id);
    const restored: Piece = tpl ?? { id: placed.id, shape: placed.shape, size: placed.shape.length };
    if (placed.playerId === 1 && !p1Ids.has(restored.id)) {
      p1.push(restored);
      p1Ids.add(restored.id);
    } else if (placed.playerId === 2 && !p2Ids.has(restored.id)) {
      p2.push(restored);
      p2Ids.add(restored.id);
    }
  }
  const { surrounded, sealed } = replayEnclosures(board, history);
  return withScores({
    board,
    currentPlayer: entry.p,
    turn: entry.t,
    scores: { 1: 0, 2: 0 },
    breakdown: current.breakdown,
    player1Pieces: p1,
    player2Pieces: p2,
    placedHistory: history,
    surrounded,
    sealed,
    gameOver: false,
    endReason: null,
    winner: null,
    skipped: entry.s,
    lastPlacement: history.length ? history[history.length - 1] : null,
    timeLimit: entry.l,
    timers: { 1: entry.m[1], 2: entry.m[2] },
    gems: current.gems,
    shattered: entry.i,
  });
}

export function loadGame(): SavedGame | null {
  const saved = read<PersistedGame>(KEYS.game);
  if (!saved || typeof saved !== 'object') return null;
  if (saved.schemaVersion !== undefined && saved.schemaVersion !== SAVE_SCHEMA_VERSION) return null;
  if (typeof saved.mode !== 'string' || !VALID_SAVE_MODES.has(saved.mode)) return null;
  if (!isValidGameState(saved.state) || saved.state.gameOver) return null;
  if (!Array.isArray(saved.undo)) return null;

  const undo: GameState[] = [];
  for (const entry of saved.undo) {
    if (isCompactUndo(entry)) {
      const rehydrated = rehydrateUndo(entry, saved.state);
      if (!rehydrated) return null;
      undo.push(rehydrated);
    } else if (isValidGameState(entry)) {
      undo.push(entry);
    } else {
      return null;
    }
  }

  return {
    ...saved,
    schemaVersion: SAVE_SCHEMA_VERSION,
    undo,
  };
}

export function saveGame(game: SavedGame | null): boolean {
  if (!game) return write(KEYS.game, null);
  const sliced = game.undo.slice(-MAX_UNDO);
  let fullFallbacks = 0;
  const compacted: PersistedUndo[] = [];
  for (let i = sliced.length - 1; i >= 0; i--) {
    const snap = sliced[i];
    if (canCompactSnapshot(snap, game.state)) {
      compacted.unshift({
        _c: 1,
        h: snap.placedHistory.length,
        p: snap.currentPlayer,
        t: snap.turn,
        m: { 1: snap.timers[1], 2: snap.timers[2] },
        s: snap.skipped,
        l: snap.timeLimit,
        ...(snap.shattered ? { i: snap.shattered } : {}),
      });
    } else if (fullFallbacks < FALLBACK_UNDO) {
      fullFallbacks++;
      compacted.unshift(snap);
    }
  }

  const payload: PersistedGame = {
    ...game,
    schemaVersion: SAVE_SCHEMA_VERSION,
    undo: compacted,
  };
  if (write(KEYS.game, payload)) return true;
  // Retry with minimal undo history if storage quota was tight
  return write(KEYS.game, { ...payload, undo: compacted.slice(-FALLBACK_UNDO) });
}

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
  boardSize: 14,
  handSize: PIECES_TEMPLATE.length,
  boardMode: 'classic',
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
  if (!QUICK_BOARD_SIZES.includes(prefs.boardSize)) prefs.boardSize = DEFAULT_PREFS.boardSize;
  if (!QUICK_HAND_SIZES.includes(prefs.handSize)) prefs.handSize = DEFAULT_PREFS.handSize;
  if (!(['classic', 'shaped', 'water-ice', 'mix'] as const).includes(prefs.boardMode)) prefs.boardMode = DEFAULT_PREFS.boardMode;
  return prefs;
}
export const savePrefs = (prefs: Prefs) => write(KEYS.prefs, prefs);

export function loadSeenMechanics(): string[] {
  const saved = read<unknown>(KEYS.seenMechanics);
  return Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : [];
}

export function markMechanicsSeen(ids: string[]): void {
  if (!ids.length) return;
  const next = Array.from(new Set([...loadSeenMechanics(), ...ids]));
  write(KEYS.seenMechanics, next);
}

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
  // Daily only: this try's result for the share ("W41-30" for a Daily Mini, "W" or "L" for a Daily
  // Puzzle). Giving it means the try was already spent by startDailyTry.
  dailyResult?: string;
  moves?: string;         // daily only: the share row of this game's moves
}

export interface RecordOutcome {
  progress: Progress;
  unlocked: string[];   // cosmetics unlocked by this game
  achieved: string[];   // achievements reached by this game
  ladderUp: boolean;    // cleared the next level for the first time
  dailyFirstWin: boolean;
  firstThreeStar: boolean; // earned 3 stars on this level for the first time
}

// Keep the per-day notes small; wins are kept for streaks
function pruneDaily(p: Progress) {
  const days = Object.keys(p.dailyTries).sort();
  for (const d of days.slice(0, Math.max(0, days.length - 60))) delete p.dailyTries[d];
  p.dailyWins = p.dailyWins.slice(-800);
}

// Spends one of the day's daily tries as a Daily Mini game starts
export function startDailyTry(key: string): Progress {
  const p = loadProgress();
  const t = p.dailyTries[key] ?? { tries: 0, best: 0, won: false };
  p.dailyTries = { ...p.dailyTries, [key]: { ...t, tries: t.tries + 1 } };
  pruneDaily(p);
  saveProgress(p);
  return p;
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
    const results = g.dailyResult === undefined ? t.results : [...(t.results ?? []), g.dailyResult];
    p.dailyTries[g.daily] = {
      // Tries started through startDailyTry are already counted; anything else counts now
      tries: g.dailyResult === undefined ? t.tries + 1 : Math.max(t.tries, results!.length),
      best: Math.max(t.best, g.score),
      won: t.won || g.won,
      ...(results ? { results } : {}),
      ...(g.moves !== undefined ? { moves: g.moves } : t.moves !== undefined ? { moves: t.moves } : {}),
    };
    if (dailyFirstWin) p.dailyWins.push(g.daily);
    pruneDaily(p);
  }
  const unlocked = unlockedIds(p).filter(id => !before.seen.includes(id));
  p.seen = [...before.seen, ...unlocked];
  const achieved = newAchievements(p);
  saveProgress(p);
  return { progress: p, unlocked, achieved, ladderUp, dailyFirstWin, firstThreeStar };
}

// ---- Online game in progress ----
// Kept so that a page the phone closed in the background (a long call, low memory) can reopen straight into the
// game and find the other player again. `link` is the connection's own state, see LinkSnapshot in online.ts.

export const ONLINE_SAVE_KEY = KEYS.online;

export interface SavedOnlineGame<L = unknown> {
  tab: string; // the window playing it; another window that takes it over writes its own
  state: GameState;
  link: L;
}

export function saveOnlineGame(game: SavedOnlineGame): boolean {
  return write(KEYS.online, game);
}

// Only clears the save if this window still owns it
export function clearOnlineGame(tab: string): void {
  const saved = read<SavedOnlineGame>(KEYS.online);
  if (saved && saved.tab === tab) write(KEYS.online, null);
}

export function parseOnlineGame(raw: unknown): SavedOnlineGame | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Record<string, unknown>;
  if (typeof g.tab !== 'string' || !isValidGameState(g.state) || g.state.gameOver || !g.link) return null;
  return { tab: g.tab, state: g.state, link: g.link };
}

export function loadOnlineGame(): SavedOnlineGame | null {
  return parseOnlineGame(read<unknown>(KEYS.online));
}
