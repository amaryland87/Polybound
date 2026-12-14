import { describe, expect, it } from 'vitest';
import { PIECES_TEMPLATE } from '../constants';
import {
  applyMove, calculateScores, checkSurroundings, replayEnclosures, clampOrigin, createInitialState, finishGame, findAllValidMoves,
  bridgedSquares, ownedCells, getAnchors, getOrientations, isValidMove, originAround, pivotOf, canPlayerMove, analyzeTurnMoves,
} from '../utils/gameLogic';
import { emptyBoard, piece, stateWith } from './helpers';

const mono = [{ x: 0, y: 0 }];

describe('getOrientations', () => {
  it.each([
    ['1-1', 1], ['2-1', 2], ['4-4', 1], ['5-1', 2], ['5-5', 1], ['4-5', 4], ['4-2', 8], ['A-1', 8], ['B-1', 2],
  ])('%s has %i distinct orientations', (id, count) => {
    expect(getOrientations(piece(id).shape)).toHaveLength(count);
  });

  it('keeps bridge squares in every orientation', () => {
    for (const shape of getOrientations(piece('B-2').shape)) {
      expect(shape.filter(c => c.bridge)).toHaveLength(2);
    }
  });

  it('memoizes orientations by piece id and by shape key', () => {
    const p = piece('4-2');
    const byId1 = getOrientations(p.shape, p.id);
    const byId2 = getOrientations(p.shape, p.id);
    expect(byId2).toBe(byId1);
    expect(byId1).toHaveLength(8);

    const byShape1 = getOrientations(p.shape);
    const byShape2 = getOrientations(p.shape);
    expect(byShape2).toBe(byShape1);
  });
});

