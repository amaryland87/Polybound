import { describe, expect, it } from 'vitest';
import { applyMove, createInitialState, findAllValidMoves, removablePieces, removePieceToContinue, withScores } from '../utils/gameLogic';
import { frameAt } from '../utils/review';
import { ratingChange, START_RATING } from '../utils/rating';
import { GameState } from '../types';

// Plays the first legal move for whoever is to move, a few times
function playSome(turns: number): GameState {
  let s = createInitialState(null, 1);
  for (let i = 0; i < turns && !s.gameOver; i++) {
    const pieces = s.currentPlayer === 1 ? s.player1Pieces : s.player2Pieces;
    const moves = findAllValidMoves(s.currentPlayer, pieces, s.board, s.placedHistory);
    if (!moves.length) break;
    s = applyMove(s, moves[0].piece, moves[0].origin);
  }
  return s;
}

describe('continue: remove an enemy piece', () => {
  it('takes the piece off the board, keeps its points for the opponent and gives the turn back', () => {
    const s = { ...playSome(6), gameOver: true, winner: 2 as const, endReason: 'blocked' as const };
    const target = removablePieces(s, 1)[0];
    expect(target.playerId).toBe(2);
    const next = removePieceToContinue(s, target.instanceId, 1)!;
    expect(next).not.toBeNull();
    expect(next.gameOver).toBe(false);
    expect(next.currentPlayer).toBe(1);
    expect(next.placedHistory.some(p => p.instanceId === target.instanceId)).toBe(false);
    expect(next.scores[2]).toBe(s.scores[2]);
    expect(next.scores[1]).toBe(s.scores[1]);
    // Kept points survive a rescore
    expect(withScores(next).scores[2]).toBe(s.scores[2]);
    for (const c of target.shape) {
      if (!c.hopped) expect(next.board[c.y + target.origin.y][c.x + target.origin.x]).toBeNull();
    }
  });

  it("won't take the player's own pieces", () => {
    const s = playSome(6);
    const mine = s.placedHistory.find(p => p.playerId === 1)!;
    expect(removePieceToContinue(s, mine.instanceId, 1)).toBeNull();
  });
});

describe('replay frames', () => {
  it('rebuilds the board move by move and ends on the real final board', () => {
    const s = playSome(8);
    expect(frameAt(s, 0).history).toHaveLength(0);
    expect(frameAt(s, 3).history).toHaveLength(3);
    expect(frameAt(s, 3).last).toBe(s.placedHistory[2]);
    const end = frameAt(s, s.placedHistory.length);
    expect(end.board).toEqual(s.board);
    expect(end.scores).toEqual(s.scores);
  });
});

describe('rating', () => {
  it('gains for a win and loses for a loss, more against a stronger AI', () => {
    const me = { rating: START_RATING, games: 0, best: START_RATING };
    expect(ratingChange(me, 1150, 1)).toBeGreaterThan(ratingChange(me, 850, 1));
    expect(ratingChange(me, 1150, 0)).toBeLessThan(0);
    expect(Math.abs(ratingChange({ ...me, games: 20 }, 1000, 1))).toBeLessThan(Math.abs(ratingChange(me, 1000, 1)));
  });
});
