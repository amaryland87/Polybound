import { describe, expect, it } from 'vitest';
import { LESSONS, applyLessonMove, lessonState, matchesTarget, onTarget, targetCells, targetOrigin } from '../utils/lessons';
import { bridgedSquares, findAllValidMoves, getAnchors, getOrientations, isValidMove } from '../utils/gameLogic';

describe.each(LESSONS.map((lesson, i) => [i + 1, lesson] as const))('lesson %i', (_n, lesson) => {
  const state = lessonState(lesson);

  it('starts unsolved, with no pieces already enclosed', () => {
    expect(lesson.isComplete(state)).toBe(false);
    expect(state.surrounded).toEqual([]);
    expect(state.currentPlayer).toBe(1);
  });

  it('can be solved in one move', () => {
    const moves = findAllValidMoves(1, state.player1Pieces, state.board, state.placedHistory);
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.some(m => lesson.isComplete(applyLessonMove(state, m.piece, m.origin)))).toBe(true);
  });

  it('keeps the turn with Crimson after a move', () => {
    const [move] = findAllValidMoves(1, state.player1Pieces, state.board, state.placedHistory);
    const next = applyLessonMove(state, move.piece, move.origin);
    expect(next.currentPlayer).toBe(1);
    expect(next.gameOver).toBe(false);
  });
});

describe('bridge squares lesson', () => {
  const lesson = LESSONS.find(l => l.title === 'Bridge squares never connect')!;
  const state = lessonState(lesson);

  it('offers no connection at the corners of the bridge squares', () => {
    const anchors = getAnchors(1, state.board, state.placedHistory).map(p => `${p.x},${p.y}`);
    expect(anchors).not.toContain('5,10');
    expect(anchors).not.toContain('7,7');
    expect(anchors).toContain('4,7');
    expect(anchors).toContain('8,10');
    expect(findAllValidMoves(1, state.player1Pieces, state.board, state.placedHistory)
      .some(m => m.origin.x === 5 && m.origin.y === 10 && m.piece.id === '1-1')).toBe(false);
    expect(isValidMove([{ x: 0, y: 0 }], { x: 4, y: 7 }, 1, state.board, false)).toBe(true);
  });
});

describe('lesson shadows', () => {
  for (const [i, lesson] of LESSONS.entries()) {
    if (!lesson.guide) continue;
    const state = lessonState(lesson);
    for (const [id, cells] of Object.entries(lesson.guide.targets)) {
      it(`lesson ${i + 1}: the ${id} shadow is a legal move that finishes the lesson`, () => {
        const piece = state.player1Pieces.find(p => p.id === id)!;
        expect(piece).toBeDefined();
        const target = targetCells(lesson.guide, id)!;
        const shape = getOrientations(piece.shape, piece.id).find(o => matchesTarget(o, target))!;
        expect(shape).toBeDefined();
        const origin = targetOrigin(target);
        expect(onTarget(shape, origin, target)).toBe(true);
        expect(isValidMove(shape, origin, 1, state.board, state.placedHistory.every(p => p.playerId !== 1), bridgedSquares(state.placedHistory, state.board))).toBe(true);
        expect(lesson.isComplete(applyLessonMove(state, { ...piece, shape }, origin))).toBe(true);
      });
    }
  }

  it('makes the first lesson turn its pieces', () => {
    const lesson = LESSONS[0];
    expect(lesson.guide?.strict).toBe(true);
    for (const piece of lessonState(lesson).player1Pieces) {
      expect(matchesTarget(piece.shape, targetCells(lesson.guide, piece.id)!)).toBe(false);
    }
  });
});
