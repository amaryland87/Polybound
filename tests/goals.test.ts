import { describe, expect, it } from 'vitest';
import { ICE, WATER } from '../types';
import { applyMove, createInitialState } from '../utils/gameLogic';
import { canStillSucceed } from '../utils/continues';
import { Goal, LEVEL_COUNT, getLevel, goalMet, goalProgress, goalStatusFor, goalText, isYesNoGoal } from '../utils/levels';
import { piece } from './helpers';

const all = Array.from({ length: LEVEL_COUNT }, (_, i) => getLevel(i));
const simple = (g: Goal) => (g.kind === 'both' ? g.goals : [g]);

describe('level goals', () => {
  it('only asks for gems, water or ice on levels that have them, within what the board holds', () => {
    for (const l of all) {
      for (const g of l.goal ? simple(l.goal) : []) {
        if (g.kind === 'gems') expect(g.n).toBeLessThanOrEqual(l.gems.length / 2);
        if (g.kind === 'bridge') {
          expect(l.water.length).toBeGreaterThan(0);
          expect(l.hand.some(p => p.shape.some(c => c.bridge))).toBe(true);
        }
        if (g.kind === 'shatter') expect(g.n).toBeLessThanOrEqual(l.ice.length / 2);
        if (g.kind === 'advance') expect(g.n).toBeLessThanOrEqual(10);
        if (g.kind === 'shatter') expect(g.n).toBeLessThanOrEqual(2);
      }
    }
  });

  it('keeps the old pacing: no goal before level 5, every boss has one, pairs only on late bosses', () => {
    expect(all.slice(0, 4).every(l => !l.goal)).toBe(true);
    expect(all.filter(l => l.boss).every(l => l.goal)).toBe(true);
    for (const l of all) if (l.goal?.kind === 'both') expect(l.boss && l.world >= 5).toBe(true);
    for (const l of all) if (l.goal?.kind === 'all') expect(!l.boss && l.index >= 40).toBe(true);
  });

  it('uses the new goals somewhere in the saga', () => {
    const kinds = new Set(all.flatMap(l => (l.goal ? simple(l.goal).map(g => g.kind) : [])));
    for (const k of ['gems', 'bridge', 'shatter', 'advance'] as const) expect(kinds.has(k)).toBe(true);
    expect(all.some(l => l.goal?.kind === 'both')).toBe(true);
  });

  it('has readable text for every goal', () => {
    for (const l of all) if (l.goal) expect(goalText(l.goal)).not.toMatch(/undefined|NaN/);
    expect(goalText({ kind: 'both', goals: [{ kind: 'core', n: 4 }, { kind: 'safe' }] })).toBe("Hold 4+ Core squares + don't get any piece enclosed");
    expect(isYesNoGoal({ kind: 'bridge', n: 1 })).toBe(true);
    expect(goalText({ kind: 'bridge', n: 1 })).toBe('Make a bridge hop');
  });
});

describe('goal tracking', () => {
  it('counts shattered ice, covered gems and squares in the rival half for the player who did it', () => {
    let s = createInitialState(null, 1, [], { ice: [{ x: 0, y: 12 }, { x: 13, y: 1 }], gems: [{ x: 0, y: 13 }] });
    s = applyMove(s, piece('1-1'), { x: 0, y: 13 });
    expect(s.board[12][0]).toBeNull();
    expect(s.shattered).toEqual({ 1: 1, 2: 0 });
    s = applyMove(s, piece('1-1'), { x: 13, y: 0 }); // rival's first move, next to the other ice
    expect(s.shattered).toEqual({ 1: 1, 2: 1 });
    const st = goalStatusFor(s);
    expect(st.shattered).toBe(1);
    expect(st.gems).toBe(1);
    expect(st.advanced).toBe(0);
    expect(goalMet({ kind: 'shatter', n: 1 }, st)).toBe(true);
    expect(goalMet({ kind: 'shatter', n: 2 }, st)).toBe(false);
    expect(goalMet({ kind: 'gems', n: 1 }, st)).toBe(true);
  });

  it('counts squares a bridge hops over', () => {
    let s = createInitialState(null, 1, [], { water: [{ x: 1, y: 13 }] });
    expect(goalStatusFor(s).bridged).toBe(0);
    s = applyMove(s, piece('B-1'), { x: 0, y: 13 });
    expect(s.board[13][1]).toBe(WATER);
    expect(goalStatusFor(s).bridged).toBe(1);
    expect(goalMet({ kind: 'bridge', n: 1 }, goalStatusFor(s))).toBe(true);
  });

  it('tracks "every piece" (booster pieces aside) and pairs of goals', () => {
    let s = createInitialState(null, 1, [], { pieces: [piece('1-1'), piece('2-1'), { ...piece('1-1'), id: 'boost-W' }] });
    const every: Goal = { kind: 'all' };
    expect(goalProgress(every, goalStatusFor(s))).toEqual([0, 2]);
    s = applyMove(s, piece('1-1'), { x: 0, y: 13 });
    expect(goalProgress(every, goalStatusFor(s))).toEqual([1, 2]);
    const pair: Goal = { kind: 'both', goals: [{ kind: 'placed', n: 1 }, { kind: 'all' }] };
    expect(goalProgress(pair, goalStatusFor(s))).toEqual([1, 2]);
    expect(goalMet(pair, goalStatusFor(s))).toBe(false);
  });

  it('only offers a continue when a new goal could still be met', () => {
    const s = createInitialState(null, 1, [], { ice: [{ x: 5, y: 5 }] });
    const ahead = { ...s, scores: { 1: 5, 2: 0 } };
    expect(canStillSucceed(ahead, { kind: 'shatter', n: 1 })).toBe(true);
    expect(canStillSucceed(ahead, { kind: 'shatter', n: 2 })).toBe(false);
    expect(canStillSucceed({ ...ahead, player1Pieces: [piece('1-1')] }, { kind: 'bridge', n: 1 })).toBe(false); // no bridge piece left
    expect(canStillSucceed(ahead, { kind: 'bridge', n: 1 })).toBe(true);
    expect(canStillSucceed(ahead, { kind: 'gems', n: 1 })).toBe(false);   // no gems either
    expect(canStillSucceed(ahead, { kind: 'both', goals: [{ kind: 'shatter', n: 1 }, { kind: 'gems', n: 1 }] })).toBe(false);
    expect(s.board[5][5]).toBe(ICE);
  });
});
