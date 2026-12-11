// The daily challenge week (Monday to Sunday): your results, the line added to shared results, and a
// friends board built from results your friends share with you. There's no server, so a friend's
// week arrives by pasting the text they shared.
import { DailyDay, Progress } from './storage';
import { challengeNumber, currentStreak, dateKey, shiftKey } from './daily';
import { kvGet, kvSet } from './kv';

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

// ---- Tries and sharing ----

// Three tries a day to win the daily, Mini or Puzzle. Winning ends the day too, so a score can't be ground up.
export const DAILY_TRIES = 3;

export interface DailyStatus {
  used: number;  // tries started
  left: number;  // tries still to start
  won: boolean;
  done: boolean; // won, or every try used
  results: string[];
}

export function dailyStatus(day: DailyDay | undefined): DailyStatus {
  const used = day?.tries ?? 0;
  const won = !!day?.won;
  const left = won ? 0 : Math.max(0, DAILY_TRIES - used);
  return { used, left, won, done: won || left === 0, results: day?.results ?? [] };
}

const RESULT_MARK: Record<string, string> = { W: '✅', L: '❌', D: '🤝' };

// The text a finished day is shared as, Wordle style:
//   Polybound Daily #11 2/3 🔥3
//   vs Pip ❌28–33 ✅41–30          (a Daily Puzzle: "Puzzle: Corner trap ❌✅")
//   🟥🟨🟥💥🟨🟥
//   This week: ✅30 ⬜ ❌22 ✅41 = 93
//   https://…
// `label` is "vs Pip" for a Daily Mini or "Puzzle: Corner trap" for a Daily Puzzle
export function dailyShareText(progress: Progress, key: string, label: string, url: string): string {
  const day = progress.dailyTries[key];
  const s = dailyStatus(day);
  const tally = s.won ? `${s.used}/${DAILY_TRIES}` : `X/${DAILY_TRIES}`;
  const streak = currentStreak(progress.dailyWins, key);
  const games = s.results
    .map(r => /^([WLD])(?:(\d+)-(\d+))?$/.exec(r))
    .filter((m): m is RegExpExecArray => !!m)
    .map(m => `${RESULT_MARK[m[1]]}${m[2] ? `${m[2]}–${m[3]}` : ''}`);
  const sep = games.some(g => /\d/.test(g)) ? ' ' : '';
  const lines = [
    `Polybound Daily #${challengeNumber(key)} ${tally} 🔥${streak}`,
    `${label}${games.length ? ` ${games.join(sep)}` : ''}`,
    ...(day?.moves ? [day.moves] : []),
    weekLine(myWeek(progress, key)),
    url,
  ];
  return lines.join('\n');
}

// ---- Friends ----

export interface Friend {
  name: string;
  scores: Record<number, number>; // challenge number -> best score
}

const KEY = 'polybound-friends-v1';

export function loadFriends(): Friend[] {
  try {
    const saved = JSON.parse(kvGet(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter(f => f && typeof f.name === 'string' && f.scores) : [];
  } catch {
    return [];
  }
}

export function saveFriends(friends: Friend[]) {
  kvSet(KEY, JSON.stringify(friends));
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
  // Newer shares list every try ("vs Pip ❌28–33 ✅41–30"): the day counts the best of them
  const tries = /^vs .*$/m.exec(text);
  if (tries) {
    const mine = [...tries[0].matchAll(/(\d+)\s*[–-]\s*\d+/g)].map(m => Number(m[1]));
    if (mine.length) scores[number] = Math.max(scores[number] ?? 0, ...mine);
  }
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
