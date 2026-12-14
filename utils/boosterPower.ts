// What the in-level boosters do to a game, and what they're worth before you spend them.
//  - Shockwave: clears a 2×2 area of rocks and rival squares; every rival square it clears moves its
//    point to you (the rival also loses any Core or double bonus those squares had)
//  - Swap: give up a piece of yours and take the rival piece you choose; the rival loses it
//  - Wild Square and Core Bridge are pieces (see boosters.ts) placed as free actions: you keep your turn,
//    so their worth is simply the best move they make
//  - Combo: two boosters on the same turn add half that turn's move again, up to COMBO_CAP
import { GameState, Piece, Player, Point, ROCK } from '../types';
import { findAllValidMoves, moveGain, opponentOf, withScores } from './gameLogic';
import { BoosterId, makeBridgePiece, makePocketPiece } from './boosters';

export const BLAST_SIZE = 2;

// The 2×2 area a tap aims at, kept on the board
export function blastArea(cell: Point, n: number): Point[] {
  const x0 = Math.max(0, Math.min(n - BLAST_SIZE, cell.x));
  const y0 = Math.max(0, Math.min(n - BLAST_SIZE, cell.y));
  const out: Point[] = [];
  for (let dy = 0; dy < BLAST_SIZE; dy++) for (let dx = 0; dx < BLAST_SIZE; dx++) out.push({ x: x0 + dx, y: y0 + dy });
  return out;
}

// Squares in an area a Shockwave would clear
export function blastTargets(state: GameState, area: Point[], player: Player = 1): Point[] {
  const rival = opponentOf(player);
  return area.filter(p => state.board[p.y][p.x] === ROCK || state.board[p.y][p.x] === rival);
}

// Whether there's anything on the board a Shockwave could hit
export function canBlast(state: GameState, player: Player = 1): boolean {
  const rival = opponentOf(player);
  return state.board.some(row => row.some(v => v === ROCK || v === rival));
}

export function applyShockwave(state: GameState, cell: Point, player: Player = 1): GameState | null {
  const area = blastArea(cell, state.board.length);
  const hits = blastTargets(state, area, player);
  if (!hits.length) return null;
  const rival = opponentOf(player);
  const board = state.board.map(row => [...row]);
  let taken = 0;
  for (const p of hits) {
    if (board[p.y][p.x] === rival) taken++;
    board[p.y][p.x] = null;
  }
  // Squares placed are counted from pieces, so the cleared ones move from the rival's count to yours
  const kept = { 1: state.kept?.[1] ?? 0, 2: state.kept?.[2] ?? 0 };
  kept[player] += taken;
  kept[rival] -= taken;
  return withScores({ ...state, board, kept });
}

// The score swing (your points minus the rival's) a move or effect makes
export const swingOf = (before: GameState, after: GameState, player: Player = 1): number => {
  const rival = opponentOf(player);
  return (after.scores[player] - after.scores[rival]) - (before.scores[player] - before.scores[rival]);
};

export function shockwaveValue(state: GameState, cell: Point, player: Player = 1): number {
  const after = applyShockwave(state, cell, player);
  return after ? swingOf(state, after, player) : 0;
}

export function bestShockwave(state: GameState, player: Player = 1): { cell: Point; value: number } | null {
  const n = state.board.length;
  let best: { cell: Point; value: number } | null = null;
  for (let y = 0; y <= n - BLAST_SIZE; y++) {
    for (let x = 0; x <= n - BLAST_SIZE; x++) {
      const after = applyShockwave(state, { x, y }, player);
      if (!after) continue;
      const value = swingOf(state, after, player);
      if (!best || value > best.value) best = { cell: { x, y }, value };
    }
  }
  return best;
}

// The most a piece could score on its best move right now
export function bestMoveGain(state: GameState, piece: Piece, player: Player = 1): number {
  const s = state.currentPlayer === player ? state : { ...state, currentPlayer: player };
  let best = 0;
  for (const m of findAllValidMoves(player, [piece], s.board, s.placedHistory)) {
    const g = moveGain(s, m.piece, m.origin).total;
    if (g > best) best = g;
  }
  return best;
}

// Pieces never given away by a Swap: ones that came from boosters or gifts
export const isBonusPiece = (p: Piece) => /^(boost|gift|pre)-/.test(p.id);

