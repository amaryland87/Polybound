// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  LIFE_REGEN_MS, MAX_LIVES, addLives, formatLifeTimer, formatUnlimited, grantLife, grantUnlimited, livesState, refillLives, spendLife,
} from '../utils/lives';
import { levelCostsLife } from '../utils/levels';

beforeEach(() => localStorage.clear());

describe('lives', () => {
  const T0 = 1_700_000_000_000;

  it('starts full at 7 lives with no countdown', () => {
    const s = livesState(T0);
    expect(s.count).toBe(MAX_LIVES);
    expect(s.full).toBe(true);
    expect(s.nextAt).toBeNull();
    expect(s.msToNext).toBe(0);
  });

  it('starts a 15-minute regeneration timer on spend and preserves it across multiple spends', () => {
    expect(MAX_LIVES).toBe(7);
    const after1 = spendLife(T0);
    expect(after1.count).toBe(MAX_LIVES - 1);
    expect(after1.full).toBe(false);
    expect(after1.nextAt).toBe(T0 + LIFE_REGEN_MS);
    expect(after1.msToNext).toBe(LIFE_REGEN_MS);

    // Spend another 5 minutes later; nextAt stays anchored to the first spend
    const after2 = spendLife(T0 + 5 * 60 * 1000);
    expect(after2.count).toBe(MAX_LIVES - 2);
    expect(after2.nextAt).toBe(T0 + LIFE_REGEN_MS);
    expect(after2.msToNext).toBe(10 * 60 * 1000);
  });

  it('regenerates 1 life every 15 minutes up to the most (full)', () => {
    for (let i = 0; i < 5; i++) spendLife(T0); // 2 left

    // After 14m59s: still 2
    expect(livesState(T0 + LIFE_REGEN_MS - 1000).count).toBe(2);
    // After 15m: 3 lives, next in 15m
    const at15 = livesState(T0 + LIFE_REGEN_MS);
    expect(at15.count).toBe(3);
    expect(at15.msToNext).toBe(LIFE_REGEN_MS);
    // After 35m: 4 lives, next in 10m
    const at35 = livesState(T0 + 35 * 60 * 1000);
    expect(at35.count).toBe(4);
    expect(at35.msToNext).toBe(10 * 60 * 1000);
    // After 2 hours: capped at 5 (full), timer cleared
    const at2h = livesState(T0 + 120 * 60 * 1000);
    expect(at2h.count).toBe(MAX_LIVES);
    expect(at2h.full).toBe(true);
    expect(at2h.nextAt).toBeNull();
    expect(at2h.msToNext).toBe(0);
  });

  it('never drops below 0 and supports addLives, grantLife and refillLives', () => {
    for (let i = 0; i < 10; i++) spendLife(T0);
    expect(livesState(T0).count).toBe(0);
    expect(grantLife(1, T0).count).toBe(1);
    expect(grantLife(undefined, T0).count).toBe(2);
    expect(addLives(2, T0).count).toBe(4);
    expect(grantLife(MAX_LIVES, T0)).toMatchObject({ count: MAX_LIVES, full: true, nextAt: null });

    spendLife(T0);
    expect(refillLives(T0)).toMatchObject({ count: MAX_LIVES, full: true, nextAt: null });
  });

  it('formats remaining time as MM:SS', () => {
    expect(formatLifeTimer(15 * 60 * 1000)).toBe('15:00');
    expect(formatLifeTimer(61 * 1000)).toBe('1:01');
    expect(formatLifeTimer(500)).toBe('0:01');
    expect(formatLifeTimer(0)).toBe('0:00');
  });

  it('treats a full stock saved when the most was 5 as full now', () => {
    localStorage.setItem('polybound-lives-v1', JSON.stringify({ count: 5, nextAt: null }));
    expect(livesState(T0)).toMatchObject({ count: MAX_LIVES, full: true });
  });

  it('spends no life while unlimited lives last, and stacks more time on top', () => {
    grantUnlimited(30 * 60 * 1000, T0);
    expect(spendLife(T0 + 1000)).toMatchObject({ count: MAX_LIVES, unlimited: true });
    const more = grantUnlimited(60 * 60 * 1000, T0 + 10 * 60 * 1000);
    expect(more.unlimitedMs).toBe(80 * 60 * 1000);
    expect(formatUnlimited(more.unlimitedMs)).toBe('1h 20m');
    // Once it runs out, losses cost lives again
    expect(spendLife(T0 + 2 * 60 * 60 * 1000).count).toBe(MAX_LIVES - 1);
  });

  it('never charges a life in World 1', () => {
    expect(levelCostsLife(0)).toBe(false);
    expect(levelCostsLife(9)).toBe(false);
    expect(levelCostsLife(10)).toBe(true);
    expect(levelCostsLife(99)).toBe(true);
  });
});
