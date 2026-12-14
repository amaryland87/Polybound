// The 100 levels. Each level is generated from its number with a fixed seed, so it's the same for
// everyone. Difficulty climbs along several lines at once:
//  - the rival: smarter AI profiles, less randomness, deeper look-ahead
//  - obstacles: more rocks, in walls, gates, Core guards and scattered clusters
//  - the board: bigger boards later, with longer games
//  - handicaps: the rival moves first, gets a head start of free pieces, or holds extra pieces
//  - the clock: some levels give you a time limit
//  - goals: some levels also require a goal beyond winning (hold the Core, win big, cover gems,
//    shatter ice, push into the rival's half, place every piece…); late bosses ask for two at once
// Every 10th level is a boss: the next rival up, tuned harder, with a tougher goal.
import { Piece, Point, BoardShape, GameState } from '../types';
import { PIECES_TEMPLATE } from '../constants';
import { AIProfile, AI_PROFILES } from './aiLogic';
import { CORE_SIZE, coreStart, isInCore, makeBoardShape } from './gameLogic';
import { LADDER, Rival } from './ladder';
import { hash, seededRandom } from './daily';

export const LEVEL_COUNT = 100;

export interface World {
  name: string;
  sky: [string, string]; // map background, top to bottom
  road: string;          // path colour
  accent: string;
}

// Ten worlds of ten levels
export const WORLDS: World[] = [
  { name: 'Candy Sky', sky: ['#7f8cff', '#5543dc'], road: '#d8d3ff', accent: '#ffd23f' },
  { name: 'Lime Lagoon', sky: ['#5fd68b', '#1f8f5a'], road: '#d9ffd0', accent: '#fff071' },
  { name: 'Peach Peaks', sky: ['#ffae7a', '#e8505b'], road: '#ffe6d0', accent: '#fff071' },
  { name: 'Bubblegum Bay', sky: ['#7fd8ff', '#2f7fe0'], road: '#d6f4ff', accent: '#ffd23f' },
  { name: 'Grape Grove', sky: ['#c58bff', '#7a2fd6'], road: '#efdcff', accent: '#ffd23f' },
  { name: 'Mint Mesa', sky: ['#6fe3d0', '#168f8a'], road: '#d5fff6', accent: '#fff071' },
  { name: 'Berry Bluffs', sky: ['#ff8ac8', '#c42a7a'], road: '#ffd9ee', accent: '#fff071' },
  { name: 'Licorice Lane', sky: ['#6e6a96', '#2c2a4a'], road: '#c9c5e6', accent: '#ffd23f' },
  { name: 'Ember Falls', sky: ['#ff9f5a', '#b5301a'], road: '#ffe0c7', accent: '#fff071' },
  { name: 'Golden Core', sky: ['#ffd65a', '#d98a00'], road: '#fff3c4', accent: '#ffffff' },
];

// One thing to do on top of winning
export type SimpleGoal =
  | { kind: 'core'; n: number }       // hold at least n Core squares at the end
  | { kind: 'enclose'; n: number }    // enclose at least n of the rival's pieces (not dealt any more)
  | { kind: 'margin'; n: number }     // win by at least n points
  | { kind: 'placed'; n: number }     // place at least n of your pieces
  | { kind: 'safe' }                  // finish without any of your pieces enclosed
  | { kind: 'gems'; n: number }       // cover at least n gem tiles (gem levels only)
  | { kind: 'bridge'; n: number }     // hop a bridge over something (water, ice or a piece) n times (water levels only)
  | { kind: 'shatter'; n: number }    // shatter at least n cracked-ice blocks (ice levels only)
  | { kind: 'advance'; n: number }    // hold at least n squares in the rival's half of the board
  | { kind: 'all' };                  // place every piece in your hand

// Late bosses can ask for two easier goals at once
export type Goal = SimpleGoal | { kind: 'both'; goals: [SimpleGoal, SimpleGoal] };

export type QuickBoardMode = 'classic' | 'shaped' | 'water-ice' | 'mix';

export interface Level {
  index: number;    // 0-based
  number: number;   // 1-based, shown to players
  world: number;
  boss: boolean;
  rival: Rival;
  profile: AIProfile;
  size: number;
  shape: BoardShape;
  voids: Point[];
  rocks: Point[];
  water: Point[];
  ice: Point[];
  gems: Point[];
  hand: Piece[];      // your pieces
  rivalHand: Piece[]; // the rival's pieces (may hold extras)
  rivalFirst: boolean;
  headStart: number;  // free pieces the rival places before you start
  timeLimit: number | null; // your clock, in seconds
  goal: Goal | null;  // required on top of winning
  stars: [number, number]; // winning margins for the 2nd and 3rd star
}

const byId = (id: string) => PIECES_TEMPLATE.find(p => p.id === id)!;

