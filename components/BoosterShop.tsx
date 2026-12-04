import React, { useState } from 'react';
import Modal from './Modal';
import { BOOSTERS, BoosterInventory } from '../utils/boosters';
import { BOOSTER_PACKS, BoosterPack, buyBoosterPack, purchasesAvailable, restorePurchases } from '../utils/store';

const BoosterShop: React.FC<{
  boosters: BoosterInventory;
  onBought: () => void;
  onClose: () => void;
}> = ({ boosters, onBought, onClose }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const available = purchasesAvailable();

  const buy = async (pack: BoosterPack) => {
    setBusy(pack.id);
    setNote(null);
    const result = await buyBoosterPack(pack);
    setBusy(null);
    if (result === 'purchased') {
      onBought();
      setNote(`${pack.title} added to your stash!`);
    } else if (result === 'unavailable') {
      setNote('In-app purchases are available in the iOS app. Earn free boosters from the Daily Wheel & 3★ clears!');
    }
  };

  const restore = async () => {
    setBusy('restore');
    setNote(null);
    const res = await restorePurchases();
    setBusy(null);
    if (res === 'restored') {
      onBought();
      setNote('Purchases restored.');
    } else if (res === 'none') {
      setNote('No previous purchases found.');
    } else {
      setNote('Restore is available in the iOS app.');
    }
  };

  return (
    <Modal title="Booster Shop" onClose={onClose}>
      <p className="text-[12.5px] text-slate-200 mb-3 text-center">
        Stock up on Saga boosters — or earn free ones from the Daily Spin Wheel, Daily wins, 3★ clears & Bosses.
      </p>

      {/* Current stash */}
      <div className="flex items-center justify-center flex-wrap gap-1.5 mb-4 px-2 py-2 rounded-2xl bg-[#1b1250]/45">
        {BOOSTERS.map(b => (
          <span
            key={b.id}
            title={`${b.name}: ${b.detail}`}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-white font-display text-[13px]"
          >
            <span aria-hidden>{b.icon}</span>
            <span>{boosters[b.id]}</span>
          </span>
        ))}
      </div>

      <div className="space-y-3">
        {BOOSTER_PACKS.map(pack => (
          <button
            key={pack.id}
            onClick={() => buy(pack)}
            disabled={!!busy || !available}
            className="btn3d btn-white w-full flex items-center gap-3 p-3 rounded-2xl text-left disabled:opacity-60"
          >
            <span className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-xl bg-gradient-to-b from-[#ff9ed8] to-[#f23d9b] shadow-[0_3px_0_#a81965]" aria-hidden>
              🎁
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-display text-lg leading-tight text-[#3b2fae]">{pack.title}</span>
              <span className="block text-[11px] font-extrabold text-[#5b4fd6]/90" style={{ textShadow: 'none' }}>{pack.detail}</span>
              {pack.tag && <span className="block text-[11px] font-extrabold text-[#1a8f2a]" style={{ textShadow: 'none' }}>{pack.tag}</span>}
            </span>
            <span className="shrink-0 px-3 py-1 rounded-full font-display text-sm text-white bg-gradient-to-b from-[#8ff05a] to-[#2fbf3a] shadow-[0_3px_0_#1a7f26]">
              {busy === pack.id ? '…' : pack.price}
            </span>
          </button>
        ))}
      </div>

      {available && (
        <button
          onClick={restore}
          disabled={!!busy}
          className="w-full mt-3 py-2 font-display text-sm text-slate-200 hover:text-white disabled:opacity-50"
        >
          {busy === 'restore' ? 'Restoring…' : 'Restore purchases'}
        </button>
      )}

      {(note || !available) && (
        <p className="mt-3 text-[12px] font-bold text-center text-slate-200" role="status">
          {note ?? 'In-app purchases are available in the iOS app. Spin the Daily Wheel for free boosters!'}
        </p>
      )}
    </Modal>
  );
};

export default BoosterShop;
