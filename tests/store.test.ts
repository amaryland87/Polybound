// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { loadBoosters } from '../utils/boosters';
import { MAX_LIVES, livesState, spendLife } from '../utils/lives';
import { gcAchievementId, initGameCenter, isGameCenterSupported } from '../utils/gameCenter';
import {
  BOOSTER_PACKS, HINT_PACKS, LIFE_PACKS, UNLIMITED_PACKS, buyBoosterPack, buyHintPack, buyLifePack, buyUnlimitedPack,
  restorePurchases, setPurchaseProvider, setRestoreProvider,
} from '../utils/store';
import { hintBalance } from '../utils/hints';

beforeEach(() => {
  localStorage.clear();
  setPurchaseProvider(async () => 'purchased');
  setRestoreProvider(async () => 'restored');
});

describe('store IAPs', () => {
  it('grants hints, life refills, and booster packs when provider confirms purchase', async () => {
    const beforeHints = hintBalance().bought;
    expect(await buyHintPack(HINT_PACKS[0])).toBe('purchased');
    expect(hintBalance().bought).toBe(beforeHints + HINT_PACKS[0].hints);

    spendLife();
    spendLife();
    expect(livesState().count).toBe(MAX_LIVES - 2);
    expect(await buyLifePack(LIFE_PACKS[0])).toBe('purchased');
    expect(livesState().count).toBe(MAX_LIVES);
    expect(livesState().full).toBe(true);

    expect(await buyUnlimitedPack(UNLIMITED_PACKS[0])).toBe('purchased');
    expect(livesState().unlimited).toBe(true);
    expect(spendLife().count).toBe(MAX_LIVES);

    const before = loadBoosters();
    expect(await buyBoosterPack(BOOSTER_PACKS[0])).toBe('purchased');
    const after = loadBoosters();
    expect(after.undo).toBe(before.undo + 2);
    expect(after.hammer).toBe(before.hammer + 2);
    expect(after.pocket).toBe(before.pocket + 2);
    expect(after.bridge).toBe(before.bridge + 2);

    expect(await restorePurchases()).toBe('restored');
  });

  it('does not grant items when cancelled or unavailable', async () => {
    setPurchaseProvider(async () => 'cancelled');
    const before = loadBoosters();
    expect(await buyBoosterPack(BOOSTER_PACKS[0])).toBe('cancelled');
    expect(loadBoosters()).toEqual(before);

    setPurchaseProvider(null);
    expect(await buyLifePack(LIFE_PACKS[0])).toBe('unavailable');
  });
});

describe('gameCenter web fallback', () => {
  it('safely no-ops on web and formats achievement ids', async () => {
    expect(isGameCenterSupported()).toBe(false);
    expect(await initGameCenter()).toBeNull();
    expect(gcAchievementId('first-win')).toBe('polybound.achievement.first_win');
  });
});
