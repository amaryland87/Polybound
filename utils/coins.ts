// Coins: the one soft currency. Earned by winning levels and the Daily, bought in packs, and spent on
// continues, single boosters and life refills, so a shortfall at any moment can be covered in one tap.
import { kvGet, kvSet } from './kv';
import type { BoosterId } from './boosters';

const KEY = 'polybound-coins-v1';

// New players start with enough for a couple of continues
export const STARTING_COINS = 100;

// A continue gets dearer each time within one try (the 1st, 2nd, 3rd... continue), up to this many
export const CONTINUE_PRICES = [60, 120, 200, 300, 450];
export const MAX_CONTINUES = CONTINUE_PRICES.length;
export const continuePrice = (taken: number): number | null =>
  taken < CONTINUE_PRICES.length ? CONTINUE_PRICES[taken] : null;

// Seconds a time continue adds to your clock
export const CONTINUE_SECONDS = 30;

// One booster bought on its own
export const BOOSTER_PRICES: Record<BoosterId, number> = { undo: 60, hammer: 80, pocket: 60, bridge: 80, swap: 80 };

// A full refill of lives
export const LIFE_REFILL_COINS = 150;

// Rewards
export const LEVEL_WIN_COINS = 20;        // any level win, plus 10 a star past the first (20/30/40)
export const LEVEL_STAR_COINS = 10;
export const BOSS_COINS = 80;
export const DAILY_WIN_COINS = 25;

export function coinBalance(): number {
  const raw = kvGet(KEY);
  if (raw === null) return STARTING_COINS;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : STARTING_COINS;
}

export function addCoins(n: number): number {
  const next = coinBalance() + Math.max(0, Math.floor(n));
  kvSet(KEY, String(next));
  return next;
}

// Spends coins; returns the new balance, or null when there aren't enough
export function spendCoins(n: number): number | null {
  const have = coinBalance();
  if (n < 0 || have < n) return null;
  kvSet(KEY, String(have - n));
  return have - n;
}

// Coins for a level win
export const levelWinCoins = (stars: number, boss: boolean): number =>
  stars <= 0 ? 0 : LEVEL_WIN_COINS + LEVEL_STAR_COINS * (stars - 1) + (boss ? BOSS_COINS : 0);
