// In-app purchases: Hints, Life Refills, and Booster Packs.
// On iOS/Android, utils/revenuecat.ts plugs RevenueCat + StoreKit into setPurchaseProvider / setRestoreProvider.
// Until a real provider is configured, production builds return 'unavailable' while dev builds grant items immediately for testing.
import { addHints } from './hints';
import { MAX_LIVES, grantUnlimited, refillLives } from './lives';
import { BoosterId, BoosterInventory, awardBoosters } from './boosters';
import { BOOSTER_PRICES, LIFE_REFILL_COINS, addCoins, spendCoins } from './coins';
import { isNative } from './native';

export interface HintPack {
  id: string;     // App Store / RevenueCat product identifier
  hints: number;
  price: string;
  tag?: string;
}

export interface LifePack {
  id: string;
  title: string;
  detail: string;
  price: string;
}

export interface BoosterPack {
  id: string;
  title: string;
  detail: string;
  grant: Partial<BoosterInventory>;
  price: string;
  tag?: string;
}

export const HINT_PACKS: HintPack[] = [
  { id: 'polybound.hints.5', hints: 5, price: '$0.99' },
  { id: 'polybound.hints.20', hints: 20, price: '$2.99', tag: 'Best value' },
];

export const LIFE_PACKS: LifePack[] = [
  { id: 'polybound.lives.refill', title: `Refill to ${MAX_LIVES} lives`, detail: 'Instant full refill so you can keep playing', price: '$0.99' },
];

export interface UnlimitedPack {
  id: string;
  title: string;
  detail: string;
  ms: number; // how long no level costs a life
  price: string;
  tag?: string;
}

export const UNLIMITED_PACKS: UnlimitedPack[] = [
  { id: 'polybound.lives.unlimited1h', title: '1 hour of Unlimited Lives', detail: 'Lose as often as you like: no level costs a life', ms: 60 * 60 * 1000, price: '$1.99' },
  { id: 'polybound.lives.unlimited3h', title: '3 hours of Unlimited Lives', detail: 'A whole evening of levels without counting hearts', ms: 3 * 60 * 60 * 1000, price: '$3.99', tag: 'Best value' },
];

export const BOOSTER_PACKS: BoosterPack[] = [
  {
    id: 'polybound.boosters.starter',
    title: 'Booster Pack',
    detail: '+2 Undo · +2 Shockwave · +2 Wild · +2 Bridge · +1 Swap',
    grant: { undo: 2, hammer: 2, pocket: 2, bridge: 2, swap: 1 },
    price: '$1.99',
  },
  {
    id: 'polybound.boosters.mega',
    title: 'Mega Booster Pack',
    detail: '+6 Undo · +6 Shockwave · +6 Wild · +6 Bridge · +3 Swap',
    grant: { undo: 6, hammer: 6, pocket: 6, bridge: 6, swap: 3 },
    price: '$4.99',
    tag: 'Best value',
  },
];

export interface CoinPack {
  id: string;
  coins: number;
  price: string;
  tag?: string;
}

export const COIN_PACKS: CoinPack[] = [
  { id: 'polybound.coins.300', coins: 300, price: '$0.99' },
  { id: 'polybound.coins.1200', coins: 1200, price: '$2.99', tag: 'Best value' },
];

export const ALL_PRODUCT_IDS: string[] = [
  ...COIN_PACKS.map(p => p.id),
  ...HINT_PACKS.map(p => p.id),
  ...LIFE_PACKS.map(p => p.id),
  ...UNLIMITED_PACKS.map(p => p.id),
  ...BOOSTER_PACKS.map(p => p.id),
];

export type PurchaseResult = 'purchased' | 'cancelled' | 'error' | 'unavailable';

// A payment provider: takes a product id and resolves once payment is confirmed, cancelled, or failed
type Provider = (productId: string) => Promise<'purchased' | 'cancelled' | 'error'>;
type RestoreProvider = () => Promise<'restored' | 'none' | 'error'>;

let provider: Provider | null = import.meta.env.DEV ? async () => 'purchased' : null;
let restoreProvider: RestoreProvider | null = import.meta.env.DEV ? async () => 'restored' : null;

// Localized StoreKit/RevenueCat price strings keyed by product identifier
const localizedPrices = new Map<string, string>();
const priceListeners = new Set<() => void>();

export function setLocalizedPrices(prices: Record<string, string>) {
  let changed = false;
  for (const [id, price] of Object.entries(prices)) {
    if (price && localizedPrices.get(id) !== price) {
      localizedPrices.set(id, price);
      changed = true;
    }
  }
  if (changed) {
    for (const listener of priceListeners) listener();
  }
}

export function hasLocalizedPrice(productId: string): boolean {
  return localizedPrices.has(productId);
}

export function priceFor(productId: string, fallback: string): string {
  const localized = localizedPrices.get(productId);
  if (localized) return localized;
  // On native iOS/Android, never display a hardcoded USD string before StoreKit returns localized pricing
  return isNative ? '…' : fallback;
}

export function subscribeStorePrices(cb: () => void): () => void {
  priceListeners.add(cb);
  return () => {
    priceListeners.delete(cb);
  };
}

// Called at startup by RevenueCat (utils/revenuecat.ts) on native iOS/Android
export function setPurchaseProvider(p: Provider | null) {
  provider = p;
}

export function setRestoreProvider(p: RestoreProvider | null) {
  restoreProvider = p;
}

export const purchasesAvailable = () => provider !== null;
export const restoreAvailable = () => restoreProvider !== null;

async function runPurchase(productId: string, onGrant: () => void): Promise<PurchaseResult> {
  if (!provider) return 'unavailable';
  try {
    const result = await provider(productId);
    if (result === 'purchased') onGrant();
    return result;
  } catch {
    return 'error';
  }
}

export const buyHintPack = (pack: HintPack): Promise<PurchaseResult> =>
  runPurchase(pack.id, () => addHints(pack.hints));

export const buyLifePack = (pack: LifePack): Promise<PurchaseResult> =>
  runPurchase(pack.id, () => { refillLives(); });

export const buyUnlimitedPack = (pack: UnlimitedPack): Promise<PurchaseResult> =>
  runPurchase(pack.id, () => { grantUnlimited(pack.ms); });

export const buyBoosterPack = (pack: BoosterPack): Promise<PurchaseResult> =>
  runPurchase(pack.id, () => { awardBoosters(pack.grant); });

export const buyCoinPack = (pack: CoinPack): Promise<PurchaseResult> =>
  runPurchase(pack.id, () => { addCoins(pack.coins); });

// Coin purchases happen on the device, with no store involved: true when there were enough coins
export function buyBoosterWithCoins(id: BoosterId): boolean {
  if (spendCoins(BOOSTER_PRICES[id]) === null) return false;
  awardBoosters({ [id]: 1 });
  return true;
}

export function refillLivesWithCoins(): boolean {
  if (spendCoins(LIFE_REFILL_COINS) === null) return false;
  refillLives();
  return true;
}

export async function restorePurchases(): Promise<'restored' | 'none' | 'unavailable' | 'error'> {
  if (!restoreProvider) return 'unavailable';
  try {
    return await restoreProvider();
  } catch {
    return 'error';
  }
}
