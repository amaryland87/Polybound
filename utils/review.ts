// Post-game review: replays a finished game move by move to find the turning point, the biggest
// move, and the points a player left on the table compared with the best move available each turn.
import { GameState, PlacedPiece, Player, Piece } from '../types';
import { PIECES_TEMPLATE } from '../constants';
import { Board, calculateScores, classifyEnclosures, isInCore, isTerrainCell, opponentOf } from './gameLogic';
import { bestImmediateGain, scoreMove } from './aiLogic';

export interface ReplayStep {
  index: number;   // 0-based move number
  player: Player;
  piece: PlacedPiece;
  gain: number;    // mover's points from this move
  gift: number;    // opponent's points from this move (none under the current rules)
  core: number;    // Core squares taken
  enclosed: number; // opponent pieces enclosed by this move
  scores: { 1: number; 2: number }; // after the move
}

// The board before any piece went down: rocks stay, everything else is cleared
export const startingBoard = (board: Board): Board => board.map(row => row.map(v => (isTerrainCell(v) ? v : null)));

// The hand a player started with: what's left plus everything they placed
export function startingHand(state: GameState, player: Player): Piece[] {
  const left = player === 1 ? state.player1Pieces : state.player2Pieces;
  const placed = state.placedHistory.filter(p => p.playerId === player)
    .map(p => PIECES_TEMPLATE.find(t => t.id === p.id) ?? { id: p.id, size: p.shape.length, shape: p.shape });
  return [...left, ...placed];
}

// calculateScores only looks at how many pieces are left in each hand
const fakeHand = (n: number) => new Array(Math.max(0, n)).fill(PIECES_TEMPLATE[0]) as Piece[];

export function replay(state: GameState): ReplayStep[] {
  const board = startingBoard(state.board);
  const history: PlacedPiece[] = [];
  let surrounded: string[] = [];
  let sealed: string[] = [];
  let prev = { 1: 0, 2: 0 };
  const steps: ReplayStep[] = [];
  const start = { 1: startingHand(state, 1).length, 2: startingHand(state, 2).length };
  const handSize = (h: PlacedPiece[], player: Player, upTo: number) =>
    start[player] - h.slice(0, upTo).filter(p => p.playerId === player).length;
  state.placedHistory.forEach((piece, index) => {
    for (const c of piece.shape) {
      const x = c.x + piece.origin.x, y = c.y + piece.origin.y;
      if (board[y][x] === null) board[y][x] = piece.playerId;
    }
    history.push(piece);
    const enclosed = classifyEnclosures(board, history, piece.playerId, surrounded, sealed);
    ({ surrounded, sealed } = enclosed);
    const newly = enclosed.boxedIn;
    const b = calculateScores(board, fakeHand(handSize(history, 1, index + 1)), fakeHand(handSize(history, 2, index + 1)), history, surrounded);
    const scores = { 1: b[1].total, 2: b[2].total };
    const p = piece.playerId, o = opponentOf(p);
    const core = piece.shape.filter(c => {
      if (c.hopped) return false;
      const x = c.x + piece.origin.x, y = c.y + piece.origin.y;
      return isInCore(x, y, board.length) && board[y][x] === p;
    }).length;
    steps.push({
      index, player: p, piece,
      gain: scores[p] - prev[p],
      gift: scores[o] - prev[o],
      core,
      enclosed: newly.filter(id => history.find(h => h.instanceId === id)?.playerId === o).length,
      scores,
    });
    prev = scores;
  });
  return steps;
}

export interface Turning {
  step: ReplayStep;
  swing: number; // change in the lead, from the eventual winner's side
}

// The move after which the winner led for good, or failing that the biggest swing toward them
export function turningPoint(steps: ReplayStep[], winner: Player | 'Draw' | null): Turning | null {
  if (!steps.length || winner === null || winner === 'Draw') return null;
  const lead = (s: { 1: number; 2: number }) => s[winner] - s[opponentOf(winner)];
  let lastTakeover: ReplayStep | null = null;
  let prevLead = 0;
  let biggest: Turning | null = null;
  for (const step of steps) {
    const now = lead(step.scores);
    if (prevLead <= 0 && now > 0) lastTakeover = step;
    const swing = now - prevLead;
    if (!biggest || swing > biggest.swing) biggest = { step, swing };
    prevLead = now;
  }
  if (lastTakeover && lastTakeover.index > 1) {
    const before = lastTakeover.index > 0 ? lead(steps[lastTakeover.index - 1].scores) : 0;
    return { step: lastTakeover, swing: lead(lastTakeover.scores) - before };
  }
  return biggest;
}

export interface Miss {
  index: number;
  actual: number;
  best: number;
}

// For each of the player's moves, compare its immediate points with the best available. Slow:
// runs in the AI worker.
export function findMisses(start: Board, history: PlacedPiece[], player: Player, startHand: Piece[] = PIECES_TEMPLATE): Miss[] {
  const board = start.map(row => [...row]);
  const misses: Miss[] = [];
  const placed = new Set<string>();
  history.forEach((piece, index) => {
    if (piece.playerId === player) {
      const hand = startHand.filter(t => !placed.has(t.id));
      const sofar = history.slice(0, index);
      const move = { piece: { ...PIECES_TEMPLATE.find(t => t.id === piece.id)!, shape: piece.shape }, origin: piece.origin };
      const actual = scoreMove(board, sofar, move, player);
      const best = bestImmediateGain(board, sofar, player, hand).points;
      misses.push({ index, actual, best: Math.max(best, actual) });
      placed.add(piece.id);
    }
    for (const c of piece.shape) {
      const x = c.x + piece.origin.x, y = c.y + piece.origin.y;
      if (board[y][x] === null) board[y][x] = piece.playerId;
    }
  });
  return misses;
}
