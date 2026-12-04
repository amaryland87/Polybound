// Lives system for Saga levels: start with 5 lives, regenerate 1 every 15 minutes up to 5 (Full).
// Beating your rival keeps your life; losing or resigning costs 1 life.
// Ready for future in-app purchases (refillLives / addLives) and active recovery (grantLife).

export const MAX_LIVES = 5;
export const LIFE_REGEN_MS = 15 * 60 * 1000; // 15 minutes

const KEY = 'polybound-lives-v1';

interface StoredLives {
  count: number;
  nextAt: number | null; // epoch ms when the next life regenerates (null when full)
}

export interface LivesSnapshot {
  count: number;
  max: number;
  full: boolean;
  nextAt: number | null;
  msToNext: number;
}

export type LivesState = LivesSnapshot;

function read(): StoredLives {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredLives>;
      if (typeof parsed.count === 'number') {
        const count = Math.max(0, Math.min(MAX_LIVES, Math.floor(parsed.count)));
        const nextAt = count >= MAX_LIVES ? null : typeof parsed.nextAt === 'number' ? parsed.nextAt : null;
        return { count, nextAt };
      }
    }
  } catch {
    // storage unavailable
  }
  return { count: MAX_LIVES, nextAt: null };
}

function write(data: StoredLives) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // storage unavailable
  }
}

function toSnapshot(data: StoredLives, now: number): LivesSnapshot {
  const full = data.count >= MAX_LIVES;
  return {
    count: data.count,
    max: MAX_LIVES,
    full,
    nextAt: full ? null : data.nextAt,
    msToNext: full || data.nextAt === null ? 0 : Math.max(0, data.nextAt - now),
  };
}

// Reconciles any elapsed 15-minute regeneration intervals and returns the current state
export function livesState(now: number = Date.now()): LivesSnapshot {
  const data = read();
  if (data.count < MAX_LIVES) {
    if (data.nextAt === null) {
      const fixed: StoredLives = { count: data.count, nextAt: now + LIFE_REGEN_MS };
      write(fixed);
      return toSnapshot(fixed, now);
    }
    if (now >= data.nextAt) {
      const gained = 1 + Math.floor((now - data.nextAt) / LIFE_REGEN_MS);
      const count = Math.min(MAX_LIVES, data.count + gained);
      const nextAt = count >= MAX_LIVES ? null : data.nextAt + gained * LIFE_REGEN_MS;
      const updated: StoredLives = { count, nextAt };
      write(updated);
      return toSnapshot(updated, now);
    }
  }
  return toSnapshot(data, now);
}

// Spend 1 life (e.g. on Saga level defeat or missed goal); starts the 15-minute regen clock if not running
export function spendLife(now: number = Date.now()): LivesSnapshot {
  const cur = livesState(now);
  const count = Math.max(0, cur.count - 1);
  const nextAt = count >= MAX_LIVES ? null : (cur.nextAt ?? now + LIFE_REGEN_MS);
  const updated: StoredLives = { count, nextAt };
  write(updated);
  return toSnapshot(updated, now);
}

// Add lives (e.g. from a future purchase or reward), capped at MAX_LIVES
export function addLives(amount: number, now: number = Date.now()): LivesSnapshot {
  const cur = livesState(now);
  const count = Math.min(MAX_LIVES, cur.count + Math.max(0, Math.floor(amount)));
  const nextAt = count >= MAX_LIVES ? null : cur.nextAt;
  const updated: StoredLives = { count, nextAt };
  write(updated);
  return toSnapshot(updated, now);
}

// Grant 1+ free lives (e.g. from winning the Daily Challenge or spinning the Wheel), capped at MAX_LIVES
export function grantLife(amount: number = 1, now: number = Date.now()): LivesState {
  return addLives(amount, now);
}

export function refillLives(now: number = Date.now()): LivesSnapshot {
  const updated: StoredLives = { count: MAX_LIVES, nextAt: null };
  write(updated);
  return toSnapshot(updated, now);
}

// Format milliseconds remaining as MM:SS
export function formatLifeTimer(ms: number): string {
  const totalSecs = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
