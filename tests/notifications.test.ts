// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockState = vi.hoisted(() => ({
  isNative: true,
  display: 'prompt' as 'prompt' | 'granted' | 'denied',
  requestResult: 'granted' as 'prompt' | 'granted' | 'denied',
  checkPermissions: vi.fn(),
  requestPermissions: vi.fn(),
  schedule: vi.fn(),
  cancel: vi.fn(),
}));

vi.mock('../utils/native', () => ({
  get isNative() {
    return mockState.isNative;
  },
}));

vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    checkPermissions: (...args: unknown[]) => mockState.checkPermissions(...args),
    requestPermissions: (...args: unknown[]) => mockState.requestPermissions(...args),
    schedule: (...args: unknown[]) => mockState.schedule(...args),
    cancel: (...args: unknown[]) => mockState.cancel(...args),
  },
}));

import {
  COMEBACK_DAYS,
  COMEBACK_HOUR,
  COMEBACK_NOTIFICATION_ID,
  DAILY_HOUR,
  DAILY_NOTIFICATION_ID,
  buildNotificationSchedule,
  isNotificationsSupported,
  maybePromptNotifications,
  notificationsEnabled,
  refreshNotifications,
  setNotificationsEnabled,
  syncNotificationState,
} from '../utils/notifications';

beforeEach(() => {
  localStorage.clear();
  mockState.isNative = true;
  mockState.display = 'prompt';
  mockState.requestResult = 'granted';
  mockState.checkPermissions.mockReset().mockImplementation(async () => ({ display: mockState.display }));
  mockState.requestPermissions.mockReset().mockImplementation(async () => {
    mockState.display = mockState.requestResult;
    return { display: mockState.requestResult };
  });
  mockState.schedule.mockReset().mockResolvedValue({ notifications: [] });
  mockState.cancel.mockReset().mockResolvedValue(undefined);
});

describe('buildNotificationSchedule', () => {
  it('schedules daily spin for tomorrow at 11:00 and comeback for 3 days later at 18:00', () => {
    const now = new Date(2026, 11, 30, 14, 30, 0); // Dec 30, 2026 2:30 PM
    const list = buildNotificationSchedule({}, now);
    expect(list).toHaveLength(2);

    const [daily, comeback] = list;
    expect(daily.id).toBe(DAILY_NOTIFICATION_ID);
    expect(daily.kind).toBe('daily');
    expect(daily.at.getFullYear()).toBe(2026);
    expect(daily.at.getMonth()).toBe(11);
    expect(daily.at.getDate()).toBe(31);
    expect(daily.at.getHours()).toBe(DAILY_HOUR);
    expect(daily.at.getMinutes()).toBe(0);

    expect(comeback.id).toBe(COMEBACK_NOTIFICATION_ID);
    expect(comeback.kind).toBe('comeback');
    // Rolls cleanly across the year boundary into Jan 2, 2027
    expect(comeback.at.getFullYear()).toBe(2027);
    expect(comeback.at.getMonth()).toBe(0);
    expect(comeback.at.getDate()).toBe(30 + COMEBACK_DAYS - 31);
    expect(comeback.at.getHours()).toBe(COMEBACK_HOUR);
    expect(comeback.at.getMinutes()).toBe(0);
  });

  it('tailors copy to active daily streak and current Saga level', () => {
    const now = new Date(2026, 5, 10, 9, 0, 0);
    const [daily, comeback] = buildNotificationSchedule({ dailyStreak: 5, ladderLevel: 11 }, now);
    expect(daily.body).toContain('5-day streak');
    expect(comeback.body).toContain('Level 12');
  });

  it('uses generic copy for new players with no streak or level progress', () => {
    const now = new Date(2026, 5, 10, 9, 0, 0);
    const [daily, comeback] = buildNotificationSchedule({ dailyStreak: 1, ladderLevel: 0 }, now);
    expect(daily.body).toContain('Booster Wheel');
    expect(daily.body).not.toContain('streak');
    expect(comeback.body).not.toContain('Level');
  });
});

describe('notification permission & lifecycle', () => {
  it('prompts once at a natural moment, enables and schedules when granted', async () => {
    const status = await maybePromptNotifications({ ladderLevel: 3, dailyStreak: 2 });
    expect(status).toEqual({ enabled: true, denied: false });
    expect(notificationsEnabled()).toBe(true);
    expect(mockState.requestPermissions).toHaveBeenCalledTimes(1);
    expect(mockState.cancel).toHaveBeenCalledTimes(1);
    expect(mockState.schedule).toHaveBeenCalledTimes(1);

    // Subsequent call does not re-prompt; just syncs/refreshes
    await maybePromptNotifications({ ladderLevel: 4 });
    expect(mockState.requestPermissions).toHaveBeenCalledTimes(1);
    expect(mockState.schedule).toHaveBeenCalledTimes(2);
  });

  it('never re-prompts if the player declined the first prompt', async () => {
    mockState.requestResult = 'denied';
    const first = await maybePromptNotifications();
    expect(first).toEqual({ enabled: false, denied: true });
    expect(notificationsEnabled()).toBe(false);
    expect(mockState.schedule).not.toHaveBeenCalled();

    const second = await maybePromptNotifications();
    expect(second).toEqual({ enabled: false, denied: true });
    expect(mockState.requestPermissions).toHaveBeenCalledTimes(1);
  });

  it('cancels managed reminders when turned off in Settings and reschedules when turned back on', async () => {
    await maybePromptNotifications();
    mockState.cancel.mockClear();
    mockState.schedule.mockClear();

    const off = await setNotificationsEnabled(false);
    expect(off).toEqual({ enabled: false, denied: false });
    expect(notificationsEnabled()).toBe(false);
    expect(mockState.cancel).toHaveBeenCalledWith({
      notifications: [{ id: DAILY_NOTIFICATION_ID }, { id: COMEBACK_NOTIFICATION_ID }],
    });
    expect(mockState.schedule).not.toHaveBeenCalled();

    const on = await setNotificationsEnabled(true, { ladderLevel: 2 });
    expect(on).toEqual({ enabled: true, denied: false });
    expect(notificationsEnabled()).toBe(true);
    expect(mockState.schedule).toHaveBeenCalledTimes(1);
  });

  it('reflects iOS system denial during syncNotificationState', async () => {
    await maybePromptNotifications();
    mockState.display = 'denied';
    mockState.schedule.mockClear();
    mockState.cancel.mockClear();

    const status = await syncNotificationState();
    expect(status).toEqual({ enabled: false, denied: true });
    expect(mockState.cancel).toHaveBeenCalledTimes(1);
    expect(mockState.schedule).not.toHaveBeenCalled();
  });

  it('reschedules on refreshNotifications only when enabled and granted', async () => {
    await refreshNotifications();
    expect(mockState.schedule).not.toHaveBeenCalled();

    await maybePromptNotifications();
    mockState.schedule.mockClear();
    await refreshNotifications({ ladderLevel: 5 });
    expect(mockState.schedule).toHaveBeenCalledTimes(1);
  });

  it('no-ops cleanly on the web build', async () => {
    mockState.isNative = false;
    expect(isNotificationsSupported()).toBe(false);
    expect(await maybePromptNotifications()).toEqual({ enabled: false, denied: false });
    expect(await setNotificationsEnabled(true)).toEqual({ enabled: false, denied: false });
    await refreshNotifications();
    expect(mockState.checkPermissions).not.toHaveBeenCalled();
    expect(mockState.schedule).not.toHaveBeenCalled();
  });
});
