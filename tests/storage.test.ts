// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, completeTutorialLevel, loadGame, loadPrefs, loadProgress, loadStats, recordResult, saveGame, savePrefs, saveOnlineGame, loadOnlineGame, clearOnlineGame } from '../utils/storage';
import { applyMove, createInitialState } from '../utils/gameLogic';
import { piece } from './helpers';

beforeEach(() => localStorage.clear());

describe('storage', () => {
  it('round-trips a game in progress', () => {
    const state = applyMove(createInitialState(360), piece('5-1'), { x: 0, y: 13 });
    saveGame({ mode: 'Hard', state, undo: [createInitialState(360)] });
    const saved = loadGame()!;
    expect(saved.mode).toBe('Hard');
    expect(saved.state).toEqual(state);
    expect(saved.undo).toHaveLength(1);
  });

  it('does not offer finished or corrupt games', () => {
    const over = { ...createInitialState(null), gameOver: true };
    saveGame({ mode: 'Easy', state: over, undo: [] });
    expect(loadGame()).toBeNull();
    localStorage.setItem('polybound-game-v1', '{not json');
    expect(loadGame()).toBeNull();
    saveGame(null);
    expect(localStorage.getItem('polybound-game-v1')).toBeNull();
  });

  it('caps the saved undo history', () => {
    const undo = Array.from({ length: 50 }, () => createInitialState(null));
    saveGame({ mode: 'Easy', state: applyMove(createInitialState(null), piece('1-1'), { x: 0, y: 13 }), undo });
    expect(loadGame()!.undo).toHaveLength(30);
  });

  it('keeps a record per mode', () => {
    expect(loadStats().Hard).toEqual({ wins: 0, losses: 0, draws: 0 });
    recordResult('Hard', 'wins');
    recordResult('Hard', 'wins');
    recordResult('Online', 'draws');
    const stats = loadStats();
    expect(stats.Hard.wins).toBe(2);
    expect(stats.Online.draws).toBe(1);
    expect(stats.Easy.wins).toBe(0);
  });

  it('merges saved preferences over the defaults', () => {
    expect(loadPrefs()).toEqual(DEFAULT_PREFS);
    savePrefs({ ...DEFAULT_PREFS, mode: 'PvP', timeLimit: null });
    expect(loadPrefs()).toMatchObject({ mode: 'PvP', timeLimit: null, showHints: true });
    localStorage.setItem('polybound-prefs-v1', JSON.stringify({ firstMove: 'them', nextAlternate: 2, mode: 'Hard' }));
    expect(loadPrefs()).toEqual({ ...DEFAULT_PREFS, mode: 'Hard' });
  });

  it('marks Level 1 cleared with 3 stars upon finishing the tutorial lessons', () => {
    const first = completeTutorialLevel();
    expect(first.ladderUp).toBe(true);
    expect(first.progress.ladder).toBe(1);
    expect(first.progress.stars[0]).toBe(3);
    expect(loadProgress().ladder).toBe(1);
    // Replaying the tutorial later does not re-advance the ladder
    const replay = completeTutorialLevel();
    expect(replay.ladderUp).toBe(false);
    expect(replay.progress.ladder).toBe(1);
  });

  it('writes schemaVersion 1 and compacts undo snapshots in localStorage', () => {
    const s0 = createInitialState(360);
    const s1 = applyMove(s0, piece('5-1'), { x: 0, y: 13 });
    const s2 = applyMove(s1, piece('5-1'), { x: 0, y: 0 });
    const undo = Array.from({ length: 30 }, (_, i) => (i % 2 === 0 ? s0 : s1));

    expect(saveGame({ mode: 'Hard', state: s2, undo })).toBe(true);
    const raw = localStorage.getItem('polybound-game-v1')!;
    const parsed = JSON.parse(raw);
    expect(parsed.schemaVersion).toBe(1);
    // Compact undo entries keep 30 snapshots well under 30 KB (vs ~300 KB uncompacted)
    expect(raw.length).toBeLessThan(30_000);

    const loaded = loadGame()!;
    expect(loaded.schemaVersion).toBe(1);
    expect(loaded.undo).toHaveLength(30);
    expect(loaded.undo[0].placedHistory).toHaveLength(0);
    expect(loaded.undo[1].placedHistory).toHaveLength(1);
    expect(loaded.undo[0].timers).toEqual({ 1: 360, 2: 360 });
  });

  it('rejects corrupted or outdated saved game schemas safely', () => {
    const validState = applyMove(createInitialState(360), piece('1-1'), { x: 0, y: 13 });
    const setRaw = (obj: unknown) => localStorage.setItem('polybound-game-v1', JSON.stringify(obj));

    // Outdated / future schemaVersion
    setRaw({ schemaVersion: 99, mode: 'Hard', state: validState, undo: [] });
    expect(loadGame()).toBeNull();

    setRaw({ schemaVersion: 0, mode: 'Hard', state: validState, undo: [] });
    expect(loadGame()).toBeNull();

    // Invalid mode
    setRaw({ schemaVersion: 1, mode: 'Online', state: validState, undo: [] });
    expect(loadGame()).toBeNull();

    // Corrupted board (non-square / invalid cell)
    setRaw({ schemaVersion: 1, mode: 'Hard', state: { ...validState, board: [[1, 2]] }, undo: [] });
    expect(loadGame()).toBeNull();

    setRaw({
      schemaVersion: 1,
      mode: 'Hard',
      state: { ...validState, board: validState.board.map((r, y) => (y === 0 ? r.map(() => 99) : r)) },
      undo: [],
    });
    expect(loadGame()).toBeNull();

    // Missing / invalid timers or pieces or surrounded
    setRaw({ schemaVersion: 1, mode: 'Hard', state: { ...validState, timers: null }, undo: [] });
    expect(loadGame()).toBeNull();

    setRaw({ schemaVersion: 1, mode: 'Hard', state: { ...validState, player1Pieces: 'bad' }, undo: [] });
    expect(loadGame()).toBeNull();

    setRaw({ schemaVersion: 1, mode: 'Hard', state: { ...validState, surrounded: [123] }, undo: [] });
    expect(loadGame()).toBeNull();

    // Saves from before sealed pieces existed load with an empty list; a bad list is rejected
    const { sealed: _sealed, ...oldState } = validState;
    setRaw({ schemaVersion: 1, mode: 'Hard', state: oldState, undo: [] });
    expect(loadGame()?.state.sealed).toEqual([]);

    setRaw({ schemaVersion: 1, mode: 'Hard', state: { ...validState, sealed: [123] }, undo: [] });
    expect(loadGame()).toBeNull();

    // Corrupted undo entry
    setRaw({ schemaVersion: 1, mode: 'Hard', state: validState, undo: [{ broken: true }] });
    expect(loadGame()).toBeNull();
  });
});

describe('online game save', () => {
  const link = { anything: 1 };

  it('round-trips and only clears for the window that owns it', () => {
    const state = applyMove(createInitialState(360), piece('5-1'), { x: 0, y: 13 });
    saveOnlineGame({ tab: 'a', state, link });
    expect(loadOnlineGame()).toEqual({ tab: 'a', state, link });
    clearOnlineGame('b');
    expect(loadOnlineGame()).not.toBeNull();
    clearOnlineGame('a');
    expect(loadOnlineGame()).toBeNull();
  });

  it('ignores finished or broken saves', () => {
    saveOnlineGame({ tab: 'a', state: { ...createInitialState(null), gameOver: true }, link });
    expect(loadOnlineGame()).toBeNull();
    localStorage.setItem('polybound-online-v1', '{nope');
    expect(loadOnlineGame()).toBeNull();
  });
});
