// AI hints: one free hint a day, plus any bought in the shop.
import { dateKey } from './daily';

const KEY = 'polybound-hints-v1';

interface HintWallet {
  freeUsedOn: string | null; // date key of the day the free hint was last used
  bought: number;            // purchased hints not yet used
}

function read(): HintWallet {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved && typeof saved.bought === 'number') return { freeUsedOn: saved.freeUsedOn ?? null, bought: Math.max(0, saved.bought) };
  } catch {
    // unreadable or unavailable storage
  }
  return { freeUsedOn: null, bought: 0 };
}

function write(w: HintWallet) {
  try {
    localStorage.setItem(KEY, JSON.stringify(w));
  } catch {
    // storage full or unavailable
  }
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
