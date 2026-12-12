// AI hints: one free hint a day, plus any bought in the shop.
import { dateKey } from './daily';
import { kvGet, kvSet } from './kv';

const KEY = 'polybound-hints-v1';

interface HintWallet {
  freeUsedOn: string | null; // date key of the day the free hint was last used
  bought: number;            // purchased hints not yet used
}

function read(): HintWallet {
  try {
    const saved = JSON.parse(kvGet(KEY) ?? 'null');
    if (saved && typeof saved.bought === 'number') return { freeUsedOn: saved.freeUsedOn ?? null, bought: Math.max(0, saved.bought) };
  } catch {
    // unreadable or unavailable storage
  }
  return { freeUsedOn: null, bought: 0 };
}

function write(w: HintWallet) {
  kvSet(KEY, JSON.stringify(w));
}

export interface HintBalance {
  free: boolean;  // today's free hint is still there
  bought: number;
  total: number;
}

export function hintBalance(today: string = dateKey()): HintBalance {
  const w = read();
  const free = w.freeUsedOn !== today;
  return { free, bought: w.bought, total: (free ? 1 : 0) + w.bought };
}

// Spends a hint, the free one first. Returns false when there's none left.
export function spendHint(today: string = dateKey()): boolean {
  const w = read();
  if (w.freeUsedOn !== today) {
    write({ ...w, freeUsedOn: today });
    return true;
  }
  if (w.bought > 0) {
    write({ ...w, bought: w.bought - 1 });
    return true;
  }
  return false;
}

export function addHints(count: number) {
  const w = read();
  write({ ...w, bought: w.bought + count });
}

// Wins earn hints too: every WINS_PER_HINT wins against the AI (Quick Match or levels) adds one
export const WINS_PER_HINT = 3;
const WIN_KEY = 'polybound-hint-wins-v1';

export function winsTowardHint(): number {
  const n = Number(kvGet(WIN_KEY) ?? 0);
  return Number.isFinite(n) ? Math.max(0, Math.min(WINS_PER_HINT - 1, Math.floor(n))) : 0;
}

// Counts a win; returns true when it completed a set and a hint was added
export function recordWinForHint(): boolean {
  const n = winsTowardHint() + 1;
  if (n >= WINS_PER_HINT) {
    kvSet(WIN_KEY, '0');
    addHints(1);
    return true;
  }
  kvSet(WIN_KEY, String(n));
  return false;
}
