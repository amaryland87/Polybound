// Achievements: long-term goals with visible progress, separate from the Locker's cosmetic unlocks.
import type { Progress } from './storage';
import { bestStreak } from './daily';
import { LEVEL_COUNT } from './levels';
import { PUZZLES } from './puzzles';

export interface Achievement {
  id: string;
  title: string;
  detail: string;
  goal: number;
  value: (p: Progress) => number;
}

export const totalStars = (p: Progress) => Object.values(p.stars ?? {}).reduce((a, s) => a + s, 0);
const solvedPuzzles = (p: Progress) => PUZZLES.filter(z => p.puzzles.includes(z.id)).length;

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-win', title: 'First blood', detail: 'Win a game', goal: 1, value: p => p.wins },
  { id: 'wins-10', title: 'Regular', detail: 'Win 10 games', goal: 10, value: p => p.wins },
  { id: 'wins-50', title: 'Veteran', detail: 'Win 50 games', goal: 50, value: p => p.wins },
  { id: 'games-100', title: 'Centurion', detail: 'Play 100 games', goal: 100, value: p => p.games },
  { id: 'enclose-10', title: 'Boxer', detail: 'Enclose 10 enemy pieces', goal: 10, value: p => p.enclosures },
  { id: 'enclose-50', title: 'Jailer', detail: 'Enclose 50 enemy pieces', goal: 50, value: p => p.enclosures },
  { id: 'core-50', title: 'Core keeper', detail: 'Hold 50 Core squares (total)', goal: 50, value: p => p.coreSquares },
  { id: 'core-250', title: 'Core lord', detail: 'Hold 250 Core squares (total)', goal: 250, value: p => p.coreSquares },
  { id: 'score-50', title: 'Big game', detail: 'Score 50+ in one game', goal: 50, value: p => p.bestScore },
  { id: 'score-75', title: 'Huge game', detail: 'Score 75+ in one game', goal: 75, value: p => p.bestScore },
  { id: 'level-10', title: 'World one', detail: 'Clear level 10', goal: 10, value: p => Math.min(p.ladder, 10) },
  { id: 'level-50', title: 'Halfway there', detail: 'Clear level 50', goal: 50, value: p => Math.min(p.ladder, 50) },
  { id: 'ladder', title: 'Golden Core', detail: `Clear all ${LEVEL_COUNT} levels`, goal: LEVEL_COUNT, value: p => Math.min(p.ladder, LEVEL_COUNT) },
  { id: 'stars-100', title: 'Star collector', detail: 'Earn 100 stars', goal: 100, value: totalStars },
  { id: 'stars-300', title: 'Perfectionist', detail: `Earn all ${LEVEL_COUNT * 3} stars`, goal: LEVEL_COUNT * 3, value: totalStars },
  { id: 'streak-3', title: 'Warming up', detail: 'Reach a 3-day daily streak', goal: 3, value: p => bestStreak(p.dailyWins) },
  { id: 'streak-7', title: 'On fire', detail: 'Reach a 7-day daily streak', goal: 7, value: p => bestStreak(p.dailyWins) },
  { id: 'streak-30', title: 'Unstoppable', detail: 'Reach a 30-day daily streak', goal: 30, value: p => bestStreak(p.dailyWins) },
  { id: 'puzzles', title: 'Puzzle master', detail: `Solve all ${PUZZLES.length} puzzles`, goal: PUZZLES.length, value: solvedPuzzles },
];

export const isAchieved = (a: Achievement, p: Progress) => a.value(p) >= a.goal;

export const achievedIds = (p: Progress) => ACHIEVEMENTS.filter(a => isAchieved(a, p)).map(a => a.id);

export const achievementTitle = (id: string) => ACHIEVEMENTS.find(a => a.id === id)?.title ?? id;
