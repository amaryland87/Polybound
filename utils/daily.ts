// The daily challenge: a quick mini game on a smaller board with a smaller hand. Everything about a
// day's game comes from its date, so every player gets the same board, pieces and rival on the same
// calendar day, with no server involved.
import { Piece, Point } from '../types';
import { PIECES_TEMPLATE } from '../constants';
import { isInCore } from './gameLogic';
import { LADDER, Rival } from './ladder';
import { PUZZLES, Puzzle } from './puzzles';

// Local calendar date as YYYY-MM-DD
export function dateKey(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const dayNumber = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
};

export const shiftKey = (key: string, days: number) => {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + days));
};

// Challenge number shown to players: #1 was the first day the challenge existed
const FIRST_DAY = dayNumber('2026-12-01');
export const challengeNumber = (key: string) => dayNumber(key) - FIRST_DAY + 1;

// Small, fast seeded generator (mulberry32)
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Rock clusters: shapes of 1–3 squares
const CLUSTERS: Point[][] = [
  [{ x: 0, y: 0 }],
  [{ x: 0, y: 0 }, { x: 1, y: 0 }],
  [{ x: 0, y: 0 }, { x: 0, y: 1 }],
  [{ x: 0, y: 0 }, { x: 1, y: 1 }],
  [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }],
  [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }],
];

// The mini game's board size and hand
export const DAILY_SIZE = 10;

export interface DailyChallenge {
  key: string;
  number: number;
  size: number;
  pieces: Piece[]; // both players get the same hand
  rocks: Point[];
  rivalIndex: number;
  rival: Rival;
  puzzle: Puzzle | null; // non-null on Daily Puzzle days (every 3rd day)
}

export function dailyChallenge(key: string = dateKey()): DailyChallenge {
  const rand = seededRandom(hash(`polybound:${key}`));
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  const taken = new Set<string>();
  const rocks: Point[] = [];
  const n = DAILY_SIZE;
  const free = (p: Point) =>
    // Keep both home rows and the rows next to them clear so every opening still works
    p.x >= 0 && p.x < n && p.y >= 2 && p.y < n - 2 && !taken.has(`${p.x},${p.y}`);
  const coreRocks = () => rocks.filter(r => isInCore(r.x, r.y, n)).length;

  // Rocks come in pairs, mirrored through the centre, so neither side gets the easier board
  const clusters = 2 + Math.floor(rand() * 2);
  let placed = 0;
  for (let tries = 0; placed < clusters && tries < 80; tries++) {
    const shape = pick(CLUSTERS);
    const at = { x: Math.floor(rand() * n), y: 2 + Math.floor(rand() * (n / 2 - 2)) };
    const cells = shape.map(c => ({ x: c.x + at.x, y: c.y + at.y }));
    const mirrored = cells.map(c => ({ x: n - 1 - c.x, y: n - 1 - c.y }));
    const all = [...cells, ...mirrored];
    if (!all.every(free)) continue;
    // A rock or two in the Core makes it interesting; more would kill it
    const inCore = all.filter(c => isInCore(c.x, c.y, n)).length;
    if (inCore && coreRocks() + inCore > 2) continue;
    const keys = new Set(all.map(c => `${c.x},${c.y}`));
    if (keys.size !== all.length) continue; // overlaps its own mirror
    for (const c of all) {
      taken.add(`${c.x},${c.y}`);
      rocks.push(c);
    }
    placed++;
  }

  // A mid-ladder rival: tough enough to matter, beatable on a coffee break
  const rivalIndex = 1 + Math.floor(rand() * 5);

  // Nine pieces: the 1, the 2, a 3, three 4s, two 5s and a bridge
  const byId = (id: string) => PIECES_TEMPLATE.find(p => p.id === id)!;
  const take = (ids: string[], count: number) => {
    const pool = [...ids];
    const out: string[] = [];
    while (out.length < count) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
    return out;
  };
  const ids = [
    '1-1', '2-1',
    ...take(['3-1', '3-2'], 1),
    ...take(['4-1', '4-2', '4-3', '4-4', '4-5'], 3),
    ...take(['5-1', '5-2', '5-3', '5-4', '5-5', 'A-1', 'A-2'], 2),
    ...take(['B-1', 'B-2'], 1),
  ];
  // Keep the tray in the usual small-to-big order
  const pieces = PIECES_TEMPLATE.filter(p => ids.includes(p.id)).map(p => byId(p.id));
  const num = challengeNumber(key);
  // Every 3rd day is a tactical Daily Puzzle instead of a Daily Mini match
  const puzzle = num % 3 === 0
    ? PUZZLES[((Math.floor(num / 3) % PUZZLES.length) + PUZZLES.length) % PUZZLES.length]
    : null;

  return { key, number: num, size: n, pieces, rocks, rivalIndex, rival: LADDER[rivalIndex], puzzle };
}

// Deterministic turn order for the Daily Challenge. Always returns 1 (player moves first) so
// every player faces identical opening conditions on a shared date without coin-flip variance.
export function dailyFirstPlayer(_key: string = dateKey()): 1 | 2 {
  return 1;
}

// Days in a row with a win, counting back from today (or yesterday, if today isn't won yet)
export function currentStreak(wins: string[], today: string = dateKey()): number {
  const won = new Set(wins);
  let day = won.has(today) ? today : shiftKey(today, -1);
  let streak = 0;
  while (won.has(day)) {
    streak++;
    day = shiftKey(day, -1);
  }
  return streak;
}

export function bestStreak(wins: string[]): number {
  const days = [...new Set(wins)].map(dayNumber).sort((a, b) => a - b);
  let best = 0, run = 0;
  days.forEach((d, i) => {
    run = i > 0 && d === days[i - 1] + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}