// Rivals rotate within each world so no opponent repeats endlessly.
// Indices reference LADDER: 0=Pip, 1=Bastion, 2=Viper, 3=Sprawl, 4=Warden, 5=Oracle, 6=Apex.
const WORLD_ROSTER: number[][] = [
  [0, 0, 0, 0, 1, 0, 1, 0, 1], // W1 Candy Sky (Levels 1–9)
  [1, 2, 1, 0, 2, 1, 2, 1, 2], // W2 Lime Lagoon (Levels 11–19)
  [1, 2, 3, 2, 1, 3, 2, 3, 2], // W3 Peach Peaks (Levels 21–29)
  [2, 3, 4, 2, 3, 4, 3, 2, 4], // W4 Bubblegum Bay (Levels 31–39)
  [3, 4, 2, 3, 4, 5, 3, 4, 5], // W5 Grape Grove (Levels 41–49)
  [3, 4, 5, 4, 3, 5, 4, 5, 3], // W6 Mint Mesa (Levels 51–59)
  [4, 5, 3, 4, 5, 6, 4, 5, 6], // W7 Berry Bluffs (Levels 61–69)
  [5, 4, 6, 5, 4, 6, 5, 6, 4], // W8 Licorice Lane (Levels 71–79)
  [5, 6, 4, 5, 6, 5, 6, 4, 6], // W9 Ember Falls (Levels 81–89)
  [5, 6, 5, 6, 4, 6, 5, 6, 6], // W10 Golden Core (Levels 91–99)
];
const WORLD_BOSS_RIVAL = [1, 2, 3, 3, 4, 5, 5, 6, 6, 6];

const CLUSTERS: Point[][] = [
  [{ x: 0, y: 0 }],
  [{ x: 0, y: 0 }, { x: 1, y: 0 }],
  [{ x: 0, y: 0 }, { x: 0, y: 1 }],
  [{ x: 0, y: 0 }, { x: 1, y: 1 }],
  [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }],
  [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }],
  [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
];

// True when empty squares still connect the two home rows
export function homesConnected(n: number, rocks: Set<string>): boolean {
  const seen = new Set<string>();
  const queue: Point[] = [];
  for (let x = 0; x < n; x++) if (!rocks.has(`${x},${n - 1}`)) queue.push({ x, y: n - 1 });
  while (queue.length) {
    const p = queue.pop()!;
    const k = `${p.x},${p.y}`;
    if (seen.has(k)) continue;
    seen.add(k);
    if (p.y === 0) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = p.x + dx, y = p.y + dy;
      if (x >= 0 && y >= 0 && x < n && y < n && !rocks.has(`${x},${y}`)) queue.push({ x, y });
    }
  }
  return false;
}

// Obstacles for a level. Rocks are mirrored through the centre so both sides face the same board.
function makeRocks(rand: () => number, n: number, count: number, styles: string[], blocked: Set<string> = new Set()): Point[] {
  const taken = new Set<string>(blocked);
  const rocks: Point[] = [];
  const free = (p: Point) => p.x >= 0 && p.x < n && p.y >= 2 && p.y < n - 2 && !taken.has(`${p.x},${p.y}`);
  const add = (cells: Point[]) => {
    const all = [...cells, ...cells.map(c => ({ x: n - 1 - c.x, y: n - 1 - c.y }))];
    const keys = new Set(all.map(c => `${c.x},${c.y}`));
    if (!all.every(free)) return false;
    // Keep most of the Core open: at most 4 rocks in it
    const coreNow = rocks.filter(r => isInCore(r.x, r.y, n)).length;
    if (coreNow + [...keys].filter(k => { const [x, y] = k.split(',').map(Number); return isInCore(x, y, n); }).length > 4) return false;
    const trial = new Set([...taken, ...keys]);
    if (!homesConnected(n, trial)) return false;
    for (const c of all) {
      if (taken.has(`${c.x},${c.y}`)) continue;
      taken.add(`${c.x},${c.y}`);
      rocks.push(c);
    }
    return true;
  };
  const cs = coreStart(n);

  for (const style of styles) {
    if (style === 'coreGuard') {
      // Rocks on two opposite corners of the Core
      add([{ x: cs, y: cs }]);
    } else if (style === 'coreHeart') {
      // One rock inside the Core, off centre
      add([{ x: cs + 1, y: cs + 1 }]);
    } else if (style === 'wall') {
      // A wall across the board with gaps, a few rows in from one home (and its mirror)
      const y = 2 + Math.floor(rand() * Math.max(1, Math.floor(n / 2) - 3));
      const gapA = Math.floor(rand() * n), gapB = (gapA + 2 + Math.floor(rand() * (n - 4))) % n;
      const cells: Point[] = [];
      for (let x = 0; x < n; x++) if (Math.abs(x - gapA) > 1 && Math.abs(x - gapB) > 1 && rand() < 0.7) cells.push({ x, y });
      add(cells);
    } else if (style === 'gate') {
      // Two short pillars either side of the Core
      const y = cs + Math.floor(rand() * CORE_SIZE);
      add([{ x: cs - 2, y }, { x: cs - 2, y: Math.min(n - 3, y + 1) }]);
    }
  }
  for (let tries = 0; rocks.length < count && tries < 200; tries++) {
    const shape = CLUSTERS[Math.floor(rand() * CLUSTERS.length)];
    const at = { x: Math.floor(rand() * n), y: 2 + Math.floor(rand() * (n / 2 - 2)) };
    const cells = shape.map(c => ({ x: c.x + at.x, y: c.y + at.y }));
    if (rocks.length + cells.length * 2 > count + 2) continue;
    add(cells);
  }
  return rocks;
}

