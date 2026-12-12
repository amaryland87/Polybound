// A rating for Quick Match against the AI, so those games build toward something the way levels do.
// Plain Elo: each AI difficulty has a fixed rating, you start at 1000, and a result moves you toward
// where you'd be expected to score. New players move faster (higher K) for their first games.
import type { Mode } from './storage';
import { kvGet, kvSet } from './kv';

const KEY = 'polybound-rating-v1';
export const START_RATING = 1000;
export const AI_RATINGS: Partial<Record<Mode, number>> = { Easy: 850, Medium: 1150, Hard: 1450 };
const PROVISIONAL_GAMES = 10;

export interface Rating {
  rating: number;
  games: number;
  best: number;
}

export function loadRating(): Rating {
  try {
    const saved = JSON.parse(kvGet(KEY) ?? 'null');
    if (saved && typeof saved.rating === 'number') {
      return { rating: saved.rating, games: saved.games ?? 0, best: saved.best ?? saved.rating };
    }
  } catch {
    // unreadable or unavailable storage
  }
  return { rating: START_RATING, games: 0, best: START_RATING };
}

export const isRatedMode = (mode: Mode) => AI_RATINGS[mode] !== undefined;

// The change a result would make: score is 1 for a win, 0.5 for a draw, 0 for a loss
export function ratingChange(current: Rating, opponent: number, score: 0 | 0.5 | 1): number {
  const expected = 1 / (1 + 10 ** ((opponent - current.rating) / 400));
  const k = current.games < PROVISIONAL_GAMES ? 40 : 24;
  return Math.round(k * (score - expected));
}

// Records a finished rated game and returns the new rating with the change it made
export function recordRated(mode: Mode, score: 0 | 0.5 | 1): { rating: Rating; delta: number } | null {
  const opponent = AI_RATINGS[mode];
  if (opponent === undefined) return null;
  const now = loadRating();
  const delta = ratingChange(now, opponent, score);
  const rating = Math.max(100, now.rating + delta);
  const next: Rating = { rating, games: now.games + 1, best: Math.max(now.best, rating) };
  kvSet(KEY, JSON.stringify(next));
  return { rating: next, delta: rating - now.rating };
}

// A name for a rating band, shown beside the number
export function ratingTier(rating: number): string {
  if (rating >= 1600) return 'Grandmaster';
  if (rating >= 1450) return 'Master';
  if (rating >= 1300) return 'Expert';
  if (rating >= 1150) return 'Skilled';
  if (rating >= 1000) return 'Rising';
  return 'Rookie';
}
