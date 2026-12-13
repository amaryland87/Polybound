// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { applyCombo, applyShockwave, applySwap, blastArea, boosterValue, bestShockwave, isCombo, swapPick } from '../utils/boosterPower';
import { makeBridgePiece, makePocketPiece } from '../utils/boosters';
import { applyMove, createInitialState, isValidMove, placePiece, withScores } from '../utils/gameLogic';
import { GameState, ROCK } from '../types';
import { piece, stateWith } from './helpers';

beforeEach(() => localStorage.clear());

describe('Wild Square', () => {
  it('goes on any empty square, even with no corner and next to your own pieces', () => {
    const s = stateWith([{ player: 1, cells: [[5, 13]] }, { player: 2, cells: [[6, 6]] }]);
    const wild = makePocketPiece();
    expect(isValidMove(wild.shape, { x: 3, y: 3 }, 1, s.board, false)).toBe(true);
    expect(isValidMove(wild.shape, { x: 5, y: 12 }, 1, s.board, false)).toBe(true); // side by side
    expect(isValidMove(wild.shape, { x: 6, y: 6 }, 1, s.board, false)).toBe(false); // taken
    expect(isValidMove(piece('1-1').shape, { x: 3, y: 3 }, 1, s.board, false)).toBe(false);
  });
});

describe('Core Bridge', () => {
  it('scores its solid ends double outside the Core', () => {
    let s = createInitialState(null, 1);
    const bridge = makeBridgePiece();
    s = { ...s, player1Pieces: [...s.player1Pieces, bridge] };
    const before = s.scores[1];
    s = placePiece(s, bridge, { x: 0, y: 13 });
    expect(s.breakdown[1].double).toBe(2);
    expect(s.scores[1] - before).toBe(5 + 2);
  });
});

describe('Shockwave', () => {
  it('clears rocks and rival squares in a 2×2 and moves the rival squares to you', () => {
    const base = stateWith([{ player: 2, cells: [[3, 3], [4, 3], [5, 3]] }]);
    const board = base.board.map(r => [...r]);
    board[4][3] = ROCK;
    const s: GameState = withScores({ ...base, board });
    expect(blastArea({ x: 13, y: 13 }, 14)).toEqual([{ x: 12, y: 12 }, { x: 13, y: 12 }, { x: 12, y: 13 }, { x: 13, y: 13 }]);
    const after = applyShockwave(s, { x: 3, y: 3 })!;
    expect(after.board[3][3]).toBeNull();
    expect(after.board[3][4]).toBeNull();
    expect(after.board[4][3]).toBeNull();
    expect(after.board[3][5]).toBe(2);
    expect(after.scores[1] - s.scores[1]).toBe(2);
    expect(s.scores[2] - after.scores[2]).toBe(2);
    expect(applyShockwave(s, { x: 10, y: 10 })).toBeNull();
    expect(bestShockwave(s)!.value).toBe(4);
  });
});

describe('Swap', () => {
  it("trades your piece for the rival's biggest unplayed one, never a booster piece", () => {
    let s = createInitialState(null, 1);
    s = { ...s, player1Pieces: [piece('1-1'), piece('2-1'), makeBridgePiece()], player2Pieces: [piece('1-1'), piece('5-1')] };
    expect(swapPick(s)!.id).toBe('5-1');
    expect(applySwap(s, 'boost-CB')).toBeNull();
    const after = applySwap(s, '1-1')!;
    expect(after.player1Pieces.map(p => p.id).sort()).toEqual(['2-1', '5-1', 'boost-CB'].sort());
    const ids = after.player2Pieces.map(p => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(after.player2Pieces.some(p => p.shape.length === 1)).toBe(true);
    expect(boosterValue('swap', s)!.value).toBe(4);
  });
});

describe('combo', () => {
  it('needs two different move boosters in one turn and doubles the move', () => {
    expect(isCombo(['hammer'])).toBe(false);
    expect(isCombo(['undo', 'hammer'])).toBe(false);
    expect(isCombo(['hammer', 'bridge'])).toBe(true);
    const s = createInitialState(null, 1);
    const after = applyMove(s, piece('4-1'), { x: 0, y: 13 - (piece('4-1').shape.reduce((m, c) => Math.max(m, c.y), 0)) });
    const { state, bonus } = applyCombo(s, after);
    expect(bonus).toBe(after.scores[1] - s.scores[1]);
    expect(state.scores[1]).toBe(after.scores[1] + bonus);
  });

  it('values the Wild Square and Core Bridge by their best move', () => {
    const s = createInitialState(null, 1);
    expect(boosterValue('pocket', s)!.value).toBeGreaterThan(0);
    expect(boosterValue('bridge', s)!.value).toBeGreaterThanOrEqual(7);
  });
});
