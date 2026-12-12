// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { clearPendingResult, flushPendingResult, savePendingResult } from '../utils/pendingResult';
import { loadProgress, loadStats } from '../utils/storage';

beforeEach(() => localStorage.clear());

const pending = { mode: 'Ladder' as const, result: 'losses' as const, record: { won: false, score: 12, enclosures: 0, core: 1, ladder: 10, levelStars: 0 } };

describe('pending result', () => {
  it('records a result left on the continue offer once, on the next start', () => {
    savePendingResult(pending);
    const out = flushPendingResult();
    expect(out).not.toBeNull();
    expect(loadStats().Ladder.losses).toBe(1);
    expect(loadProgress().games).toBe(1);
    expect(flushPendingResult()).toBeNull();
    expect(loadStats().Ladder.losses).toBe(1);
  });

  it('records nothing once cleared (the player continued or the game was recorded)', () => {
    savePendingResult(pending);
    clearPendingResult();
    expect(flushPendingResult()).toBeNull();
    expect(loadStats().Ladder.losses).toBe(0);
  });
});
