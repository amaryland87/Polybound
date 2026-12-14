import React, { useEffect, useRef, useState } from 'react';
import Modal from './Modal';
import { BOOSTERS, BoosterInventory, SPIN_PRIZES, SpinPrize, canSpinToday, claimDailySpin } from '../utils/boosters';
import { prefersReducedMotion } from '../utils/native';
import { buzz, sfx } from '../utils/sound';
import { InlineHeart } from './UiIcons';

const SLICE_COUNT = SPIN_PRIZES.length;
const SLICE_DEG = 360 / SLICE_COUNT;
const SPIN_DURATION_MS = 3250;

// Matches CSS transition: cubic-bezier(0.14, 0.85, 0.2, 1)
function bezier(u: number, p1: number, p2: number): number {
  const inv = 1 - u;
  return 3 * inv * inv * u * p1 + 3 * inv * u * u * p2 + u * u * u;
}

// Compute timestamps (ms) at which each wedge boundary passes under the top pointer
function spinTickTimes(finalAngle: number): number[] {
  const crossings = Math.floor(finalAngle / SLICE_DEG);
  const times: number[] = [];
  let lastMs = -Infinity;
  for (let k = 1; k <= crossings; k++) {
    const targetY = (k * SLICE_DEG) / finalAngle;
    let lo = 0;
    let hi = 1;
    for (let iter = 0; iter < 18; iter++) {
      const mid = (lo + hi) * 0.5;
      if (bezier(mid, 0.85, 1) < targetY) lo = mid;
      else hi = mid;
    }
    const ms = Math.round(bezier((lo + hi) * 0.5, 0.14, 0.2) * SPIN_DURATION_MS);
    if (ms - lastMs >= 38 && ms < SPIN_DURATION_MS - 30) {
      times.push(ms);
      lastMs = ms;
    }
  }
  return times;
}

function playPegTick() {
  const tick = (sfx as { tick?: () => void }).tick;
  if (tick) {
    tick();
  } else {
    sfx.tap();
    buzz('light', 8);
  }
}

function playUnlockImmediate() {
  (sfx.unlock as (delaySec?: number) => void)(0);
}

function wedgePath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const rad = (d: number) => ((d - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startDeg));
  const y1 = cy + r * Math.sin(rad(startDeg));
  const x2 = cx + r * Math.cos(rad(endDeg));
  const y2 = cy + r * Math.sin(rad(endDeg));
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

