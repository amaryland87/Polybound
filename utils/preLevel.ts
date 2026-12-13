// Pre-level picks: bought with coins on the level card, they shape the game before the first move.
export type PreLevelPick = 'headStart' | 'skip' | 'bridge';

export interface PreLevelMeta {
  id: PreLevelPick;
  name: string;
  detail: string;
  icon: string;
  price: number; // coins
}

export const PRE_LEVEL: PreLevelMeta[] = [
  { id: 'headStart', name: 'Head Start', detail: 'Your best opening piece is already down', icon: '🚩', price: 80 },
  { id: 'skip', name: 'Rival Naps', detail: 'The rival skips its first turn', icon: '💤', price: 60 },
  { id: 'bridge', name: 'Core Bridge', detail: 'Start with a Core Bridge in hand', icon: '🌉', price: 60 },
];

export const MAX_PRE_LEVEL = 3;

export const preLevelCost = (picks: PreLevelPick[]): number =>
  picks.reduce((sum, id) => sum + (PRE_LEVEL.find(p => p.id === id)?.price ?? 0), 0);
