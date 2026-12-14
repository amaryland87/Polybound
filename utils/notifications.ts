// On-device local notifications for iOS via @capacitor/local-notifications.
// Keeps reminders intentionally light (at most two):
//   1. Daily reminder tomorrow at 11:00 AM for the Daily Booster Wheel & Daily Challenge.
//   2. Re-engagement nudge 3 days after the last session at 6:00 PM if the player hasn't returned.
// Both are rescheduled whenever the app opens or backgrounds, so players are never nagged on a day
// they already played, and the app goes quiet after the 3-day nudge if they step away.
import { LocalNotifications } from '@capacitor/local-notifications';
import { kvGet, kvSet } from './kv';
import { isNative } from './native';

export const DAILY_NOTIFICATION_ID = 101;
export const COMEBACK_NOTIFICATION_ID = 102;
const MANAGED_IDS = [DAILY_NOTIFICATION_ID, COMEBACK_NOTIFICATION_ID];

export const DAILY_HOUR = 11;    // 11:00 AM local time, next day
export const COMEBACK_DAYS = 3;  // 3 days after last session
export const COMEBACK_HOUR = 18; // 6:00 PM local time

const ENABLED_KEY = 'polybound-notifs-enabled-v1';
const ASKED_KEY = 'polybound-notifs-asked-v1';

export interface NotificationContext {
  ladderLevel?: number; // 0-based next level index (progress.ladder)
  dailyStreak?: number; // current daily challenge streak
}

export interface ScheduledReminder {
  id: number;
  kind: 'daily' | 'comeback';
  title: string;
  body: string;
  at: Date;
}

export interface NotificationStatus {
  enabled: boolean;
  denied: boolean;
}

export const isNotificationsSupported = (): boolean => isNative;

export function notificationsEnabled(): boolean {
  return kvGet(ENABLED_KEY) === '1';
}

function setEnabledFlag(on: boolean) {
  kvSet(ENABLED_KEY, on ? '1' : '0');
}

function hasAskedPermission(): boolean {
  return kvGet(ASKED_KEY) === '1';
}

function markAskedPermission() {
  kvSet(ASKED_KEY, '1');
}

// Pure schedule builder: given the player's current context and clock, returns the exact two
// reminders to queue (tomorrow's Daily Spin & Challenge, and a 3-day Come-back nudge).
export function buildNotificationSchedule(
  context: NotificationContext = {},
  now: Date = new Date(),
): ScheduledReminder[] {
  const streak = Math.max(0, Math.floor(context.dailyStreak ?? 0));
  const ladder = Math.max(0, Math.floor(context.ladderLevel ?? 0));

  const dailyAt = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    DAILY_HOUR,
    0,
    0,
    0,
  );

  const comebackAt = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + COMEBACK_DAYS,
    COMEBACK_HOUR,
    0,
    0,
    0,
  );

  const dailyBody = streak >= 2
    ? `Your ${streak}-day streak is ready — spin the Booster Wheel and play today's Daily Challenge.`
    : `Spin the Booster Wheel for a free reward and try today's Daily Challenge.`;

  const comebackBody = ladder > 0
    ? `Level ${ladder + 1} is waiting — drop in for a quick match and spin the Booster Wheel.`
    : `Jump back into Polybound for a quick match and your Daily Spin.`;

  return [
    {
      id: DAILY_NOTIFICATION_ID,
      kind: 'daily',
      title: 'Daily Spin is ready!',
      body: dailyBody,
      at: dailyAt,
    },
    {
      id: COMEBACK_NOTIFICATION_ID,
      kind: 'comeback',
      title: 'Ready for a quick match?',
      body: comebackBody,
      at: comebackAt,
    },
  ];
}

async function cancelManaged(): Promise<void> {
  if (!isNative) return;
  try {
    await LocalNotifications.cancel({
      notifications: MANAGED_IDS.map(id => ({ id })),
    });
  } catch {
    // plugin unavailable or nothing pending
  }
}

async function scheduleManaged(context: NotificationContext = {}, now: Date = new Date()): Promise<void> {
  if (!isNative) return;
  try {
    await cancelManaged();
    const reminders = buildNotificationSchedule(context, now);
    await LocalNotifications.schedule({
      notifications: reminders.map(r => ({
        id: r.id,
        title: r.title,
        body: r.body,
        schedule: { at: r.at },
        extra: { kind: r.kind },
      })),
    });
  } catch {
    // scheduling unavailable
  }
}

// Reconciles the saved preference with iOS system permission and refreshes pending reminders.
export async function syncNotificationState(context: NotificationContext = {}): Promise<NotificationStatus> {
  if (!isNative) return { enabled: false, denied: false };
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display === 'denied') {
      await cancelManaged();
      return { enabled: false, denied: true };
    }
    if (perm.display === 'granted' && notificationsEnabled()) {
      await scheduleManaged(context);
      return { enabled: true, denied: false };
    }
    await cancelManaged();
    return { enabled: false, denied: false };
  } catch {
    return { enabled: false, denied: false };
  }
}

// Called from Settings when the player flips the Notifications toggle.
export async function setNotificationsEnabled(
  on: boolean,
  context: NotificationContext = {},
): Promise<NotificationStatus> {
  if (!isNative) {
    setEnabledFlag(false);
    return { enabled: false, denied: false };
  }
  if (!on) {
    setEnabledFlag(false);
    await cancelManaged();
    return { enabled: false, denied: false };
  }
  try {
    markAskedPermission();
    const current = await LocalNotifications.checkPermissions();
    const result = current.display === 'granted'
      ? current
      : await LocalNotifications.requestPermissions();
    if (result.display === 'granted') {
      setEnabledFlag(true);
      await scheduleManaged(context);
      return { enabled: true, denied: false };
    }
    setEnabledFlag(false);
    await cancelManaged();
    return { enabled: false, denied: result.display === 'denied' };
  } catch {
    setEnabledFlag(false);
    return { enabled: false, denied: false };
  }
}

// One-time gentle permission prompt at a natural moment (e.g. after first wheel spin or first win).
// Never asks again once prompted; players can always change their mind in Settings.
export async function maybePromptNotifications(context: NotificationContext = {}): Promise<NotificationStatus> {
  if (!isNative) return { enabled: false, denied: false };
  if (hasAskedPermission()) {
    return syncNotificationState(context);
  }
  markAskedPermission();
  try {
    const current = await LocalNotifications.checkPermissions();
    const result = current.display === 'granted'
      ? current
      : current.display === 'denied'
      ? current
      : await LocalNotifications.requestPermissions();
    if (result.display === 'granted') {
      setEnabledFlag(true);
      await scheduleManaged(context);
      return { enabled: true, denied: false };
    }
    setEnabledFlag(false);
    return { enabled: false, denied: result.display === 'denied' };
  } catch {
    return { enabled: false, denied: false };
  }
}

// Reschedules the two reminders from `now` if notifications are enabled and granted.
export async function refreshNotifications(
  context: NotificationContext = {},
  now: Date = new Date(),
): Promise<void> {
  if (!isNative) return;
  if (!notificationsEnabled()) {
    await cancelManaged();
    return;
  }
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      await cancelManaged();
      return;
    }
    await scheduleManaged(context, now);
  } catch {
    // ignore
  }
}
