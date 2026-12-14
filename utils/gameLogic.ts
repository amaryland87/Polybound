import { Point, Cell, Player, Piece, PlacedPiece, GameState, ScoreBreakdown, EndReason, Square, ROCK, VOID, WATER, ICE, BoardShape } from '../types';
import { BOARD_SIZE, PIECES_TEMPLATE } from '../constants';

export type Board = Square[][];

export const isTerrainCell = (v: Square) => v === ROCK || v === VOID || v === WATER || v === ICE;

// Generates symmetric VOID cutout coordinates for sculpted board shapes while keeping home rows connected.
export function makeBoardShape(shape: BoardShape, n: number): Point[] {
  if (shape === 'square' || n < 8) return [];
  const out: Point[] = [];
  const add = (x: number, y: number) => {
    if (x >= 0 && x < n && y >= 0 && y < n) out.push({ x, y });
  };
  if (shape === 'octagon') {
    // Chamfer all 4 corners (2-step diagonal cut on 10+, 3-step on 14)
    const cut = n >= 14 ? 3 : 2;
    for (let y = 0; y < cut; y++) {
      for (let x = 0; x < cut - y; x++) {
        add(x, y);
        add(n - 1 - x, y);
        add(x, n - 1 - y);
        add(n - 1 - x, n - 1 - y);
      }
    }
  } else if (shape === 'hourglass') {
    // Pinch the left & right waist in the middle rows (leaving the Core completely open)
    const cs = Math.floor(n / 2) - 2;
    const pinch = n >= 14 ? 2 : 1;
    for (let y = cs; y < cs + 4; y++) {
      const depth = y === cs || y === cs + 3 ? Math.max(1, pinch - 1) : pinch;
      for (let x = 0; x < depth; x++) {
        add(x, y);
        add(n - 1 - x, y);
      }
    }
  } else if (shape === 'cross') {
    // Bold 2×2 corner cutouts on all 4 corners (3×2 on 14×14)
    const cw = n >= 14 ? 3 : 2;
    const ch = 2;
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        add(x, y);
        add(n - 1 - x, y);
        add(x, n - 1 - y);
        add(n - 1 - x, n - 1 - y);
      }
    }
  }
  return out;
}

const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

export const opponentOf = (player: Player): Player => (player === 1 ? 2 : 1);

// Boards are square; the regular game is 14×14 and the daily mini game smaller
export const inBounds = (x: number, y: number, n: number = BOARD_SIZE) => x >= 0 && x < n && y >= 0 && y < n;

export function rotatePiece(shape: Cell[]): Cell[] {
  return shape.map(p => ({ ...p, x: -p.y, y: p.x }));
}

export function flipPiece(shape: Cell[]): Cell[] {
  return shape.map(p => ({ ...p, x: -p.x }));
}

export function normalizeShape(shape: Cell[]): Cell[] {
  const minX = Math.min(...shape.map(p => p.x));
  const minY = Math.min(...shape.map(p => p.y));
  return shape
    .map(p => ({ ...p, x: p.x - minX, y: p.y - minY }))
    .sort((a, b) => a.x - b.x || a.y - b.y);
}

export const shapeKey = (shape: Cell[]) => shape.map(p => `${p.x},${p.y}${p.bridge ? 'b' : ''}`).join('|');

const orientationCache = new Map<string, Cell[][]>();

// All distinct orientations (rotations and mirror images) of a shape.
// Memoized by pieceId when provided (or by shapeKey otherwise); callers must treat the returned array as read-only.
export function getOrientations(shape: Cell[], pieceId?: string): Cell[][] {
  const cacheKey = pieceId ?? shapeKey(shape);
  const cached = orientationCache.get(cacheKey);
  if (cached) return cached;
  const seen = new Set<string>();
  const result: Cell[][] = [];
  let current = shape;
  for (let r = 0; r < 4; r++) {
    for (const candidate of [normalizeShape(current), normalizeShape(flipPiece(current))]) {
      const key = shapeKey(candidate);
      if (!seen.has(key)) {
        seen.add(key);
        result.push(candidate);
      }
    }
    current = rotatePiece(current);
  }
  orientationCache.set(cacheKey, result);
  return result;
}

const half = (shape: Cell[]) => ({
  x: Math.floor(Math.max(...shape.map(p => p.x)) / 2),
  y: Math.floor(Math.max(...shape.map(p => p.y)) / 2),
});

