import { Player, Piece, PlacedPiece, Point, ICE } from '../types';
import {
  Board, Move, findAllValidMoves, getAnchors, isInCore, checkSurroundings, opponentOf, hasPlaced, inBounds, placedShape,
} from './gameLogic';

export type AIDifficulty = 'Easy' | 'Medium' | 'Hard';

// How an AI weighs its options. Every opponent, from Easy to the top of the ladder, is one of these.
export interface AIProfile {
  randomPick?: boolean; // pick a mostly random move, leaning toward big pieces
  noise: number;        // random jitter added to every move's score
  center: number;       // pull toward the middle of the board
  core: number;         // extra weight per Core square taken
  enclose: number;      // extra weight per enclosure (negative ones count against)
  mobility: number;     // keep its own connection points open
  block: number;        // close the opponent's connection points
  advance: number;      // push toward the opponent's home row (early game; a third of this later)
  bigFirst: number;     // play big pieces early (a quarter of this later)
  lookahead: number;    // how many top candidates to test against the opponent's best reply
}

export const AI_PROFILES: Record<AIDifficulty, AIProfile> = {
  Easy: { randomPick: true, noise: 0, center: 0, core: 0, enclose: 0, mobility: 0, block: 0, advance: 0, bigFirst: 0, lookahead: 0 },
  Medium: { noise: 4, center: 2, core: 0, enclose: 0, mobility: 0, block: 0, advance: 0, bigFirst: 0, lookahead: 0 },
  Hard: { noise: 4, center: 1.5, core: 0, enclose: 0, mobility: 2, block: 14, advance: 3, bigFirst: 2, lookahead: 6 },
};

interface ScoredMove extends Move {
  score: number;
}

const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function simulate(board: Board, move: Move, player: Player): Board {
  const next = board.map(row => [...row]);
  const newlyPlaced: Point[] = [];
  for (const c of move.piece.shape) {
    const x = c.x + move.origin.x, y = c.y + move.origin.y;
    if (next[y][x] === null) {
      next[y][x] = player;
      newlyPlaced.push({ x, y });
    }
  }
  for (const p of newlyPlaced) {
    for (const [dx, dy] of ORTHO) {
      const nx = p.x + dx, ny = p.y + dy;
      if (inBounds(nx, ny, next.length) && next[ny][nx] === ICE) next[ny][nx] = null;
    }
  }
  return next;
}

const simulateHistory = (history: PlacedPiece[], move: Move, player: Player, board: Board): PlacedPiece[] => [
  ...history,
  { id: move.piece.id, playerId: player, origin: move.origin, shape: placedShape(move.piece.shape, move.origin, board), instanceId: `sim-${move.piece.id}` },
];

interface Gain {
  points: number;    // points scored right away
  core: number;      // Core squares taken
  surrounds: number; // enclosures scored, minus own pieces boxed in
}

function immediateGain(
  board: Board,
  after: Board,
  history: PlacedPiece[],
  move: Move,
  player: Player,
  beforeSurrounded?: Set<string>,
  gemSet?: Set<string>,
): Gain {
  const opponent = opponentOf(player);
  const cells = move.piece.shape.map(c => ({ x: c.x + move.origin.x, y: c.y + move.origin.y }));
  const core = cells.filter(p => isInCore(p.x, p.y, board.length) && board[p.y][p.x] === null).length;
  const gemBonus = gemSet && gemSet.size
    ? cells.filter(p => board[p.y][p.x] === null && gemSet.has(`${p.x},${p.y}`)).length * 2
    : 0;
  const newHistory = simulateHistory(history, move, player, board);
  const before = beforeSurrounded ?? new Set(checkSurroundings(board, history));
  let surrounds = 0;
  for (const id of checkSurroundings(after, newHistory)) {
    if (before.has(id)) continue;
    // Boxing in an opponent piece scores; closing in your own piece seals it for no points
    if (newHistory.find(p => p.instanceId === id)?.playerId === opponent) surrounds += 1;
  }
  // Each placed square scores a point
  return { points: move.piece.size + core + gemBonus + surrounds * 2, core, surrounds };
}

// Points the best greedy move would score right now. Used by the AI's look-ahead and the post-game review.
export function bestImmediateGain(board: Board, history: PlacedPiece[], player: Player, pieces: Piece[], gemSet?: Set<string>): { points: number; move: Move | null } {
  let best = 0;
  let bestMove: Move | null = null;
  const before = new Set(checkSurroundings(board, history));
  for (const reply of findAllValidMoves(player, pieces, board, history)) {
    const gain = immediateGain(board, simulate(board, reply, player), history, reply, player, before, gemSet).points;
    if (gain > best) {
      best = gain;
      bestMove = reply;
    }
  }
  return { points: best, move: bestMove };
}

