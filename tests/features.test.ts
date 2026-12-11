// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { ROCK, WATER, ICE } from '../types';
import {
  applyMove, createInitialState, enclosureThreats, explainInvalid, finishGame, hasPlaced, isValidMove, moveGain,
  checkSurroundings, canPlayerMove, isInCore,
} from '../utils/gameLogic';
import { getAIMove } from '../utils/aiLogic';
import { LADDER } from '../utils/ladder';
import { dailyChallenge, dailyFirstPlayer, currentStreak, bestStreak, shiftKey, challengeNumber, DAILY_SIZE } from '../utils/daily';
import { ACHIEVEMENTS, achievementReward } from '../utils/achievements';
import { BOOSTER_IDS } from '../utils/boosters';
import { replay, turningPoint, findMisses, startingBoard } from '../utils/review';
import { loadProgress, markDailyHint, recordGame, startDailyTry } from '../utils/storage';
import { THEMES, SKINS, isUnlocked } from '../utils/cosmetics';
import { piece, stateWith } from './helpers';

const mono = [{ x: 0, y: 0 }];

describe('explainInvalid', () => {
  it('returns null for legal moves', () => {
    const { board } = stateWith([{ player: 1, cells: [[5, 13]] }]);
    expect(explainInvalid(mono, { x: 6, y: 12 }, 1, board, false)).toBeNull();
  });

  it('points at the shared edge, and flags the case next to the Core', () => {
    // Own square inside the Core at (5,5); a square just outside at (4,5) shares its edge
    const { board } = stateWith([{ player: 1, cells: [[5, 5]] }]);
    const r = explainInvalid(mono, { x: 4, y: 5 }, 1, board, false);
    expect(r).toEqual({ kind: 'ownEdge', edges: [[{ x: 4, y: 5 }, { x: 5, y: 5 }]], nearCore: true });
    const far = stateWith([{ player: 1, cells: [[1, 13]] }]).board;
    expect(explainInvalid(mono, { x: 2, y: 13 }, 1, far, false)).toMatchObject({ kind: 'ownEdge', nearCore: false });
  });

  it('names rocks, taken squares, missing corners and the home row', () => {
    const s = createInitialState(null, 1, [{ x: 3, y: 13 }]);
    expect(explainInvalid(mono, { x: 3, y: 13 }, 1, s.board, true)).toMatchObject({ kind: 'occupied', rock: true });
    expect(explainInvalid(mono, { x: 3, y: 6 }, 1, s.board, true)).toEqual({ kind: 'homeRow' });
    const { board } = stateWith([{ player: 1, cells: [[5, 13]] }]);
    expect(explainInvalid(mono, { x: 9, y: 9 }, 1, board, false)).toEqual({ kind: 'noCorner' });
    expect(explainInvalid([{ x: 0, y: 0 }, { x: 1, y: 0 }], { x: 13, y: 0 }, 1, board, false)).toEqual({ kind: 'offboard' });
  });
});

describe('rocks and obstacles', () => {
  it('rocks block both solid squares and bridges, and close enclosures', () => {
    const s = createInitialState(null, 1, [{ x: 1, y: 13 }, { x: 0, y: 12 }]);
    expect(isValidMove(mono, { x: 1, y: 13 }, 1, s.board, true)).toBe(false);
    // Solid rocks block bridges too (unlike water)
    expect(isValidMove(piece('B-1').shape, { x: 0, y: 13 }, 1, s.board, true)).toBe(false);
    const after = applyMove(s, piece('1-1'), { x: 0, y: 13 });
    expect(after.board[12][0]).toBe(ROCK);
    // The single square in the corner is closed in by the board edge and two rocks: Crimson sealed it, so nobody scores
    expect(checkSurroundings(after.board, after.placedHistory)).toHaveLength(1);
    expect(after.sealed).toHaveLength(1);
    expect(after.breakdown[2].surround).toBe(0);
  });

  it('water blocks solid squares, lets bridges hop, ice shatters adjacently, and gems score +2', () => {
    const s = createInitialState(null, 1, [], {
      water: [{ x: 1, y: 13 }],
      ice: [{ x: 0, y: 12 }],
      gems: [{ x: 0, y: 13 }],
    });
    expect(s.board[13][1]).toBe(WATER);
    expect(s.board[12][0]).toBe(ICE);
    expect(isValidMove(mono, { x: 1, y: 13 }, 1, s.board, true)).toBe(false);
    // Bridges hop cleanly across water!
    expect(isValidMove(piece('B-1').shape, { x: 0, y: 13 }, 1, s.board, true)).toBe(true);
    // Placing on the gem at (0,13) scores +2 bonus AND shatters the adjacent cracked ice at (0,12)
    const after = applyMove(s, piece('1-1'), { x: 0, y: 13 });
    expect(after.board[12][0]).toBeNull();
    expect(after.breakdown[1].bonus).toBe(2);
    expect(after.scores[1]).toBe(3); // 1 placed + 2 gem bonus
  });
});

