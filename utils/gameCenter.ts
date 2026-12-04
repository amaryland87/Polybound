// Apple Game Center bridge (iOS GameKit via Capacitor).
// Automatically signs in on iOS, submits leaderboard scores & achievements, and opens native Game Center UI.
// Gracefully no-ops on web browsers so the web build works identically with zero errors.
import { Capacitor, registerPlugin } from '@capacitor/core';

export interface GameCenterPlayer {
  playerId: string;   // Apple's scoped teamPlayerID
  alias: string;      // Player's Game Center nickname
}

interface GameCenterPlugin {
  authenticate(): Promise<{ authenticated: boolean; playerId?: string; alias?: string }>;
  submitScore(options: { leaderboardId: string; score: number }): Promise<void>;
  reportAchievement(options: { achievementId: string; percentComplete: number }): Promise<void>;
  showLeaderboards(options?: { leaderboardId?: string }): Promise<void>;
  showAchievements(): Promise<void>;
}

const GameCenter = registerPlugin<GameCenterPlugin>('GameCenter');

// Leaderboard IDs to configure in App Store Connect -> Game Center -> Leaderboards
export const LEADERBOARDS = {
  stars: 'polybound.leaderboard.stars',
  streak: 'polybound.leaderboard.streak',
  bestScore: 'polybound.leaderboard.best_score',
} as const;

// Maps local achievement ids (utils/achievements.ts) to App Store Connect Game Center achievement ids
export const gcAchievementId = (id: string) => `polybound.achievement.${id.replace(/-/g, '_')}`;

let cachedPlayer: GameCenterPlayer | null = null;

export const isGameCenterSupported = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';

export async function initGameCenter(): Promise<GameCenterPlayer | null> {
  if (!isGameCenterSupported()) return null;
  try {
    const res = await GameCenter.authenticate();
    if (res.authenticated && res.playerId) {
      cachedPlayer = { playerId: res.playerId, alias: res.alias ?? 'Player' };
      return cachedPlayer;
    }
  } catch {
    // Game Center unavailable or user declined
  }
  return null;
}

export const getGameCenterPlayer = () => cachedPlayer;

export async function submitGameCenterScores(scores: { stars?: number; streak?: number; bestScore?: number }): Promise<void> {
  if (!cachedPlayer || !isGameCenterSupported()) return;
  try {
    if (scores.stars && scores.stars > 0) {
      await GameCenter.submitScore({ leaderboardId: LEADERBOARDS.stars, score: scores.stars });
    }
    if (scores.streak && scores.streak > 0) {
      await GameCenter.submitScore({ leaderboardId: LEADERBOARDS.streak, score: scores.streak });
    }
    if (scores.bestScore && scores.bestScore > 0) {
      await GameCenter.submitScore({ leaderboardId: LEADERBOARDS.bestScore, score: scores.bestScore });
    }
  } catch {
    // non-fatal
  }
}

export async function reportGameCenterAchievements(ids: string[]): Promise<void> {
  if (!cachedPlayer || !isGameCenterSupported() || ids.length === 0) return;
  try {
    for (const id of ids) {
      await GameCenter.reportAchievement({ achievementId: gcAchievementId(id), percentComplete: 100 });
    }
  } catch {
    // non-fatal
  }
}

export async function showGameCenterLeaderboards(): Promise<boolean> {
  if (!isGameCenterSupported()) return false;
  try {
    await GameCenter.showLeaderboards();
    return true;
  } catch {
    return false;
  }
}

export async function showGameCenterAchievements(): Promise<boolean> {
  if (!isGameCenterSupported()) return false;
  try {
    await GameCenter.showAchievements();
    return true;
  } catch {
    return false;
  }
}