export function scoreMove(board: Board, history: PlacedPiece[], move: Move, player: Player, gems?: Point[]): number {
  const gemSet = gems?.length ? new Set(gems.map(g => `${g.x},${g.y}`)) : undefined;
  return immediateGain(board, simulate(board, move, player), history, move, player, undefined, gemSet).points;
}

function evaluate(
  move: Move,
  player: Player,
  board: Board,
  history: PlacedPiece[],
  ai: AIProfile,
  myAnchorsBefore: number,
  oppAnchorsBefore: number,
  beforeSurrounded: Set<string>,
  gemSet?: Set<string>,
): number {
  const opponent = opponentOf(player);
  const after = simulate(board, move, player);
  const cells = move.piece.shape.map(c => ({ x: c.x + move.origin.x, y: c.y + move.origin.y }));
  const early = history.length < 10;
  const n = board.length;
  const center = (n - 1) / 2;

  const gain = immediateGain(board, after, history, move, player, beforeSurrounded, gemSet);
  let score = gain.points * 10 + gain.core * ai.core + gain.surrounds * ai.enclose;

  // Push toward the centre
  const centerDist = cells.reduce((acc, p) => acc + Math.abs(p.x - center) + Math.abs(p.y - center), 0) / cells.length;
  score += (n - centerDist) * ai.center;

  if (ai.mobility || ai.block) {
    const newHistory = simulateHistory(history, move, player, board);
    const myAnchors = getAnchors(player, after, newHistory).length;
    const oppAnchors = hasPlaced(history, opponent, board) ? getAnchors(opponent, after, newHistory).length : oppAnchorsBefore;
    score += (myAnchors - myAnchorsBefore) * ai.mobility;
    score += (oppAnchorsBefore - oppAnchors) * ai.block;
  }

  if (ai.advance) {
    // Advance toward the enemy home row to claim territory
    const progress = cells.reduce((acc, p) => acc + (player === 2 ? p.y : n - 1 - p.y), 0) / cells.length;
    score += progress * (early ? ai.advance : ai.advance / 3);
  }

  // Big pieces are harder to fit late, so play them first
  if (ai.bigFirst) score += move.piece.size * move.piece.size * (history.length < 16 ? ai.bigFirst : ai.bigFirst / 4);
  return score;
}

export function getAIMove(
  player: Player,
  pieces: Piece[],
  opponentPieces: Piece[],
  board: Board,
  history: PlacedPiece[],
  style: AIDifficulty | AIProfile,
  gems?: Point[],
): Move | null {
  const ai = typeof style === 'string' ? AI_PROFILES[style] : style;
  const moves = findAllValidMoves(player, pieces, board, history);
  if (moves.length === 0) return null;

  if (ai.randomPick) {
    // Mostly random, with a lean toward bigger pieces
    const weighted = moves.map(m => ({ m, w: Math.random() * (m.piece.size + 2) }));
    weighted.sort((a, b) => b.w - a.w);
    return weighted[0].m;
  }

  const opponent = opponentOf(player);
  const needAnchors = ai.mobility || ai.block;
  const myAnchors = needAnchors ? getAnchors(player, board, history).length : 0;
  const oppAnchors = needAnchors ? getAnchors(opponent, board, history).length : 0;
  const beforeSurrounded = new Set(checkSurroundings(board, history));
  const gemSet = gems?.length ? new Set(gems.map(g => `${g.x},${g.y}`)) : undefined;

  const scored: ScoredMove[] = moves.map(m => ({
    ...m,
    score: evaluate(m, player, board, history, ai, myAnchors, oppAnchors, beforeSurrounded, gemSet) + Math.random() * ai.noise,
  }));
  scored.sort((a, b) => b.score - a.score);

  if (ai.lookahead > 0 && hasPlaced(history, opponent, board)) {
    // Check how the opponent could respond to the strongest candidates
    const candidates = scored.slice(0, ai.lookahead);
    for (const c of candidates) {
      const after = simulate(board, c, player);
      c.score -= bestImmediateGain(after, simulateHistory(history, c, player, board), opponent, opponentPieces, gemSet).points * 10;
    }
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0];
  }
  return scored[0];
}