describe('isValidMove', () => {
  it('requires the first piece to touch the home row', () => {
    const board = emptyBoard();
    expect(isValidMove(mono, { x: 4, y: 13 }, 1, board, true)).toBe(true);
    expect(isValidMove(mono, { x: 4, y: 12 }, 1, board, true)).toBe(false);
    expect(isValidMove(mono, { x: 4, y: 0 }, 2, board, true)).toBe(true);
    expect(isValidMove(mono, { x: 4, y: 13 }, 2, board, true)).toBe(false);
  });

  it('rejects squares off the board or on occupied squares', () => {
    const board = emptyBoard();
    board[13][4] = 2;
    expect(isValidMove(mono, { x: 14, y: 13 }, 1, board, true)).toBe(false);
    expect(isValidMove(mono, { x: 4, y: 13 }, 1, board, true)).toBe(false);
  });

  it('needs a corner connection and no shared edge with your own pieces', () => {
    const { board } = stateWith([{ player: 1, cells: [[5, 13]] }]);
    expect(isValidMove(mono, { x: 6, y: 12 }, 1, board, false)).toBe(true);  // diagonal
    expect(isValidMove(mono, { x: 6, y: 13 }, 1, board, false)).toBe(false); // shares an edge
    expect(isValidMove(mono, { x: 8, y: 10 }, 1, board, false)).toBe(false); // not connected
  });

  it('allows touching opponent edges', () => {
    const { board } = stateWith([{ player: 1, cells: [[5, 13]] }, { player: 2, cells: [[7, 12]] }]);
    expect(isValidMove(mono, { x: 6, y: 12 }, 1, board, false)).toBe(true);
  });

  it('lets your own pieces share edges inside the Core only', () => {
    const { board } = stateWith([{ player: 1, cells: [[6, 6]] }]);
    // Vertical domino: its top square shares an edge with (6,6), its bottom square supplies the corner
    const domino = [{ x: 0, y: 0 }, { x: 0, y: 1 }];
    expect(isValidMove(domino, { x: 7, y: 6 }, 1, board, false)).toBe(true);
    const edge = stateWith([{ player: 1, cells: [[8, 6]] }]).board;
    // (9,6) is outside the zone, so touching (8,6) along an edge is still forbidden
    expect(isValidMove(domino, { x: 9, y: 6 }, 1, edge, false)).toBe(false);
  });

  it('lets bridge squares hop opponent squares and your own', () => {
    const bridge = getOrientations(piece('B-1').shape).find(s => s.every(c => c.x === 0))!; // vertical
    const { board } = stateWith([
      { player: 1, cells: [[7, 12]] },
      { player: 2, cells: [[8, 10]] },
    ]);
    expect(isValidMove(bridge, { x: 8, y: 8 }, 1, board, false)).toBe(true);
    // A solid square can't sit on the opponent
    expect(isValidMove(bridge, { x: 8, y: 7 }, 1, board, false)).toBe(false);
    // Hopping your own square works too, and the squares beside it may touch the hopped square
    const own = stateWith([{ player: 1, cells: [[7, 12]] }, { player: 1, cells: [[8, 10]] }]).board;
    expect(isValidMove(bridge, { x: 8, y: 8 }, 1, own, false)).toBe(true);
    // A solid square still can't sit on your own square
    expect(isValidMove(bridge, { x: 8, y: 7 }, 1, own, false)).toBe(false);
  });

  it('lets a hopping bridge square touch your own pieces, but not solid squares', () => {
    const bridge = getOrientations(piece('B-1').shape).find(s => s.every(c => c.x === 0))!; // (8,8) (8,9)b (8,10)b (8,11)
    // Your piece at (7,10) sits right beside the enemy square the bridge hops
    const beside = stateWith([
      { player: 1, cells: [[7, 12]] },
      { player: 1, cells: [[7, 10]] },
      { player: 2, cells: [[8, 10]] },
    ]).board;
    expect(isValidMove(bridge, { x: 8, y: 8 }, 1, beside, false)).toBe(true);
    // A solid end that shares an edge with your own piece is still refused
    const solidEdge = stateWith([
      { player: 1, cells: [[7, 12]] },
      { player: 1, cells: [[9, 11]] },
      { player: 2, cells: [[8, 10]] },
    ]).board;
    expect(isValidMove(bridge, { x: 8, y: 8 }, 1, solidEdge, false)).toBe(false);
    // So is a bridge square over an empty square that shares an edge with your own piece
    const emptyEdge = stateWith([
      { player: 1, cells: [[7, 12]] },
      { player: 1, cells: [[9, 9]] },
      { player: 2, cells: [[8, 10]] },
    ]).board;
    expect(isValidMove(bridge, { x: 8, y: 8 }, 1, emptyEdge, false)).toBe(false);
  });

  it('leaves your hopped square with the piece that owns it', () => {
    const b1 = piece('B-1');
    const vertical = { ...b1, shape: getOrientations(b1.shape).find(s => s.every(c => c.x === 0))! };
    const start = stateWith([{ player: 1, cells: [[7, 12]] }, { player: 1, cells: [[8, 10]] }]);
    const s = applyMove(start, vertical, { x: 8, y: 8 });
    const placed = s.placedHistory.at(-1)!;
    expect(placed.shape.filter(c => c.hopped).map(c => [c.x + placed.origin.x, c.y + placed.origin.y])).toEqual([[8, 10]]);
    expect(ownedCells(placed, s.board)).toHaveLength(3);
    expect(ownedCells(s.placedHistory[1], s.board)).toEqual([{ x: 8, y: 10 }]);
    // Only the bridge square that claimed an empty square counts as bridged
    expect([...bridgedSquares(s.placedHistory, s.board)]).toEqual(['8,9']);
  });

  it('only connects through solid squares, never bridge squares', () => {
    const z = piece('B-2').shape; // (0,0) (1,0)b (1,1)b (2,1)
    // Own square at (5,7) touches only the bridge elbow (6,6) at a corner
    const viaBridge = stateWith([{ player: 1, cells: [[5, 7]] }]).board;
    expect(isValidMove(z, { x: 5, y: 5 }, 1, viaBridge, false)).toBe(false);
    // Own square at (8,7) touches the solid end (7,6) at a corner
    const viaSolid = stateWith([{ player: 1, cells: [[8, 7]] }]).board;
    expect(isValidMove(z, { x: 5, y: 5 }, 1, viaSolid, false)).toBe(true);
  });

  it('only starts on the home row with a solid square', () => {
    // Player 1's home row is y = 13
    const onlyBridge = [{ x: 0, y: 0 }, { x: 1, y: 0, bridge: true }, { x: 1, y: 1, bridge: true }];
    expect(isValidMove(onlyBridge, { x: 5, y: 12 }, 1, emptyBoard(), true)).toBe(false);
    const flippedZ = [{ x: 0, y: 1 }, { x: 1, y: 1, bridge: true }, { x: 1, y: 0, bridge: true }, { x: 2, y: 0 }];
    expect(isValidMove(flippedZ, { x: 5, y: 12 }, 1, emptyBoard(), true)).toBe(true);
  });

  it("won't let later pieces link to squares owned through a bridge", () => {
    // The Z lands on (5,5) (6,5)b (6,6)b (7,6), linked by its solid end to (8,7)
    const s0 = { ...stateWith([{ player: 1, cells: [[8, 7]] }]), currentPlayer: 1 as const };
    const s1 = applyMove(s0, piece('B-2'), { x: 5, y: 5 });
    const bridged = bridgedSquares(s1.placedHistory, s1.board);
    expect([...bridged].sort()).toEqual(['6,5', '6,6']);
    // (5,7) only touches the bridge square (6,6) at a corner
    expect(isValidMove(mono, { x: 5, y: 7 }, 1, s1.board, false, bridged)).toBe(false);
    expect(findAllValidMoves(1, [piece('1-1')], s1.board, s1.placedHistory)
      .some(m => m.origin.x === 5 && m.origin.y === 7)).toBe(false);
    const anchors = getAnchors(1, s1.board, s1.placedHistory).map(p => `${p.x},${p.y}`);
    expect(anchors).not.toContain('5,7');
    // (4,4) touches the solid end (5,5)
    expect(anchors).toContain('4,4');
    expect(isValidMove(mono, { x: 4, y: 4 }, 1, s1.board, false, bridged)).toBe(true);
  });
});

