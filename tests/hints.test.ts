import { beforeEach, describe, expect, it } from 'vitest';
import { addHints, hintBalance, spendHint } from '../utils/hints';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
});

describe('hint wallet', () => {
  it('gives one free hint a day', () => {
    expect(hintBalance('2026-12-03').total).toBe(1);
    expect(spendHint('2026-12-03')).toBe(true);
    expect(hintBalance('2026-12-03').total).toBe(0);
    expect(spendHint('2026-12-03')).toBe(false);
    expect(hintBalance('2026-12-04')).toEqual({ free: true, bought: 0, total: 1 });
  });

  it('spends the free hint before bought ones', () => {
    addHints(5);
    expect(hintBalance('2026-12-03').total).toBe(6);
    spendHint('2026-12-03');
    expect(hintBalance('2026-12-03')).toEqual({ free: false, bought: 5, total: 5 });
    spendHint('2026-12-03');
    expect(hintBalance('2026-12-03').bought).toBe(4);
  });
});
