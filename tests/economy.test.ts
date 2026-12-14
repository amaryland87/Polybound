// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { BOOSTER_PRICES, CONTINUE_PRICES, LIFE_REFILL_COINS, MAX_CONTINUES, STARTING_COINS, addCoins, coinBalance, continuePrice, levelWinCoins, spendCoins } from '../utils/coins';
import { canStillSucceed, closenessOf, pointsStillReachable, undoTarget, winningRemovals } from '../utils/continues';
import { clearLevelFails, giftPieces, levelFails, levelHelp, recordLevelFail } from '../utils/levelHelp';
import { BOOSTER_UNLOCK, boosterUnlocked, loadBoosters } from '../utils/boosters';
import { buyBoosterWithCoins, refillLivesWithCoins } from '../utils/store';
import { livesState, spendLife, MAX_LIVES } from '../utils/lives';
import { applyMove, createInitialState, findAllValidMoves } from '../utils/gameLogic';
import { GameState } from '../types';

beforeEach(() => localStorage.clear());

function playOut(): GameState {
  let s = createInitialState(null, 1);
  for (let i = 0; i < 200 && !s.gameOver; i++) {
    const pieces = s.currentPlayer === 1 ? s.player1Pieces : s.player2Pieces;
    const moves = findAllValidMoves(s.currentPlayer, pieces, s.board, s.placedHistory);
    if (!moves.length) break;
    s = applyMove(s, moves[0].piece, moves[0].origin);
  }
  return s;
}

describe('coins', () => {
  it('starts with a welcome balance, adds and spends without going negative', () => {
    expect(coinBalance()).toBe(STARTING_COINS);
    expect(addCoins(50)).toBe(STARTING_COINS + 50);
    expect(spendCoins(STARTING_COINS + 51)).toBeNull();
    expect(spendCoins(40)).toBe(STARTING_COINS + 10);
    expect(coinBalance()).toBe(STARTING_COINS + 10);
  });

  it('prices continues higher each time and stops after the last', () => {
    for (let i = 1; i < CONTINUE_PRICES.length; i++) expect(CONTINUE_PRICES[i]).toBeGreaterThan(CONTINUE_PRICES[i - 1]);
    expect(continuePrice(0)).toBe(CONTINUE_PRICES[0]);
    expect(continuePrice(MAX_CONTINUES)).toBeNull();
  });

  it('pays for level wins by stars, with a boss bonus, and nothing for a loss', () => {
    expect(levelWinCoins(0, false)).toBe(0);
    expect(levelWinCoins(3, false)).toBeGreaterThan(levelWinCoins(1, false));
    expect(levelWinCoins(1, true)).toBeGreaterThan(levelWinCoins(1, false));
  });

  it('buys single boosters and life refills with coins', () => {
    const before = loadBoosters().bridge;
    addCoins(1000);
    expect(buyBoosterWithCoins('bridge')).toBe(true);
    expect(loadBoosters().bridge).toBe(before + 1);
    expect(coinBalance()).toBe(STARTING_COINS + 1000 - BOOSTER_PRICES.bridge);
    spendLife();
    expect(refillLivesWithCoins()).toBe(true);
    expect(livesState().count).toBe(MAX_LIVES);
    spendCoins(coinBalance());
    expect(buyBoosterWithCoins('undo')).toBe(false);
    expect(refillLivesWithCoins()).toBe(false);
    expect(LIFE_REFILL_COINS).toBeGreaterThan(0);
  });
});

describe('continue offers', () => {
  it('counts what is still in reach from the hand left', () => {
    const s = createInitialState(null, 1);
    const r = pointsStillReachable(s, 1);
    expect(r.squares).toBe(s.player1Pieces.reduce((n, p) => n + p.shape.length, 0));
    expect(r.total).toBeGreaterThan(r.squares);
    expect(pointsStillReachable({ ...s, player1Pieces: [] }, 1).total).toBe(0);
  });

  it("won't offer a continue that can't win", () => {
    const end = playOut();
    const hopeless: GameState = { ...end, player1Pieces: [], scores: { 1: 10, 2: 40 }, winner: 2 };
    expect(canStillSucceed(hopeless, null)).toBe(false);
    expect(winningRemovals(hopeless, null)).toEqual([]);
    const close: GameState = { ...end, scores: { 1: 38, 2: 40 }, winner: 2 };
    expect(canStillSucceed(close, null)).toBe(close.player1Pieces.length > 0);
  });

  it('checks the goal as well as the score', () => {
    const s = createInitialState(null, 1);
    const ahead: GameState = { ...s, scores: { 1: 30, 2: 10 } };
    expect(canStillSucceed(ahead, { kind: 'placed', n: 99 })).toBe(false);
    expect(canStillSucceed(ahead, { kind: 'placed', n: 1 })).toBe(true);
  });

  it('words the offer by how close it is', () => {
    const s = createInitialState(null, 1);
    expect(closenessOf({ ...s, scores: { 1: 30, 2: 32 }, winner: 2 })).toBe('close');
    expect(closenessOf({ ...s, scores: { 1: 10, 2: 40 }, winner: 2 })).toBe('behind');
    expect(closenessOf({ ...s, scores: { 1: 40, 2: 30 }, winner: 1 })).toBe('goal');
  });

  it('undoes back two of your turns', () => {
    expect(undoTarget(1)).toBe(0);
    expect(undoTarget(5)).toBe(3);
  });
});

describe('help after losses', () => {
  it('gives nothing at first, then a free bridge, then more, and resets on a win', () => {
    expect(levelHelp(levelFails(12)).gifts).toEqual([]);
    recordLevelFail(12);
    expect(levelHelp(levelFails(12)).gifts).toEqual([]);
    recordLevelFail(12);
    expect(levelHelp(levelFails(12))).toEqual({ gifts: ['bridge'], easing: 4, lookaheadScale: 0.5, waiveHandicap: false });
    recordLevelFail(12);
    // From the third loss in a row the rival loses its handicaps too
    expect(levelHelp(levelFails(12))).toEqual({ gifts: ['bridge'], easing: 6, lookaheadScale: 0.5, waiveHandicap: true });
    recordLevelFail(12);
    expect(levelHelp(levelFails(12))).toEqual({ gifts: ['bridge', 'pocket'], easing: 8, lookaheadScale: 0, waiveHandicap: true });
    expect(levelHelp(99)).toEqual({ gifts: ['bridge', 'pocket'], easing: 10, lookaheadScale: 0, waiveHandicap: true });
    expect(levelFails(13)).toBe(0);
    clearLevelFails(12);
    expect(levelFails(12)).toBe(0);
  });

  it('gift pieces have ids of their own', () => {
    const ids = giftPieces(['bridge', 'pocket']).map(p => p.id);
    expect(new Set(ids).size).toBe(2);
    expect(ids).not.toContain('boost-B');
    expect(ids).not.toContain('boost-1');
  });
});

describe('booster unlocks', () => {
  it('arrive one at a time, the first four in World 1', () => {
    const levels = Object.values(BOOSTER_UNLOCK);
    expect(new Set(levels).size).toBe(levels.length);
    expect(levels.filter(l => l < 10)).toHaveLength(4);
    expect(boosterUnlocked('undo', BOOSTER_UNLOCK.undo - 1)).toBe(false);
    expect(boosterUnlocked('undo', BOOSTER_UNLOCK.undo)).toBe(true);
  });
});
