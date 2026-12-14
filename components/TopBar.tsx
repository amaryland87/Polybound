import React from 'react';
import { BAR_BG } from './TabBar';
import { GOLD, GREEN, INK, RED, SW } from './TabIcons';
import { LivesSnapshot, formatLifeTimer, formatUnlimited } from '../utils/lives';
import { CoinIcon } from './UiIcons';

// The home screen's top bar: lives, stars, the bonus wheel and settings.
// Its icons and fills match the bottom tab bar so the two frame the screen as one set.
//  pills: each item floats on its own pill, in the tab bar's colors
//  bar:   one full-width bar that mirrors the bottom one
export type TopBarStyle = 'pills' | 'bar';
export const TOP_BAR_STYLE: TopBarStyle = 'pills';

// ---- Icons, in the tab bar's style: ink outline, flat fill, light band on top ----

export const HeartIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden>
    <path
      d="M18 31.5l-2.2-2C8.2 22.6 3.5 18.3 3.5 12.9 3.5 8.6 6.9 5.2 11.2 5.2c2.5 0 4.9 1.2 6.8 3.1 1.9-1.9 4.3-3.1 6.8-3.1 4.3 0 7.7 3.4 7.7 7.7 0 5.4-4.7 9.7-12.3 16.6z"
      fill={RED.fill}
      stroke={INK}
      strokeWidth={SW + 0.4}
      strokeLinejoin="round"
    />
    <path d="M7.6 12.4c0-2.3 1.7-4 3.9-4.2" fill="none" stroke={RED.light} strokeWidth={2.6} strokeLinecap="round" />
    <circle cx="8.2" cy="16.2" r="1.3" fill="#fff" />
  </svg>
);

export const StarIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden>
    <path
      d="M18 3.5l4.4 9.1 10 1.4-7.2 7 1.7 9.9L18 26.2l-8.9 4.7 1.7-9.9-7.2-7 10-1.4z"
      fill={GOLD.fill}
      stroke={INK}
      strokeWidth={SW + 0.4}
      strokeLinejoin="round"
    />
    <path d="M15.6 11.4l2.4-4.7 2.4 4.7" fill="none" stroke={GOLD.light} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const GearIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden>
    <path
      fillRule="evenodd"
      d="M11.08 2.25c-.92 0-1.7.66-1.85 1.57l-.18 1.07c-.02.12-.12.26-.32.36a7.6 7.6 0 00-.98.57c-.18.12-.35.13-.47.09l-1.02-.38a1.88 1.88 0 00-2.28.82l-.92 1.59a1.88 1.88 0 00.43 2.39l.84.69c.1.08.17.24.15.45a7.6 7.6 0 000 1.13c.02.21-.06.37-.15.45l-.84.69a1.88 1.88 0 00-.43 2.39l.92 1.59c.46.79 1.42 1.14 2.28.82l1.02-.38c.12-.04.29-.03.47.09.31.21.64.4.98.57.2.1.3.24.32.36l.18 1.07c.15.9.93 1.57 1.85 1.57h1.84c.92 0 1.7-.66 1.85-1.57l.18-1.07c.02-.12.12-.26.32-.36.34-.17.67-.36.98-.57.18-.12.35-.13.47-.09l1.02.38c.86.32 1.82-.03 2.28-.82l.92-1.59a1.88 1.88 0 00-.43-2.39l-.84-.69c-.1-.08-.17-.24-.15-.45a7.6 7.6 0 000-1.13c-.02-.21.06-.37.15-.45l.84-.69c.71-.58.9-1.6.43-2.39l-.92-1.59a1.88 1.88 0 00-2.28-.82l-1.02.38c-.12.04-.29.03-.47-.09a7.6 7.6 0 00-.98-.57c-.2-.1-.3-.24-.32-.36l-.18-1.07a1.88 1.88 0 00-1.85-1.57h-1.84zM12 15.75a3.75 3.75 0 100-7.5 3.75 3.75 0 000 7.5z"
      fill="#e6e0ff"
      stroke={INK}
      strokeWidth={1.2}
      strokeLinejoin="round"
    />
  </svg>
);

