// RevenueCat integration for native iOS/Android In-App Purchases.
// Automatically configures RevenueCat on native builds when VITE_REVENUECAT_IOS_KEY is provided,
// plugs StoreKit purchasing into utils/store.ts, and logs RevenueCat in with the Game Center player ID
// when the player is signed in to Game Center (otherwise RevenueCat keeps an anonymous ID).
import { Capacitor } from '@capacitor/core';
import { Purchases, PRODUCT_CATEGORY, PurchasesStoreProduct } from '@revenuecat/purchases-capacitor';
import { ALL_PRODUCT_IDS, setLocalizedPrices, setPurchaseProvider, setRestoreProvider } from './store';

let configured = false;
const productCache = new Map<string, PurchasesStoreProduct>();
let refreshInFlight: Promise<void> | null = null;

export function refreshLocalizedProducts(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return Promise.resolve();
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const ok = await initRevenueCat();
      if (!ok) return;
      const { products } = await Purchases.getProducts({
        productIdentifiers: ALL_PRODUCT_IDS,
        type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
      });
      const prices: Record<string, string> = {};
      for (const product of products) {
        productCache.set(product.identifier, product);
        if (product.priceString) prices[product.identifier] = product.priceString;
      }
      setLocalizedPrices(prices);
    } catch {
      // Non-fatal: individual purchase attempts will re-fetch if needed
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

function apiKeyForPlatform(): string | undefined {
  const platform = Capacitor.getPlatform();
  if (platform === 'ios') return import.meta.env.VITE_REVENUECAT_IOS_KEY as string | undefined;
  if (platform === 'android') return import.meta.env.VITE_REVENUECAT_ANDROID_KEY as string | undefined;
  return undefined;
}

let initPromise: Promise<boolean> | null = null;

// Safe to call more than once: later calls share the first call's result
export function initRevenueCat(appUserID?: string): Promise<boolean> {
  initPromise ??= configureRevenueCat(appUserID);
  return initPromise;
}

async function configureRevenueCat(appUserID?: string): Promise<boolean> {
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

    // Pre-fetch localized StoreKit prices so the shop shows the user's local currency
    void Purchases.getProducts({
      productIdentifiers: ALL_PRODUCT_IDS,
      type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
    })
      .then(({ products }) => {
        const prices: Record<string, string> = {};
        for (const product of products) {
          productCache.set(product.identifier, product);
          if (product.priceString) prices[product.identifier] = product.priceString;
        }
        setLocalizedPrices(prices);
      })
      .catch(() => {});

    setPurchaseProvider(async (productId: string) => {
      let product = productCache.get(productId);
      if (!product) {
        const { products } = await Purchases.getProducts({
          productIdentifiers: [productId],
          type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
        });
        product = products.find(p => p.identifier === productId);
        if (product) {
          productCache.set(product.identifier, product);
          if (product.priceString) setLocalizedPrices({ [product.identifier]: product.priceString });
        }
      }
      if (!product) return 'error';
      try {
        await Purchases.purchaseStoreProduct({ product });
        return 'purchased';
      } catch (err: unknown) {
        const cancelled = typeof err === 'object' && err !== null && 'userCancelled' in err && Boolean((err as { userCancelled?: boolean }).userCancelled);
        return cancelled ? 'cancelled' : 'error';
      }
    });

    setRestoreProvider(async () => {
      const { customerInfo } = await Purchases.restorePurchases();
      // Consumables (coins, hints, lives, boosters) are non-restorable under StoreKit;
      // only report 'restored' if an active restorable entitlement exists.
      const hasAny = Object.keys(customerInfo.entitlements.active).length > 0;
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
