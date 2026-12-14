// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  STARTER_BOOSTERS, SPIN_PRIZES, awardBoosters, canSpinToday, claimDailySpin,
  formatBoosterGrant, leastHeldBooster, loadBoosters, makeBridgePiece, makePocketPiece, spendBooster,
} from '../utils/boosters';
import { applyMove, createInitialState, isValidMove } from '../utils/gameLogic';
import { hintBalance } from '../utils/hints';
import { replay, startingHand } from '../utils/review';
import { recordGame } from '../utils/storage';

beforeEach(() => localStorage.clear());

describe('boosters', () => {
  it('starts with the starter stash and decrements on spend until empty', () => {
    expect(loadBoosters()).toEqual(STARTER_BOOSTERS);
    expect(spendBooster('bridge')).toEqual({ ...STARTER_BOOSTERS, bridge: 1 });
    expect(spendBooster('bridge')).toEqual({ ...STARTER_BOOSTERS, bridge: 0 });
    expect(spendBooster('bridge')).toBeNull();
    expect(loadBoosters().bridge).toBe(0);
    expect(spendBooster('undo')?.undo).toBe(STARTER_BOOSTERS.undo - 1);
  });

  it('awards boosters, picks the least-held one, and formats rewards', () => {
    expect(leastHeldBooster(loadBoosters())).toBe('swap');
    const updated = awardBoosters({ undo: 1, hammer: 1, pocket: 1, bridge: 1, swap: 1 });
    expect(updated).toEqual({ undo: 4, hammer: 4, pocket: 4, bridge: 3, swap: 2 });
    expect(formatBoosterGrant({ undo: 1, hammer: 1, pocket: 1, bridge: 1, swap: 1 })).toBe('+1 of every booster');
    expect(formatBoosterGrant({ hammer: 1 })).toBe('+1 Shockwave');
    expect(formatBoosterGrant({})).toBe('');
  });

  it('creates legal bonus pieces that work cleanly with post-game review', () => {
    const pocket = makePocketPiece();
    const bridge = makeBridgePiece();
    let s = createInitialState(null, 1, [], { water: [{ x: 2, y: 12 }] });
    s = { ...s, player1Pieces: [pocket, ...s.player1Pieces, bridge] };
    expect(isValidMove(pocket.shape, { x: 0, y: 13 }, 1, s.board, true)).toBe(true);
    s = applyMove(s, pocket, { x: 0, y: 13 });
    // Bridge connects diagonally to (0, 13) and hops over the water at (2, 12)
    expect(isValidMove(bridge.shape, { x: 1, y: 12 }, 1, s.board, false)).toBe(true);
    expect(startingHand(s, 1).some(p => p.id === 'boost-W')).toBe(true);
    expect(replay(s).at(-1)!.scores).toEqual(s.scores);
  });

  it('flags firstThreeStar only the first time a level earns 3 stars', () => {
    const twoStar = recordGame({ won: true, score: 30, enclosures: 0, core: 0, ladder: 1, levelStars: 2 });
    expect(twoStar.firstThreeStar).toBe(false);
    const firstThree = recordGame({ won: true, score: 45, enclosures: 0, core: 0, ladder: 1, levelStars: 3 });
    expect(firstThree.firstThreeStar).toBe(true);
    const repeatThree = recordGame({ won: true, score: 50, enclosures: 0, core: 0, ladder: 1, levelStars: 3 });
    expect(repeatThree.firstThreeStar).toBe(false);
  });

  it('enforces one Daily Spin Wheel claim per day and awards boosters or AI hints', () => {
    expect(canSpinToday('2026-12-03')).toBe(true);
    const first = claimDailySpin(0, '2026-12-03'); // hammer
    expect(first.alreadySpun).toBe(false);
    expect(first.inventory.hammer).toBe(STARTER_BOOSTERS.hammer + 1);
    expect(canSpinToday('2026-12-03')).toBe(false);

    // Second spin same day does nothing
    const again = claimDailySpin(1, '2026-12-03');
    expect(again.alreadySpun).toBe(true);
    expect(loadBoosters().undo).toBe(STARTER_BOOSTERS.undo);

    // Next day can spin again; hint slice awards an AI hint
    const hintIdx = SPIN_PRIZES.findIndex(p => p.hints);
    expect(canSpinToday('2026-12-04')).toBe(true);
    const beforeHints = hintBalance('2026-12-04').total;
    const nextDay = claimDailySpin(hintIdx, '2026-12-04');
    expect(nextDay.alreadySpun).toBe(false);
    expect(hintBalance('2026-12-04').total).toBe(beforeHints + 1);
  });
});