const WHEEL_COLORS = ['#ff3d5a', '#ffc32e', '#3ccf6e', '#1f9bff', '#ef3b98', '#ff7a1a'];
const wedge = (i: number, r: number, cx = 18, cy = 19.5) => {
  const a0 = ((i * 60 - 90) * Math.PI) / 180;
  const a1 = (((i + 1) * 60 - 90) * Math.PI) / 180;
  const p = (a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  return `M${cx} ${cy}L${p(a0)}A${r} ${r} 0 0 1 ${p(a1)}Z`;
};

export const WheelIcon: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden>
    <circle cx="18" cy="19.5" r="15" fill={GOLD.fill} stroke={INK} strokeWidth={SW + 0.4} />
    {WHEEL_COLORS.map((c, i) => (
      <path key={c} d={wedge(i, 11.6)} fill={c} stroke={INK} strokeWidth={1.1} strokeLinejoin="round" />
    ))}
    <circle cx="18" cy="19.5" r="11.6" fill="none" stroke={INK} strokeWidth={1.3} />
    <path d="M9.5 12.5a11.4 11.4 0 0 1 6-4.4" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth={1.8} strokeLinecap="round" />
    <circle cx="18" cy="19.5" r="3.2" fill={GOLD.fill} stroke={INK} strokeWidth={1.3} />
    {/* Pointer */}
    <path d="M14.2 1.8h7.6L18 8.8z" fill="#fff" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
  </svg>
);

const PlusIcon: React.FC = () => (
  <svg viewBox="0 0 20 20" className="w-[18px] h-[18px] shrink-0" aria-hidden>
    <circle cx="10" cy="10" r="8.6" fill={GREEN.fill} stroke={INK} strokeWidth={1.5} />
    <path d="M10 6v8M6 10h8" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" />
  </svg>
);

// The red dot the tab bar uses for "something new here"
const Dot: React.FC<{ className: string }> = ({ className }) => (
  <span
    className={`absolute w-[11px] h-[11px] rounded-full bg-[#ff2d55] ${className}`}
    style={{ boxShadow: '0 0 0 2px #ffffff, 0 1.5px 0 2px rgba(20,8,70,0.4)' }}
    aria-hidden
  />
);

// ---- Bar ----

// A floating pill in the tab bar's colors
const PILL: React.CSSProperties = {
  background: BAR_BG,
  boxShadow: '0 3px 0 rgba(12,5,48,0.5), inset 0 2px 0 rgba(255,255,255,0.14), inset 0 0 0 1.5px rgba(255,255,255,0.22)',
};
// A sunken well inside the full bar
const WELL: React.CSSProperties = {
  background: 'rgba(10,4,40,0.38)',
  boxShadow: 'inset 0 2px 3px rgba(5,2,25,0.45), 0 1px 0 rgba(255,255,255,0.12)',
};
// The frosted panel the active tab uses
const FROST: React.CSSProperties = {
  background: 'linear-gradient(180deg, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0.14) 100%)',
  boxShadow: '0 3px 0 rgba(12,5,48,0.45), inset 0 0 0 1.5px rgba(255,255,255,0.5), inset 0 2px 0 rgba(255,255,255,0.4)',
};

const focus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd23f]';

// Self-contained 1s countdown text so the root App/Landing/LevelMap never re-renders every second
export const LiveLifeTimer: React.FC<{ lives: LivesSnapshot; mode: 'regen' | 'unlimited' }> = ({ lives, mode }) => {
  const initial = mode === 'unlimited' ? lives.unlimitedMs : lives.msToNext;
  const [ms, setMs] = React.useState(initial);
  React.useEffect(() => {
    setMs(initial);
    if (initial <= 0) return;
    const end = Date.now() + initial;
    const id = window.setInterval(() => {
      setMs(Math.max(0, end - Date.now()));
    }, 1000);
    return () => clearInterval(id);
  }, [initial, mode]);
  return <>{mode === 'unlimited' ? formatUnlimited(ms) : formatLifeTimer(ms)}</>;
};

