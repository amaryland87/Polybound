import React, { useEffect, useId, useRef, useState } from 'react';
import Modal from './Modal';
import { BOOSTERS, BoosterId, BoosterInventory, BoosterMeta } from '../utils/boosters';
import { BOOSTER_PACKS, BoosterPack, COIN_PACKS, CoinPack, buyBoosterPack, buyBoosterWithCoins, buyCoinPack, hasLocalizedPrice, priceFor, purchasesAvailable, restoreAvailable, restorePurchases, subscribeStorePrices } from '../utils/store';
import { refreshLocalizedProducts } from '../utils/revenuecat';
import { BOOSTER_PRICES, coinBalance } from '../utils/coins';
import { CoinIcon } from './UiIcons';
import { isNative } from '../utils/native';

export const CoinBadge: React.FC<{ coins: number; className?: string }> = ({ coins, className = '' }) => (
  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-b from-[#fff071] to-[#ffbe0b] text-[#6e3b00] font-display text-[13px] shadow-[0_2px_0_#a86a00] ${className}`}>
    <CoinIcon className="w-4 h-4" /><span>{coins}</span><span className="sr-only"> coins</span>
  </span>
);

type PendingPurchase =
  | { kind: 'single'; booster: BoosterMeta; price: number }
  | { kind: 'boosterPack'; pack: BoosterPack; image: string }
  | { kind: 'coinPack'; pack: CoinPack; image: string };

const BoosterShop: React.FC<{
  boosters: BoosterInventory;
  onBought: () => void;
  onClose?: () => void;
  page?: boolean;
  focus?: BoosterId | 'coins'; // what the player came here for, shown first
}> = ({ boosters, onBought, onClose, page = false, focus }) => {
  const [coins, setCoins] = useState(coinBalance);
  const [busy, setBusy] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingPurchase | null>(null);
  const [, setPriceTick] = useState(0);
  const confirmDialogRef = useRef<HTMLDialogElement>(null);
  const confirmTitleId = useId();
  const available = purchasesAvailable();
  const canRestore = restoreAvailable();

  useEffect(() => {
    const unsub = subscribeStorePrices(() => setPriceTick(t => t + 1));
    if (isNative && [...COIN_PACKS, ...BOOSTER_PACKS].some(p => !hasLocalizedPrice(p.id))) {
      void refreshLocalizedProducts();
    }
    return unsub;
  }, []);

  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog) return;
    if (pending && !dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
    } else if (!pending && dialog.open) {
      dialog.close();
    }
  }, [pending]);

  // Light-dismiss fallback for browsers without native <dialog closedby="any"> (e.g., Safari / iOS WebView)
  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog || ('closedBy' in HTMLDialogElement.prototype)) return;
    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => { pressedOutside = outside(e); };
    const onUp = (e: PointerEvent) => { if (pressedOutside && outside(e) && dialog.open) dialog.close(); };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const buy = async (pack: BoosterPack) => {
    setBusy(pack.id);
    setNote(null);
    const result = await buyBoosterPack(pack);
    setBusy(null);
    if (result === 'purchased') {
      onBought();
      setNote(`${pack.title} added to your stash!`);
    } else if (result === 'error') {
      setNote("Purchase couldn't be completed. Please check your connection or payment method and try again.");
    } else if (result === 'unavailable') {
      setNote(isNative
        ? 'Store is currently unavailable. Please check your connection and try again.'
        : 'In-app purchases are available in the iOS app. Earn free boosters from the Daily Wheel & 3★ clears!');
    }
  };

  const buyCoins = async (pack: CoinPack) => {
    setBusy(pack.id);
    setNote(null);
    const result = await buyCoinPack(pack);
    setBusy(null);
    if (result === 'purchased') {
      setCoins(coinBalance());
      onBought();
      setNote(`+${pack.coins} coins!`);
    } else if (result === 'error') {
      setNote("Purchase couldn't be completed. Please check your connection or payment method and try again.");
    } else if (result === 'unavailable') {
      setNote(isNative
        ? 'Store is currently unavailable. Please check your connection and try again.'
        : 'In-app purchases are available in the iOS app. Win levels and the Daily to earn coins!');
    }
  };

  const buySingle = (id: BoosterId) => {
    if (!buyBoosterWithCoins(id)) {
      setNote('Not enough coins yet. Grab a coin pack below, or win levels to earn more.');
      return;
    }
    setCoins(coinBalance());
    onBought();
    setNote(`+1 ${BOOSTERS.find(b => b.id === id)!.name}!`);
  };

  const requestSingle = (booster: BoosterMeta) => {
    setCoins(coinBalance());
    setPending({ kind: 'single', booster, price: BOOSTER_PRICES[booster.id] });
  };

  const requestBoosterPack = (pack: BoosterPack) => {
    setPending({
      kind: 'boosterPack',
      pack,
      image: pack.tag ? './ui/pack-mega.png' : './ui/pack-starter.png',
    });
  };

  const requestCoinPack = (pack: CoinPack) => {
    setPending({
      kind: 'coinPack',
      pack,
      image: pack.coins >= 1000 ? './ui/pack-coins-large.png' : './ui/pack-coins-small.png',
    });
  };

  const handleConfirmClose = () => {
    const dialog = confirmDialogRef.current;
    const choice = dialog?.returnValue ?? '';
    if (dialog) dialog.returnValue = '';
    const item = pending;
    setPending(null);
    if (choice !== 'confirm' || !item) return;
    if (item.kind === 'single') {
      buySingle(item.booster.id);
    } else if (item.kind === 'boosterPack') {
      void buy(item.pack);
    } else {
      void buyCoins(item.pack);
    }
  };

  const singles = [...BOOSTERS].sort((a, b) => (a.id === focus ? -1 : b.id === focus ? 1 : 0));

  const restore = async () => {
    if (restoring || !!busy) return;
    setRestoring(true);
    setNote(null);
    const result = await restorePurchases();
    setRestoring(false);
    if (result === 'restored') {
      onBought();
      setNote('Purchases restored!');
    } else if (result === 'none') {
      setNote('No restorable purchases found for this account.');
    } else if (result === 'error') {
      setNote("Couldn't restore purchases right now. Please try again.");
    } else {
      setNote(isNative
        ? 'Store is currently unavailable. Please try again shortly.'
        : 'Restore Purchases is available in the iOS app.');
    }
  };

  const notEnoughCoins = pending?.kind === 'single' && coins < pending.price;

  return (
    <Modal
      title={page ? 'Shop' : 'Booster Shop'}
      icon={page ? 'shop' : undefined}
      subtitle={page ? 'Stock up on boosters & packs' : undefined}
      page={page}
      onClose={onClose}
    >
      <p className="text-[12.5px] text-slate-200 mb-3 text-center">
        Buy a single booster with coins, or stock up. Coins also come from level wins, the Daily and the Spin Wheel.
      </p>

      {/* Current stash */}
      <div className="flex items-center justify-center flex-wrap gap-1.5 mb-4 px-2 py-2 rounded-2xl bg-[#1b1250]/45">
        {BOOSTERS.map(b => (
          <span
            key={b.id}
            title={`${b.name}: ${b.detail}`}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-white font-display text-[13px]"
          >
            <img src={b.image} alt="" aria-hidden draggable={false} className="w-[18px] h-[18px] shrink-0 rounded-[4px]" />
            <span>{boosters[b.id]}</span>
          </span>
        ))}
      </div>

      <div className="flex items-center justify-center mb-2">
        <CoinBadge coins={coins} />
      </div>

      {/* One booster at a time, for coins */}
      <div className="grid grid-cols-2 gap-2 mb-4">
        {singles.map(b => (
          <button key={b.id} type="button" onClick={() => requestSingle(b)} disabled={!!busy || restoring}
            className={`btn3d btn-white flex items-center gap-2 p-2 rounded-2xl text-left disabled:opacity-60 ${b.id === focus ? 'ring-4 ring-[#ffd23f]' : ''}`}>
            <img src={b.image} alt="" aria-hidden draggable={false} className="w-9 h-9 shrink-0 rounded-xl" />
            <span className="flex-1 min-w-0">
              <span className="block font-display text-[14px] leading-tight text-[#3b2fae]">{b.name}</span>
              <span className="inline-flex items-center gap-1 text-[12px] font-extrabold text-[#a86a00]" style={{ textShadow: 'none' }}>
                <CoinIcon className="w-3.5 h-3.5" />{BOOSTER_PRICES[b.id]}
              </span>
            </span>
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {/* Featured Hero Bundle: Mega Booster Pack */}
        {BOOSTER_PACKS.filter(p => p.tag).map(pack => (
          <button
            key={pack.id}
            type="button"
            onClick={() => requestBoosterPack(pack)}
            disabled={!!busy || restoring || !available}
            className="relative overflow-hidden w-full flex items-center gap-3 p-3.5 rounded-[22px] text-left border-2 border-[#ffe066] disabled:opacity-60 active:translate-y-0.5 transition-transform"
            style={{
              background: 'linear-gradient(135deg, #6d2ed1 0%, #c926a6 55%, #ff7416 100%)',
              boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.45), 0 6px 0 #4c178f, 0 14px 26px rgba(15, 5, 60, 0.42)',
            }}
          >
            <div className="rays opacity-50" style={{ left: 36, top: '50%' }} aria-hidden />
            <span
              className="absolute top-1.5 right-2.5 px-2 py-0.5 rounded-full font-display text-[10px] tracking-wide uppercase text-[#6e3b00] bg-gradient-to-b from-[#fff59d] to-[#ffbe0b]"
              style={{ boxShadow: '0 2px 0 #a86a00' }}
            >
              ★ {pack.tag}
            </span>
            <img
              src="./ui/pack-mega.png"
              alt=""
              aria-hidden
              draggable={false}
              className="relative z-[1] w-14 h-14 shrink-0 rounded-2xl ring-2 ring-white/75 shadow-[0_4px_0_rgba(0,0,0,0.3)]"
            />
            <span className="relative z-[1] flex-1 min-w-0 pr-1">
              <span className="block font-display text-[19px] leading-tight text-white txt-pop">{pack.title}</span>
              <span className="block text-[11px] font-extrabold text-white/90 leading-snug mt-0.5">{pack.detail}</span>
            </span>
            <span className="relative z-[1] shrink-0 self-end mt-4 px-3.5 py-1.5 rounded-full font-display text-[15px] text-white bg-gradient-to-b from-[#8ff05a] to-[#2fbf3a] shadow-[0_3px_0_#1a7f26] ring-1 ring-white/70">
              {busy === pack.id ? '…' : priceFor(pack.id, pack.price)}
            </span>
          </button>
        ))}

        {COIN_PACKS.map(pack => (
          <button
            key={pack.id}
            type="button"
            onClick={() => requestCoinPack(pack)}
            disabled={!!busy || restoring || !available}
            className={`btn3d btn-white relative w-full flex items-center gap-3 p-3 rounded-2xl text-left disabled:opacity-60 ${focus === 'coins' ? 'ring-4 ring-[#ffd23f]' : ''}`}
          >
            <img
              src={pack.coins >= 1000 ? './ui/pack-coins-large.png' : './ui/pack-coins-small.png'}
              alt=""
              aria-hidden
              draggable={false}
              className="w-11 h-11 shrink-0 rounded-xl shadow-[0_3px_0_rgba(0,0,0,0.22)]"
            />
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-1.5">
                <span className="font-display text-lg leading-tight text-[#3b2fae]">{pack.coins} Coins</span>
                {pack.tag && (
                  <span className="px-2 py-0.5 rounded-full font-display text-[9.5px] uppercase tracking-wide text-[#6e3b00] bg-gradient-to-b from-[#fff071] to-[#ffbe0b] shadow-[0_1.5px_0_#a86a00]">
                    {pack.tag}
                  </span>
                )}
              </span>
              <span className="block text-[11px] font-extrabold text-[#5b4fd6]/90" style={{ textShadow: 'none' }}>For continues, boosters and lives</span>
            </span>
            <span className="shrink-0 px-3 py-1 rounded-full font-display text-sm text-white bg-gradient-to-b from-[#8ff05a] to-[#2fbf3a] shadow-[0_3px_0_#1a7f26]">
              {busy === pack.id ? '…' : priceFor(pack.id, pack.price)}
            </span>
          </button>
        ))}
        {BOOSTER_PACKS.filter(p => !p.tag).map(pack => (
          <button
            key={pack.id}
            type="button"
            onClick={() => requestBoosterPack(pack)}
            disabled={!!busy || restoring || !available}
            className="btn3d btn-white w-full flex items-center gap-3 p-3 rounded-2xl text-left disabled:opacity-60"
          >
            <img
              src="./ui/pack-starter.png"
              alt=""
              aria-hidden
              draggable={false}
              className="w-11 h-11 shrink-0 rounded-xl shadow-[0_3px_0_rgba(0,0,0,0.22)]"
            />
            <span className="flex-1 min-w-0">
              <span className="block font-display text-lg leading-tight text-[#3b2fae]">{pack.title}</span>
              <span className="block text-[11px] font-extrabold text-[#5b4fd6]/90" style={{ textShadow: 'none' }}>{pack.detail}</span>
            </span>
            <span className="shrink-0 px-3 py-1 rounded-full font-display text-sm text-white bg-gradient-to-b from-[#8ff05a] to-[#2fbf3a] shadow-[0_3px_0_#1a7f26]">
              {busy === pack.id ? '…' : priceFor(pack.id, pack.price)}
            </span>
          </button>
        ))}
      </div>

      {(canRestore || isNative) && (
        <div className="mt-4 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={restore}
            disabled={restoring || !!busy}
            className="btn3d btn-indigo px-4 py-2 rounded-xl font-display text-sm disabled:opacity-60"
          >
            {restoring ? 'Restoring…' : 'Restore Purchases'}
          </button>
          <p className="text-[11px] font-bold text-center text-slate-300">
            Booster packs are single-use consumables saved to this device.
          </p>
        </div>
      )}

      {(note || (!available && !isNative)) && (
        <p className="mt-3 text-[12px] font-bold text-center text-slate-200" role="status">
          {note ?? 'In-app purchases are available in the iOS app. Spin the Daily Wheel for free boosters!'}
        </p>
      )}

      <dialog
        ref={confirmDialogRef}
        aria-labelledby={confirmTitleId}
        onClose={handleConfirmClose}
        {...({ closedby: 'any' } as Record<string, string>)}
        className="panel rounded-[28px] w-[min(calc(100vw-2rem),22rem)] p-5 text-white text-center pop-in m-auto"
      >
        {pending && (
          <>
            <h1 id={confirmTitleId} className="font-display text-2xl text-white txt-pop leading-tight">
              Confirm Purchase
            </h1>

            <div className="well rounded-2xl p-3.5 mt-3 mb-3 text-left flex items-center gap-3">
              <img
                src={pending.kind === 'single' ? pending.booster.image : pending.image}
                alt=""
                aria-hidden
                draggable={false}
                className="w-12 h-12 shrink-0 rounded-xl shadow-[0_3px_0_rgba(0,0,0,0.22)]"
              />
              <div className="flex-1 min-w-0">
                <div className="font-display text-[17px] text-white leading-tight">
                  {pending.kind === 'single'
                    ? `+1 ${pending.booster.name}`
                    : pending.kind === 'boosterPack'
                      ? pending.pack.title
                      : `${pending.pack.coins} Coins`}
                </div>
                <p className="text-[12px] font-bold text-slate-200 leading-snug mt-0.5">
                  {pending.kind === 'single'
                    ? pending.booster.detail
                    : pending.kind === 'boosterPack'
                      ? pending.pack.detail
                      : 'For continues, boosters and lives'}
                </p>
              </div>
            </div>

            {pending.kind === 'single' ? (
              <div className="mb-4 space-y-1">
                <div className="flex items-center justify-center gap-1.5 text-[14px] font-extrabold text-white">
                  <span>Cost:</span>
                  <span className="inline-flex items-center gap-1 text-[#fff071]">
                    <CoinIcon className="w-4 h-4" />{pending.price}
                  </span>
                </div>
                {notEnoughCoins ? (
                  <p className="text-[12px] font-extrabold text-[#ffb3bd]">
                    Not enough coins — you have {coins} and need {pending.price - coins} more.
                  </p>
                ) : (
                  <p className="text-[12px] font-bold text-slate-200">
                    You have {boosters[pending.booster.id]} in stash · Balance after: {coins - pending.price} coins
                  </p>
                )}
              </div>
            ) : (
              <div className="mb-4 flex items-center justify-center gap-1.5 text-[14px] font-extrabold text-white">
                <span>Price:</span>
                <span className="px-2.5 py-0.5 rounded-full font-display text-sm text-white bg-gradient-to-b from-[#8ff05a] to-[#2fbf3a] shadow-[0_2px_0_#1a7f26]">
                  {priceFor(pending.pack.id, pending.pack.price)}
                </span>
              </div>
            )}

            <form method="dialog" className="grid grid-cols-2 gap-2.5">
              <button
                type="submit"
                value="cancel"
                autoFocus
                className="btn3d btn-indigo py-2.5 rounded-2xl font-display text-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                value="confirm"
                disabled={notEnoughCoins}
                className="btn3d btn-green py-2.5 rounded-2xl font-display text-lg disabled:opacity-50"
              >
                Buy
              </button>
            </form>
          </>
        )}
      </dialog>
    </Modal>
  );
};

export default BoosterShop;
