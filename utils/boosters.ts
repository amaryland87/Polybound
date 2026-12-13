// Saga-level boosters & Daily Spin Wheel.
// Boosters are usable on the 100-level campaign map (never in Online, 1v1, or Daily).
// Players start with a small stash and earn more from the Daily Spin Wheel, Daily wins, 3-star clears, and Boss chests.
import { Piece } from '../types';
import { dateKey } from './daily';
import { addHints } from './hints';
import { kvGet, kvSet } from './kv';
import { grantUnlimited } from './lives';
import { addCoins } from './coins';

export type BoosterId = 'undo' | 'hammer' | 'pocket' | 'bridge' | 'swap';
export type BoosterInventory = Record<BoosterId, number>;

export interface BoosterMeta {
  id: BoosterId;
  name: string;
  short: string;
  detail: string;
  icon: string;
  image: string;
  colors: [string, string, string]; // [top, bottom, edge]
}

export const HINT_ICON_IMAGE = './boosters/hint.png';

export const BOOSTERS: BoosterMeta[] = [
  {
    id: 'undo',
    name: 'Undo',
    short: 'Undo',
    detail: 'Take back your last move',
    icon: '↩',
    image: './boosters/undo.png',
    colors: ['#c9a4ff', '#8152ff', '#4c24b8'],
  },
  {
    id: 'hammer',
    name: 'Shockwave',
    short: 'Blast',
    detail: 'Clear a 2×2 area of rocks and rival squares. Their squares count for you',
    icon: '🔨',
    image: './boosters/hammer.png',
    colors: ['#ffc466', '#ff7416', '#b5430a'],
  },
  {
    id: 'pocket',
    name: 'Wild Square',
    short: 'Wild',
    detail: 'A single square you can put on any empty square, no corner needed',
    icon: '◆',
    image: './boosters/pocket.png',
    colors: ['#ff9ed8', '#f23d9b', '#a81965'],
  },
  {
    id: 'bridge',
    name: 'Core Bridge',
    short: 'Bridge',
    detail: 'A 5-long bridge whose solid ends score double anywhere',
    icon: '🌉',
    image: './boosters/bridge.png',
    colors: ['#8fd8ff', '#2f9ff0', '#1a5ea3'],
  },
  {
    id: 'swap',
    name: 'Swap',
    short: 'Swap',
    detail: "Trade a piece in your hand for the rival's best unplayed piece",
    icon: '⇄',
    image: './boosters/swap.png',
    colors: ['#9ff0c4', '#21c178', '#0f7a4a'],
  },
];

export const BOOSTER_IDS: BoosterId[] = ['undo', 'hammer', 'pocket', 'bridge', 'swap'];

// Boosters arrive one at a time on the map, each with one on the house and a card that explains it.
// Before its level a booster isn't shown in games.
export const BOOSTER_UNLOCK: Record<BoosterId, number> = { undo: 2, hammer: 4, pocket: 6, bridge: 8, swap: 13 }; // level index
export const boosterUnlocked = (id: BoosterId, levelIndex: number) => levelIndex >= BOOSTER_UNLOCK[id];

export const STARTER_BOOSTERS: BoosterInventory = {
  undo: 3,
  hammer: 3,
  pocket: 3,
  bridge: 2,
  swap: 1,
};

const KEY = 'polybound-boosters-v1';
const SPIN_KEY = 'polybound-spin-v1';

export function loadBoosters(): BoosterInventory {
  try {
    const raw = kvGet(KEY);
    if (!raw) return { ...STARTER_BOOSTERS };
    const parsed = JSON.parse(raw) as Partial<BoosterInventory>;
    const out = { ...STARTER_BOOSTERS };
    for (const id of BOOSTER_IDS) {
      const v = parsed[id];
      if (typeof v === 'number' && v >= 0) out[id] = Math.floor(v);
    }
    return out;
  } catch {
    return { ...STARTER_BOOSTERS };
  }
}

function saveBoosters(inv: BoosterInventory) {
  kvSet(KEY, JSON.stringify(inv));
}

export function spendBooster(id: BoosterId): BoosterInventory | null {
  const inv = loadBoosters();
  if (inv[id] <= 0) return null;
  const next: BoosterInventory = { ...inv, [id]: inv[id] - 1 };
  saveBoosters(next);
  return next;
}

export function awardBoosters(grant: Partial<BoosterInventory>): BoosterInventory {
  const inv = loadBoosters();
  const next = { ...inv };
  for (const id of BOOSTER_IDS) next[id] = inv[id] + Math.max(0, grant[id] ?? 0);
  saveBoosters(next);
  return next;
}

