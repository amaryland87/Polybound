import { describe, expect, it } from 'vitest';
import { addFriendScores, dailyShareText, dailyStatus, myWeek, parseShared, weekLine, weekStart, weeklyBoard } from '../utils/weekly';
import { challengeNumber } from '../utils/daily';
import { Progress } from '../utils/storage';

const progress = (tries: Progress['dailyTries']): Progress => ({
  ladder: 0, wins: 0, games: 0, enclosures: 0, coreSquares: 0, bestScore: 0, dailyWins: [], dailyTries: tries, seen: [], puzzles: [], achieved: [], stars: {},
});

describe('weekly', () => {
  // 2026-12-03 is a Thursday
  it('starts weeks on Monday', () => {
    expect(weekStart('2026-12-03')).toBe('2026-11-30');
    expect(weekStart('2026-11-30')).toBe('2026-11-30');
    expect(weekStart('2026-12-06')).toBe('2026-11-30');
  });

  it('writes and reads back the week line', () => {
    const p = progress({
      '2026-11-30': { tries: 1, best: 30, won: true },
      '2026-12-02': { tries: 2, best: 22, won: false },
      '2026-12-03': { tries: 1, best: 41, won: true },
    });
    const days = myWeek(p, '2026-12-03');
    const line = weekLine(days);
    expect(line).toBe('This week: ✅30 ⬜ ❌22 ✅41 = 93');
    const n = challengeNumber('2026-12-03');
    const shared = `Polybound Daily #${n} 🔥1\nBeat Pip 41–30\n🟥🟨\n${line}\nhttps://example.com`;
    expect(parseShared(shared)).toEqual({ [n - 3]: 30, [n - 1]: 22, [n]: 41 });
    expect(parseShared('hello')).toBeNull();
  });

  it('ranks you and your friends by weekly total', () => {
    const n = challengeNumber('2026-12-03');
    const p = progress({ '2026-12-03': { tries: 1, best: 40, won: true } });
    let friends = addFriendScores([], 'Sam', { [n]: 35, [n - 1]: 20 });
    friends = addFriendScores(friends, 'sam ', { [n]: 38 });
    expect(friends).toHaveLength(1);
    const board = weeklyBoard(p, friends, '2026-12-03');
    expect(board.map(r => [r.name, r.total])).toEqual([['Sam', 58], ['You', 40]]);
  });
});

describe('achievements', () => {
  it('reports progress toward each goal', async () => {
    const { ACHIEVEMENTS, achievedIds } = await import('../utils/achievements');
    const p = progress({});
    expect(achievedIds(p)).toEqual([]);
    const boxer = ACHIEVEMENTS.find(a => a.id === 'enclose-10')!;
    expect(boxer.value({ ...p, enclosures: 6 })).toBe(6);
    expect(achievedIds({ ...p, wins: 1, enclosures: 12 })).toEqual(['first-win', 'enclose-10']);
  });

  it('gives three tries a day, and a win ends the day', () => {
    expect(dailyStatus(undefined)).toMatchObject({ used: 0, left: 3, done: false });
    expect(dailyStatus({ tries: 2, best: 20, won: false })).toMatchObject({ left: 1, done: false });
    expect(dailyStatus({ tries: 3, best: 20, won: false })).toMatchObject({ left: 0, done: true });
    expect(dailyStatus({ tries: 1, best: 40, won: true })).toMatchObject({ left: 0, done: true, won: true });
  });

  it('shares every try and reads the best one back', () => {
    const n = challengeNumber('2026-12-03');
    const p = progress({
      '2026-12-01': { tries: 1, best: 30, won: true },
      '2026-12-03': { tries: 2, best: 41, won: true, results: ['L28-33', 'W41-30'], moves: '🟥🟨💥' },
    });
    p.dailyWins = ['2026-12-01', '2026-12-03'];
    const text = dailyShareText(p, '2026-12-03', 'vs Pip', 'https://example.com');
    expect(text).toBe(
      `Polybound Daily #${n} 2/3 🔥1\nvs Pip ❌28–33 ✅41–30\n🟥🟨💥\nThis week: ⬜ ✅30 ⬜ ✅41 = 71\nhttps://example.com`,
    );
    expect(parseShared(text)).toEqual({ [n - 2]: 30, [n]: 41 });
    const out = progress({ '2026-12-03': { tries: 3, best: 25, won: false, results: ['L20-30', 'L25-31', 'D22-22'] } });
    expect(dailyShareText(out, '2026-12-03', 'vs Pip', 'u').split('\n').slice(0, 2))
      .toEqual([`Polybound Daily #${n} X/3 🔥0`, 'vs Pip ❌20–30 ❌25–31 🤝22–22']);
  });

  it('shares a Daily Puzzle as one mark per try', () => {
    const n = challengeNumber('2026-12-03');
    const p = progress({ '2026-12-03': { tries: 2, best: 12, won: true, results: ['L', 'W'] } });
    p.dailyWins = ['2026-12-03'];
    expect(dailyShareText(p, '2026-12-03', 'Puzzle: Corner trap', 'u').split('\n').slice(0, 2))
      .toEqual([`Polybound Daily #${n} 2/3 🔥1`, 'Puzzle: Corner trap ❌✅']);
  });
});
