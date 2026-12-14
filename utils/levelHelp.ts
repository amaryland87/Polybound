// Help for a level that keeps beating you. Each loss in a row on the same level counts; from the second,
// the next try starts with a free Core Bridge (and later a Wild Square), and the rival quietly plays a little looser.
// From the third, the rival also loses any handicap it has (extra pieces, a first move or a head start). A win resets it.
import { BoosterId, makeBridgePiece, makePocketPiece } from './boosters';
import { kvGet, kvSet } from './kv';
import { Piece } from '../types';

const KEY = 'polybound-level-fails-v1';

function read(): Record<string, number> {
  try {
    const parsed = JSON.parse(kvGet(KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function levelFails(index: number): number {
  const n = read()[index];
  return typeof n === 'number' && n > 0 ? Math.floor(n) : 0;
}

export function recordLevelFail(index: number): number {
  const all = read();
  const n = levelFails(index) + 1;
  all[index] = n;
  kvSet(KEY, JSON.stringify(all));
  return n;
}

export function clearLevelFails(index: number) {
  const all = read();
  if (!(index in all)) return;
  delete all[index];
  kvSet(KEY, JSON.stringify(all));
}

export interface LevelHelp {
  gifts: BoosterId[];     // free extra pieces in hand this try (not taken from the stash)
  easing: number;         // added to the rival's move noise
  lookaheadScale: number; // multiplier on rival lookahead (1 = normal, 0.5 = halved, 0 = off)
  waiveHandicap: boolean; // at 3+ fails, the rival loses its extra pieces, first move and head start this attempt
}

export const HELP_FROM_FAILS = 2;

export function levelHelp(fails: number): LevelHelp {
  if (fails < HELP_FROM_FAILS) return { gifts: [], easing: 0, lookaheadScale: 1, waiveHandicap: false };
  if (fails === 2) return { gifts: ['bridge'], easing: 4, lookaheadScale: 0.5, waiveHandicap: false };
  if (fails === 3) return { gifts: ['bridge'], easing: 6, lookaheadScale: 0.5, waiveHandicap: true };
  if (fails === 4) return { gifts: ['bridge', 'pocket'], easing: 8, lookaheadScale: 0, waiveHandicap: true };
  return { gifts: ['bridge', 'pocket'], easing: 10, lookaheadScale: 0, waiveHandicap: true };
}

// The pieces a gift adds, with their own ids so they never clash with a booster played in the same level
export function giftPieces(gifts: BoosterId[]): Piece[] {
  return gifts.map(g => (g === 'pocket' ? makePocketPiece('gift-W') : makeBridgePiece('gift-CB')));
}