const SpinWheelModal: React.FC<{
  boosters: BoosterInventory;
  onClaimed: (inventory: BoosterInventory) => void;
  onClose: () => void;
}> = ({ boosters, onClaimed, onClose }) => {
  const [available, setAvailable] = useState(() => canSpinToday());
  const [spinning, setSpinning] = useState(false);
  const [flapperHit, setFlapperHit] = useState(false);
  const [angle, setAngle] = useState(0);
  const [won, setWon] = useState<SpinPrize | null>(null);
  const timerRef = useRef<number | null>(null);
  const tickTimersRef = useRef<number[]>([]);
  const flapperTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (flapperTimerRef.current !== null) {
      window.clearTimeout(flapperTimerRef.current);
      flapperTimerRef.current = null;
    }
    for (const id of tickTimersRef.current) window.clearTimeout(id);
    tickTimersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const spin = () => {
    if (!available || spinning) return;
    const result = claimDailySpin();
    if (result.alreadySpun) {
      setAvailable(false);
      return;
    }
    sfx.tap();
    setAvailable(false);
    const reduced = prefersReducedMotion();
    // Wedge i is centered at (i + 0.5) * SLICE_DEG clockwise from 12 o'clock; rotate counter-clockwise to align under pointer
    const targetCenter = (result.index + 0.5) * SLICE_DEG;
    const jitter = (Math.random() - 0.5) * (SLICE_DEG * 0.45);
    const fullSpins = reduced ? 0 : 5 * 360;
    const finalAngle = fullSpins + (360 - targetCenter) + jitter;

    if (reduced) {
      setAngle(finalAngle);
      setWon(result.prize);
      onClaimed(result.inventory);
      playUnlockImmediate();
      return;
    }

    clearTimers();
    setSpinning(true);
    setAngle(finalAngle);
    tickTimersRef.current = spinTickTimes(finalAngle).map(ms => window.setTimeout(() => {
      playPegTick();
      setFlapperHit(true);
      if (flapperTimerRef.current !== null) window.clearTimeout(flapperTimerRef.current);
      flapperTimerRef.current = window.setTimeout(() => setFlapperHit(false), 65);
    }, ms));
    timerRef.current = window.setTimeout(() => {
      tickTimersRef.current = [];
      timerRef.current = null;
      setSpinning(false);
      setFlapperHit(false);
      setWon(result.prize);
      onClaimed(result.inventory);
      playUnlockImmediate();
      buzz('heavy', 26);
    }, SPIN_DURATION_MS + 50);
  };

  return (
    <Modal title="Daily Bonus Wheel" onClose={spinning ? () => {} : onClose}>
      <div className="flex flex-col items-center text-center">
        <p className="text-[12.5px] font-bold text-slate-200 -mt-1 mb-3">
          {won
            ? <>Bonus + 1 <InlineHeart className="w-3.5 h-3.5" /> life added to your stash!</>
            : available
              ? <>Spin once a day for a booster, a hint or unlimited lives, plus +1 <InlineHeart className="w-3.5 h-3.5" /> life!</>
              : 'You already spun today. Come back tomorrow!'}
        </p>

        {/* Wheel + Pointer */}
        <div className="relative w-[248px] h-[248px] my-1 select-none">
          {won && <div className="rays opacity-75" aria-hidden />}
          {/* Top Pointer with physical peg-kick flapper */}
          <svg
            viewBox="0 0 36 32"
            className={`wheel-flapper ${flapperHit ? 'is-hit' : ''} absolute -top-3 left-1/2 -translate-x-1/2 z-20 w-9 h-8 drop-shadow-[0_4px_4px_rgba(20,8,70,0.45)]`}
            aria-hidden
          >
            <path d="M18 30 L4 6 Q18 0 32 6 Z" fill="#ffd43b" stroke="#8a4b00" strokeWidth="2.6" strokeLinejoin="round" />
            <circle cx="18" cy="9" r="3.5" fill="#fff7b8" />
          </svg>

          {/* Outer gold rim with chasing lights */}
          <svg viewBox="0 0 260 260" className="relative z-10 w-full h-full drop-shadow-[0_10px_20px_rgba(18,8,65,0.45)]">
            <circle cx="130" cy="130" r="125" fill="#f59f00" stroke="#7a3e00" strokeWidth="4" />
            <circle cx="130" cy="130" r="118" fill="#ffd43b" />
            {Array.from({ length: 12 }, (_, i) => {
              const rad = ((i * 30 - 90) * Math.PI) / 180;
              const bx = 130 + 121 * Math.cos(rad);
              const by = 130 + 121 * Math.sin(rad);
              return (
                <circle
                  key={i}
                  cx={bx}
                  cy={by}
                  r="3.4"
                  className={spinning || available ? (i % 2 === 0 ? 'wheel-bulb-a' : 'wheel-bulb-b') : undefined}
                  fill={i % 2 === 0 ? '#ffffff' : '#fff08a'}
                />
              );
            })}

            {/* Rotating wheel */}
            <g
              style={{
                transformOrigin: '130px 130px',
                transform: `rotate(${angle}deg)`,
                transition: spinning ? 'transform 3.25s cubic-bezier(0.14, 0.85, 0.2, 1)' : 'none',
              }}
            >
              {SPIN_PRIZES.map((p, i) => {
                const start = i * SLICE_DEG;
                const mid = start + SLICE_DEG / 2;
                const rad = ((mid - 90) * Math.PI) / 180;
                const ix = 130 + 68 * Math.cos(rad);
                const iy = 130 + 68 * Math.sin(rad);
                return (
                  <g key={p.id}>
                    <path d={wedgePath(130, 130, 112, start, start + SLICE_DEG)} fill={p.color} stroke="#ffffff" strokeWidth="2.5" />
                    {/* Keep icon & label upright by counter-rotating against the wheel angle */}
                    <g transform={`translate(${ix} ${iy}) rotate(${-angle})`}>
                      {p.image ? (
                        <image href={p.image} x={-13} y={-23} width={26} height={26} />
                      ) : (
                        <text
                          x={0}
                          y={-7}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="21"
                        >
                          {p.icon}
                        </text>
                      )}
                      <text
                        x={0}
                        y={12}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontFamily="'Lilita One', sans-serif"
                        fontSize="10.5"
                        fill="#ffffff"
                        stroke="rgba(25,10,70,0.55)"
                        strokeWidth="2.6"
                        paintOrder="stroke"
                      >
                        {p.short}
                      </text>
                    </g>
                  </g>
                );
              })}
              {/* Center Hub */}
              <circle cx="130" cy="130" r="24" fill="#ffffff" stroke="#5b4fd6" strokeWidth="4" />
              <circle cx="130" cy="130" r="16" fill="#ffd43b" />
              <text x="130" y="135" textAnchor="middle" fontFamily="'Lilita One', sans-serif" fontSize="14" fill="#7a3e00">★</text>
            </g>
          </svg>
        </div>

        {/* Result banner */}
        {won && (
          <div className="pop-in relative z-10 w-full mt-3 mb-1 px-4 py-2.5 rounded-2xl bg-gradient-to-b from-[#fff071] to-[#ffbe0b] text-[#6e3b00] border-2 border-white shadow-[0_4px_0_#c27a00,0_10px_20px_rgba(18,8,65,0.35)]">
            <div className="font-display text-xl leading-tight flex items-center justify-center gap-1.5">
              {won.image ? (
                <img src={won.image} alt="" aria-hidden draggable={false} className="w-6 h-6 shrink-0 rounded-[5px]" />
              ) : (
                <span>{won.icon}</span>
              )}
              <span className="inline-flex items-center gap-1">{won.label} &amp; +1 <InlineHeart className="w-4 h-4" /> Life!</span>
            </div>
          </div>
        )}

        {/* Action button */}
        <div className="w-full mt-3">
          {available ? (
            <button onClick={spin} disabled={spinning} className="btn3d btn-green shine w-full py-3.5 rounded-2xl font-display text-2xl">
              {spinning ? 'SPINNING…' : 'SPIN FREE!'}
            </button>
          ) : (
            <button onClick={onClose} disabled={spinning} className="btn3d btn-indigo w-full py-3 rounded-2xl font-display text-xl">
              {spinning ? 'SPINNING…' : 'DONE'}
            </button>
          )}
        </div>

        {/* Current booster stash */}
        <div className="w-full flex items-center justify-center flex-wrap gap-1.5 mt-3 px-2 py-2 rounded-2xl bg-[#1b1250]/40">
          {BOOSTERS.map(b => (
            <span
              key={b.id}
              title={`${b.name}: ${b.detail}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-white font-display text-[12px]"
            >
              <img src={b.image} alt="" aria-hidden draggable={false} className="w-[18px] h-[18px] shrink-0 rounded-[4px]" />
              <span>{boosters[b.id]}</span>
            </span>
          ))}
        </div>
      </div>
    </Modal>
  );
};

export default SpinWheelModal;
