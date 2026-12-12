// Guided practice puzzles. Each lesson sets up a board and gives Crimson a small hand;
// the player keeps moving (Cobalt never replies) until the goal is met.
import { Cell, GameState, PlacedPiece, Player, Piece, Point } from '../types';
import { PIECES_TEMPLATE } from '../constants';
import { applyMove, checkSurroundings, createInitialState, calculateScores, normalizeShape } from './gameLogic';

export interface Lesson {
  title: string;
  goal: string;    // what to do
  success: string; // shown once the goal is met
  hand: string[];  // Crimson's piece ids
  // Pre-placed pieces; `bridge` lists which of the cells are that piece's bridge squares
  setup: { player: Player; cells: [number, number][]; bridge?: [number, number][] }[];
  isComplete: (state: GameState) => boolean;
  guide?: LessonGuide;
}

// Visual help for a lesson: a shadow on the board showing where a piece could go
export interface LessonGuide {
  // Piece id -> the squares of a suggested spot for it, in the orientation it should be turned to
  targets: Record<string, [number, number][]>;
  // Only the shadow spot counts, so the player has to turn the piece to match it
  strict?: boolean;
  // Step-by-step arrows: pick a piece, turn it, drop it on the shadow, confirm
  coach?: boolean;
}

export const targetCells = (guide: LessonGuide | undefined, pieceId: string | undefined): Point[] | null => {
  const t = guide && pieceId ? guide.targets[pieceId] : undefined;
  return t ? t.map(([x, y]) => ({ x, y })) : null;
};

const shapeSig = (cells: Point[]) => normalizeShape(cells as Cell[]).map(c => `${c.x},${c.y}`).join('|');

// True when the piece is turned the same way as the shadow
export const matchesTarget = (shape: Cell[], target: Point[]) => shapeSig(shape) === shapeSig(target);

// Top-left corner of the shadow, which is where a matching shape's origin goes
export const targetOrigin = (target: Point[]): Point => ({
  x: Math.min(...target.map(c => c.x)),
  y: Math.min(...target.map(c => c.y)),
});

// True when the piece sits exactly on the shadow
export const onTarget = (shape: Cell[], origin: Point, target: Point[]) => {
  if (shape.length !== target.length) return false;
  const want = new Set(target.map(c => `${c.x},${c.y}`));
  return shape.every(c => want.has(`${c.x + origin.x},${c.y + origin.y}`));
};

const crimsonPieces = (s: GameState) => s.placedHistory.filter(p => p.playerId === 1).length;

const line = (x: number, y: number, len: number, vertical: boolean): [number, number][] =>
  Array.from({ length: len }, (_, i) => (vertical ? [x, y + i] : [x + i, y]));

