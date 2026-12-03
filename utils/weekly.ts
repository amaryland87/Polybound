// The daily challenge week (Monday to Sunday): your results, the line added to shared results, and a
// friends board built from results your friends share with you. There's no server, so a friend's
// week arrives by pasting the text they shared.
import { Progress } from './storage';
import { challengeNumber, dateKey, shiftKey } from './daily';

export interface DayResult {
  key: string;
  number: number;      // challenge number
  score: number | null; // best score that day, null if not played
  won: boolean;
  future: boolean;
}

// Monday of the week holding `key`
export function weekStart(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const weekday = (new Date(y, m - 1, d).getDay() + 6) % 7; // Monday = 0
  return shiftKey(key, -weekday);
}

export function myWeek(progress: Progress, today: string = dateKey()): DayResult[] {
  const start = weekStart(today);
  return Array.from({ length: 7 }, (_, i) => {
    const key = shiftKey(start, i);
    const t = progress.dailyTries[key];
    return { key, number: challengeNumber(key), score: t ? t.best : null, won: !!t?.won, future: key > today };
  });
}

export const weekTotal = (days: { score: number | null }[]) => days.reduce((a, d) => a + (d.score ?? 0), 0);

// "This week: ✅34 ❌20 ⬜ ✅41 = 95", Monday up to today
export function weekLine(days: DayResult[]): string {
  const played = days.filter(d => !d.future);
  const marks = played.map(d => (d.score === null ? '⬜' : `${d.won ? '✅' : '❌'}${d.score}`));
  return `This week: ${marks.join(' ')} = ${weekTotal(played)}`;
}

// ---- Friends ----

export interface Friend {
  name: string;
  scores: Record<number, number>; // challenge number -> best score
}

const KEY = 'polybound-friends-v1';

export function loadFriends(): Friend[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter(f => f && typeof f.name === 'string' && f.scores) : [];
  } catch {
    return [];
  }
}

export function saveFriends(friends: Friend[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(friends));
  } catch {
    // storage full or unavailable
  }
}

// Reads the scores out of a shared daily result. Returns null if the text isn't one.
export function parseShared(text: string): Record<number, number> | null {
  const head = /Polybound Daily #(\d+)/.exec(text);
  if (!head) return null;
  const number = Number(head[1]);
  const scores: Record<number, number> = {};
  const week = /This week:\s*([^=\n]*)=/.exec(text);
  if (week) {
    // Days run Monday to the shared day, so the last mark is day `number`
    const marks = week[1].trim().split(/\s+/).filter(Boolean);
    marks.forEach((m, i) => {
      const score = /(\d+)/.exec(m);
      if (score) scores[number - (marks.length - 1 - i)] = Number(score[1]);
    });
  }
  const result = /(?:Beat|Lost to|Drew with) .*?(\d+)\s*[–-]\s*\d+/.exec(text);
  if (result) scores[number] = Number(result[1]);
  return Object.keys(scores).length ? scores : null;
}

// Adds a friend's shared scores, keeping the best for each day
export function addFriendScores(friends: Friend[], name: string, scores: Record<number, number>): Friend[] {
  const clean = name.trim().slice(0, 20);
  const existing = friends.find(f => f.name.toLowerCase() === clean.toLowerCase());
  if (!existing) return [...friends, { name: clean, scores: { ...scores } }];
  return friends.map(f => {
    if (f !== existing) return f;
    const merged = { ...f.scores };
    for (const [n, s] of Object.entries(scores)) merged[Number(n)] = Math.max(merged[Number(n)] ?? 0, s);
    return { ...f, scores: merged };
  });
}

export interface BoardRow {
  name: string;
  you: boolean;
  days: (number | null)[]; // Monday to Sunday
  total: number;
}

// You and your friends this week, highest total first
export function weeklyBoard(progress: Progress, friends: Friend[], today: string = dateKey()): BoardRow[] {
  const mine = myWeek(progress, today);
  const numbers = mine.map(d => d.number);
  const rows: BoardRow[] = [
    { name: 'You', you: true, days: mine.map(d => d.score), total: weekTotal(mine) },
    ...friends.map(f => {
      const days = numbers.map(n => f.scores[n] ?? null);
      return { name: f.name, you: false, days, total: days.reduce<number>((a, s) => a + (s ?? 0), 0) };
    }),
  ];
  return rows.sort((a, b) => b.total - a.total || Number(b.you) - Number(a.you));
}
