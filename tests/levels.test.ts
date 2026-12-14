import { describe, expect, it } from 'vitest';
import { LEVEL_COUNT, WORLDS, costsLifeOnFinish, getLevel, quickHand, homesConnected, levelStars, levelTier, levelModifiers } from '../utils/levels';
import { applyMove, canPlayerMove, createInitialState, isInCore } from '../utils/gameLogic';
import { getAIMove } from '../utils/aiLogic';
import { QUICK_HAND_SIZES } from '../constants';

const all = Array.from({ length: LEVEL_COUNT }, (_, i) => getLevel(i));

describe('levels', () => {
  it('has 100 levels in 10 worlds, a boss closing each world', () => {
    expect(all).toHaveLength(100);
    expect(WORLDS).toHaveLength(10);
    expect(all.filter(l => l.boss).map(l => l.number)).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  });

  it.each(all.map(l => [l.number, l] as const))('level %i is fair and playable', (_n, l) => {
    const n = l.size;
    const keys = new Set(l.rocks.map(r => `${r.x},${r.y}`));
    expect(keys.size).toBe(l.rocks.length);
    // Home rows and the rows next to them stay clear, and the homes still connect
    for (const r of l.rocks) {
      expect(r.y).toBeGreaterThanOrEqual(2);
      expect(r.y).toBeLessThan(n - 2);
      // Mirrored through the centre
      expect(keys.has(`${n - 1 - r.x},${n - 1 - r.y}`)).toBe(true);
    }
    expect(homesConnected(n, keys)).toBe(true);
    expect(l.rocks.filter(r => isInCore(r.x, r.y, n)).length).toBeLessThanOrEqual(4);
    // Hands: no duplicates, the rival never has fewer pieces
    expect(new Set(l.hand.map(p => p.id)).size).toBe(l.hand.length);
    expect(l.rivalHand.length).toBeGreaterThanOrEqual(l.hand.length);
    expect(l.hand.length).toBe(n === 10 ? 9 : n === 12 ? 11 : 13);
    // No level hands the rival extra moves; at most one extra piece; clocks leave time to turn pieces by touch
    expect(l.rivalFirst).toBe(false);
    expect(l.headStart).toBe(0);
    expect(l.rivalHand.length - l.hand.length).toBeLessThanOrEqual(1);
    if (l.timeLimit !== null) expect(l.timeLimit).toBeGreaterThanOrEqual(150);
    // Goals only on medium levels and bosses, never stacked on a hard level, and "stay safe" never against an advantage
    if (l.goal) expect(l.boss || levelTier(l.index) === 2).toBe(true);
    if (l.goal?.kind === 'safe') expect(l.boss || l.rivalHand.length > l.hand.length).toBe(false);
    // The rival always keeps some randomness and a modest look-ahead
    expect(l.profile.lookahead).toBeLessThanOrEqual(4);
    if (!l.profile.randomPick) expect(l.profile.noise).toBeGreaterThanOrEqual(3);
    // Goals stay achievable within star thresholds and never require enclosing rival pieces
    expect(l.goal?.kind).not.toBe('enclose');
    if (l.goal?.kind === 'core') expect(l.goal.n).toBeLessThanOrEqual(10);
    if (l.goal?.kind === 'margin') expect(l.goal.n).toBeLessThanOrEqual(l.stars[0]);
    const s = createInitialState(l.timeLimit, l.rivalFirst ? 2 : 1, l.rocks, { size: n, pieces: l.hand, pieces2: l.rivalHand });
    expect(canPlayerMove(1, s.player1Pieces, s.board, s.placedHistory)).toBe(true);
    expect(canPlayerMove(2, s.player2Pieces, s.board, s.placedHistory)).toBe(true);
  });

  it('runs as a sawtooth: every world opens with a breather and has no goal there', () => {
    for (let w = 0; w < 10; w++) {
      const first = all[w * 10];
      expect(levelTier(first.index)).toBe(0);
      expect(first.goal).toBeNull();
      expect(first.rivalHand.length).toBe(first.hand.length);
      // The breather's rival plays looser than the world's hard levels
      const hard = all.slice(w * 10, w * 10 + 9).filter(l => levelTier(l.index) === 3 && !l.profile.randomPick);
      if (!first.profile.randomPick) for (const h of hard) expect(first.profile.noise).toBeGreaterThan(h.profile.noise);
    }
  });

  it('only lists the clock on the level card once tough-level help has waived the rival\'s edge', () => {
    const l = all.find(x => x.rivalHand.length > x.hand.length && x.timeLimit)!;
    expect(levelModifiers(l).length).toBe(2);
    expect(levelModifiers(l, true).map(m => m.icon)).toEqual(['⏱']);
  });

  it('is the same every time', () => {
    expect(JSON.stringify(getLevel(42))).toBe(JSON.stringify(getLevel(42)));
  });

  it('gets harder: more rocks, less AI randomness, deeper look-ahead later', () => {
    const avg = (from: number, to: number, f: (l: (typeof all)[number]) => number) =>
      all.slice(from, to).reduce((a, l) => a + f(l), 0) / (to - from);
    expect(avg(80, 100, l => l.rocks.length)).toBeGreaterThan(avg(0, 20, l => l.rocks.length));
    expect(avg(80, 100, l => l.profile.noise)).toBeLessThan(avg(5, 20, l => l.profile.noise));
    expect(avg(80, 100, l => l.profile.lookahead)).toBeGreaterThan(avg(5, 20, l => l.profile.lookahead));
    expect(all.slice(0, 10).every(l => !l.timeLimit)).toBe(true);
    expect(all.some(l => l.timeLimit)).toBe(true);
    expect(all.some(l => l.rivalHand.length > l.hand.length)).toBe(true);
    // Smooth Level 3->4 AI ramp: Level 4 eases in with higher noise and lower center weight than Level 10
    expect(all[3].profile.noise).toBeGreaterThan(all[9].profile.noise);
    expect(all[3].profile.center).toBeLessThan(all[9].profile.center);
  });

  it('awards stars by margin, and none for a loss or a missed goal', () => {
    const l = getLevel(50);
    expect(levelStars(l, false, true, 30)).toBe(0);
    expect(levelStars(l, true, false, 30)).toBe(0);
    expect(levelStars(l, true, true, 1)).toBe(1);
    expect(levelStars(l, true, true, l.stars[0])).toBe(2);
    expect(levelStars(l, true, true, l.stars[1])).toBe(3);
    expect(costsLifeOnFinish(true)).toBe(false);
    expect(costsLifeOnFinish(false)).toBe(true);
    // A draw keeps your life
    expect(costsLifeOnFinish(false, true)).toBe(false);
  });

  it('plays through to the end on a few levels', () => {
    for (const i of [0, 37, 99]) {
      const l = getLevel(i);
      let s = createInitialState(null, 1, l.rocks, { size: l.size, pieces: l.hand, pieces2: l.rivalHand });
      for (let turn = 0; turn < 60 && !s.gameOver; turn++) {
        const p = s.currentPlayer;
        const m = getAIMove(p, p === 1 ? s.player1Pieces : s.player2Pieces, p === 1 ? s.player2Pieces : s.player1Pieces, s.board, s.placedHistory, p === 2 ? l.profile : 'Easy');
        if (!m) break;
        s = applyMove(s, m.piece, m.origin);
      }
      expect(s.gameOver).toBe(true);
    }
  }, 60000);
});

describe('quickHand', () => {
  it('deals the requested number of distinct pieces, always with the 1 and the 2', () => {
    for (const n of QUICK_HAND_SIZES) {
      for (let k = 0; k < 20; k++) {
        const hand = quickHand(n);
        const ids = hand.map(p => p.id);
        expect(new Set(ids).size).toBe(n);
        expect(ids).toContain('1-1');
        expect(ids).toContain('2-1');
      }
    }
  });
});
