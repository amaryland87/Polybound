// Durable key-value persistence.
// Uses localStorage as a synchronous cache and mirrors every write to @capacitor/preferences
// (iOS UserDefaults / Android SharedPreferences) on native builds so iOS never evicts player
// progress or purchased consumables under low-storage pressure.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const KNOWN_KEYS = [
  'polybound-game-v1',
  'polybound-stats-v1',
  'polybound-prefs-v1',
  'polybound-progress-v1',
  'polybound-seen-mechanics-v1',
  'polybound-online-v1',
  'polybound-coins-v1',
  'polybound-lives-v1',
  'polybound-hints-v1',
  'polybound-hint-wins-v1',
  'polybound-boosters-v1',
  'polybound-spin-v1',
  'polybound-friends-v1',
  'polybound-level-fails-v1',
  'polybound-pending-result-v1',
  'polybound-rating-v1',
  'polybound-muted',
  'polybound-music-muted',
  'polybound:haptics',
  'polybound-ai-tip-seen',
];

export function kvGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function kvSet(key: string, value: string): boolean {
  let ok = false;
  try {
    localStorage.setItem(key, value);
    ok = true;
  } catch (err) {
    if (err instanceof DOMException && (err.name === 'QuotaExceededError' || err.code === 22)) {
      console.warn(`[polybound] Storage quota exceeded while saving "${key}"`);
    }
  }
  if (Capacitor.isNativePlatform()) {
    void Preferences.set({ key, value }).catch(() => {});
  }
  return ok;
}

export function kvRemove(key: string): boolean {
  let ok = false;
  try {
    localStorage.removeItem(key);
    ok = true;
  } catch {
    // storage unavailable
  }
  if (Capacitor.isNativePlatform()) {
    void Preferences.remove({ key }).catch(() => {});
  }
  return ok;
}

// Called once on native startup before React mounts:
// 1. Restores any keys saved in native UserDefaults back into localStorage (in case iOS cleared WebView storage).
// 2. Migrates any existing localStorage keys that haven't been mirrored to UserDefaults yet.
export async function hydrateNativeStorage(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { keys } = await Preferences.keys();
    const nativeSet = new Set(keys);
    await Promise.all(
      keys.map(async key => {
        const { value } = await Preferences.get({ key });
        if (value !== null) {
          try {
            localStorage.setItem(key, value);
          } catch {
            // ignore WebView quota issues
          }
        }
      }),
    );
    await Promise.all(
      KNOWN_KEYS.filter(key => !nativeSet.has(key)).map(async key => {
        const existing = kvGet(key);
        if (existing !== null) {
          await Preferences.set({ key, value: existing });
        }
      }),
    );
  } catch {
    // Non-fatal: continue with whatever localStorage holds
  }
}