// Shift an origin so the whole shape stays on the board.
export function clampOrigin(shape: Cell[], origin: Point, n: number = BOARD_SIZE): Point {
  const w = Math.max(...shape.map(p => p.x));
  const h = Math.max(...shape.map(p => p.y));
  const clamp = (v: number, max: number) => Math.max(0, Math.min(v, n - 1 - max));
  return { x: clamp(origin.x, w), y: clamp(origin.y, h) };
}

// Origin that centres a shape on a pivot square. Rotating around the same pivot is reversible.
export function originAround(shape: Cell[], pivot: Point, n: number = BOARD_SIZE): Point {
  const c = half(shape);
  return clampOrigin(shape, { x: pivot.x - c.x, y: pivot.y - c.y }, n);
}

// Inverse of originAround for an unclamped origin.
export function pivotOf(shape: Cell[], origin: Point): Point {
  const c = half(shape);
  return { x: origin.x + c.x, y: origin.y + c.y };
}

// The Core is the 4×4 block in the middle of the board
export const CORE_SIZE = 4;
export const coreStart = (n: number = BOARD_SIZE) => Math.floor(n / 2) - CORE_SIZE / 2;

export function isInCore(x: number, y: number, n: number = BOARD_SIZE): boolean {
  const s = coreStart(n);
  return x >= s && x < s + CORE_SIZE && y >= s && y < s + CORE_SIZE;
}

export const hasPlaced = (history: PlacedPiece[], player: Player, board?: Board) => {
  if (!board) return history.some(p => p.playerId === player);
  return history.some(p =>
    p.playerId === player &&
    p.shape.some(c => !c.bridge && !c.hopped && board[c.y + p.origin.y]?.[c.x + p.origin.x] === player)
  );
};

export const startRow = (player: Player, n: number = BOARD_SIZE) => (player === 1 ? n - 1 : 0);

// Board squares a player owns through a piece's bridge squares, as "x,y". These never count as a
// corner connection for later pieces.
export function bridgedSquares(history: PlacedPiece[], board: Board): Set<string> {
  const out = new Set<string>();
  for (const piece of history) {
    for (const c of piece.shape) {
      if (!c.bridge || c.hopped) continue;
      const x = c.x + piece.origin.x, y = c.y + piece.origin.y;
      if (board[y]?.[x] === piece.playerId) out.add(`${x},${y}`);
    }
  }
  return out;
}

// A corner link: a square of the player's that isn't one of their bridge squares
const linksAt = (x: number, y: number, player: Player, board: Board, bridged: Set<string>) =>
  inBounds(x, y, board.length) && board[y][x] === player && !bridged.has(`${x},${y}`);

export function isValidMove(
  shape: Cell[],
  origin: Point,
  player: Player,
  board: Board,
  isFirstMove: boolean,
  bridged: Set<string> = new Set()
): boolean {
  // A Wild Square goes on any empty square
  if (shape.length === 1 && shape[0].wild) {
    const x = shape[0].x + origin.x, y = shape[0].y + origin.y;
    return inBounds(x, y, board.length) && board[y][x] === null;
  }
  let touchesCorner = false;
  let touchesStartingEdge = false;
  const home = startRow(player, board.length);
  const hops = hoppedSquares(shape, origin, board);

  for (const cell of shape) {
    const x = cell.x + origin.x;
    const y = cell.y + origin.y;
    if (!inBounds(x, y, board.length)) return false;

    // Solid squares need an empty square. VOID cutouts and solid ROCK walls block everything (even bridges).
    // Bridge squares may pass over any piece (yours or the opponent's), water, or cracked ice.
    const occupant = board[y][x];
    if (occupant === VOID || occupant === ROCK) return false;
    if (!cell.bridge && occupant !== null) return false;

    // Only solid squares can start on the home row
    if (isFirstMove && y === home && !cell.bridge) touchesStartingEdge = true;

    if (touchesOwnEdge(x, y, player, board, hops)) return false;
    // Only solid squares link at a corner, and only to your solid squares: bridge squares never connect
    if (!touchesCorner && !cell.bridge && DIAG.some(([dx, dy]) => linksAt(x + dx, y + dy, player, board, bridged))) {
      touchesCorner = true;
    }
  }

  return isFirstMove ? touchesStartingEdge : touchesCorner;
}

// Squares this placement's bridge squares pass over (anything already there), as "x,y"
function hoppedSquares(shape: Cell[], origin: Point, board: Board): Set<string> {
  const out = new Set<string>();
  for (const c of shape) {
    const x = c.x + origin.x, y = c.y + origin.y;
    if (c.bridge && inBounds(x, y, board.length) && board[y][x] !== null) out.add(`${x},${y}`);
  }
  return out;
}

