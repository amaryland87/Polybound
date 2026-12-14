// Pre-level picks: bought with coins on the level card, they shape the game before the first move.
export type PreLevelPick = 'headStart' | 'skip' | 'bridge';

export interface PreLevelMeta {
  id: PreLevelPick;
  name: string;
  detail: string;
  short: string; // fits under the name on the level card
  icon: string;
  image: string;
  price: number; // coins
}

export const PRE_LEVEL: PreLevelMeta[] = [
  { id: 'headStart', name: 'Head Start', detail: 'Your best opening piece is already down', short: 'Best opener placed', icon: '🚩', image: './ui/head-start.png', price: 200 },
  { id: 'skip', name: 'Rival Naps', detail: 'The rival skips its first turn', short: 'Rival skips turn 1', icon: '💤', image: './ui/rival-naps.png', price: 200 },
  { id: 'bridge', name: 'Core Bridge', detail: 'Start with a Core Bridge in hand. Play it for your +3', short: 'Play it for your +3', icon: '🌉', image: './boosters/bridge.png', price: 80 },
];

// An extra move is the strongest thing in this game, so Head Start and Rival Naps are one or the other,
// and never on a boss level
export const TEMPO_PICKS: PreLevelPick[] = ['headStart', 'skip'];
export const isTempoPick = (id: PreLevelPick) => TEMPO_PICKS.includes(id);
export const MAX_PRE_LEVEL = 2;

export function pickAllowed(id: PreLevelPick, boss: boolean): boolean {
  return !(boss && isTempoPick(id));
}

// Turning a pick on: a tempo pick replaces the other one
export function togglePick(picks: PreLevelPick[], id: PreLevelPick, boss: boolean): PreLevelPick[] {
  if (picks.includes(id)) return picks.filter(p => p !== id);
  if (!pickAllowed(id, boss)) return picks;
  const rest = isTempoPick(id) ? picks.filter(p => !isTempoPick(p)) : picks;
  return rest.length < MAX_PRE_LEVEL ? [...rest, id] : rest;
}

// Picks that survive the rules (e.g. from an old card or a boss level)
export function validPicks(picks: PreLevelPick[], boss: boolean): PreLevelPick[] {
  return picks.reduce<PreLevelPick[]>((out, id) => (out.includes(id) ? out : togglePick(out, id, boss)), []);
}

export const preLevelCost = (picks: PreLevelPick[]): number =>
  picks.reduce((sum, id) => sum + (PRE_LEVEL.find(p => p.id === id)?.price ?? 0), 0);