// The rival's unplayed pieces a Swap can take, biggest first
export function swapChoices(state: GameState, player: Player = 1): Piece[] {
  const theirs = player === 1 ? state.player2Pieces : state.player1Pieces;
  const solid = (p: Piece) => (p.shape.some(c => c.bridge) ? 0 : 1);
  return theirs.filter(p => !isBonusPiece(p)).sort((a, b) => b.shape.length - a.shape.length || solid(b) - solid(a));
}

// The rival's best unplayed piece: the biggest, solid before bridge
export const swapPick = (state: GameState, player: Player = 1): Piece | null => swapChoices(state, player)[0] ?? null;

// A copy of a piece with an id nobody in the hand has
function uniqueIn(piece: Piece, hand: Piece[]): Piece {
  let id = piece.id;
  while (hand.some(p => p.id === id)) id = `${id}~`;
  return id === piece.id ? piece : { ...piece, id };
}

// Gives up the player's piece `givenId` and takes the rival's piece `takenId` (their biggest when not
// given). The rival loses that piece and gets nothing back. Null when either piece can't be traded.
export function applySwap(state: GameState, givenId: string, takenId?: string, player: Player = 1): GameState | null {
  const mine = player === 1 ? state.player1Pieces : state.player2Pieces;
  const theirs = player === 1 ? state.player2Pieces : state.player1Pieces;
  const given = mine.find(p => p.id === givenId);
  const got = takenId ? theirs.find(p => p.id === takenId) : swapPick(state, player);
  if (!given || !got || isBonusPiece(given) || isBonusPiece(got)) return null;
  const myRest = mine.filter(p => p.id !== given.id);
  const newMine = [...myRest, uniqueIn(got, myRest)];
  const newTheirs = theirs.filter(p => p.id !== got.id);
  const rival = opponentOf(player);
  const prevStolen = state.stolenFrom ?? [];
  const stolenFrom = prevStolen.includes(rival) ? prevStolen : [...prevStolen, rival];
  return withScores({
    ...state,
    player1Pieces: player === 1 ? newMine : newTheirs,
    player2Pieces: player === 1 ? newTheirs : newMine,
    stolenFrom,
  });
}

// The best Swap in squares: their biggest piece taken (which they lose) for your smallest given up
export function swapValue(state: GameState, player: Player = 1): number {
  const mine = (player === 1 ? state.player1Pieces : state.player2Pieces).filter(p => !isBonusPiece(p));
  const got = swapPick(state, player);
  if (!got || !mine.length) return 0;
  return Math.max(0, got.shape.length - Math.min(...mine.map(p => p.shape.length)));
}

// What a booster is worth right now, before it's spent (null when there's no number to give)
export function boosterValue(id: BoosterId, state: GameState): { value: number; text: string } | null {
  switch (id) {
    // Free actions: whatever they score comes on top of your normal move
    case 'pocket': {
      const v = bestMoveGain(state, makePocketPiece());
      return { value: v, text: `+${v} on top of your move` };
    }
    case 'bridge': {
      const v = bestMoveGain(state, makeBridgePiece());
      return { value: v, text: `+${v} on top of your move` };
    }
    case 'hammer': {
      const best = bestShockwave(state);
      return best ? { value: best.value, text: `best blast +${best.value}` } : null;
    }
    case 'swap': {
      const got = swapPick(state);
      const v = swapValue(state);
      return { value: v, text: got ? `take their ${got.shape.length}-square piece, they lose it` : 'nothing to take' };
    }
    default:
      return null;
  }
}

// Boosters that count toward a combo (Undo doesn't: it takes a move back rather than making one)
export const COMBO_BOOSTERS: BoosterId[] = ['hammer', 'pocket', 'bridge', 'swap'];
export const COMBO_NEEDS = 2;
export const isCombo = (usedThisTurn: BoosterId[]) =>
  new Set(usedThisTurn.filter(id => COMBO_BOOSTERS.includes(id))).size >= COMBO_NEEDS;

// A combo turn's move scores half again, up to COMBO_CAP extra
export const COMBO_CAP = 4;
export const comboBonus = (moveGain: number) => Math.min(COMBO_CAP, Math.ceil(Math.max(0, moveGain) / 2));

export function applyCombo(before: GameState, after: GameState, player: Player = 1): { state: GameState; bonus: number } {
  const bonus = comboBonus(after.scores[player] - before.scores[player]);
  if (!bonus) return { state: after, bonus: 0 };
  const kept = { 1: after.kept?.[1] ?? 0, 2: after.kept?.[2] ?? 0 };
  kept[player] += bonus;
  return { state: withScores({ ...after, kept }), bonus };
}
