// Continue after a loss: whether keeping on playing could still turn the level around.
// An offer the player pays for and can't possibly win teaches them never to pay again, so the offer is
// only made when the points still in reach (an estimate, generous on purpose) could close the gap.
import { GameState, ICE, Player, WATER } from '../types';
import { CORE_SIZE, coreStart, opponentOf, openSides, ownedCells, removablePieces, removePieceToContinue } from './gameLogic';
import { Goal, GoalStatus, SimpleGoal, goalStatusFor } from './levels';

export interface Reachable {
  squares: number;    // squares left in hand
  core: number;       // Core squares that could still be taken
  enclosable: number; // rival pieces that could still be enclosed
  total: number;      // the most points still in reach
}

// The most points `player` could still add from here, ignoring anything the rival does
export function pointsStillReachable(state: GameState, player: Player = 1): Reachable {
  const pieces = player === 1 ? state.player1Pieces : state.player2Pieces;
  const squares = pieces.reduce((sum, p) => sum + p.shape.length, 0);
  const n = state.board.length;
  const cs = coreStart(n);
  let emptyCore = 0;
  for (let y = cs; y < cs + CORE_SIZE; y++) for (let x = cs; x < cs + CORE_SIZE; x++) if (state.board[y][x] === null) emptyCore++;
  const core = Math.min(squares, emptyCore);
  const openGems = (state.gems ?? []).filter(g => state.board[g.y]?.[g.x] === null).length;
  const settled = new Set([...state.surrounded, ...(state.sealed ?? [])]);
  const rival = opponentOf(player);
  // A piece can be enclosed if your remaining squares could plug its open sides (a few extra, since the
  // rival's own pieces can fill gaps too)
  const enclosable = squares === 0 ? 0 : state.placedHistory.filter(p =>
    p.playerId === rival && !settled.has(p.instanceId) && ownedCells(p, state.board).length > 0 &&
    openSides(p, state.board).open.size <= squares + 3).length;
  const doubles = pieces.reduce((sum, p) => sum + p.shape.filter(c => c.double).length, 0);
  const total = squares + doubles + core + 2 * Math.min(openGems, squares) + (pieces.length ? 3 : 0) + 2 * enclosable;
  return { squares, core, enclosable, total };
}

// Whether a goal could still be met from here (generous on purpose, like the points estimate)
function goalStillReachable(state: GameState, goal: SimpleGoal, st: GoalStatus, r: Reachable): boolean {
  const hand = state.player1Pieces;
  switch (goal.kind) {
    case 'core': return st.core + r.core >= goal.n;
    case 'enclose': return st.enclosed + r.enclosable >= goal.n;
    case 'margin': return st.margin + r.total >= goal.n;
    case 'placed': return st.placed + hand.length >= goal.n;
    case 'safe': return st.ownEnclosed === 0;
    case 'gems': {
      const open = (state.gems ?? []).filter(g => state.board[g.y]?.[g.x] === null).length;
      return st.gems + Math.min(open, r.squares) >= goal.n;
    }
    case 'bridge': {
      const spans = hand.reduce((sum, p) => sum + p.shape.filter(c => c.bridge).length, 0);
      const water = state.board.some(row => row.includes(WATER));
      return st.bridged + (water ? spans : 0) >= goal.n;
    }
    case 'shatter': {
      const ice = state.board.reduce((sum, row) => sum + row.filter(v => v === ICE).length, 0);
      return st.shattered + (hand.length ? ice : 0) >= goal.n;
    }
    case 'advance': return st.advanced + r.squares >= goal.n;
    case 'all': return true;
  }
}

// Whether the player could still win (and meet the goal) from this state
export function canStillSucceed(state: GameState, goal: Goal | null): boolean {
  const r = pointsStillReachable(state, 1);
  if (state.scores[1] + r.total <= state.scores[2]) return false;
  if (!goal) return true;
  const st = goalStatusFor(state);
  const goals = goal.kind === 'both' ? goal.goals : [goal];
  return goals.every(g => goalStillReachable(state, g, st, r));
}

// Rival pieces whose removal opens a move for the player and leaves a win in reach
export function winningRemovals(state: GameState, goal: Goal | null): string[] {
  return removablePieces(state, 1)
    .map(p => p.instanceId)
    .filter(id => {
      const next = removePieceToContinue(state, id, 1);
      return next !== null && canStillSucceed(next, goal);
    });
}

// Where an undo continue goes back to: before your second-to-last move (or your only one)
export const undoTarget = (stackLength: number): number => Math.max(0, stackLength - 2);

// How the offer is worded: close games say so, others say honestly how far behind you are
export type Closeness = 'goal' | 'close' | 'behind';
export const CLOSE_MARGIN = 5;
export function closenessOf(state: GameState): Closeness {
  const behind = state.scores[2] - state.scores[1];
  if (state.winner === 1 && behind < 0) return 'goal';
  return behind <= CLOSE_MARGIN ? 'close' : 'behind';
}