export const TopBar: React.FC<{
  lives: LivesSnapshot;
  totalStars: number;
  coins?: number;
  onCoins?: () => void;
  canSpin: boolean;
  showSpinDot?: boolean;
  onLives: () => void;
  onSpin: () => void;
  onSettings: () => void;
  barStyle?: TopBarStyle;
}> = ({ lives, totalStars, coins, onCoins, canSpin, showSpinDot = true, onLives, onSpin, onSettings, barStyle = TOP_BAR_STYLE }) => {
  const bar = barStyle === 'bar';
  const chip = bar ? WELL : PILL;
  const livesLabel = lives.unlimited
    ? `Unlimited lives for ${formatUnlimited(lives.unlimitedMs)}`
    : lives.full
    ? `${lives.count} of ${lives.max} lives, full`
    : `${lives.count} of ${lives.max} lives, next life in ${formatLifeTimer(lives.msToNext)}`;

  const content = (
    <>
      <button onClick={onLives} className={`inline-flex items-center min-h-[44px] pl-1.5 rounded-full active:translate-y-0.5 transition-transform shrink-0 ${focus}`} aria-label={livesLabel}>
        <span className="relative flex items-center gap-1 pl-5 pr-2 h-8 rounded-full font-display text-[14px] text-white" style={{ ...chip, textShadow: '0 1.5px 0 rgba(10,5,38,0.7)' }}>
          <HeartIcon className="w-[27px] h-[27px] absolute -left-2 top-1/2 -translate-y-1/2 drop-shadow-[0_2px_1px_rgba(12,6,48,0.45)]" />
          <span className="leading-none">{lives.unlimited ? '∞' : lives.count}</span>
          {lives.unlimited ? (
            <span className="text-[10.5px] font-sans font-extrabold text-[#d6d0ff] leading-none tabular-nums" style={{ textShadow: 'none' }}>
              <LiveLifeTimer lives={lives} mode="unlimited" />
            </span>
          ) : !lives.full && (
            <>
              <span className="text-[10.5px] font-sans font-extrabold text-[#d6d0ff] leading-none tabular-nums" style={{ textShadow: 'none' }}>
                <LiveLifeTimer lives={lives} mode="regen" />
              </span>
              <span className="-mr-0.5"><PlusIcon /></span>
            </>
          )}
        </span>
      </button>

      {coins !== undefined && (
        <button
          onClick={onCoins}
          className={`inline-flex items-center min-h-[44px] pl-1.5 rounded-full active:translate-y-0.5 transition-transform shrink-0 ${focus}`}
          aria-label={`${coins} coins, open shop`}
        >
          <span className="relative flex items-center gap-1 pl-5 pr-1.5 h-8 rounded-full font-display text-[13.5px] text-[#fff3a6] tabular-nums" style={{ ...chip, textShadow: '0 1.5px 0 rgba(10,5,38,0.7)' }}>
            <CoinIcon className="w-[24px] h-[24px] absolute -left-2 top-1/2 -translate-y-1/2 drop-shadow-[0_2px_1px_rgba(12,6,48,0.45)]" />
            <span className="leading-none">{coins}</span>
            {onCoins && <span className="-mr-0.5"><PlusIcon /></span>}
          </span>
        </button>
      )}

      {totalStars > 0 && (
        <span className="relative flex items-center pl-5 pr-2 h-8 ml-1 rounded-full font-display text-[13.5px] text-[#fff3a6] shrink-0 tabular-nums" style={{ ...chip, textShadow: '0 1.5px 0 rgba(10,5,38,0.7)' }} aria-label={`${totalStars} stars earned`}>
          <StarIcon className="w-[24px] h-[24px] absolute -left-2 top-1/2 -translate-y-1/2 drop-shadow-[0_2px_1px_rgba(12,6,48,0.45)]" />
          <span className="leading-none">{totalStars}</span>
        </span>
      )}

      <span className="flex-1 min-w-0" />

      {canSpin && (
        <button
          onClick={onSpin}
          className={`relative w-10 h-10 rounded-[14px] inline-flex items-center justify-center shrink-0 transition-transform active:scale-95 ${focus}`}
          style={bar ? FROST : undefined}
          aria-label={showSpinDot ? 'Daily Bonus Wheel, free spin ready' : 'Daily Bonus Wheel'}
          title="Daily Bonus Wheel"
        >
          <WheelIcon className={`${showSpinDot ? 'wheel-nudge' : ''} ${bar ? 'w-9 h-9' : 'w-10 h-10 drop-shadow-[0_3px_2px_rgba(12,6,48,0.5)]'}`} />
          {showSpinDot && <Dot className={bar ? '-top-1 -right-1' : 'top-0 right-0'} />}
        </button>
      )}
      <button
        onClick={onSettings}
        className={`group w-10 h-10 ml-0.5 rounded-full inline-flex items-center justify-center shrink-0 active:translate-y-0.5 transition-transform ${focus}`}
        aria-label="Settings"
      >
        <span className={`inline-flex items-center justify-center ${bar ? '' : 'w-9 h-9 rounded-full'}`} style={bar ? undefined : PILL}>
          <span className="inline-flex transition-transform duration-200 group-hover:rotate-45">
            <GearIcon className={bar ? 'w-7 h-7' : 'w-6 h-6'} />
          </span>
        </span>
      </button>
    </>
  );

  if (!bar) return <div className="flex items-center gap-1 shrink-0 w-full">{content}</div>;
  return (
    <div
      className="top-hud-bar flex items-center gap-1 shrink-0 px-3 pb-2 border-b-2 border-white/25"
      style={{ background: BAR_BG, boxShadow: 'inset 0 -2px 0 rgba(255,255,255,0.08), 0 8px 24px rgba(25,10,75,0.35)' }}
    >
      {content}
    </div>
  );
};

export default TopBar;
