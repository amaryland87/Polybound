// Words and formats the game screen shows: clocks, why a piece doesn't fit, square names, the daily share row
import { GameState, Player, Point } from '../types';
import { InvalidReason } from './gameLogic';
import { replay } from './review';

export const formatTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

// What to say when a piece doesn't fit
export function invalidText(r: InvalidReason): string {
  switch (r.kind) {
    case 'offboard': return 'Off the board';
    case 'occupied':
      return r.water
        ? 'Only bridge squares can cross water'
        : r.ice
          ? 'Place next to cracked ice to shatter it'
          : r.rock
            ? 'Blocked by a rock'
            : 'Squares are occupied';
    case 'ownEdge': return r.nearCore ? 'Edges can only touch inside the Core' : "Can't share an edge with your piece";
    case 'homeRow': return 'First piece must touch your home row';
    case 'noCorner': return 'Must touch your pieces corner to corner';
  }
}

// Board coordinates as spoken to screen readers: columns A–N from the left, rows 1–14 from Crimson's side
export const cellName = (p: Point, n: number) => `${String.fromCharCode(65 + p.x)}${n - p.y}`;

// One square per daily move of yours, for the share: gold for the Core, a burst for an enclosure
export function dailyMovesRow(state: GameState, me: Player): string {
  return replay(state).filter(st => st.player === me)
    .map(st => (st.enclosed ? '💥' : st.core ? '🟨' : '🟥')).join('');
}
