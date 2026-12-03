// Board themes and piece skins, unlocked by playing.
import type { Progress } from './storage';
import { bestStreak } from './daily';
import { LADDER } from './ladder';

export interface Theme {
  id: string;
  name: string;
  frame: [string, string]; // board frame gradient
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
  { item: { id: 'midnight', name: 'Midnight', frame: ['rgba(30,41,59,0.7)', 'rgba(2,6,23,0.8)'], cell: 'rgba(148,163,184,0.07)', cellStroke: 'rgba(148,163,184,0.06)', glow: 'rgba(0,0,0,0.6)' }, unlock: null },
  { item: { id: 'nebula', name: 'Nebula', frame: ['rgba(76,29,149,0.65)', 'rgba(15,5,40,0.85)'], cell: 'rgba(196,181,253,0.08)', cellStroke: 'rgba(196,181,253,0.08)', glow: 'rgba(124,58,237,0.35)' }, unlock: winsN(3) },
  { item: { id: 'forest', name: 'Forest', frame: ['rgba(20,83,45,0.65)', 'rgba(2,20,10,0.85)'], cell: 'rgba(134,239,172,0.07)', cellStroke: 'rgba(134,239,172,0.07)', glow: 'rgba(22,163,74,0.3)' }, unlock: beat(1) },
  { item: { id: 'sunset', name: 'Sunset', frame: ['rgba(154,52,18,0.6)', 'rgba(40,6,20,0.85)'], cell: 'rgba(253,186,116,0.08)', cellStroke: 'rgba(253,186,116,0.07)', glow: 'rgba(234,88,12,0.35)' }, unlock: streak(3) },
  { item: { id: 'arctic', name: 'Arctic', frame: ['rgba(14,116,144,0.55)', 'rgba(2,20,35,0.85)'], cell: 'rgba(165,243,252,0.09)', cellStroke: 'rgba(165,243,252,0.08)', glow: 'rgba(34,211,238,0.3)' }, unlock: { goal: 10, label: 'Enclose 10 enemy pieces', value: p => p.enclosures } },
  { item: { id: 'void', name: 'Void', frame: ['rgba(10,10,10,0.9)', 'rgba(0,0,0,0.95)'], cell: 'rgba(255,255,255,0.05)', cellStroke: 'rgba(255,255,255,0.1)', glow: 'rgba(255,255,255,0.12)' }, unlock: streak(7) },
  { item: { id: 'gold', name: 'Champion Gold', frame: ['rgba(161,98,7,0.7)', 'rgba(40,25,0,0.9)'], cell: 'rgba(253,224,71,0.08)', cellStroke: 'rgba(253,224,71,0.1)', glow: 'rgba(234,179,8,0.4)' }, unlock: beat(LADDER.length - 1) },
];

export const SKINS: Cosmetic<Skin>[] = [
  { item: { id: 'classic', name: 'Classic' }, unlock: null },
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
