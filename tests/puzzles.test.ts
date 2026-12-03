import { describe, expect, it } from 'vitest';
import { PUZZLES, puzzleMovesMade } from '../utils/puzzles';
import { applyLessonMove, lessonState } from '../utils/lessons';
import { findAllValidMoves } from '../utils/gameLogic';
import { GameState } from '../types';

// Fewest moves that reach the goal, searching up to `limit` moves (null if none)
function fewestMoves(puzzle: (typeof PUZZLES)[number], limit: number): number | null {
  let frontier: GameState[] = [lessonState(puzzle)];
  for (let depth = 1; depth <= limit; depth++) {
    const next: GameState[] = [];
    for (const s of frontier) {
      for (const m of findAllValidMoves(1, s.player1Pieces, s.board, s.placedHistory)) {
        const after = applyLessonMove(s, m.piece, m.origin);
        if (puzzle.isComplete(after)) return depth;
        if (depth < limit) next.push(after);
      }
    }
    frontier = next;
  }
  return null;
}

describe.each(PUZZLES.map(p => [p.id, p] as const))('puzzle %s', (_id, puzzle) => {
  const state = lessonState(puzzle);

  it('starts unsolved, with nothing enclosed and no moves made', () => {
    expect(puzzle.isComplete(state)).toBe(false);
    expect(state.surrounded).toEqual([]);
    expect(puzzleMovesMade(state)).toBe(0);
  });

  it('takes exactly its stated number of moves', () => {
    expect(fewestMoves(puzzle, puzzle.moves)).toBe(puzzle.moves);
  });
});

it('puzzle ids are unique', () => {
  expect(new Set(PUZZLES.map(p => p.id)).size).toBe(PUZZLES.length);
});
