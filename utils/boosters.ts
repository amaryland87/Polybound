// Saga-level boosters: optional extras usable on the 100-level campaign map (never in Online, 1v1, or Daily).
// Players start with a small stash and earn more from Daily wins, 3-star clears, and Boss chests.
import { Piece } from '../types';

export type BoosterId = 'hammer' | 'pocket' | 'bridge';
export type BoosterInventory = Record<BoosterId, number>;

export interface BoosterMeta {
  id: BoosterId;
  name: string;
  short: string;
  detail: string;
  icon: string;
  colors: [string, string, string]; // [top, bottom, edge]
}

export const BOOSTERS: BoosterMeta[] = [
  {
    id: 'hammer',
    name: 'Rock Breaker',
    short: 'Smash',
    detail: 'Tap any rock on the board to smash it open',
    icon: '🔨',
    colors: ['#ffc466', '#ff7416', '#b5430a'],
  },
  {
    id: 'pocket',
    name: 'Pocket 1×1',
    short: '+1×1',
    detail: 'Add an extra single-square piece to your hand',
    icon: '◆',
    colors: ['#ff9ed8', '#f23d9b', '#a81965'],
  },
  {
    id: 'bridge',
    name: 'Bonus Bridge',
    short: '+Bridge',
    detail: 'Add an extra bridge piece to your hand',
    icon: '🌉',
    colors: ['#8fd8ff', '#2f9ff0', '#1a5ea3'],
  },
];

export const BOOSTER_IDS: BoosterId[] = ['hammer', 'pocket', 'bridge'];

export const STARTER_BOOSTERS: BoosterInventory = {
  hammer: 3,
  pocket: 3,
  bridge: 2,
};

const KEY = 'polybound-boosters-v1';

export function loadBoosters(): BoosterInventory {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...STARTER_BOOSTERS };
    const parsed = JSON.parse(raw) as Partial<BoosterInventory>;
    return {
      hammer: typeof parsed.hammer === 'number' && parsed.hammer >= 0 ? Math.floor(parsed.hammer) : STARTER_BOOSTERS.hammer,
      pocket: typeof parsed.pocket === 'number' && parsed.pocket >= 0 ? Math.floor(parsed.pocket) : STARTER_BOOSTERS.pocket,
      bridge: typeof parsed.bridge === 'number' && parsed.bridge >= 0 ? Math.floor(parsed.bridge) : STARTER_BOOSTERS.bridge,
    };
  } catch {
    return { ...STARTER_BOOSTERS };
  }
}

function saveBoosters(inv: BoosterInventory) {
  try {
    localStorage.setItem(KEY, JSON.stringify(inv));
  } catch {
    // storage unavailable
  }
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
  const next: BoosterInventory = {
    hammer: inv.hammer + Math.max(0, grant.hammer ?? 0),
    pocket: inv.pocket + Math.max(0, grant.pocket ?? 0),
    bridge: inv.bridge + Math.max(0, grant.bridge ?? 0),
  };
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

export function makePocketPiece(): Piece {
  return { id: 'boost-1', size: 1, shape: [{ x: 0, y: 0 }] };
}

export function makeBridgePiece(): Piece {
  return {
    id: 'boost-B',
    size: 4,
    shape: [
      { x: 0, y: 0 },
      { x: 1, y: 0, bridge: true },
      { x: 2, y: 0, bridge: true },
      { x: 3, y: 0 },
    ],
  };
}