// Symmetric special terrain (water channels, cracked ice blocks, bonus +2 gem tiles) respecting voids & rocks.
function makeSpecialTiles(
  rand: () => number,
  n: number,
  blocked: Set<string>,
  wantWater: number,
  wantIce: number,
  wantGems: number,
): { water: Point[]; ice: Point[]; gems: Point[] } {
  const taken = new Set<string>(blocked);
  const water: Point[] = [];
  const ice: Point[] = [];
  const gems: Point[] = [];

  const canPlacePair = (p: Point, allowCore: boolean, checkConn: boolean): Point[] | null => {
    const m = { x: n - 1 - p.x, y: n - 1 - p.y };
    const pts = p.x === m.x && p.y === m.y ? [p] : [p, m];
    for (const c of pts) {
      if (c.x < 1 || c.x >= n - 1 || c.y < 2 || c.y >= n - 2) return null;
      if (!allowCore && isInCore(c.x, c.y, n)) return null;
      if (taken.has(`${c.x},${c.y}`)) return null;
    }
    if (checkConn) {
      const trial = new Set([...taken, ...pts.map(c => `${c.x},${c.y}`)]);
      if (!homesConnected(n, trial)) return null;
    }
    return pts;
  };

  // Water: placed in 2-cell channel pairs flanking the mid-board so bridges shine
  for (let tries = 0; water.length < wantWater && tries < 120; tries++) {
    const x = 1 + Math.floor(rand() * (n - 2));
    const y = 2 + Math.floor(rand() * Math.max(1, Math.floor(n / 2) - 2));
    const pts = canPlacePair({ x, y }, false, true);
    if (!pts) continue;
    for (const c of pts) {
      taken.add(`${c.x},${c.y}`);
      water.push(c);
    }
  }

  // Cracked Ice: placed near the Core & mid-board corridors so placing adjacent shatters open shortcuts
  for (let tries = 0; ice.length < wantIce && tries < 140; tries++) {
    const x = 1 + Math.floor(rand() * (n - 2));
    const y = 2 + Math.floor(rand() * Math.max(1, Math.floor(n / 2) - 1));
    const pts = canPlacePair({ x, y }, true, true);
    if (!pts) continue;
    for (const c of pts) {
      taken.add(`${c.x},${c.y}`);
      ice.push(c);
    }
  }

  // Bonus Gems (+2 points each): always outside the Core so they create exciting flank races
  for (let tries = 0; gems.length < wantGems && tries < 120; tries++) {
    const x = 1 + Math.floor(rand() * (n - 2));
    const y = 2 + Math.floor(rand() * Math.max(1, Math.floor(n / 2) - 2));
    const pts = canPlacePair({ x, y }, false, false);
    if (!pts) continue;
    for (const c of pts) {
      taken.add(`${c.x},${c.y}`);
      gems.push(c);
    }
  }

  return { water, ice, gems };
}

// Generates a shaped / obstacle board for Quick Match playtesting
export function makeQuickBoard(
  mode: QuickBoardMode,
  size: number,
  rand: () => number = Math.random,
): { shape: BoardShape; voids: Point[]; rocks: Point[]; water: Point[]; ice: Point[]; gems: Point[] } {
  if (mode === 'classic') {
    return { shape: 'square', voids: [], rocks: [], water: [], ice: [], gems: [] };
  }
  const shapes: BoardShape[] = ['octagon', 'hourglass', 'cross'];
  const shape: BoardShape = mode === 'water-ice' ? 'square' : shapes[Math.floor(rand() * shapes.length)];
  const voids = makeBoardShape(shape, size);
  const blocked = new Set(voids.map(v => `${v.x},${v.y}`));
  const rocks = mode === 'shaped' ? makeRocks(rand, size, 4, ['gate'], blocked) : makeRocks(rand, size, 4, [], blocked);
  for (const r of rocks) blocked.add(`${r.x},${r.y}`);
  const wantWater = mode === 'water-ice' ? 6 : mode === 'mix' ? 4 : 0;
  const wantIce = mode === 'water-ice' ? 6 : mode === 'mix' ? 6 : 0;
  const wantGems = mode === 'shaped' ? 4 : 4;
  const { water, ice, gems } = makeSpecialTiles(rand, size, blocked, wantWater, wantIce, wantGems);
  return { shape, voids, rocks, water, ice, gems };
}

