// Everything that differs between the web build and the iOS app (Capacitor) lives here.
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

export const isNative = Capacitor.isNativePlatform();

// Public address of the web game. Inside the app the page's own address is capacitor://localhost,
// which nobody else can open, so links meant for other people always point here.
export const WEB_URL = 'https://sometimesfunctional.com/polybound/';

export function publicUrl(): string {
  return isNative ? WEB_URL : `${location.origin}${location.pathname}`;
}

// The device's reduced-motion setting, or the in-app one (a class on <html>)
export const prefersReducedMotion = () =>
  document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;

// Taps and thumps. iPhones ignore navigator.vibrate, so the app uses the Taptic Engine instead.
export type Feel = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error';

const notifications = { success: NotificationType.Success, warning: NotificationType.Warning, error: NotificationType.Error } as const;

function tap(feel: Feel) {
  const run = feel in notifications
    ? Haptics.notification({ type: notifications[feel as keyof typeof notifications] })
    : Haptics.impact({ style: { light: ImpactStyle.Light, medium: ImpactStyle.Medium, heavy: ImpactStyle.Heavy }[feel as 'light'] });
  run.catch(() => {});
}

// Several taps in a row, e.g. a rising run for Core squares. `steps` are [feel, ms after the previous tap].
export function hapticSequence(steps: [Feel, number][], fallbackMs: number | number[]) {
  if (!isNative) return haptic(steps[0]?.[0] ?? 'light', fallbackMs);
  let at = 0;
  for (const [feel, gap] of steps) {
    at += gap;
    if (at === 0) tap(feel);
    else window.setTimeout(() => tap(feel), at);
  }
}

export function haptic(feel: Feel, fallbackMs: number | number[]) {
  if (isNative) {
    tap(feel);
    return;
  }
  try {
    navigator.vibrate?.(fallbackMs);
  } catch {
    // not supported
  }
}

// Share sheet on phones (and in the app), clipboard on desktop. Resolves to 'copied' when it fell back
// to the clipboard, so the caller can say so.
export async function shareOrCopy(data: { title?: string; text: string; url?: string }): Promise<'shared' | 'copied' | 'cancelled'> {
  try {
    if (isNative) {
      await Share.share({ title: data.title, text: data.text, url: data.url, dialogTitle: data.title });
      return 'shared';
    }
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share(data);
      return 'shared';
    }
    await navigator.clipboard.writeText(data.url ? `${data.text}\n${data.url}` : data.text);
    return 'copied';
  } catch {
    return 'cancelled';
  }
}

// One-time setup when running inside the app: light status bar text over the purple, then drop the
// launch screen once React has drawn the first frame.
export function initNative() {
  if (!isNative) return;
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  requestAnimationFrame(() => requestAnimationFrame(() => {
    SplashScreen.hide({ fadeOutDuration: 150 }).catch(() => {});
  }));
}

// Notifies when the app moves between foreground (active = true) and background (active = false).
// Combines Capacitor's App.appStateChange on native with document visibilitychange on web.
export function onAppStateChange(cb: (active: boolean) => void): () => void {
  let disposed = false;
  let lastActive: boolean | null = null;
  const emit = (active: boolean) => {
    if (disposed || lastActive === active) return;
    lastActive = active;
    cb(active);
  };

  const onVisibility = () => {
    if (typeof document !== 'undefined') emit(!document.hidden);
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibility);
  }

  let removeNative: (() => void) | null = null;
  if (isNative) {
    void import('@capacitor/app')
      .then(({ App }) => App.addListener('appStateChange', ({ isActive }) => emit(isActive)))
      .then(handle => {
        if (disposed) {
          void handle.remove();
        } else {
          removeNative = () => { void handle.remove(); };
        }
      })
      .catch(() => {
        // @capacitor/app unavailable
      });
  }

  return () => {
    disposed = true;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibility);
    }
    removeNative?.();
    removeNative = null;
  };
}

// Invite links that open the app (Universal Links). Calls back with each opened URL: the one that
// launched the app, then any opened while it runs. Does nothing on the web, where the page's own
// address already carries the link.
export function onAppLinkOpen(cb: (url: string) => void): () => void {
  if (!isNative) return () => {};
  let disposed = false;
  let remove: (() => void) | null = null;
  void import('@capacitor/app')
    .then(async ({ App }) => {
      const launch = await App.getLaunchUrl().catch(() => undefined);
      if (!disposed && launch?.url) cb(launch.url);
      const handle = await App.addListener('appUrlOpen', ({ url }) => { if (!disposed) cb(url); });
      if (disposed) void handle.remove();
      else remove = () => { void handle.remove(); };
    })
    .catch(() => {
      // @capacitor/app unavailable
    });
  return () => {
    disposed = true;
    remove?.();
  };
}