describe('board sizes', () => {
  it('centres the Core on any board', () => {
    expect([isInCore(5, 5), isInCore(8, 8), isInCore(4, 5), isInCore(9, 8)]).toEqual([true, true, false, false]);
    expect([isInCore(3, 3, 10), isInCore(6, 6, 10), isInCore(2, 3, 10), isInCore(7, 6, 10)]).toEqual([true, true, false, false]);
  });

  it('uses the small board for home rows, edges and Core points', () => {
    const s = createInitialState(null, 1, [], { size: 10, pieces: [piece('1-1'), piece('2-1')] });
    expect(isValidMove(mono, { x: 0, y: 9 }, 1, s.board, true)).toBe(true);
    expect(isValidMove(mono, { x: 0, y: 13 }, 1, s.board, true)).toBe(false);
    const core = stateWith([]);
    expect(core.board).toHaveLength(14);
    const a = applyMove(s, piece('1-1'), { x: 3, y: 9 });
    expect(a.breakdown[1].core).toBe(0);
  });
});

describe('moveGain', () => {
  it('splits a move into squares, Core and enclosures', () => {
    const s = stateWith([{ player: 1, cells: [[4, 9]] }]);
    const g = moveGain(s, piece('2-1'), { x: 5, y: 8 }); // both squares in the Core
    expect(g).toEqual({ total: 4, core: 2, bonus: 0, enclose: 0, gift: 0, sealed: 0, exposed: [] });
  });

  it('flags a piece the move leaves with one open side', () => {
    // Crimson puts a square in the corner beside a Cobalt square: one side is left open
    const s = stateWith([{ player: 2, cells: [[1, 0]] }]);
    const g = moveGain(s, piece('1-1'), { x: 0, y: 0 });
    expect(g.gift).toBe(0);
    expect(g.exposed).toEqual([expect.objectContaining({ gap: { x: 0, y: 1 }, cells: [{ x: 0, y: 0 }] })]);
  });

  it('counts sealing your own piece without giving the opponent points', () => {
    const s = stateWith([{ player: 2, cells: [[4, 5], [6, 5], [5, 4], [5, 6]] }]);
    const g = moveGain(s, piece('1-1'), { x: 5, y: 5 });
    expect(g).toMatchObject({ gift: 0, sealed: 1, exposed: [] });
  });
});

describe('enclosureThreats', () => {
  it('marks the last open side of a piece', () => {
    const s = stateWith([{ player: 2, cells: [[0, 0]] }, { player: 1, cells: [[1, 0]] }]);
    expect(enclosureThreats(s.board, s.placedHistory, [])).toEqual(
      expect.arrayContaining([{ gap: { x: 0, y: 1 }, owner: 2 }])
    );
  });
});

describe('ladder', () => {
  it.each(LADDER.map((r, i) => [r.name, i]))('%s plays legal moves, also around rocks', (_, i) => {
    const day = dailyChallenge('2026-12-03');
    let s = createInitialState(null, 2, day.rocks);
    for (let turn = 0; turn < 4 && !s.gameOver; turn++) {
      const p = s.currentPlayer;
      const mine = p === 1 ? s.player1Pieces : s.player2Pieces;
      const theirs = p === 1 ? s.player2Pieces : s.player1Pieces;
      const move = getAIMove(p, mine, theirs, s.board, s.placedHistory, LADDER[i as number].profile)!;
      expect(isValidMove(move.piece.shape, move.origin, p, s.board, !hasPlaced(s.placedHistory, p))).toBe(true);
      s = applyMove(s, move.piece, move.origin);
    }
  });
});