// A hand of `count` pieces: always the 1 and the 2, then a spread of sizes, often a bridge
function makeHand(rand: () => number, count: number, withBridge: boolean): Piece[] {
  const take = (ids: string[], k: number) => {
    const pool = [...ids];
    const out: string[] = [];
    while (out.length < k && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
    return out;
  };
  const fours = Math.ceil((count - 3) / 2);
  const fives = count - 3 - fours - (withBridge ? 1 : 0);
  const ids = [
    '1-1', '2-1',
    ...take(['3-1', '3-2'], 1),
    ...take(['4-1', '4-2', '4-3', '4-4', '4-5'], Math.min(5, fours)),
    ...take(['5-1', '5-2', '5-3', '5-4', '5-5', 'A-1', 'A-2'], Math.max(0, Math.min(7, fives))),
    ...(withBridge ? take(['B-1', 'B-2'], 1) : []),
  ].slice(0, count);
  return PIECES_TEMPLATE.filter(p => ids.includes(p.id)).map(p => byId(p.id));
}

// Quick Match hand of `count` pieces (the full set at PIECES_TEMPLATE.length). Hands up to 13 use the
// level recipe; bigger ones drop random pieces from the full set, always keeping the 1 and the 2.
export function quickHand(count: number, rand: () => number = Math.random): Piece[] {
  const total = PIECES_TEMPLATE.length;
  if (count >= total) return [...PIECES_TEMPLATE];
  if (count <= 13) return makeHand(rand, Math.max(3, count), count >= 9);
  const pool = PIECES_TEMPLATE.map(p => p.id).filter(id => id !== '1-1' && id !== '2-1');
  const drop = new Set<string>();
  while (drop.size < total - count) drop.add(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return PIECES_TEMPLATE.filter(p => !drop.has(p.id));
}

// Extra pieces for the rival, from what isn't in its hand yet (big ones first)
function extraPieces(rand: () => number, hand: Piece[], k: number): Piece[] {
  if (k <= 0) return hand;
  const have = new Set(hand.map(p => p.id));
  const pool = PIECES_TEMPLATE.filter(p => !have.has(p.id) && !p.shape.some(c => c.bridge)).sort((a, b) => b.size - a.size || (rand() < 0.5 ? -1 : 1));
  const extra = pool.slice(0, k);
  return PIECES_TEMPLATE.filter(p => have.has(p.id) || extra.some(e => e.id === p.id));
}

// How hard each slot of a world plays, so the curve is a sawtooth rather than a wall: a breather opens
// every world and follows its hardest stretch. 0 breather, 1 easy, 2 medium, 3 hard (slot 9 is the boss).
export type Tier = 0 | 1 | 2 | 3;
const SLOT_TIER: Tier[] = [0, 1, 2, 3, 1, 2, 3, 0, 2];
export const levelTier = (index: number): Tier | 'boss' => (index % 10 === 9 ? 'boss' : SLOT_TIER[index % 10]);

// Extra randomness in the rival's moves for each tier (more noise plays looser).
// Medium (tier 2) carries a goal, so it stays slightly looser than Hard (tier 3) to preserve the sawtooth.
const TIER_NOISE = [6, 3, 2, -2];

// Hand tuning for levels the formulas leave out of line, found by simulating each level: extra noise for
// the rival, a cap on its look-ahead, and whether it keeps its extra piece. Keyed by level number (1-based).
export const LEVEL_TUNING: Record<number, { noise?: number; lookahead?: number; noExtra?: boolean }> = {
  30: { noise: 8, lookahead: 0, noExtra: true },
  40: { noise: 3, lookahead: 2 },
  41: { noise: 3 },
  44: { noise: 8, lookahead: 0 },
  46: { noise: 6, lookahead: 1 },
  50: { noise: 5, lookahead: 1, noExtra: true },
  53: { noise: 4, lookahead: 1 },
  57: { noise: 2 },
  70: { noise: 3, lookahead: 2 },
  76: { noise: 3, lookahead: 1 },
  80: { noise: 3 },
  81: { noise: 3 },
  82: { noise: 5, lookahead: 1 },
  83: { noise: 2 },
  84: { noise: 4, lookahead: 1, noExtra: true },
  90: { noise: 7, lookahead: 0, noExtra: true },
  94: { noise: 6, lookahead: 0, noExtra: true },
  96: { noise: 4, lookahead: 2 },
  98: { noise: 3 },
  99: { noise: 6, lookahead: 0 },
  100: { noise: 2, lookahead: 3 },
};

function makeProfile(index: number, rival: Rival, boss: boolean): AIProfile {
  // Levels 1–3: a loose, random player so the first wins come easily
  if (index < 3) return AI_PROFILES.Easy;
  const t = index / (LEVEL_COUNT - 1);
  const tier = levelTier(index);
  // Gradual ramp across Levels 4–9 so the jump out of Easy feels smooth rather than a cliff
  const ramp = Math.min(1, (index - 2) / 7);
  const base = rival.profile.randomPick ? { ...AI_PROFILES.Medium } : { ...rival.profile };
  // The rival sharpens across the game but always keeps a little randomness, so every level can be won.
  // Difficulty comes from how well the rival plays, never from extra moves.
  // Bosses already have an extra piece and a goal, so their rival plays like a medium level's
  const tierNoise = tier === 'boss' ? 0 : TIER_NOISE[tier];
  const baseNoise = Math.max(3, 9 - 3 * t + tierNoise);
  const hard = tier === 3 || tier === 'boss';
  const lookahead = index < 20 || tier === 0 ? 0 : Math.min(4, Math.round(1 + t * 2) + (hard ? 1 : 0));
  // Weights grow more slowly than before: the late rivals were close to perfect play
  const sharp = t * (tier === 0 ? 0.5 : 1);
  const profile: AIProfile = {
    ...base,
    randomPick: false,
    noise: baseNoise + (1 - ramp) * 9 + (LEVEL_TUNING[index + 1]?.noise ?? 0),
    lookahead: Math.min(LEVEL_TUNING[index + 1]?.lookahead ?? 99, Math.max(index < 20 ? 0 : Math.min(base.lookahead, 4), lookahead)),
    center: base.center * ramp,
    block: (base.block * 0.5 + sharp * 3 + (boss ? 2 : 0)) * ramp,
    mobility: (base.mobility + sharp * 2) * ramp,
    core: (base.core + sharp * 4) * ramp,
    enclose: (base.enclose + sharp * 4) * ramp,
    advance: base.advance * ramp,
    bigFirst: base.bigFirst * ramp,
  };
  return profile;
}

// What a level's board offers, for the goals that need it
export interface GoalTerrain {
  gems: number;
  water: number;
  ice: number;
}

// The goal on top of winning. Goals appear on medium levels from level 5 and on every boss, never on breathers,
// easy or hard levels, so a goal never stacks on a hard level's sharper rival.
// Levels with gems, water or ice lean toward the goal that uses them. Every target is set so a player
// who goes for it can reach it without giving up the win (tests/goals.test.ts checks this by simulation).
export interface GoalContext {
  index: number;
  boss: boolean;
  size: number;
  coreRocks: number;
  handSize: number;
  maxMargin: number; // the 2-star margin, which a margin goal never exceeds
  terrain: GoalTerrain;
  rivalExtras?: number; // extra pieces the rival holds
  shape?: BoardShape;
}

// A goal of the given kind sized for a level; `easy` is one half of a boss's pair of goals
export function sizedGoal(kind: SimpleGoal['kind'], c: GoalContext, easy = false): SimpleGoal {
  const t = c.index / (LEVEL_COUNT - 1);
  const hard = c.boss && !easy ? 1 : 0;
  const coreRoom = CORE_SIZE * CORE_SIZE - c.coreRocks;
  switch (kind) {
    case 'core': return { kind, n: Math.min(coreRoom - 7, 3 + Math.floor(t * 3) - (easy ? 1 : 0)) };
    case 'enclose': return { kind, n: 1 + (t > 0.6 || c.boss ? 1 : 0) };
    // Never exceed the 2-star threshold so 1-, 2- and 3-star clears stay achievable
    case 'margin': return { kind, n: Math.min(c.maxMargin, 2 + Math.floor(t * 3)) };
    // The full board is crowded with rocks late on, and a rival with extra pieces blocks more: each asks one piece fewer
    case 'placed': return { kind, n: c.handSize - (c.handSize >= 13 ? 4 : 3) - ((c.rivalExtras ?? 0) > 0 ? 1 : 0) - (easy ? 1 : 0) };
    // Gems, water and ice come in mirrored pairs, one of each pair on your side
    case 'gems': return { kind, n: Math.max(1, Math.floor(c.terrain.gems / 2) - (easy ? 1 : 0)) };
    case 'bridge': return { kind, n: 1 };
    // Simulated play (tests/goals.test.ts) found 3 ice and more than 10 squares across too hard
    case 'shatter': return { kind, n: Math.max(1, Math.min(Math.floor(c.terrain.ice / 2), 2) - (easy ? 1 : 0)) };
    // Simulated play found 10 squares too many against the final rivals, and 9 too tight on sculpted cross/hourglass boards
    case 'advance': {
      const cap = c.shape === 'cross' || c.shape === 'hourglass' ? 7 : 9;
      return { kind, n: Math.min(cap, Math.round(c.size * (0.45 + t * 0.25)) + hard) - (easy ? 2 : 0) };
    }
    case 'all': return { kind };
    case 'safe': return { kind };
  }
}

export function makeGoal(index: number, rand: () => number, boss: boolean, size: number, coreRocks: number, handSize: number, maxMargin: number, terrain: GoalTerrain = { gems: 0, water: 0, ice: 0 }, rivalExtras = 0, rivalCore = 0, shape: BoardShape = 'square'): Goal | null {
  if (index < 4) return null;
  if (!boss && levelTier(index) !== 2) return null;
  const world = Math.floor(index / 10);
  const ctx: GoalContext = { index, boss, size, coreRocks, handSize, maxMargin, terrain, rivalExtras, shape };
  const make = (kind: SimpleGoal['kind'], easy = false) => sizedGoal(kind, ctx, easy);
  const kinds: SimpleGoal['kind'][] = ['core', 'margin'];
  if (index >= 15) kinds.push('placed');
  if (index >= 20) kinds.push('advance');
  // "Don't get enclosed" depends mostly on the rival, so it's only set on the mid-sized boards of Worlds 4–5,
  // never on a boss or against extra pieces
  if (index >= 30 && index < 50 && !boss && rivalExtras === 0) kinds.push('safe');
  // Placing your whole hand is hard on a boss board or a crowded 12×12 one, so it's a goal for regular
  // levels on the full board only
  if (index >= 50 && !boss) kinds.push('all');
  // Board features double their chance, so the goal tends to be about what's new on the board
  if (terrain.gems >= 2) kinds.push('gems', 'gems');
  if (terrain.water >= 2) kinds.push('bridge', 'bridge');
  if (terrain.ice >= 4) kinds.push('shatter', 'shatter');
  let kind = kinds[Math.floor(rand() * kinds.length)];
  // A Core goal against a rival that hoards the Core is close to unwinnable with an extra piece or late on
  const noCore = rivalCore >= 8 && (rivalExtras > 0 || index >= 50);
  if (kind === 'core' && noCore) kind = 'placed';
  // From world 6, bosses pair the drawn goal with a second, easier one. Margin stays single, since it
  // already asks a lot.
  if (boss && world >= 5 && kind !== 'margin' && kind !== 'all') {
    const others = kinds.filter(k => k !== kind && k !== 'margin' && k !== 'all' && k !== 'placed' && !(k === 'core' && noCore));
    const second = others[Math.floor(rand() * others.length)];
    if (second) return { kind: 'both', goals: [make(kind, true), make(second, true)] };
  }
  return make(kind);
}

const cache = new Map<number, Level>();

export function getLevel(index: number): Level {
  const hit = cache.get(index);
  if (hit) return hit;
  const rand = seededRandom(hash(`polybound:level:${index}`));
  const t = index / (LEVEL_COUNT - 1);
  const world = Math.floor(index / 10);
  const slot = index % 10;
  const boss = slot === 9;
  const rivalIndex = Math.min(
    LADDER.length - 1,
    boss ? WORLD_BOSS_RIVAL[world] : WORLD_ROSTER[world][slot],
  );
  const rival = LADDER[rivalIndex];

  // Board: small and quick early, varied in World 2 (10×10 & 12×12), full board later. Bosses step up a size.
  const baseSize = world === 0 ? 10 : world === 1 ? (slot === 2 || slot === 5 || slot === 7 ? 12 : 10) : world < 5 ? 12 : 14;
  const size = Math.min(14, baseSize + (boss && baseSize < 14 ? 2 : 0));

  // Board shape: W1 stays classic square; W2+ introduces Octagon, Hourglass, and Cross silhouettes!
  const shapePool: BoardShape[] = ['octagon', 'hourglass', 'cross'];
  const shape: BoardShape =
    world === 0
      ? 'square'
      : world === 1
        ? (slot === 2 || slot === 5 || slot === 8 ? shapePool[slot % shapePool.length] : 'square')
        : (slot % 2 === 0 || boss ? shapePool[(world + slot) % shapePool.length] : 'square');
  const voids = makeBoardShape(shape, size);
  const voidSet = new Set(voids.map(v => `${v.x},${v.y}`));

  // Obstacles grow from none to roughly a tenth of the board, with varied counts and formations
  const rockJitter = index < 4 ? 0 : (slot % 3) * 2;
  const rockCount = index < 4 ? 0 : Math.round(2 + rockJitter + t * size * size * 0.08 + (boss ? 3 : 0));
  const styles: string[] = [];
  if (index >= 10 && (slot === 1 || slot === 4 || slot === 7 || rand() < 0.35 + t * 0.25)) styles.push('wall');
  if (index >= 12 && (slot === 3 || slot === 6 || rand() < 0.35)) styles.push('gate');
  if (index >= 15 && (slot === 2 || slot === 8 || rand() < 0.4)) styles.push('coreGuard');
  if (index >= 40 && rand() < 0.32) styles.push('coreHeart');
  const rocks = rockCount ? makeRocks(rand, size, rockCount, styles, voidSet) : [];

  const blocked = new Set([...voidSet, ...rocks.map(r => `${r.x},${r.y}`)]);
  // Roll out new mechanics by world:
  // - Bonus Gems (+2): taste in late W1 (Lvls 7-10), then regular across W2-W10
  // - Water (bridge-only): introduced in W2, featured heavily in W4 Bubblegum Bay & W5+
  // - Cracked Ice (shatters when adjacent piece placed): introduced in W3 Peach Peaks & W5+
  const wantWater =
    world === 3 ? (boss ? 8 : 6)
    : world === 1 && (slot === 4 || slot === 7) ? 4
    : world >= 4 && (slot % 3 === 1 || boss) ? 4 + (world >= 7 ? 2 : 0)
    : 0;
  const wantIce =
    world === 2 ? (slot >= 1 ? 4 + (boss ? 2 : 0) : 0)
    : world >= 4 && (slot % 3 === 2 || boss) ? 4 + (world >= 6 ? 2 : 0)
    : 0;
  const wantGems =
    world === 0 ? (slot >= 6 ? 2 : 0)
    : (slot % 2 === 1 || boss) ? (world >= 4 ? 4 : 2)
    : 0;
  const { water, ice, gems } = makeSpecialTiles(rand, size, blocked, wantWater, wantIce, wantGems);

  // Hands scale with the board; guarantee bridge pieces whenever water is present!
  const handSize = size === 10 ? 9 : size === 12 ? 11 : 13;
  const hand = makeHand(rand, handSize, index >= 6 || water.length > 0);
  // Drawn as before so every level keeps its layout and goal; how many extras the rival keeps is decided below
  const extraPool = extraPieces(rand, hand, (index < 35 ? 0 : index < 65 ? 1 : 2) + (boss ? 2 : 0));

  // Rival advantages. Moving first (or with a piece already down) decides this game more than anything else,
  // so no level hands the rival extra moves: hard levels and bosses get one extra piece instead, and bosses
  // in even worlds a clock. Easy and medium levels get no advantage at all.
  const tier = levelTier(index);
  const headStart = 0;
  const rivalFirst = false;
  const extras = LEVEL_TUNING[index + 1]?.noExtra ? 0 : boss ? (index >= 19 ? 1 : 0) : tier === 3 && index >= 70 ? 1 : 0;
  const handIds = new Set(hand.map(p => p.id));
  const extraIds = new Set(extraPool.filter(p => !handIds.has(p.id)).sort((a, b) => b.size - a.size).slice(0, extras).map(p => p.id));
  const rivalHand = extraPool.filter(p => handIds.has(p.id) || extraIds.has(p.id));
  const rivalExtras = rivalHand.length - hand.length;
  // Clocks allow about 12–14 seconds a move, enough for turning and flipping by touch
  const clock = size >= 14 ? 180 : 150;
  const bossTimed = boss && world >= 1 && world % 2 === 1;
  const timeLimit = bossTimed || (!boss && index >= 20 && slot === 5) ? clock : null;

  const coreRocks = rocks.filter(r => isInCore(r.x, r.y, size)).length;
  // Star margins grow slowly: a 3-star win should stay within reach on every level
  const hasHandicap = boss || rivalExtras > 0;
  const star2 = Math.max(2, 3 + Math.floor(t * 2) - (hasHandicap ? 1 : 0));
  const star3 = Math.max(star2 + 3, 7 + Math.floor(t * 2) - (hasHandicap ? 1 : 0));
  const stars: [number, number] = [star2, star3];
  const goal = makeGoal(index, rand, boss, size, coreRocks, hand.length, stars[0], { gems: gems.length, water: water.length, ice: ice.length }, rivalExtras, rival.profile.core, shape);

  const level: Level = {
    index, number: index + 1, world, boss, rival, profile: makeProfile(index, rival, boss),
    size, shape, voids, rocks, water, ice, gems,
    hand, rivalHand, rivalFirst, headStart, timeLimit, goal, stars,
  };
  cache.set(index, level);
  return level;
}

const simpleGoalText = (g: SimpleGoal): string => {
  switch (g.kind) {
    case 'core': return `Hold ${g.n}+ Core squares`;
    case 'enclose': return `Enclose ${g.n} of the rival's pieces`;
    case 'margin': return `Win by ${g.n}+ points`;
    case 'placed': return `Place ${g.n} of your pieces`;
    case 'safe': return "Don't get any piece enclosed";
    case 'gems': return `Cover ${g.n} ${g.n === 1 ? 'gem' : 'gems'}`;
    case 'bridge': return g.n === 1 ? 'Make a bridge hop' : `Make ${g.n} bridge hops`;
    case 'shatter': return `Shatter ${g.n} ice`;
    case 'advance': return `Hold ${g.n} squares in the rival's half`;
    case 'all': return 'Place every piece';
  }
};

export const goalText = (g: Goal): string =>
  g.kind === 'both' ? `${simpleGoalText(g.goals[0])} + ${simpleGoalText(g.goals[1]).replace(/^D/, 'd')}` : simpleGoalText(g);

// Where you stand on a goal, as [have, need] (need is 1 for yes/no goals)
export interface GoalStatus {
  core: number;        // your Core squares
  enclosed: number;    // rival pieces you've enclosed
  margin: number;      // your score minus the rival's
  placed: number;      // pieces you've placed
  ownEnclosed: number; // your pieces that got enclosed
  gems: number;        // gem tiles you cover
  bridged: number;     // squares your bridges hop over (water, ice or pieces)
  shattered: number;   // cracked ice you've shattered
  advanced: number;    // your squares in the rival's half
  left: number;        // pieces still in your hand
}

const EXTRA_PIECE = /^(boost|gift|pre)-/;

// Where player 1 stands on a goal in a game
export const goalStatusFor = (gs: GameState): GoalStatus => {
  const n = gs.board.length;
  let advanced = 0;
  for (let y = 0; y < Math.floor(n / 2); y++) for (let x = 0; x < n; x++) if (gs.board[y][x] === 1) advanced++;
  let bridged = 0;
  for (const p of gs.placedHistory) {
    if (p.playerId !== 1) continue;
    for (const c of p.shape) if (c.hopped) bridged++;
  }
  return {
    core: gs.breakdown[1].core,
    enclosed: gs.breakdown[1].surround / 2,
    margin: gs.scores[1] - gs.scores[2],
    placed: gs.placedHistory.filter(p => p.playerId === 1).length,
    ownEnclosed: gs.placedHistory.filter(p => p.playerId === 1 && gs.surrounded.includes(p.instanceId)).length,
    gems: (gs.gems ?? []).filter(g => gs.board[g.y]?.[g.x] === 1).length,
    bridged,
    shattered: gs.shattered?.[1] ?? 0,
    advanced,
    // Booster and gift pieces are extras, never needed for "every piece"
    left: gs.player1Pieces.filter(p => !EXTRA_PIECE.test(p.id)).length,
  };
};

function simpleProgress(g: SimpleGoal, s: GoalStatus): [number, number] {
  switch (g.kind) {
    case 'core': return [s.core, g.n];
    case 'enclose': return [s.enclosed, g.n];
    case 'margin': return [Math.max(0, s.margin), g.n];
    case 'placed': return [s.placed, g.n];
    case 'safe': return [s.ownEnclosed ? 0 : 1, 1];
    case 'gems': return [s.gems, g.n];
    case 'bridge': return [s.bridged, g.n];
    case 'shatter': return [s.shattered, g.n];
    case 'advance': return [s.advanced, g.n];
    // Counted in pieces placed, so the strip shows how many are still to go
    case 'all': return [s.placed, s.placed + s.left];
  }
}

// For a pair of goals: how many of the two are met
export function goalProgress(g: Goal, s: GoalStatus): [number, number] {
  if (g.kind !== 'both') return simpleProgress(g, s);
  return [g.goals.filter(x => { const [have, need] = simpleProgress(x, s); return have >= need; }).length, 2];
}

// Yes/no goals show "safe" or "missed" instead of a count
export const isYesNoGoal = (g: Goal) => g.kind === 'safe' || (g.kind === 'bridge' && g.n === 1);

export const goalMet = (g: Goal | null, s: GoalStatus) => {
  if (!g) return true;
  const [have, need] = goalProgress(g, s);
  return have >= need;
};

// Stars for a finished level: 0 when lost (or the goal was missed), then by winning margin
export function levelStars(level: Level, won: boolean, goalMet: boolean, margin: number): number {
  if (!won || !goalMet) return 0;
  return margin >= level.stars[1] ? 3 : margin >= level.stars[0] ? 2 : 1;
}

// Whether a finished Saga attempt deducts a life: beating the rival always keeps your life,
// even if a bonus goal was missed, and so does a draw (only defeat or resignation costs a life).
export function costsLifeOnFinish(won: boolean, draw: boolean = false): boolean {
  return !won && !draw;
}

// World 1 (levels 1–10) is free: losing there never costs a life, so new players can learn without waiting
export const FREE_WORLDS = 1;
export const levelCostsLife = (index: number): boolean => Math.floor(index / 10) >= FREE_WORLDS;

// Short labels for the rival's advantages and the clock, shown on a level's intro card.
// Board size, rocks, water, ice and gems are left out: the board itself shows them.
// `waived`: the tough-level help has taken the rival's advantages away this try, so only the clock is left.
export function levelModifiers(l: Level, waived: boolean = false): { icon: string; text: string }[] {
  const out: { icon: string; text: string }[] = [];
  if (waived) return l.timeLimit ? [{ icon: '⏱', text: `${Math.floor(l.timeLimit / 60)}:${String(l.timeLimit % 60).padStart(2, '0')} on your clock` }] : [];
  if (l.rivalFirst) out.push({ icon: '⚡', text: `${l.rival.name} moves first` });
  if (l.headStart) out.push({ icon: '🚩', text: `${l.rival.name} starts with ${l.headStart} ${l.headStart === 1 ? 'piece' : 'pieces'} down` });
  if (l.rivalHand.length > l.hand.length) out.push({ icon: '➕', text: `${l.rival.name} has ${l.rivalHand.length - l.hand.length} extra ${l.rivalHand.length - l.hand.length === 1 ? 'piece' : 'pieces'}` });
  if (l.timeLimit) out.push({ icon: '⏱', text: `${Math.floor(l.timeLimit / 60)}:${String(l.timeLimit % 60).padStart(2, '0')} on your clock` });
  return out;
}