// A piece's shape as placed at origin: bridge squares over anything already there are marked hopped
export function placedShape(shape: Cell[], origin: Point, board: Board): Cell[] {
  const hops = hoppedSquares(shape, origin, board);
  return shape.map(c => {
    const { hopped: _, ...cell } = c;
    return hops.has(`${c.x + origin.x},${c.y + origin.y}`) ? { ...cell, hopped: true } : cell;
  });
}

// Whether the square at (x, y) of a placement shares an edge with one of the player's own squares.
// Own pieces may share edges inside the Core. A bridge square hopping something is in the air, so it
// may touch anything, and the player's own squares that the bridge hops don't count either.
function ownEdgesAt(x: number, y: number, player: Player, board: Board, hops: Set<string>): Point[] {
  if (hops.has(`${x},${y}`)) return [];
  const out: Point[] = [];
  for (const [dx, dy] of ORTHO) {
    const nx = x + dx, ny = y + dy;
    if (!inBounds(nx, ny, board.length) || board[ny][nx] !== player || hops.has(`${nx},${ny}`)) continue;
    if (isInCore(x, y, board.length) && isInCore(nx, ny, board.length)) continue;
    out.push({ x: nx, y: ny });
  }
  return out;
}
const touchesOwnEdge = (x: number, y: number, player: Player, board: Board, hops: Set<string>) =>
  ownEdgesAt(x, y, player, board, hops).length > 0;

export interface Move {
  piece: Piece; // piece with the oriented shape to place
  origin: Point;
}

export function findAllValidMoves(player: Player, pieces: Piece[], board: Board, history: PlacedPiece[]): Move[] {
  const isFirstMove = !hasPlaced(history, player, board);
  const bridged = bridgedSquares(history, board);
  const moves: Move[] = [];
  const n = board.length;
  for (const piece of pieces) {
    for (const shape of getOrientations(piece.shape, piece.id)) {
      let w = 0, h = 0;
      for (const p of shape) {
        if (p.x > w) w = p.x;
        if (p.y > h) h = p.y;
      }
      for (let y = 0; y + h < n; y++) {
        for (let x = 0; x + w < n; x++) {
          if (isValidMove(shape, { x, y }, player, board, isFirstMove, bridged)) {
            moves.push({ piece: { ...piece, shape }, origin: { x, y } });
          }
        }
      }
    }
  }
  return moves;
}

export function canPlacePiece(player: Player, piece: Piece, board: Board, history: PlacedPiece[]): boolean {
  const isFirstMove = !hasPlaced(history, player, board);
  const bridged = bridgedSquares(history, board);
  const n = board.length;
  for (const shape of getOrientations(piece.shape, piece.id)) {
    let w = 0, h = 0;
    for (const p of shape) {
      if (p.x > w) w = p.x;
      if (p.y > h) h = p.y;
    }
    for (let y = 0; y + h < n; y++) {
      for (let x = 0; x + w < n; x++) {
        if (isValidMove(shape, { x, y }, player, board, isFirstMove, bridged)) return true;
      }
    }
  }
  return false;
}

export function canPlayerMove(player: Player, pieces: Piece[], board: Board, history: PlacedPiece[]): boolean {
  return pieces.some(piece => canPlacePiece(player, piece, board, history));
}

export interface TurnMoveAnalysis {
  playableIds: Set<string>;
  movesLeft: number; // exact when <= 3, early-exited and capped at 4 otherwise
}

const MOVES_LEFT_CAP = 4;

