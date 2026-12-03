// Board themes and piece skins, unlocked by playing.
import type { Progress } from './storage';
import { bestStreak } from './daily';
import { LADDER } from './ladder';

export interface Theme {
  id: string;
  name: string;
  frame: [string, string]; // board rim gradient, top to bottom
  lip: string;             // solid edge under the rim
  well: string;            // the recessed area behind the squares
  cell: string;            // empty square fill
  cellStroke: string;
  glow: string;            // frame shadow colour
}

export type SkinId = 'classic' | 'glass' | 'neon' | 'carbon' | 'gem';

export interface Skin {
  id: SkinId;
  name: string;
}

export interface Unlock {
  goal: number;
  label: string;
  value: (p: Progress) => number;
}

export interface Cosmetic<T> {
  item: T;
  unlock: Unlock | null; // null: always available
}

const wins: Unlock = { goal: 1, label: 'Win a game', value: p => p.wins };
const winsN = (n: number): Unlock => ({ goal: n, label: `Win ${n} games`, value: p => p.wins });
const beat = (rung: number): Unlock => ({ goal: 1, label: `Beat ${LADDER[rung].name} on the ladder`, value: p => (p.ladder > rung ? 1 : 0) });
const streak = (n: number): Unlock => ({ goal: n, label: `Reach a ${n}-day daily streak`, value: p => bestStreak(p.dailyWins) });

export const THEMES: Cosmetic<Theme>[] = [
  { item: { id: 'midnight', name: 'Candy Sky', frame: ['#8f9bff', '#5543dc'], lip: '#2e2296', well: '#211a6e', cell: '#3a31a0', cellStroke: 'rgba(0,0,0,0.22)', glow: 'rgba(20,8,80,0.45)' }, unlock: null },
  { item: { id: 'nebula', name: 'Grape', frame: ['#e09bff', '#9b3ff0'], lip: '#5c169e', well: '#2e0f5e', cell: '#4b1f8c', cellStroke: 'rgba(0,0,0,0.22)', glow: 'rgba(90,20,140,0.45)' }, unlock: winsN(3) },
  { item: { id: 'forest', name: 'Lime', frame: ['#a6f07a', '#36b04f'], lip: '#1c6e30', well: '#0f3d27', cell: '#1d5c3d', cellStroke: 'rgba(0,0,0,0.22)', glow: 'rgba(10,70,30,0.45)' }, unlock: beat(1) },
  { item: { id: 'sunset', name: 'Peach', frame: ['#ffc37a', '#ff5e6c'], lip: '#b52a3e', well: '#4c1430', cell: '#6d2447', cellStroke: 'rgba(0,0,0,0.22)', glow: 'rgba(120,20,50,0.45)' }, unlock: streak(3) },
  { item: { id: 'arctic', name: 'Bubblegum', frame: ['#a8f4ff', '#3cb8ff'], lip: '#1872bd', well: '#103a63', cell: '#1a5486', cellStroke: 'rgba(0,0,0,0.22)', glow: 'rgba(10,60,120,0.45)' }, unlock: { goal: 10, label: 'Enclose 10 enemy pieces', value: p => p.enclosures } },
  { item: { id: 'void', name: 'Licorice', frame: ['#6e6a86', '#2c2a3a'], lip: '#121119', well: '#0d0c14', cell: '#1f1d2b', cellStroke: 'rgba(255,255,255,0.05)', glow: 'rgba(0,0,0,0.5)' }, unlock: streak(7) },
  { item: { id: 'gold', name: 'Champion Gold', frame: ['#fff08a', '#f0a000'], lip: '#a36400', well: '#3a2404', cell: '#5a3b0e', cellStroke: 'rgba(0,0,0,0.22)', glow: 'rgba(160,100,0,0.5)' }, unlock: beat(LADDER.length - 1) },
];

export const SKINS: Cosmetic<Skin>[] = [
  { item: { id: 'classic', name: 'Candy' }, unlock: null },
  { item: { id: 'glass', name: 'Glass' }, unlock: wins },
  { item: { id: 'carbon', name: 'Carbon' }, unlock: beat(4) },
  { item: { id: 'neon', name: 'Neon' }, unlock: { goal: 50, label: 'Hold 50 Core squares (total)', value: p => p.coreSquares } },
  { item: { id: 'gem', name: 'Gem' }, unlock: { goal: 65, label: 'Score 65+ in one game', value: p => p.bestScore } },
];

export const isUnlocked = (c: Cosmetic<unknown>, p: Progress) => !c.unlock || c.unlock.value(p) >= c.unlock.goal;

export const themeById = (id: string) => (THEMES.find(t => t.item.id === id) ?? THEMES[0]).item;
export const skinById = (id: string) => (SKINS.find(s => s.item.id === id) ?? SKINS[0]).item;

// Every cosmetic id that the progress unlocks
export const unlockedIds = (p: Progress) =>
  [...THEMES, ...SKINS].filter(c => isUnlocked(c, p)).map(c => (c.item as { id: string }).id);

export const cosmeticName = (id: string) => {
  const t = THEMES.find(c => c.item.id === id);
  if (t) return `${t.item.name} board`;
  const s = SKINS.find(c => c.item.id === id);
  return s ? `${s.item.name} pieces` : id;
};
