import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import { CoinIcon, InlineHeart } from './UiIcons';
import { LivesSnapshot, MAX_LIVES, formatUnlimited } from '../utils/lives';
import { LiveLifeTimer } from './TopBar';
import { LIFE_PACKS, UNLIMITED_PACKS, UnlimitedPack, buyLifePack, buyUnlimitedPack, priceFor, purchasesAvailable, refillLivesWithCoins, subscribeStorePrices } from '../utils/store';
import { LIFE_REFILL_COINS, coinBalance } from '../utils/coins';
import { isNative } from '../utils/native';

const HeartIcon: React.FC<{ on: boolean; className?: string }> = ({ on, className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden>
    <path
      d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
      fill={on ? '#ff3d68' : 'rgba(255,255,255,0.2)'}
      stroke={on ? '#9e0b2c' : 'rgba(255,255,255,0.35)'}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {on && (
      <path
        d="M6.8 7.6c.5-1.1 1.6-1.8 2.8-1.8"
        fill="none"
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    )}
  </svg>
);

const LivesModal: React.FC<{
  lives: LivesSnapshot;
  onRefilled?: () => void;
  onClose: () => void;
}> = ({ lives, onRefilled, onClose }) => {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [, setPriceTick] = useState(0);
  const available = purchasesAvailable();
  const pack = LIFE_PACKS[0];

  useEffect(() => subscribeStorePrices(() => setPriceTick(t => t + 1)), []);

  const buyRefill = async () => {
    if (lives.full || busy) return;
    setBusy(true);
    setNote(null);
    const result = await buyLifePack(pack);
    setBusy(false);
    if (result === 'purchased') {
      onRefilled?.();
      setNote(`Lives refilled to ${MAX_LIVES} / ${MAX_LIVES}!`);
    } else if (result === 'error') {
      setNote("Purchase couldn't be completed. Please check your connection or payment method and try again.");
    } else if (result === 'unavailable') {
      setNote(isNative
        ? 'Store is currently unavailable. Your next life regenerates automatically!'
        : 'In-app purchases are available in the iOS app. Your next life regenerates automatically!');
    }
  };

  const [coins, setCoins] = useState(coinBalance);
  const refillWithCoins = () => {
    if (lives.full || busy) return;
    if (!refillLivesWithCoins()) {
      setNote(`A refill costs ${LIFE_REFILL_COINS} coins. Win levels or the Daily to earn more.`);
      return;
    }
    setCoins(coinBalance());
    onRefilled?.();
    setNote(`Lives refilled to ${MAX_LIVES} / ${MAX_LIVES}!`);
  };

  const buyUnlimited = async (u: UnlimitedPack) => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    const result = await buyUnlimitedPack(u);
    setBusy(false);
    if (result === 'purchased') {
      onRefilled?.();
      setNote(`Unlimited lives on! No level costs a life for ${formatUnlimited(u.ms)}.`);
    } else if (result === 'error') {
      setNote("Purchase couldn't be completed. Please check your connection or payment method and try again.");
    } else if (result === 'unavailable') {
      setNote(isNative
        ? 'Store is currently unavailable. Your next life regenerates automatically!'
        : 'In-app purchases are available in the iOS app. Your next life regenerates automatically!');
    }
  };

  return (
    <Modal title="Lives" onClose={onClose}>
      <div className="flex flex-col items-center text-center">
        {/* 5 Hearts row */}
        <div className="flex items-center justify-center gap-1.5 my-2" aria-label={`${lives.count} of ${MAX_LIVES} lives`}>
          {Array.from({ length: MAX_LIVES }, (_, i) => (
            <HeartIcon key={i} on={i < lives.count} className="w-10 h-10 drop-shadow-[0_3px_2px_rgba(25,10,65,0.35)]" />
          ))}
        </div>

        <div className="font-display text-2xl text-white txt-pop mt-1">
          {lives.unlimited ? 'Unlimited lives!' : lives.full ? `Full! (${MAX_LIVES} / ${MAX_LIVES})` : `${lives.count} / ${MAX_LIVES} Lives`}
        </div>

        <div className="mt-1 mb-4 px-3.5 py-1 rounded-full bg-[#1b1250]/45 font-display text-[14px] text-[#fff071]" aria-live="polite">
          {lives.unlimited
            ? <><LiveLifeTimer lives={lives} mode="unlimited" /> left</>
            : lives.full
              ? 'Ready to play!'
              : <>Next life in <LiveLifeTimer lives={lives} mode="regen" /></>}
        </div>

        <p className="text-[12.5px] font-bold text-slate-200 leading-snug mb-4 text-balance">
          <span className="text-white">1 life every 15 min</span> · <span className="text-white">World 1 is always free.</span> Win to keep your life.
        </p>

        {/* Active life recovery guidance */}
        <div className="w-full p-3 rounded-2xl well mb-3 text-left flex items-center gap-3">
          <span className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center bg-gradient-to-b from-[#ff7a98] to-[#e01e41] shadow-[0_3px_0_#8f0b23]">
            <HeartIcon on className="w-6 h-6" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-display text-[16px] text-white leading-tight">Earn a free life</span>
            <span className="block text-[11.5px] font-bold text-slate-200 leading-snug text-balance">
              Win today&apos;s Daily Challenge or spin the Bonus Wheel for +1 life!
            </span>
          </span>
          <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ff3d68]/30 border border-[#ff7a98]/40 font-display text-[12px] text-[#fff071]">
            +1 <InlineHeart className="w-3.5 h-3.5" />
          </span>
        </div>

        {/* Refill with coins: works without the store */}
        <button
          onClick={refillWithCoins}
          disabled={lives.full || busy || lives.unlimited}
          className="btn3d btn-white w-full p-3 rounded-2xl mb-3 text-left flex items-center gap-3 disabled:opacity-60"
        >
          <span className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center bg-gradient-to-b from-[#ff7a98] to-[#e01e41] shadow-[0_3px_0_#8f0b23]">
            <HeartIcon on className="w-6 h-6" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-display text-[17px] text-[#3b2fae] leading-tight">Refill with coins</span>
            <span className="block text-[11.5px] font-extrabold text-[#5b4fd6]/90" style={{ textShadow: 'none' }}>
              {lives.full ? 'Already full' : <span className="inline-flex items-center gap-1">You have <CoinIcon className="w-3.5 h-3.5" />{coins}</span>}
            </span>
          </span>
          <span className="shrink-0 inline-flex items-center gap-1 px-3 py-1 rounded-full font-display text-sm text-[#6e3b00] bg-gradient-to-b from-[#fff071] to-[#ffbe0b] shadow-[0_3px_0_#a86a00]">
            <CoinIcon className="w-4 h-4" />{LIFE_REFILL_COINS}
          </span>
        </button>

        {/* StoreKit / RevenueCat Life Refill button (shown when IAP is available) */}
        {available && (
          <button
            onClick={buyRefill}
            disabled={lives.full || busy}
            className="btn3d btn-white w-full p-3 rounded-2xl mb-3 text-left flex items-center gap-3 disabled:opacity-60"
          >
            <span className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center bg-gradient-to-b from-[#ff7a98] to-[#e01e41] shadow-[0_3px_0_#8f0b23]">
              <HeartIcon on className="w-6 h-6" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-display text-[17px] text-[#3b2fae] leading-tight">{pack.title}</span>
              <span className="block text-[11.5px] font-extrabold text-[#5b4fd6]/90" style={{ textShadow: 'none' }}>
                {lives.full ? 'Already full' : pack.detail}
              </span>
            </span>
            <span className="shrink-0 px-3 py-1 rounded-full font-display text-sm text-white bg-gradient-to-b from-[#8ff05a] to-[#2fbf3a] shadow-[0_3px_0_#1a7f26]">
              {busy ? '…' : lives.full ? 'Full' : priceFor(pack.id, pack.price)}
            </span>
          </button>
        )}

        {available && UNLIMITED_PACKS.map(u => (
          <button
            key={u.id}
            onClick={() => buyUnlimited(u)}
            disabled={busy}
            className="btn3d btn-white relative w-full p-3 rounded-2xl mb-3 text-left flex items-center gap-3 disabled:opacity-60"
          >
            {u.tag && (
              <span className="absolute -top-2 right-3 px-2 rounded-full font-display text-[10.5px] leading-[16px] text-white bg-gradient-to-b from-[#ffb03a] to-[#ff7416]">{u.tag}</span>
            )}
            <img
              src="./ui/unlimited-lives.png"
              alt=""
              aria-hidden
              draggable={false}
              className="w-10 h-10 shrink-0 rounded-xl shadow-[0_3px_0_rgba(0,0,0,0.22)]"
            />
            <span className="flex-1 min-w-0">
              <span className="block font-display text-[17px] text-[#3b2fae] leading-tight">{u.title}</span>
              <span className="block text-[11.5px] font-extrabold text-[#5b4fd6]/90" style={{ textShadow: 'none' }}>{u.detail}</span>
            </span>
            <span className="shrink-0 px-3 py-1 rounded-full font-display text-sm text-white bg-gradient-to-b from-[#8ff05a] to-[#2fbf3a] shadow-[0_3px_0_#1a7f26]">
              {busy ? '…' : priceFor(u.id, u.price)}
            </span>
          </button>
        ))}

        {note && (
          <p className="mb-3 text-[12px] font-bold text-slate-200" role="status">
            {note}
          </p>
        )}

        <button onClick={onClose} className="btn3d btn-green shine w-full py-3 rounded-2xl font-display text-2xl">
          GOT IT
        </button>
      </div>
    </Modal>
  );
};

export default LivesModal;