describe('getAnchors', () => {
  it('offers the whole home row before the first move', () => {
    expect(getAnchors(1, emptyBoard(), [])).toHaveLength(14);
  });

  it('offers free diagonal squares afterwards', () => {
    const s = stateWith([{ player: 1, cells: [[5, 13]] }]);
    expect(getAnchors(1, s.board, s.placedHistory)).toEqual([{ x: 4, y: 12 }, { x: 6, y: 12 }]);
  });
});

describe('positioning helpers', () => {
  it('clamps a piece onto the board', () => {
    expect(clampOrigin(piece('5-1').shape, { x: 12, y: -3 })).toEqual({ x: 9, y: 0 });
  });

  it('round-trips a pivot through originAround and pivotOf', () => {
    const shape = piece('5-5').shape;
    expect(pivotOf(shape, originAround(shape, { x: 6, y: 6 }))).toEqual({ x: 6, y: 6 });
  });
});

describe('enclosure', () => {
  it('counts the board edge as a wall', () => {
    const s = stateWith([{ player: 2, cells: [[13, 0]] }, { player: 1, cells: [[12, 0]] }, { player: 1, cells: [[13, 1]] }]);
    expect(checkSurroundings(s.board, s.placedHistory, 2)).toEqual(['t0']);
  });

  it('scores boxing in the other side, and seals pieces their owner closes in', () => {
    // Cobalt monomino in the corner with one side still open
    let s = stateWith([{ player: 2, cells: [[13, 0]] }, { player: 1, cells: [[13, 1]] }, { player: 1, cells: [[11, 2]] }]);
    s = applyMove(s, { ...piece('1-1') }, { x: 12, y: 0 }); // not a legal Crimson move (edge), but applyMove trusts callers
    expect(s.surrounded).toContain('t0');
    expect(s.breakdown[1].surround).toBe(2);

    // Cobalt closes the last gap around its own piece: it's sealed and nobody scores
    let own = stateWith([
      { player: 2, cells: [[13, 0]] }, { player: 1, cells: [[13, 1]] }, { player: 2, cells: [[12, 1]] },
    ], 2);
    own = applyMove(own, { ...piece('1-1') }, { x: 12, y: 0 });
    expect(own.surrounded).toEqual([]);
    expect(own.sealed).toEqual(expect.arrayContaining(['t0']));
    expect(own.breakdown[1].surround).toBe(0);
    expect(own.breakdown[2].surround).toBe(0);

    // A sealed piece stays sealed: later moves never score it
    const later = applyMove({ ...own, currentPlayer: 1 }, { ...piece('1-1') }, { x: 0, y: 13 });
    expect(later.surrounded).not.toContain('t0');
    expect(later.breakdown[1].surround).toBe(0);
  });

  it('seals a piece placed straight into a closed pocket', () => {
    // Crimson drops a single square into a hole walled in by Cobalt: no points for Cobalt
    let s = stateWith([{ player: 2, cells: [[4, 5], [6, 5], [5, 4], [5, 6]] }]);
    s = applyMove(s, { ...piece('1-1') }, { x: 5, y: 5 });
    expect(s.sealed).toHaveLength(1);
    expect(s.breakdown[2].surround).toBe(0);
  });

  it('replays a game to tell boxed-in pieces from sealed ones', () => {
    let s = stateWith([{ player: 2, cells: [[13, 0]] }, { player: 1, cells: [[13, 1]] }, { player: 1, cells: [[11, 2]] }]);
    s = applyMove(s, { ...piece('1-1') }, { x: 12, y: 0 });
    let own = stateWith([
      { player: 2, cells: [[13, 0]] }, { player: 1, cells: [[13, 1]] }, { player: 2, cells: [[12, 1]] },
    ], 2);
    own = applyMove(own, { ...piece('1-1') }, { x: 12, y: 0 });
    expect(replayEnclosures(s.board, s.placedHistory)).toEqual({ surrounded: s.surrounded, sealed: s.sealed });
    expect(replayEnclosures(own.board, own.placedHistory)).toEqual({ surrounded: own.surrounded, sealed: own.sealed });
  });
});