describe('daily challenge', () => {
  it('is the same for everyone on a date and differs between dates', () => {
    expect(dailyChallenge('2026-12-03')).toEqual(dailyChallenge('2026-12-03'));
    const keys = Array.from({ length: 10 }, (_, i) => shiftKey('2026-12-03', i));
    const boards = new Set(keys.map(k => JSON.stringify(dailyChallenge(k).rocks)));
    expect(boards.size).toBeGreaterThan(5);
  });

  it('mirrors rocks through the centre and keeps the home rows clear', () => {
    for (let i = 0; i < 60; i++) {
      const day = dailyChallenge(shiftKey('2026-12-01', i));
      const { rocks, size } = day;
      expect(size).toBe(DAILY_SIZE);
      expect(rocks.length).toBeGreaterThan(0);
      const set = new Set(rocks.map(r => `${r.x},${r.y}`));
      for (const r of rocks) {
        expect(set.has(`${size - 1 - r.x},${size - 1 - r.y}`)).toBe(true);
        expect(r.y).toBeGreaterThanOrEqual(2);
        expect(r.y).toBeLessThan(size - 2);
      }
      const s = createInitialState(null, 1, rocks, { size, pieces: day.pieces });
      expect(canPlayerMove(1, s.player1Pieces, s.board, s.placedHistory)).toBe(true);
    }
  });

  it('deals a nine-piece hand with a bridge, the same for everyone that day', () => {
    const day = dailyChallenge('2026-12-09');
    expect(day.pieces).toHaveLength(9);
    expect(new Set(day.pieces.map(p => p.id)).size).toBe(9);
    expect(day.pieces.some(p => p.shape.some(c => c.bridge))).toBe(true);
    expect(dailyChallenge('2026-12-09').pieces.map(p => p.id)).toEqual(day.pieces.map(p => p.id));
  });

  it('plays a whole mini game on the small board', () => {
    const day = dailyChallenge('2026-12-04');
    let s = createInitialState(null, 1, day.rocks, { size: day.size, pieces: day.pieces });
    expect(s.board).toHaveLength(10);
    for (let turn = 0; turn < 40 && !s.gameOver; turn++) {
      const p = s.currentPlayer;
      const move = getAIMove(p, p === 1 ? s.player1Pieces : s.player2Pieces, p === 1 ? s.player2Pieces : s.player1Pieces,
        s.board, s.placedHistory, 'Medium');
      if (!move) break;
      expect(move.origin.x + Math.max(...move.piece.shape.map(c => c.x))).toBeLessThan(10);
      s = applyMove(s, move.piece, move.origin);
    }
    expect(s.gameOver).toBe(true);
    expect(s.placedHistory.length).toBeLessThanOrEqual(18);
    // The Core sits in the middle of the small board: squares 3–6
    expect(replay(s).at(-1)!.scores).toEqual(s.scores);
  });

  it('numbers challenges from the first day', () => {
    expect(challengeNumber('2026-12-01')).toBe(1);
    expect(challengeNumber('2027-01-01')).toBe(32);
  });

  it('counts streaks of consecutive won days', () => {
    const wins = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05'];
    expect(currentStreak(wins, '2026-12-05')).toBe(1);
    expect(currentStreak(wins, '2026-12-04')).toBe(3); // today not played yet, yesterday counts
    expect(currentStreak(wins, '2026-12-07')).toBe(0);
    expect(bestStreak(wins)).toBe(3);
    expect(currentStreak(['2026-12-31', '2027-01-01'], '2027-01-01')).toBe(2);
  });
});

