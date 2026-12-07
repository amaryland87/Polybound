
import { Piece } from './types';

export const BOARD_SIZE = 14;

export const PIECES_TEMPLATE: Piece[] = [
  // Size 1
  { id: '1-1', size: 1, shape: [{ x: 0, y: 0 }] },
  // Size 2
  { id: '2-1', size: 2, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }] },
  // Size 3
  { id: '3-1', size: 3, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }] },
  { id: '3-2', size: 3, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }] },
  // Size 4
  { id: '4-1', size: 4, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }] },
  { id: '4-2', size: 4, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }] },
  { id: '4-3', size: 4, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }] },
  { id: '4-4', size: 4, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }] },
  { id: '4-5', size: 4, shape: [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 0 }] },
  // Size 5
  { id: '5-1', size: 5, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }, { x: 4, y: 0 }] },
  { id: '5-2', size: 5, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 1 }] },
  { id: '5-3', size: 5, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 2, y: 2 }] },
  { id: '5-4', size: 5, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 }] },
  { id: '5-5', size: 5, shape: [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 0, y: 1 }, { x: 2, y: 1 }] },
  // Mirrored Asymmetric Shapes
  { id: 'A-1', size: 5, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 2 }] },
  { id: 'A-2', size: 5, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 1, y: 2 }] },
  
  // SPECIAL BRIDGE PIECES
  { 
    id: 'B-1', 
    size: 4, 
    // The middle two squares can jump over others
    shape: [{ x: 0, y: 0 }, { x: 1, y: 0, bridge: true }, { x: 2, y: 0, bridge: true }, { x: 3, y: 0 }]
  },
  { 
    id: 'B-2', 
    size: 4, 
    // The elbow of this Z-shape acts as a bridge
    shape: [{ x: 0, y: 0 }, { x: 1, y: 0, bridge: true }, { x: 1, y: 1, bridge: true }, { x: 2, y: 1 }]
  }
];

// Quick Match setup choices: board side length and how many pieces each player starts with
export const QUICK_BOARD_SIZES = [10, 12, 14];
export const QUICK_HAND_SIZES = [9, 12, 15, PIECES_TEMPLATE.length]; // the last is the full set

export const PLAYER_COLORS = {
  1: {
    name: 'Crimson',
    primary: '#ff3d5a',
    light: '#ff9aa8',
    dark: '#b0102e',
    glow: 'rgba(255, 61, 90, 0.55)',
    bg: 'bg-[#ff3d5a]',
    text: 'text-[#ff8a9a]',
    border: 'border-[#ff3d5a]',
  },
  2: {
    name: 'Cobalt',
    primary: '#1f9bff',
    light: '#8fd2ff',
    dark: '#0b4fc4',
    glow: 'rgba(31, 155, 255, 0.55)',
    bg: 'bg-[#1f9bff]',
    text: 'text-[#7cc8ff]',
    border: 'border-[#1f9bff]',
  }
};