describe('calculateScores', () => {
  it('adds up placed, Core, enclosure and all-placed parts', () => {
    const board = emptyBoard();
    board[6][6] = 1;
    board[6][7] = 1;
    board[5][5] = 2;
    const history = [
      { id: 'x', playerId: 2 as const, origin: { x: 0, y: 0 }, shape: [{ x: 5, y: 5 }], instanceId: 'enclosed' },
    ];
    const scores = calculateScores(board, [piece('5-1')], [], history, ['enclosed']);
    expect(scores[1]).toEqual({ placed: 0, core: 2, surround: 2, bonus: 0, allPlaced: 0, total: 4 });
    expect(scores[2]).toEqual({ placed: 1, core: 1, surround: 0, bonus: 0, allPlaced: 3, total: 5 });
  });

  it('starts both players at zero', () => {
    expect(createInitialState(null).scores).toEqual({ 1: 0, 2: 0 });
  });

  it('gives no all-placed bonus to a player who never placed anything (an empty hand in a lesson)', () => {
    const s = createInitialState(null, 1, [], { pieces: [piece('5-1')], pieces2: [] });
    expect(s.scores).toEqual({ 1: 0, 2: 0 });
    expect(s.breakdown[2].allPlaced).toBe(0);
  });

  it('awards every square plus the bonus once all pieces are placed', () => {
    const total = PIECES_TEMPLATE.reduce((a, p) => a + p.size, 0);
    const shape = Array.from({ length: total }, (_, i) => ({ x: i % 14, y: 13 - Math.floor(i / 14) }));
    const history = [{ id: 'all', playerId: 1 as const, origin: { x: 0, y: 0 }, shape, instanceId: 'all' }];
    expect(calculateScores(emptyBoard(), [], PIECES_TEMPLATE, history, [])[1]).toMatchObject({ placed: total, allPlaced: 3, total: total + 3 });
  });
});

