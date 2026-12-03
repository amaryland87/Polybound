// Puzzles: a set position, a small hand and a goal to reach within a few moves. Cobalt never replies.
// They run on the lesson engine (see lessons.ts).
import { GameState } from '../types';
import { Lesson } from './lessons';

export interface Puzzle extends Lesson {
  id: string;
  moves: number; // moves allowed to reach the goal
}

const line = (x: number, y: number, len: number, vertical: boolean): [number, number][] =>
  Array.from({ length: len }, (_, i) => (vertical ? [x, y + i] : [x + i, y]));

export const PUZZLES: Puzzle[] = [
  {
    id: 'corner-trap',
    title: 'Corner trap',
    moves: 1,
    goal: 'Enclose the Cobalt square in the top-right corner in one move.',
    success: 'Both open sides closed with one piece. The board edge counts as a wall.',
    hand: ['3-1', '3-2', '2-1'],
    setup: [
      { player: 2, cells: [[13, 0]] },
      { player: 2, cells: line(3, 0, 4, false) },
      { player: 1, cells: [[11, 2]] },
    ],
    isComplete: s => s.breakdown[1].surround >= 2,
  },
  {
    id: 'core-rush',
    title: 'Core rush',
    moves: 1,
    goal: 'Take 4 Core squares in one move.',
    success: "Only the square fits all four into the Core's open corner.",
    hand: ['4-1', '4-4', '3-1'],
    setup: [
      { player: 1, cells: [[4, 4]] },
      { player: 2, cells: [...line(5, 7, 4, false), ...line(5, 8, 4, false)] },
      { player: 2, cells: [[8, 5], [8, 6]] },
    ],
    isComplete: s => s.breakdown[1].core >= 4,
  },
  {
    id: 'double-trouble',
    title: 'Double trouble',
    moves: 1,
    goal: 'Enclose both Cobalt squares in the top-left with a single piece.',
    success: 'Two enclosures, +4, in one move.',
    hand: ['4-2', '4-5', '3-2'],
    setup: [
      { player: 2, cells: [[0, 0]] },
      { player: 2, cells: [[2, 0]] },
      { player: 2, cells: [[3, 0], [3, 1]] },
      { player: 1, cells: [[3, 2]] },
    ],
    isComplete: s => s.breakdown[1].surround >= 4,
  },
  {
    id: 'bridge-raid',
    title: 'Bridge raid',
    moves: 1,
    goal: 'Cobalt has walled off the whole board. Get 2 squares into the Core in one move.',
    success: 'The bridge hops the wall and lands in the Core.',
    hand: ['5-1', '4-1', 'B-1'],
    setup: [
      { player: 2, cells: line(0, 9, 14, false) },
      { player: 1, cells: [[7, 11]] },
    ],
    isComplete: s => s.breakdown[1].core >= 2,
  },
  {
    id: 'two-step-trap',
    title: 'Two-step trap',
    moves: 2,
    goal: 'Enclose the Cobalt bar on the top edge. You have two moves.',
    success: 'Wrap one side, then finish with a corner touch on the other.',
    hand: ['4-2', '3-1', '2-1', '1-1'],
    setup: [
      { player: 2, cells: [[6, 0], [7, 0]] },
      { player: 1, cells: [[4, 2]] },
    ],
    isComplete: s => s.breakdown[1].surround >= 2,
  },
  {
    id: 'core-lock',
    title: 'Core lock',
    moves: 2,
    goal: 'Hold 7 Core squares after two moves.',
    success: 'Inside the Core your pieces may sit side by side, so they pack tight.',
    hand: ['4-4', '3-1', '2-1'],
    setup: [
      { player: 1, cells: [[4, 4]] },
      { player: 2, cells: line(8, 5, 4, true) },
    ],
    isComplete: s => s.breakdown[1].core >= 7,
  },
];

// Moves the player has made since the puzzle started
export const puzzleMovesMade = (state: GameState) =>
  state.placedHistory.filter(p => p.playerId === 1 && !p.instanceId.startsWith('lesson-')).length;
