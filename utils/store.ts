// Purchases. The shop UI and hint wallet are built on this module; it is the one place a real payment
// provider plugs in (StoreKit in the iOS app, e.g. through a Capacitor in-app purchase plugin, and a
// checkout such as Stripe on the web, which needs a server to confirm payment).
//
// Until a provider is set up, purchases are unavailable in production builds. Development builds
// grant the hints straight away so the flow can be tested.
import { addHints } from './hints';

export interface HintPack {
  id: string;     // product id, to match the App Store / checkout product
  hints: number;
  price: string;  // display price; a real provider supplies the localised price
  tag?: string;
}

export const HINT_PACKS: HintPack[] = [
  { id: 'polybound.hints.5', hints: 5, price: '$0.99' },
  { id: 'polybound.hints.20', hints: 20, price: '$2.99', tag: 'Best value' },
];

export type PurchaseResult = 'purchased' | 'cancelled' | 'unavailable';

// A payment provider: takes a product id and resolves once payment is confirmed or abandoned
type Provider = (productId: string) => Promise<'purchased' | 'cancelled'>;

let provider: Provider | null = import.meta.env.DEV ? async () => 'purchased' : null;

// Called at startup by whichever platform code sets up real payments
export function setPurchaseProvider(p: Provider | null) {
  provider = p;
}

export const purchasesAvailable = () => provider !== null;

export async function buyHintPack(pack: HintPack): Promise<PurchaseResult> {
  if (!provider) return 'unavailable';
  try {
    const result = await provider(pack.id);
    if (result === 'purchased') addHints(pack.hints);
    return result;
  } catch {
    return 'cancelled';
  }
}
