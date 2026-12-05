import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import { HintBalance } from '../utils/hints';
import { HINT_PACKS, HintPack, buyHintPack, priceFor, purchasesAvailable, subscribeStorePrices } from '../utils/store';

// Shown when the player asks for a hint with none left, or taps the hint count
const HintShop: React.FC<{ balance: HintBalance; onBought: () => void; onClose: () => void }> = ({ balance, onBought, onClose }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [, setPriceTick] = useState(0);
  const available = purchasesAvailable();

  useEffect(() => subscribeStorePrices(() => setPriceTick(t => t + 1)), []);

  const buy = async (pack: HintPack) => {
    setBusy(pack.id);
    setNote(null);
    const result = await buyHintPack(pack);
    setBusy(null);
    if (result === 'purchased') {
      onBought();
      setNote(`+${pack.hints} hints added`);
    } else if (result === 'error') {
      setNote("Purchase couldn't be completed. Please check your connection or payment method and try again.");
    } else if (result === 'unavailable') {
      setNote("Purchases aren't available yet. Your free hint comes back tomorrow.");
    }
  };

  return (
    <Modal title="AI Hints" onClose={onClose}>
      <p className="text-[13px] text-slate-200 mb-1 text-center">Ask the AI for the best move it can find. You get one free hint every day.</p>
      <p className="font-display text-lg text-white text-center mb-4" aria-live="polite">
        {balance.total} {balance.total === 1 ? 'hint' : 'hints'} left
        <span className="block text-[12px] font-sans font-bold text-slate-300" style={{ textShadow: 'none' }}>
          {balance.free ? "Today's free hint is ready" : 'Free hint used today · back tomorrow'}
        </span>
      </p>
      {available ? (
        <>
          <div className="space-y-3">
            {HINT_PACKS.map(pack => (
              <button key={pack.id} onClick={() => buy(pack)} disabled={!!busy}
                className="btn3d btn-white w-full flex items-center gap-3 p-3 rounded-2xl text-left disabled:opacity-60">
                <span className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center font-display text-lg text-[#6e3b00] bg-gradient-to-b from-[#fff071] to-[#ffbe0b]">{pack.hints}</span>
                <span className="flex-1 min-w-0">
                  <span className="block font-display text-lg leading-tight text-[#3b2fae]">{pack.hints} hints</span>
                  {pack.tag && <span className="block text-[12px] font-extrabold text-[#1a8f2a]" style={{ textShadow: 'none' }}>{pack.tag}</span>}
                </span>
                <span className="shrink-0 px-3 py-1 rounded-full font-display text-sm text-white bg-gradient-to-b from-[#8ff05a] to-[#2fbf3a] shadow-[0_3px_0_#1a7f26]">
                  {busy === pack.id ? '…' : priceFor(pack.id, pack.price)}
                </span>
              </button>
            ))}
          </div>
          {note && (
            <p className="mt-3 text-[12px] font-bold text-center text-slate-200" role="status">
              {note}
            </p>
          )}
        </>
      ) : (
        <>
          <div className="w-full p-3.5 rounded-2xl well mb-4 text-left flex items-center gap-3">
            <span className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center font-display text-xl text-[#6e3b00] bg-gradient-to-b from-[#fff071] to-[#ffbe0b] shadow-[0_3px_0_#b56b00]" aria-hidden>
              ✨
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-display text-[16px] text-white leading-tight">Free hints &amp; rewards</span>
              <span className="block text-[12px] font-bold text-slate-200 leading-snug">
                Your free hint refreshes every day — earn extra hints from Achievements and the Daily Spin Wheel!
              </span>
            </span>
          </div>
          <button onClick={onClose} className="btn3d btn-green shine w-full py-3 rounded-2xl font-display text-2xl">
            GOT IT
          </button>
        </>
      )}
    </Modal>
  );
};

export default HintShop;