describe('review', () => {
  const played = () => {
    let s = createInitialState(null, 1);
    for (let i = 0; i < 8 && !s.gameOver; i++) {
      const p = s.currentPlayer;
      const move = getAIMove(p, p === 1 ? s.player1Pieces : s.player2Pieces, p === 1 ? s.player2Pieces : s.player1Pieces,
        s.board, s.placedHistory, 'Medium')!;
      s = applyMove(s, move.piece, move.origin);
    }
    return finishGame(s, 'resign', 2);
  };

  it('replays to the final score', () => {
    const s = played();
    const steps = replay(s);
    expect(steps).toHaveLength(s.placedHistory.length);
    expect(steps[steps.length - 1].scores).toEqual(s.scores);
    expect(turningPoint(steps, 'Draw')).toBeNull();
  });

  it('never rates a move above the best available', () => {
    const s = played();
    const misses = findMisses(startingBoard(s.board), s.placedHistory, 1);
    expect(misses).toHaveLength(s.placedHistory.filter(p => p.playerId === 1).length);
    for (const m of misses) expect(m.best).toBeGreaterThanOrEqual(m.actual);
  });
});

describe('progress', () => {
  beforeEach(() => localStorage.clear());

  it('climbs the ladder only from the current rung', () => {
    expect(recordGame({ won: true, score: 40, enclosures: 0, core: 3, ladder: 1 }).ladderUp).toBe(false);
    const first = recordGame({ won: true, score: 40, enclosures: 0, core: 3, ladder: 0 });
    expect(first.ladderUp).toBe(true);
    expect(first.progress.ladder).toBe(1);
  });

  it('records daily tries and the first win of a day', () => {
    recordGame({ won: false, score: 30, enclosures: 0, core: 0, daily: '2026-12-03' });
    const win = recordGame({ won: true, score: 50, enclosures: 1, core: 4, daily: '2026-12-03' });
    expect(win.dailyFirstWin).toBe(true);
    expect(win.progress.dailyTries['2026-12-03']).toEqual({ tries: 2, best: 50, won: true });
    expect(recordGame({ won: true, score: 55, enclosures: 0, core: 0, daily: '2026-12-03' }).dailyFirstWin).toBe(false);
    expect(loadProgress().dailyWins).toEqual(['2026-12-03']);
  });

  it('ties the daily hint to the try that used it', () => {
    startDailyTry('2026-12-05');
    expect(markDailyHint('2026-12-05').dailyTries['2026-12-05'].hintTry).toBe(1);
    const next = startDailyTry('2026-12-05').dailyTries['2026-12-05'];
    expect(next.hintTry).not.toBe(next.tries); // a new try gets its hint back
  });

  it('spends a daily try when the game starts, not when it ends', () => {
    startDailyTry('2026-12-04');
    startDailyTry('2026-12-04');
    const rec = recordGame({ won: false, score: 30, enclosures: 0, core: 0, daily: '2026-12-04', dailyResult: 'L30-35', moves: '🟥' });
    expect(rec.progress.dailyTries['2026-12-04']).toEqual({ tries: 2, best: 30, won: false, results: ['L30-35'], moves: '🟥' });
  });

  it('announces each unlock once', () => {
    const first = recordGame({ won: true, score: 66, enclosures: 0, core: 0 });
    expect(first.unlocked).toEqual(expect.arrayContaining(['glass', 'gem']));
    expect(recordGame({ won: true, score: 66, enclosures: 0, core: 0 }).unlocked).toEqual([]);
    const p = loadProgress();
    expect(isUnlocked(SKINS.find(s => s.item.id === 'glass')!, p)).toBe(true);
    expect(isUnlocked(THEMES.find(t => t.item.id === 'gold')!, p)).toBe(false);
  });
});

describe('dailyFirstPlayer', () => {
  it('is deterministic and gives the player the first move for fair daily comparison', () => {
    for (let i = 0; i < 14; i++) {
      const key = shiftKey('2026-12-01', i);
      const first = dailyFirstPlayer(key);
      expect(first).toBe(1);
      expect(dailyFirstPlayer(key)).toBe(first);
    }
  });
});

describe('achievement rewards', () => {
  it('assigns valid tangible hint or booster rewards to milestones', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThan(0);
    for (const a of ACHIEVEMENTS) {
      expect(a.reward).toBeDefined();
      const r = a.reward!;
      expect(['hint', 'booster']).toContain(r.kind);
      expect(r.amount).toBeGreaterThan(0);
      expect(r.label.length).toBeGreaterThan(0);
      if (r.kind === 'booster') {
        expect(BOOSTER_IDS).toContain(r.booster);
      }
      expect(achievementReward(a.id)).toEqual(r);
    }
    expect(achievementReward('nonexistent')).toBeUndefined();
  });
});
