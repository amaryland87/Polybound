import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import { BOOSTERS, BoosterInventory } from '../utils/boosters';
import { BOOSTER_PACKS, BoosterPack, buyBoosterPack, priceFor, purchasesAvailable, restoreAvailable, restorePurchases, subscribeStorePrices } from '../utils/store';
import { isNative } from '../utils/native';

const BoosterShop: React.FC<{
  boosters: BoosterInventory;
  onBought: () => void;
  onClose?: () => void;
  page?: boolean;
}> = ({ boosters, onBought, onClose, page = false }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [, setPriceTick] = useState(0);
  const available = purchasesAvailable();
  const canRestore = restoreAvailable();

  useEffect(() => subscribeStorePrices(() => setPriceTick(t => t + 1)), []);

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

  return (
    <Modal
      title={page ? 'Shop' : 'Booster Shop'}
      icon={page ? 'shop' : undefined}
      subtitle={page ? 'Stock up on boosters & packs' : undefined}
      page={page}
      onClose={onClose}
    >
      <p className="text-[12.5px] text-slate-200 mb-3 text-center">
        Stock up on Saga boosters — or earn free ones from the Daily Spin Wheel, Daily wins, 3★ clears &amp; Bosses.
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

      <div className="space-y-3">
        {BOOSTER_PACKS.map(pack => (
          <button
            key={pack.id}
            onClick={() => buy(pack)}
            disabled={!!busy || restoring || !available}
            className="btn3d btn-white w-full flex items-center gap-3 p-3 rounded-2xl text-left disabled:opacity-60"
          >
            <img
              src={pack.id.includes('mega') ? './ui/pack-mega.png' : './ui/pack-starter.png'}
              alt=""
              aria-hidden
              draggable={false}
              className="w-11 h-11 shrink-0 rounded-xl shadow-[0_3px_0_rgba(0,0,0,0.22)]"
            />
            <span className="flex-1 min-w-0">
              <span className="block font-display text-lg leading-tight text-[#3b2fae]">{pack.title}</span>
              <span className="block text-[11px] font-extrabold text-[#5b4fd6]/90" style={{ textShadow: 'none' }}>{pack.detail}</span>
              {pack.tag && <span className="block text-[11px] font-extrabold text-[#1a8f2a]" style={{ textShadow: 'none' }}>{pack.tag}</span>}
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
    </Modal>
  );
};

export default BoosterShop;