// Pick the booster the player currently has the fewest of
export function leastHeldBooster(inv: BoosterInventory): BoosterId {
  return BOOSTER_IDS.reduce((best, id) => (inv[id] < inv[best] ? id : best), BOOSTER_IDS[0]);
}

export function boosterName(id: BoosterId): string {
  return BOOSTERS.find(b => b.id === id)?.name ?? id;
}

export function formatBoosterGrant(grant: Partial<BoosterInventory>): string {
  const entries = BOOSTER_IDS
    .map(id => [id, grant[id] ?? 0] as const)
    .filter(([, n]) => n > 0);
  if (entries.length === 0) return '';
  if (entries.length === BOOSTER_IDS.length && entries.every(([, n]) => n === entries[0][1])) {
    return `+${entries[0][1]} of every booster`;
  }
  return entries.map(([id, n]) => `+${n} ${boosterName(id)}`).join(' · ');
}

// Wild Square: one square that goes on any empty square
export function makePocketPiece(id = 'boost-W'): Piece {
  return { id, size: 1, shape: [{ x: 0, y: 0, wild: true }] };
}

// Core Bridge: solid ends that score double, three bridge squares between them
export function makeBridgePiece(id = 'boost-CB'): Piece {
  return {
    id,
    size: 5,
    shape: [
      { x: 0, y: 0, double: true },
      { x: 1, y: 0, bridge: true },
      { x: 2, y: 0, bridge: true },
      { x: 3, y: 0, bridge: true },
      { x: 4, y: 0, double: true },
    ],
  };
}

// ---- Daily Spin Wheel ----

export interface SpinPrize {
  id: string;
  label: string;
  short: string;
  icon: string;
  image?: string;
  color: string;
  grant?: Partial<BoosterInventory>;
  hints?: number;
  unlimitedMs?: number; // unlimited lives for this long
  coins?: number;
}

export const SPIN_PRIZES: SpinPrize[] = [
  { id: 'hammer', label: '+1 Shockwave', short: 'Blast', icon: '🔨', image: './boosters/hammer.png', color: '#ff7416', grant: { hammer: 1 } },
  { id: 'undo', label: '+1 Undo', short: 'Undo', icon: '↩', image: './boosters/undo.png', color: '#8152ff', grant: { undo: 1 } },
  { id: 'pocket', label: '+1 Wild Square', short: 'Wild', icon: '◆', image: './boosters/pocket.png', color: '#f23d9b', grant: { pocket: 1 } },
  { id: 'bridge', label: '+1 Core Bridge', short: 'Bridge', icon: '🌉', image: './boosters/bridge.png', color: '#2f9ff0', grant: { bridge: 1 } },
  { id: 'hint', label: '+1 Ask AI Hint', short: 'Ask AI', icon: '✨', image: HINT_ICON_IMAGE, color: '#2eb844', hints: 1 },
  { id: 'pack', label: '+1 Undo & +1 Shockwave', short: '×2 Pack', icon: '🎁', image: './ui/gift.png', color: '#f59f00', grant: { undo: 1, hammer: 1 } },
  { id: 'coins', label: '+50 Coins', short: '+50 🪙', icon: '🪙', color: '#e0a800', coins: 50 },
  { id: 'unlimited', label: '30 min of Unlimited Lives', short: '∞ Lives', icon: '♾️', color: '#ff3d68', unlimitedMs: 30 * 60 * 1000 },
];

export function lastSpinDate(): string | null {
  return kvGet(SPIN_KEY);
}

export function canSpinToday(today: string = dateKey()): boolean {
  return lastSpinDate() !== today;
}

export function claimDailySpin(
  prizeIndex?: number,
  today: string = dateKey(),
): { index: number; prize: SpinPrize; inventory: BoosterInventory; alreadySpun: boolean } {
  const idx = prizeIndex !== undefined
    ? ((prizeIndex % SPIN_PRIZES.length) + SPIN_PRIZES.length) % SPIN_PRIZES.length
    : Math.floor(Math.random() * SPIN_PRIZES.length);
  const prize = SPIN_PRIZES[idx];
  if (!canSpinToday(today)) {
    return { index: idx, prize, inventory: loadBoosters(), alreadySpun: true };
  }
  kvSet(SPIN_KEY, today);
  const inventory = prize.grant ? awardBoosters(prize.grant) : loadBoosters();
  if (prize.hints) addHints(prize.hints);
  if (prize.unlimitedMs) grantUnlimited(prize.unlimitedMs);
  if (prize.coins) addCoins(prize.coins);
  return { index: idx, prize, inventory, alreadySpun: false };
}
