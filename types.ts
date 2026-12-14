export type Player = 1 | 2;

// A board square: a player's square, a rock (0), a void cutout (-1), water (-2, bridge-only), cracked ice (-3), or empty
export const ROCK = 0;
export const VOID = -1;
export const WATER = -2;
export const ICE = -3;
export type Square = Player | typeof ROCK | typeof VOID | typeof WATER | typeof ICE | null;

export type BoardShape = 'square' | 'octagon' | 'hourglass' | 'cross';

export interface Point {
  x: number;
  y: number;
}

// A square of a piece. Bridge squares may pass over any piece, water or ice.
export interface Cell extends Point {
  bridge?: boolean;
  // Set on a placed piece's bridge square that hopped an occupied square, so it never claimed it
  hopped?: boolean;
  // Wild Square booster: may go on any empty square, with no corner or side rules
  wild?: boolean;
  // Core Bridge booster: a solid square that scores double wherever it lands
  double?: boolean;
}

export interface Piece {
  id: string;
  shape: Cell[];
  size: number;
}

export interface PlacedPiece {
  id: string;
  playerId: Player;
  origin: Point;
  shape: Cell[];
  instanceId: string; // Unique ID for this specific placement on board
}

export interface ScoreBreakdown {
  placed: number;    // squares placed on the board
  core: number;   // squares held in the Core
  surround: number;  // points from surrounding opponent pieces
  bonus?: number;    // points from covering bonus gem tiles (+2 each)
  double?: number;   // Core Bridge ends scoring double outside the Core
  allPlaced: number; // bonus for placing every piece
  total: number;
}

export type EndReason = 'blocked' | 'resign' | 'timeout';

export interface GameState {
  board: Square[][];
  currentPlayer: Player;
  turn: number;
  scores: { 1: number; 2: number };
  breakdown: { 1: ScoreBreakdown; 2: ScoreBreakdown };
  player1Pieces: Piece[];
  player2Pieces: Piece[];
  placedHistory: PlacedPiece[];
  surrounded: string[]; // instanceIds of pieces boxed in by the opponent (each scores +2 for the opponent)
  sealed: string[];     // instanceIds of pieces their owner closed in themselves (score for nobody)
  gameOver: boolean;
  endReason: EndReason | null;
  winner: Player | 'Draw' | null;
  skipped: Player | null; // player whose turn was skipped because they had no moves
  lastPlacement: PlacedPiece | null;
  timeLimit: number | null; // Total time in seconds
  timers: { 1: number; 2: number }; // Current remaining time in seconds
  gems?: Point[]; // Bonus gem tiles (+2 points each to whoever covers them)
  kept?: { 1: number; 2: number }; // points kept from pieces a continue took off the board (counted as squares placed)
  stolenFrom?: Player[]; // players who had an unplayed piece stolen via Swap (disqualifies allPlaced +3 bonus)
  shattered?: { 1: number; 2: number }; // cracked-ice blocks each player has shattered
}