// Single-pass turn analysis: finds which pieces in hand have at least one legal placement and
// counts legal moves up to 4 (the UI only distinguishes <= 3), avoiding redundant board scans.
export function analyzeTurnMoves(
  board: Board,
  pieces: Piece[],
  player: Player,
  history: PlacedPiece[],
  _rocks?: Point[],
): TurnMoveAnalysis {
  const isFirstMove = !hasPlaced(history, player, board);
  const bridged = bridgedSquares(history, board);
  const playableIds = new Set<string>();
  let movesLeft = 0;
  const n = board.length;

  for (const piece of pieces) {
    let piecePlayable = false;
    for (const shape of getOrientations(piece.shape, piece.id)) {
      let w = 0, h = 0;
      for (const p of shape) {
        if (p.x > w) w = p.x;
        if (p.y > h) h = p.y;
      }
      for (let y = 0; y + h < n; y++) {
        for (let x = 0; x + w < n; x++) {
          if (isValidMove(shape, { x, y }, player, board, isFirstMove, bridged)) {
            if (!piecePlayable) {
              piecePlayable = true;
              playableIds.add(piece.id);
            }
            if (movesLeft < MOVES_LEFT_CAP) movesLeft++;
            if (movesLeft >= MOVES_LEFT_CAP) break;
          }
        }
        if (piecePlayable && movesLeft >= MOVES_LEFT_CAP) break;
      }
      if (piecePlayable && movesLeft >= MOVES_LEFT_CAP) break;
    }
  }

  return { playableIds, movesLeft };
}

