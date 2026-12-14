// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { applyCombo, applyShockwave, applySwap, blastArea, boosterValue, bestShockwave, comboBonus, isCombo, swapChoices, swapPick } from '../utils/boosterPower';
import { makeBridgePiece, makePocketPiece } from '../utils/boosters';
import { applyFreeMove, applyMove, canPlayerMove, createInitialState, isFreePiece, isValidMove, placePiece, playMove, removePieceToContinue, withScores } from '../utils/gameLogic';
import { getAIMove, AI_PROFILES } from '../utils/aiLogic';
import { togglePick, validPicks } from '../utils/preLevel';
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
  it('scores its star end double outside the Core', () => {
    let s = createInitialState(null, 1);
    const bridge = makeBridgePiece();
    s = { ...s, player1Pieces: [...s.player1Pieces, bridge] };
    const before = s.scores[1];
    s = placePiece(s, bridge, { x: 0, y: 13 });
    expect(s.breakdown[1].double).toBe(1);
    expect(s.scores[1] - before).toBe(3 + 1);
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
  it("takes the rival piece you choose; they lose it and get nothing back", () => {
    let s = createInitialState(null, 1);
    s = { ...s, player1Pieces: [piece('1-1'), piece('2-1'), makeBridgePiece()], player2Pieces: [piece('1-1'), piece('5-1'), piece('3-1')] };
    expect(swapChoices(s).map(p => p.id)).toEqual(['5-1', '3-1', '1-1']);
    expect(swapPick(s)!.id).toBe('5-1');
    expect(applySwap(s, 'boost-CB', '5-1')).toBeNull();
    const after = applySwap(s, '1-1', '3-1')!;
    expect(after.player1Pieces.map(p => p.shape.length).sort()).toEqual([2, 3, 3]); // the 2, the Core Bridge and the taken 3
    expect(after.player2Pieces.map(p => p.id).sort()).toEqual(['1-1', '5-1']);
    const best = applySwap(s, '1-1')!;
    expect(best.player2Pieces.map(p => p.id)).toEqual(['1-1', '3-1']);
    expect(boosterValue('swap', s)!.value).toBe(4);
  });
});

describe('free actions', () => {
  it('Wild Square and Core Bridge keep your turn; normal pieces pass it', () => {
    const s = createInitialState(null, 1);
    expect(isFreePiece(makePocketPiece())).toBe(true);
    expect(isFreePiece(makeBridgePiece())).toBe(true);
    expect(isFreePiece(piece('1-1'))).toBe(false);
    const wild = makePocketPiece();
    const withWild = { ...s, player1Pieces: [...s.player1Pieces, wild] };
    const free = applyFreeMove(withWild, wild, { x: 6, y: 6 });
    expect(free.currentPlayer).toBe(1);
    expect(free.board[6][6]).toBe(1);
    expect(playMove(withWild, wild, { x: 6, y: 6 }).currentPlayer).toBe(1);
    const corner = piece('1-1');
    expect(playMove(s, corner, { x: 0, y: 13 }).currentPlayer).toBe(2);
  });
});

describe('pre-level tempo picks', () => {
  it('allows Head Start or Rival Naps, not both, and neither on a boss', () => {
    expect(togglePick(['headStart'], 'skip', false)).toEqual(['skip']);
    expect(togglePick(['headStart'], 'bridge', false)).toEqual(['headStart', 'bridge']);
    expect(togglePick([], 'skip', true)).toEqual([]);
    expect(togglePick([], 'bridge', true)).toEqual(['bridge']);
    expect(validPicks(['headStart', 'skip', 'bridge'], false)).toEqual(['skip', 'bridge']);
    expect(validPicks(['headStart', 'bridge'], true)).toEqual(['bridge']);
  });
});

describe('combo', () => {
  it('needs two different move boosters in one turn and adds half the move, up to +4', () => {
    expect(isCombo(['hammer'])).toBe(false);
    expect(isCombo(['undo', 'hammer'])).toBe(false);
    expect(isCombo(['hammer', 'bridge'])).toBe(true);
    const s = createInitialState(null, 1);
    const after = applyMove(s, piece('4-1'), { x: 0, y: 13 - (piece('4-1').shape.reduce((m, c) => Math.max(m, c.y), 0)) });
    const { state, bonus } = applyCombo(s, after);
    expect(bonus).toBe(comboBonus(after.scores[1] - s.scores[1]));
    expect(comboBonus(4)).toBe(2);
    expect(comboBonus(5)).toBe(3);
    expect(comboBonus(20)).toBe(4);
    expect(comboBonus(-3)).toBe(0);
    expect(state.scores[1]).toBe(after.scores[1] + bonus);
  });

  it('values the Wild Square and Core Bridge by their best move', () => {
    const s = createInitialState(null, 1);
    expect(boosterValue('pocket', s)!.value).toBeGreaterThan(0);
    expect(boosterValue('bridge', s)!.value).toBeGreaterThanOrEqual(4);
  });
});

describe('glitch regressions', () => {
  it('Shockwave wiping a rival opening piece never causes a phantom +2 enclosure or Turn-1 lockout', () => {
    const s0 = createInitialState(null, 2, [], { size: 10 });
    const s1 = applyMove(s0, piece('1-1'), { x: 5, y: 0 });
    const s2 = applyShockwave(s1, { x: 5, y: 0 }, 1)!;
    // Rival can re-enter on their home row instead of being soft-locked
    expect(canPlayerMove(2, s2.player2Pieces, s2.board, s2.placedHistory)).toBe(true);
    // Placing a normal move does NOT award a phantom +2 enclosure for the vaporized piece
    const s3 = applyMove(s2, piece('1-1'), { x: 0, y: 9 });
    expect(s3.surrounded).not.toContain(s1.placedHistory[0].instanceId);
    expect(s3.breakdown[1].surround).toBe(0);
  });

  it('Swap stealing the rival’s last piece does not award the rival +3 allPlaced', () => {
    const s0 = createInitialState(null, 1, [], { size: 10, pieces: [piece('1-1'), piece('2-1')], pieces2: [piece('3-1')] });
    const after = applySwap(s0, '1-1', '3-1', 1)!;
    expect(after.player2Pieces).toHaveLength(0);
    expect(after.breakdown[2].allPlaced).toBe(0);
  });

  it('removePieceToContinue preserves +2 Bonus Gem points for the rival', () => {
    const gem = { x: 4, y: 0 };
    const s0 = createInitialState(null, 2, [], { size: 10, gems: [gem] });
    const s1 = applyMove(s0, piece('1-1'), gem);
    expect(s1.breakdown[2].bonus).toBe(2);
    const after = removePieceToContinue(s1, s1.placedHistory[0].instanceId, 1)!;
    expect(after).not.toBeNull();
    expect(after.scores[2]).toBe(s1.scores[2]);
  });

  it('AI prefers covering a +2 Bonus Gem when gems are supplied', () => {
    const gem = { x: 2, y: 0 };
    const s0 = createInitialState(null, 2, [], { size: 10, pieces: [piece('1-1')], gems: [gem] });
    const move = getAIMove(2, s0.player2Pieces, s0.player1Pieces, s0.board, s0.placedHistory, { ...AI_PROFILES.Medium, noise: 0 }, s0.gems);
    expect(move?.origin).toEqual(gem);
  });
});