export const LESSONS: Lesson[] = [
  {
    title: 'Pick, turn, place',
    goal: 'You are Crimson. Your first piece must touch your home row, the glowing strip along the bottom, where the diamonds are. Pick a piece, turn it to match its shadow, then drop it on the shadow.',
    success: 'Every game starts this way: one piece on your home row. Cobalt does the same from the top row. From now on the diamonds show where your next piece can connect. Turn any piece with Rotate or by tapping it, and mirror it with Flip.',
    hand: ['5-1', '4-2', '3-2'],
    setup: [],
    isComplete: s => crimsonPieces(s) >= 1,
    guide: {
      strict: true,
      coach: true,
      targets: {
        '5-1': line(11, 9, 5, true),
        '4-2': [[7, 11], [7, 12], [7, 13], [6, 13]],
        '3-2': [[3, 12], [3, 13], [2, 13]],
      },
    },
  },
  {
    title: 'Corner to corner',
    goal: 'Add a piece that touches your red piece only at a corner. Pieces that share an edge with it turn grey, and the diamonds show every corner you can use.',
    success: 'Outside the gold Core your pieces may never share an edge, so you spread out diagonally.',
    hand: ['4-2', '4-4', '3-2'],
    setup: [
      { player: 1, cells: line(5, 13, 3, false) },
      { player: 2, cells: line(8, 0, 4, false) },
    ],
    isComplete: s => crimsonPieces(s) >= 2,
    guide: {
      targets: {
        '4-2': [[8, 11], [8, 12], [9, 12], [10, 12]],
        '4-4': [[8, 11], [9, 11], [8, 12], [9, 12]],
        '3-2': [[9, 11], [8, 12], [9, 12]],
      },
    },
  },
  {
    title: 'The Core',
    goal: 'The gold Core is the only place your pieces may sit side by side, as long as both touching squares are inside it. Pack at least 3 more of your squares into the Core.',
    success: 'Core squares count double: +1 for placing, +1 more for holding the Core. Remember, side by side only works when both squares are in the gold area.',
    hand: ['4-1', '3-1'],
    setup: [
      { player: 1, cells: [[5, 7], [6, 7], [5, 8], [6, 8]] },
      { player: 1, cells: line(7, 9, 4, true) },
      { player: 1, cells: [[8, 13]] },
      { player: 2, cells: line(10, 0, 5, true) },
    ],
    isComplete: s => s.breakdown[1].core >= 7,
    guide: {
      targets: {
        '4-1': line(5, 6, 4, false),
        '3-1': line(5, 6, 3, false),
      },
    },
  },
  {
    title: 'Bridge pieces',
    goal: "Cobalt has walled you in. Use the bridge piece: its dashed squares can hop over any piece, even your own. Get across the blue wall.",
    success: "The hopped square still belongs to Cobalt, but you're through to the other side.",
    hand: ['B-1'],
    setup: [
      { player: 1, cells: [[6, 12], [7, 12], [6, 13], [7, 13]] },
      { player: 2, cells: line(1, 10, 5, false) },
      { player: 2, cells: line(6, 10, 5, false) },
      { player: 2, cells: line(11, 10, 3, false) },
    ],
    isComplete: s => s.placedHistory.some(p => p.playerId === 1 && p.shape.some(c =>
      c.bridge && s.board[c.y + p.origin.y][c.x + p.origin.x] === 2)),
    guide: { targets: { 'B-1': line(8, 8, 4, true) } },
  },
  {
    title: 'Bridge squares never connect',
    goal: "The two squares with a dashed outline came from a bridge. They block like any square, but nothing can connect to them, so there are no diamonds at their corners. Add a piece that touches one of your solid squares at a corner.",
    success: 'Only solid squares connect: for your first piece on the home row, and for every corner link after that.',
    hand: ['1-1', '2-1', '3-1'],
    setup: [
      { player: 1, cells: [[5, 8], [6, 8], [6, 9], [7, 9]], bridge: [[6, 8], [6, 9]] },
      { player: 2, cells: line(4, 0, 5, false) },
    ],
    isComplete: s => crimsonPieces(s) >= 2,
    guide: {
      targets: {
        '1-1': [[8, 10]],
        '2-1': line(8, 10, 2, false),
        '3-1': line(8, 10, 3, false),
      },
    },
  },
  {
    title: 'Enclosing',
    goal: 'The Cobalt square in the top-right corner has two open sides left. Close both with one piece to enclose it.',
    success: 'A piece with every edge touching another square or the board edge is enclosed, and you score +2 for boxing in theirs. Closing in your own piece just seals it, but leave it one open side and your opponent can box it in.',
    hand: ['3-2', '1-1', '2-1'],
    setup: [
      { player: 2, cells: [[13, 0]] },
      { player: 2, cells: line(2, 0, 4, false) },
      { player: 1, cells: line(11, 2, 5, true) },
      { player: 1, cells: line(10, 7, 5, true) },
      { player: 1, cells: [[9, 12], [9, 13]] },
    ],
    isComplete: s => s.breakdown[1].surround >= 2,
    guide: { targets: { '3-2': [[12, 0], [12, 1], [13, 1]] } },
  },
];

export function lessonState(lesson: Lesson): GameState {
  const base = createInitialState(null, 1);
  const board = base.board.map(row => [...row]);
  const placedHistory: PlacedPiece[] = lesson.setup.map((piece, i) => {
    for (const [x, y] of piece.cells) board[y][x] = piece.player;
    return {
      id: `lesson-${i}`,
      playerId: piece.player,
      origin: { x: 0, y: 0 },
      shape: piece.cells.map(([x, y]) => ({
        x, y, ...(piece.bridge?.some(([bx, by]) => bx === x && by === y) ? { bridge: true } : {}),
      })),
      instanceId: `lesson-${i}`,
    };
  });
  const player1Pieces: Piece[] = lesson.hand.map(id => PIECES_TEMPLATE.find(p => p.id === id)!);
  const surrounded = checkSurroundings(board, placedHistory);
  const breakdown = calculateScores(board, player1Pieces, [], placedHistory, surrounded);
  return {
    ...base,
    board,
    placedHistory,
    surrounded,
    sealed: [],
    player1Pieces,
    player2Pieces: [],
    breakdown,
    scores: { 1: breakdown[1].total, 2: breakdown[2].total },
  };
}

// Apply a Crimson move and hand the turn straight back, since Cobalt never replies in a lesson.
export function applyLessonMove(state: GameState, piece: Piece, origin: Point): GameState {
  const next = applyMove(state, piece, origin);
  return { ...next, currentPlayer: 1, skipped: null, gameOver: false, endReason: null, winner: null };
}
