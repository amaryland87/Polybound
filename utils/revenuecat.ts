// RevenueCat integration for native iOS/Android In-App Purchases.
// Automatically configures RevenueCat on native builds when VITE_REVENUECAT_IOS_KEY is provided,
// plugs StoreKit purchasing into utils/store.ts, and syncs the RevenueCat appUserID with Supabase Auth.
import { Capacitor } from '@capacitor/core';
import { Purchases, PRODUCT_CATEGORY } from '@revenuecat/purchases-capacitor';
import { setPurchaseProvider, setRestoreProvider } from './store';

let configured = false;

function apiKeyForPlatform(): string | undefined {
  const platform = Capacitor.getPlatform();
  if (platform === 'ios') return import.meta.env.VITE_REVENUECAT_IOS_KEY as string | undefined;
  if (platform === 'android') return import.meta.env.VITE_REVENUECAT_ANDROID_KEY as string | undefined;
  return undefined;
}

export async function initRevenueCat(appUserID?: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  const apiKey = apiKeyForPlatform();
  if (!apiKey) return false;

  try {
    if (!configured) {
      await Purchases.configure({
        apiKey,
        appUserID: appUserID ?? undefined,
      });
      configured = true;
    }

    setPurchaseProvider(async (productId: string) => {
      const { products } = await Purchases.getProducts({
        productIdentifiers: [productId],
        type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
      });
      const product = products.find(p => p.identifier === productId);
      if (!product) return 'cancelled';
      try {
        await Purchases.purchaseStoreProduct({ product });
        return 'purchased';
      } catch (err: unknown) {
        // User cancelled or StoreKit declined
        const cancelled = typeof err === 'object' && err !== null && 'userCancelled' in err && Boolean((err as { userCancelled?: boolean }).userCancelled);
        if (cancelled) return 'cancelled';
        return 'cancelled';
      }
    });

    setRestoreProvider(async () => {
      const { customerInfo } = await Purchases.restorePurchases();
      const hasAny =
        Object.keys(customerInfo.entitlements.active).length > 0 ||
        customerInfo.nonSubscriptionTransactions.length > 0;
      return hasAny ? 'restored' : 'none';
    });

    return true;
  } catch {
    return false;
  }
}

export async function identifyRevenueCatUser(userId: string | null): Promise<void> {
  if (!configured || !Capacitor.isNativePlatform()) return;
  try {
    if (userId) await Purchases.logIn({ appUserID: userId });
    else await Purchases.logOut();
  } catch {
    // non-fatal; anonymous RevenueCat user remains active
  }
}
