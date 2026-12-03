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

// Taps and thumps. iPhones ignore navigator.vibrate, so the app uses the Taptic Engine instead.
export type Feel = 'light' | 'medium' | 'heavy' | 'success' | 'warning';

export function haptic(feel: Feel, fallbackMs: number | number[]) {
  if (isNative) {
    const run = feel === 'success' || feel === 'warning'
      ? Haptics.notification({ type: feel === 'success' ? NotificationType.Success : NotificationType.Warning })
      : Haptics.impact({ style: { light: ImpactStyle.Light, medium: ImpactStyle.Medium, heavy: ImpactStyle.Heavy }[feel] });
    run.catch(() => {});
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
    SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => {});
  }));
}