// Empty squares where a player could start a new piece (diagonal to own, not edge-adjacent outside the Core).
export function getAnchors(player: Player, board: Board, history: PlacedPiece[]): Point[] {
  const anchors: Point[] = [];
  if (!hasPlaced(history, player, board)) {
    const y = startRow(player, board.length);
    for (let x = 0; x < board.length; x++) if (board[y][x] === null) anchors.push({ x, y });
    return anchors;
  }
  const bridged = bridgedSquares(history, board);
  for (let y = 0; y < board.length; y++) {
    for (let x = 0; x < board.length; x++) {
      if (board[y][x] !== null) continue;
      let blocked = false;
      for (const [dx, dy] of ORTHO) {
        const nx = x + dx, ny = y + dy;
        if (inBounds(nx, ny, board.length) && board[ny][nx] === player && !(isInCore(x, y, board.length) && isInCore(nx, ny, board.length))) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      if (DIAG.some(([dx, dy]) => linksAt(x + dx, y + dy, player, board, bridged))) {
        anchors.push({ x, y });
      }
    }
  }
  return anchors;
}

// Squares a placed piece actually owns (bridge squares that hopped something are not owned).
export const ownedCells = (piece: PlacedPiece, board: Board): Point[] =>
  piece.shape
    .filter(c => !c.hopped)
    .map(c => ({ x: c.x + piece.origin.x, y: c.y + piece.origin.y }))
    .filter(p => board[p.y][p.x] === piece.playerId);

// Pieces whose every edge touches another square or the board edge. Pass an owner to check only that player's pieces.
export function checkSurroundings(board: Board, history: PlacedPiece[], owner?: Player): string[] {
  const surroundedIds: string[] = [];
  for (const piece of history) {
    if (owner && piece.playerId !== owner) continue;
    const cells = ownedCells(piece, board);
    if (!cells.length) continue;
    const enclosed = cells.every(({ x, y }) =>
      ORTHO.every(([dx, dy]) => !inBounds(x + dx, y + dy, board.length) || board[y + dy][x + dx] !== null)
    );
    if (enclosed) surroundedIds.push(piece.instanceId);
  }
  return surroundedIds;
}

// Sorts pieces that became enclosed on a move. Pieces of the side that just moved are sealed: they
// closed themselves in and score for nobody. The other side's pieces are boxed in and score +2 for the mover.
export function classifyEnclosures(
  board: Board, history: PlacedPiece[], mover: Player, surrounded: string[], sealed: string[]
): { surrounded: string[]; sealed: string[]; boxedIn: string[]; sealedNow: string[] } {
  const known = new Set([...surrounded, ...sealed]);
  const boxedIn: string[] = [];
  const sealedNow: string[] = [];
  for (const id of checkSurroundings(board, history)) {
    if (known.has(id)) continue;
    const owner = history.find(h => h.instanceId === id)?.playerId;
    (owner === mover ? sealedNow : boxedIn).push(id);
  }
  return { surrounded: [...surrounded, ...boxedIn], sealed: [...sealed, ...sealedNow], boxedIn, sealedNow };
}

// Replays a game's moves in order to work out which enclosed pieces score and which are sealed
export function replayEnclosures(board: Board, history: PlacedPiece[]): { surrounded: string[]; sealed: string[] } {
  const replayed: Board = board.map(row => row.map(v => (isTerrainCell(v) ? v : null)));
  let surrounded: string[] = [];
  let sealed: string[] = [];
  const done: PlacedPiece[] = [];
  for (const piece of history) {
    const newlyPlaced: Point[] = [];
    for (const c of piece.shape) {
      const x = c.x + piece.origin.x, y = c.y + piece.origin.y;
      if (replayed[y]?.[x] === null) {
        replayed[y][x] = piece.playerId;
        newlyPlaced.push({ x, y });
      }
    }
    for (const p of newlyPlaced) {
      for (const [dx, dy] of ORTHO) {
        const nx = p.x + dx, ny = p.y + dy;
        if (replayed[ny]?.[nx] === ICE) replayed[ny][nx] = null;
      }
    }
    done.push(piece);
    ({ surrounded, sealed } = classifyEnclosures(replayed, done, piece.playerId, surrounded, sealed));
  }
  return { surrounded, sealed };
}

// The mover's pieces left with exactly one open side by a move: the opponent can fill that gap for +2
export interface Exposure {
  instanceId: string;
  gap: Point;
  cells: Point[];
}

export function openSides(piece: PlacedPiece, board: Board): { cells: Point[]; open: Map<string, Point> } {
  const cells = ownedCells(piece, board);
  const open = new Map<string, Point>();
  for (const { x, y } of cells) {
    for (const [dx, dy] of ORTHO) {
      const nx = x + dx, ny = y + dy;
      if (inBounds(nx, ny, board.length) && board[ny][nx] === null) open.set(`${nx},${ny}`, { x: nx, y: ny });
    }
  }
  return { cells, open };
}

export function newExposures(before: GameState, after: GameState, mover: Player): Exposure[] {
  const settled = new Set([...after.surrounded, ...after.sealed]);
  const prior = new Map(before.placedHistory.map(p => [p.instanceId, p]));
  const out: Exposure[] = [];
  for (const piece of after.placedHistory) {
    if (piece.playerId !== mover || settled.has(piece.instanceId)) continue;
    const { cells, open } = openSides(piece, after.board);
    if (open.size !== 1 || !cells.length) continue;
    const old = prior.get(piece.instanceId);
    if (old && openSides(old, before.board).open.size === 1) continue; // already exposed before this move
    out.push({ instanceId: piece.instanceId, gap: [...open.values()][0], cells });
  }
  return out;
}

export function calculateScores(
  board: Board,
  player1Pieces: Piece[],
  player2Pieces: Piece[],
  history: PlacedPiece[],
  surrounded: string[],
  gems: Point[] = [],
  stolenFrom: Player[] = []
): { 1: ScoreBreakdown; 2: ScoreBreakdown } {
  // The +3 is for placing a whole hand, so a player who never placed anything (an empty hand in a lesson) gets none
  const make = (pieces: Piece[], player: Player): ScoreBreakdown => ({
    placed: 0,
    core: 0,
    surround: 0,
    bonus: 0,
    allPlaced: pieces.length === 0 && !stolenFrom.includes(player) && history.some(h => h.playerId === player) ? 3 : 0,
    total: 0,
  });
  const result = { 1: make(player1Pieces, 1), 2: make(player2Pieces, 2) };

  const cs = coreStart(board.length);
  for (let y = cs; y < cs + CORE_SIZE; y++) {
    for (let x = cs; x < cs + CORE_SIZE; x++) {
      const owner = board[y][x];
      if (owner === 1 || owner === 2) result[owner].core += 1;
    }
  }

  for (const g of gems) {
    const owner = board[g.y]?.[g.x];
    if (owner === 1 || owner === 2) result[owner].bonus = (result[owner].bonus ?? 0) + 2;
  }

  for (const piece of history) {
    result[piece.playerId].placed += piece.shape.length;
    // Core Bridge ends score double anywhere (inside the Core they already do)
    for (const c of piece.shape) {
      if (!c.double || c.hopped) continue;
      const x = c.x + piece.origin.x, y = c.y + piece.origin.y;
      if (board[y]?.[x] === piece.playerId && !isInCore(x, y, board.length)) result[piece.playerId].double = (result[piece.playerId].double ?? 0) + 1;
    }
  }

  for (const id of surrounded) {
    const piece = history.find(ph => ph.instanceId === id);
    if (piece) result[opponentOf(piece.playerId)].surround += 2;
  }

  for (const p of [1, 2] as Player[]) {
    const b = result[p];
    b.total = b.placed + b.core + b.surround + (b.bonus ?? 0) + (b.double ?? 0) + b.allPlaced;
  }
  return result;
}

const piecesOf = (state: GameState, player: Player) => (player === 1 ? state.player1Pieces : state.player2Pieces);

// Recomputes the score from the board, e.g. for a game saved by an older version
export function withScores(state: GameState): GameState {
  const breakdown = calculateScores(state.board, state.player1Pieces, state.player2Pieces, state.placedHistory, state.surrounded, state.gems ?? [], state.stolenFrom ?? []);
  // A piece taken off the board by a continue keeps the points it had
  for (const p of [1, 2] as Player[]) {
    const k = state.kept?.[p] ?? 0;
    if (k) breakdown[p] = { ...breakdown[p], placed: breakdown[p].placed + k, total: breakdown[p].total + k };
  }
  return { ...state, breakdown, scores: { 1: breakdown[1].total, 2: breakdown[2].total } };
}

// Pieces a continue may take off the board: the other side's, unless enclosing it scored (taking it away
// would take those points from the player too)
export function removablePieces(state: GameState, player: Player): PlacedPiece[] {
  const surrounded = new Set(state.surrounded);
  return state.placedHistory.filter(p => p.playerId !== player && !surrounded.has(p.instanceId) && ownedCells(p, state.board).length > 0);
}

// Continue after a loss: take one of the opponent's pieces off the board and hand the turn back to the
// player. The opponent keeps the points the piece was worth; its squares open up. Returns null when the
// piece can't be taken or taking it still leaves the player with no move.
export function removePieceToContinue(state: GameState, instanceId: string, player: Player): GameState | null {
  const piece = removablePieces(state, player).find(p => p.instanceId === instanceId);
  if (!piece) return null;
  const owner = piece.playerId;
  const cells = ownedCells(piece, state.board);
  const n = state.board.length;
  const core = cells.filter(c => isInCore(c.x, c.y, n)).length;
  const gemBonus = (state.gems ?? []).filter(g => cells.some(c => c.x === g.x && c.y === g.y)).length * 2;
  const board = state.board.map(row => [...row]);
  for (const c of cells) board[c.y][c.x] = null;
  const placedHistory = state.placedHistory.filter(p => p.instanceId !== instanceId);
  const kept = { 1: state.kept?.[1] ?? 0, 2: state.kept?.[2] ?? 0 };
  kept[owner] += piece.shape.length + core + gemBonus;
  const ownPieces = player === 1 ? state.player1Pieces : state.player2Pieces;
  if (!canPlayerMove(player, ownPieces, board, placedHistory)) return null;
  return withScores({
    ...state,
    board,
    placedHistory,
    sealed: (state.sealed ?? []).filter(id => id !== instanceId),
    kept,
    currentPlayer: player,
    gameOver: false,
    endReason: null,
    winner: null,
    skipped: null,
    lastPlacement: null,
  });
}

export interface Variant {
  size?: number;   // board width and height
  pieces?: Piece[]; // each player's hand
  pieces2?: Piece[]; // Cobalt's hand when it differs (a level rival with extra pieces)
  voids?: Point[];  // shaped-board cutout cells
  water?: Point[];  // bridge-only water/chasm tiles
  ice?: Point[];    // cracked-ice blocks (shatter when adjacent piece is placed)
  gems?: Point[];   // bonus gem tiles (+2 points each)
}

export function createInitialState(timeLimit: number | null, firstPlayer: Player = 1, rocks: Point[] = [], variant: Variant = {}): GameState {
  const n = variant.size ?? BOARD_SIZE;
  const board: Board = Array.from({ length: n }, () => Array<Square>(n).fill(null));
  for (const v of variant.voids ?? []) if (inBounds(v.x, v.y, n)) board[v.y][v.x] = VOID;
  for (const r of rocks) if (inBounds(r.x, r.y, n) && board[r.y][r.x] === null) board[r.y][r.x] = ROCK;
  for (const w of variant.water ?? []) if (inBounds(w.x, w.y, n) && board[w.y][w.x] === null) board[w.y][w.x] = WATER;
  for (const ic of variant.ice ?? []) if (inBounds(ic.x, ic.y, n) && board[ic.y][ic.x] === null) board[ic.y][ic.x] = ICE;
  const gems = (variant.gems ?? []).filter(g => inBounds(g.x, g.y, n) && board[g.y][g.x] === null);
  return withScores({
    board,
    currentPlayer: firstPlayer,
    turn: 0,
    scores: { 1: 0, 2: 0 },
    breakdown: { 1: {} as ScoreBreakdown, 2: {} as ScoreBreakdown },
    player1Pieces: [...(variant.pieces ?? PIECES_TEMPLATE)],
    player2Pieces: [...(variant.pieces2 ?? variant.pieces ?? PIECES_TEMPLATE)],
    placedHistory: [],
    surrounded: [],
    sealed: [],
    gameOver: false,
    endReason: null,
    winner: null,
    skipped: null,
    lastPlacement: null,
    timeLimit,
    timers: { 1: timeLimit ?? 0, 2: timeLimit ?? 0 },
    gems: gems.length ? gems : undefined,
  });
}

export function finishGame(state: GameState, reason: EndReason, loser?: Player): GameState {
  if (state.gameOver) return state;
  const scored = withScores(state);
  let winner: Player | 'Draw' = 'Draw';
  if (loser) winner = opponentOf(loser);
  else if (scored.scores[1] > scored.scores[2]) winner = 1;
  else if (scored.scores[2] > scored.scores[1]) winner = 2;
  return { ...scored, gameOver: true, endReason: reason, winner };
}

// Hands the turn to the next player able to move; ends the game when neither can.
export function advanceTurn(state: GameState): GameState {
  const next = opponentOf(state.currentPlayer);
  const canMove = (p: Player) => canPlayerMove(p, piecesOf(state, p), state.board, state.placedHistory);
  if (canMove(next)) return { ...state, currentPlayer: next, turn: state.turn + 1, skipped: null };
  if (canMove(state.currentPlayer)) return { ...state, turn: state.turn + 1, skipped: next };
  return finishGame(state, 'blocked');
}

// Puts a piece down for the player to move and rescores, without passing the turn.
export function placePiece(state: GameState, piece: Piece, origin: Point): GameState {
  const player = state.currentPlayer;
  const shape = placedShape(piece.shape, origin, state.board);
  const board = state.board.map(row => [...row]);
  const newlyPlaced: Point[] = [];
  for (const c of piece.shape) {
    const x = c.x + origin.x, y = c.y + origin.y;
    // Bridges hop over pieces, water, and ice without taking them
    if (board[y][x] === null) {
      board[y][x] = player;
      newlyPlaced.push({ x, y });
    }
  }
  // Shatter any cracked-ice blocks orthogonally adjacent to the newly placed squares
  let broke = 0;
  for (const p of newlyPlaced) {
    for (const [dx, dy] of ORTHO) {
      const nx = p.x + dx, ny = p.y + dy;
      if (inBounds(nx, ny, board.length) && board[ny][nx] === ICE) {
        board[ny][nx] = null;
        broke++;
      }
    }
  }
  const shattered = broke
    ? { 1: state.shattered?.[1] ?? 0, 2: state.shattered?.[2] ?? 0, [player]: (state.shattered?.[player] ?? 0) + broke } as { 1: number; 2: number }
    : state.shattered;

  const placed: PlacedPiece = {
    id: piece.id,
    playerId: player,
    origin: { ...origin },
    shape,
    instanceId: `p${player}-${piece.id}-${state.turn}`,
  };
  const placedHistory = [...state.placedHistory, placed];
  // Boxing in the other side's pieces scores; closing in your own pieces seals them for no points
  const { surrounded, sealed } = classifyEnclosures(board, placedHistory, player, state.surrounded, state.sealed ?? []);

  return withScores({
    ...state,
    board,
    placedHistory,
    surrounded,
    sealed,
    shattered,
    player1Pieces: player === 1 ? state.player1Pieces.filter(p => p.id !== piece.id) : state.player1Pieces,
    player2Pieces: player === 2 ? state.player2Pieces.filter(p => p.id !== piece.id) : state.player2Pieces,
    lastPlacement: placed,
  });
}

export function applyMove(state: GameState, piece: Piece, origin: Point): GameState {
  return advanceTurn(placePiece(state, piece, origin));
}

// Wild Squares and Core Bridges are free actions: placing one keeps your turn (while you still have a move)
export const isFreePiece = (piece: Piece) => piece.shape.some(c => c.wild || c.double);

export function applyFreeMove(state: GameState, piece: Piece, origin: Point): GameState {
  return keepTurn(placePiece(state, piece, origin));
}

// After a free action: the same player goes again if they can, otherwise play passes as usual
export function keepTurn(placed: GameState): GameState {
  const p = placed.currentPlayer;
  if (canPlayerMove(p, piecesOf(placed, p), placed.board, placed.placedHistory)) {
    return { ...placed, turn: placed.turn + 1, skipped: null };
  }
  return advanceTurn(placed);
}

// Plays a move, as a free action when the piece is one
export const playMove = (state: GameState, piece: Piece, origin: Point): GameState =>
  isFreePiece(piece) ? applyFreeMove(state, piece, origin) : applyMove(state, piece, origin);

// What a move is worth right now: the mover's gain (split into its parts) and anything it hands the opponent
export interface MoveGain {
  total: number;
  core: number;
  bonus: number; // points from covering bonus gem tiles (+2 each)
  double: number; // Core Bridge ends scoring double outside the Core
  enclose: number;
  gift: number; // points the opponent gains straight away (none under the current rules)
  sealed: number; // the mover's own pieces this move closes in, which score for nobody
  exposed: Exposure[]; // the mover's pieces left with one open side the opponent could fill for +2
}

export function moveGain(state: GameState, piece: Piece, origin: Point): MoveGain {
  const p = state.currentPlayer, o = opponentOf(p);
  const after = placePiece(state, piece, origin);
  const before = state.breakdown, now = after.breakdown;
  return {
    total: now[p].total - before[p].total,
    core: now[p].core - before[p].core,
    bonus: (now[p].bonus ?? 0) - (before[p].bonus ?? 0),
    double: (now[p].double ?? 0) - (before[p].double ?? 0),
    enclose: now[p].surround - before[p].surround,
    gift: now[o].total - before[o].total,
    sealed: after.sealed.length - (state.sealed ?? []).length,
    exposed: newExposures(state, after, p),
  };
}

// Why a move is illegal, with the squares and edges to point at
export type InvalidReason =
  | { kind: 'offboard' }
  | { kind: 'occupied'; cells: Point[]; rock: boolean; water?: boolean; ice?: boolean }
  | { kind: 'ownEdge'; edges: [Point, Point][]; nearCore: boolean }
  | { kind: 'homeRow' }
  | { kind: 'noCorner' };

export function explainInvalid(
  shape: Cell[], origin: Point, player: Player, board: Board, isFirstMove: boolean, bridged: Set<string> = new Set()
): InvalidReason | null {
  const cells = shape.map(c => ({ x: c.x + origin.x, y: c.y + origin.y, bridge: c.bridge }));
  if (cells.some(c => !inBounds(c.x, c.y, board.length) || board[c.y][c.x] === VOID)) return { kind: 'offboard' };
  const taken = cells.filter(c => (c.bridge ? board[c.y][c.x] === ROCK : board[c.y][c.x] !== null));
  if (taken.length || (shape.length === 1 && shape[0].wild)) {
    if (!taken.length) return null;
    return {
      kind: 'occupied',
      cells: taken,
      rock: taken.every(c => board[c.y][c.x] === ROCK),
      water: taken.every(c => board[c.y][c.x] === WATER),
      ice: taken.every(c => board[c.y][c.x] === ICE),
    };
  }
  const hops = hoppedSquares(shape, origin, board);
  const edges: [Point, Point][] = [];
  for (const c of cells) {
    for (const n of ownEdgesAt(c.x, c.y, player, board, hops)) edges.push([{ x: c.x, y: c.y }, n]);
  }
  if (edges.length) {
    return { kind: 'ownEdge', edges, nearCore: edges.some(([a, b]) => isInCore(a.x, a.y, board.length) || isInCore(b.x, b.y, board.length)) };
  }
  if (isValidMove(shape, origin, player, board, isFirstMove, bridged)) return null;
  return isFirstMove ? { kind: 'homeRow' } : { kind: 'noCorner' };
}

// Empty squares that are the last open side of a piece. Filling one encloses that piece, and the
// piece's opponent scores.
export function enclosureThreats(board: Board, history: PlacedPiece[], surrounded: string[]): { gap: Point; owner: Player }[] {
  const done = new Set(surrounded);
  const threats = new Map<string, { gap: Point; owner: Player }>();
  for (const piece of history) {
    if (done.has(piece.instanceId)) continue;
    const cells = ownedCells(piece, board);
    if (!cells.length) continue;
    const open = new Map<string, Point>();
    for (const { x, y } of cells) {
      for (const [dx, dy] of ORTHO) {
        const nx = x + dx, ny = y + dy;
        if (inBounds(nx, ny, board.length) && board[ny][nx] === null) open.set(`${nx},${ny}`, { x: nx, y: ny });
      }
    }
    if (open.size === 1) {
      const [key, gap] = [...open.entries()][0];
      threats.set(`${key}:${piece.playerId}`, { gap, owner: piece.playerId });
    }
  }
  return [...threats.values()];
}