describe('turn flow', () => {
  it('lets either player move first', () => {
    expect(createInitialState(null).currentPlayer).toBe(1);
    expect(createInitialState(360, 2).currentPlayer).toBe(2);
    expect(createInitialState(360, 2).timers).toEqual({ 1: 360, 2: 360 });
  });

  it('applies a move, removes the piece and passes the turn', () => {
    const s = applyMove(createInitialState(null), piece('5-1'), { x: 0, y: 13 });
    expect(s.currentPlayer).toBe(2);
    expect(s.turn).toBe(1);
    expect(s.player1Pieces.some(p => p.id === '5-1')).toBe(false);
    expect(s.board[13].slice(0, 5)).toEqual([1, 1, 1, 1, 1]);
    expect(s.scores[1]).toBe(createInitialState(null).scores[1] + 5);
  });

  it('skips a player with no moves and ends when nobody can move', () => {
    // Cobalt has nothing left in hand, so Crimson keeps the turn
    const s = { ...createInitialState(null), player2Pieces: [] };
    const next = applyMove(s, piece('1-1'), { x: 0, y: 13 });
    expect(next.currentPlayer).toBe(1);
    expect(next.skipped).toBe(2);

    const last = { ...s, player1Pieces: [piece('1-1')] };
    const done = applyMove(last, piece('1-1'), { x: 0, y: 13 });
    expect(done.gameOver).toBe(true);
    expect(done.endReason).toBe('blocked');
  });

  it('finishGame picks the winner by score or by who gave up', () => {
    const s = createInitialState(null);
    expect(finishGame(s, 'blocked').winner).toBe('Draw');
    expect(finishGame(s, 'resign', 1).winner).toBe(2);
    expect(finishGame(s, 'timeout', 2).winner).toBe(1);
  });

  it('finds legal opening moves for every piece', () => {
    const moves = findAllValidMoves(1, PIECES_TEMPLATE, emptyBoard(), []);
    expect(new Set(moves.map(m => m.piece.id)).size).toBe(PIECES_TEMPLATE.length);
    expect(canPlayerMove(1, [], emptyBoard(), [])).toBe(false);
  });
});

describe('analyzeTurnMoves', () => {
  it('returns all playable piece ids and caps movesLeft at 4 on an open board', () => {
    const { playableIds, movesLeft } = analyzeTurnMoves(emptyBoard(), PIECES_TEMPLATE, 1, []);
    expect(playableIds.size).toBe(PIECES_TEMPLATE.length);
    expect(movesLeft).toBe(4);
  });

  it('reports exact movesLeft when <= 3 and accurate playableIds', () => {
    // Player 1 has a single square at (0, 13); only diagonal anchor is (1, 12)
    const s = stateWith([{ player: 1, cells: [[0, 13]] }]);
    // Block (2, 12) and (1, 11) with opponent pieces so only the monomino fits at (1, 12)
    s.board[12][2] = 2;
    s.board[11][1] = 2;
    s.board[13][1] = 2;
    s.board[12][0] = 2;
    const hand = [piece('1-1'), piece('2-1'), piece('5-1')];
    const all = findAllValidMoves(1, hand, s.board, s.placedHistory);
    const analysis = analyzeTurnMoves(s.board, hand, 1, s.placedHistory);
    expect(all).toHaveLength(1);
    expect(analysis.movesLeft).toBe(1);
    expect([...analysis.playableIds]).toEqual(['1-1']);
  });

  it('returns empty playableIds and 0 movesLeft when blocked', () => {
    const s = stateWith([{ player: 1, cells: [[0, 13]] }]);
    s.board[12][1] = 2;
    const analysis = analyzeTurnMoves(s.board, [piece('1-1'), piece('2-1')], 1, s.placedHistory);
    expect(analysis.playableIds.size).toBe(0);
    expect(analysis.movesLeft).toBe(0);
  });
});
