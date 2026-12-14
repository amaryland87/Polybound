import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LEVEL_COUNT, WORLDS, getLevel } from '../utils/levels';
import { prefersReducedMotion } from '../utils/native';
import { WORLD_PALETTES, WorldBackdrop } from './MapScenery';
import { CoinIcon } from './UiIcons';
import { sfx } from '../utils/sound';

export interface LevelUpAnim {
  from: number;          // 0-based level index just completed
  to: number;            // 0-based next level index unlocked
  stars: number;         // stars earned on `from`
  autoOpenNext?: boolean; // whether to open LevelIntro for `to` right after arriving
}

const GAP = 104;         // vertical space between levels, in pixels
const WORLD_GAP = 86;    // extra space between worlds for the cloud-bank transition
const PAD_TOP = 215;     // room above level 100 under the floating HUD & world ribbon
const PAD_BOTTOM = 184;  // room below level 1 above the floating Play CTA & bottom tab dock
const WORLD_COUNT = LEVEL_COUNT / 10;

// Level i (0-based) sits at the bottom for 0 and climbs upward
const yOf = (i: number) =>
  PAD_TOP + (LEVEL_COUNT - 1 - i) * GAP + (WORLD_COUNT - 1 - Math.floor(i / 10)) * WORLD_GAP;

// Where world w's band starts (top edge) and ends (bottom edge)
const bandTop = (w: number) =>
  w === WORLD_COUNT - 1 ? 0 : yOf(w * 10 + 9) - GAP / 2 - WORLD_GAP / 2;
const bandBottom = (w: number, height: number) =>
  w === 0 ? height : yOf(w * 10) + GAP / 2 + WORLD_GAP / 2;

// Exact 10-level periodic S-curve so every world has identical wide collision-free pockets for 3D hero landmarks
const xOf = (i: number, w: number) =>
  w / 2 + Math.min(104, w * 0.27) * Math.sin(i * ((Math.PI * 2) / 10) - 0.35);

// Cubic Bézier control points for Catmull-Rom segment i → i+1
function segmentControls(points: { x: number; y: number }[], i: number) {
  const p0 = points[i - 1] ?? points[i];
  const p1 = points[i];
  const p2 = points[i + 1] ?? p1;
  const p3 = points[i + 2] ?? p2;
  const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
  const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
  return { p1, c1, c2, p2 };
}

// Smooth road through the level points (Catmull-Rom as cubic curves)
function road(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const { c1, c2, p2 } = segmentControls(points, i);
    d += ` C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function segmentPath(points: { x: number; y: number }[], i: number): string {
  if (i < 0 || i >= points.length - 1) return '';
  const { p1, c1, c2, p2 } = segmentControls(points, i);
  return `M ${p1.x} ${p1.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p2.x} ${p2.y}`;
}

function pointOnSegment(points: { x: number; y: number }[], i: number, t: number): { x: number; y: number } {
  const { p1, c1, c2, p2 } = segmentControls(points, i);
  const u = 1 - t;
  return {
    x: u * u * u * p1.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p2.x,
    y: u * u * u * p1.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p2.y,
  };
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const MiniStar: React.FC<{ on: boolean; center?: boolean }> = ({ on, center }) => (
  <svg
    viewBox="0 0 24 24"
    className={`${center ? 'w-[20px] h-[20px] -translate-y-[3px]' : 'w-[17px] h-[17px]'} drop-shadow-[0_2px_1px_rgba(25,10,65,0.4)]`}
    aria-hidden
  >
    <path
      d="M12 2.2l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.1l-5.9 3.1 1.2-6.5L2.5 9.1l6.6-.9L12 2.2z"
      fill={on ? '#ffd93d' : '#c9c2e8'}
      stroke={on ? '#a85a00' : '#6c649c'}
      strokeWidth={2}
      strokeLinejoin="round"
    />
    {on && (
      <path
        d="M12 4.5l1.6 3.5 3.6.5-2.5 2.4"
        fill="none"
        stroke="#fff9cc"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )}
  </svg>
);

const CrownCrest: React.FC<{ boss?: boolean }> = ({ boss }) => (
  <svg
    viewBox="0 0 44 28"
    className={`${boss ? 'w-[42px] h-[27px]' : 'w-[30px] h-[20px]'} drop-shadow-[0_4px_3px_rgba(30,12,70,0.38)]`}
    aria-hidden
  >
    <path
      d="M4 22 L2 8 L13 15 L22 4 L31 15 L42 8 L40 22 Z"
      fill={boss ? '#ffcf33' : '#ffe052'}
      stroke="#9e4e00"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <rect x="5" y="21" width="34" height="5" rx="2.5" fill="#ffa800" stroke="#9e4e00" strokeWidth="2" />
    <circle cx="22" cy="14" r="3.2" fill={boss ? '#ff3d77' : '#38bdf8'} stroke="white" strokeWidth="1.2" />
    <circle cx="12" cy="17" r="2.2" fill="#38bdf8" />
    <circle cx="32" cy="17" r="2.2" fill="#38bdf8" />
    <circle cx="2" cy="7" r="2.6" fill="#fff7b8" stroke="#9e4e00" strokeWidth="1.4" />
    <circle cx="22" cy="3.5" r="3" fill="#fff7b8" stroke="#9e4e00" strokeWidth="1.4" />
    <circle cx="42" cy="7" r="2.6" fill="#fff7b8" stroke="#9e4e00" strokeWidth="1.4" />
  </svg>
);

// Bouncing 3D ruby-diamond pointer hovering above the player's current level (Cookie Jam style)
const ActivePointerGem: React.FC = () => (
  <svg
    viewBox="0 0 36 36"
    className="w-[34px] h-[34px] drop-shadow-[0_4px_5px_rgba(30,8,65,0.45)]"
    aria-hidden
  >
    <polygon points="18,3 31,14 18,33 5,14" fill="#ff2e7a" stroke="#ffffff" strokeWidth="2.4" strokeLinejoin="round" />
    <polygon points="18,3 31,14 18,16 5,14" fill="#ff85b3" />
    <polygon points="18,16 31,14 18,33" fill="#c9185c" opacity="0.65" />
    <polygon points="18,7 24,13 18,14 12,13" fill="#ffe6f0" opacity="0.85" />
  </svg>
);

// Physical wooden bridge + optional ornate padlocked gate at each 10-level world boundary (Panda Pop style)
const WorldBoundaryGate: React.FC<{
  x: number;
  y: number;
  angleDeg: number;
  locked: boolean;
  worldNum: number;
}> = ({ x, y, angleDeg, locked, worldNum }) => (
  <div
    className="absolute z-[2] pointer-events-none select-none"
    style={{
      left: x,
      top: y,
      transform: 'translate(-50%, -50%)',
    }}
    aria-hidden
  >
    {/* Wooden plank bridge aligned along the road */}
    <svg
      viewBox="0 0 64 56"
      className="w-[62px] h-[54px] drop-shadow-[0_5px_5px_rgba(20,10,55,0.34)]"
      style={{ transform: `rotate(${angleDeg}deg)` }}
    >
      {/* Side rails */}
      <rect x="6" y="4" width="6" height="48" rx="3" fill="#7c3f14" stroke="#4a2208" strokeWidth="1.8" />
      <rect x="52" y="4" width="6" height="48" rx="3" fill="#7c3f14" stroke="#4a2208" strokeWidth="1.8" />
      {/* Timber planks */}
      {[7, 17, 27, 37, 46].map((py, idx) => (
        <g key={idx}>
          <rect
            x="10"
            y={py}
            width="44"
            height="7.5"
            rx="2.5"
            fill={idx % 2 === 0 ? '#d98a3c' : '#c7762a'}
            stroke="#5e2c0a"
            strokeWidth="1.6"
          />
          <line x1="14" y1={py + 2.2} x2="50" y2={py + 2.2} stroke="#ffe0ad" strokeWidth="1.2" opacity="0.65" />
        </g>
      ))}
      {/* Corner post caps */}
      <circle cx="9" cy="7" r="4" fill="#a85c20" stroke="#4a2208" strokeWidth="1.5" />
      <circle cx="55" cy="7" r="4" fill="#a85c20" stroke="#4a2208" strokeWidth="1.5" />
      <circle cx="9" cy="49" r="4" fill="#a85c20" stroke="#4a2208" strokeWidth="1.5" />
      <circle cx="55" cy="49" r="4" fill="#a85c20" stroke="#4a2208" strokeWidth="1.5" />
    </svg>

    {/* Ornate locked gate arch & heavy 3D padlock on unreached world boundaries */}
    {locked && (
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[58%] flex flex-col items-center">
        <svg viewBox="0 0 84 68" className="w-[78px] h-[64px] drop-shadow-[0_6px_8px_rgba(18,8,50,0.42)]">
          {/* Gate pillars */}
          <rect x="12" y="22" width="11" height="40" rx="3" fill="#b84a28" stroke="#5c1f0e" strokeWidth="2" />
          <rect x="61" y="22" width="11" height="40" rx="3" fill="#b84a28" stroke="#5c1f0e" strokeWidth="2" />
          {/* Curved pagoda roof beam */}
          <path
            d="M4 26 Q42 8 80 26 L72 14 Q42 2 12 14 Z"
            fill="#1fa876"
            stroke="#0e593e"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M12 20 Q42 10 72 20" fill="none" stroke="#ffd93d" strokeWidth="3" strokeLinecap="round" />
          {/* Crossed iron chains */}
          <line x1="20" y1="30" x2="64" y2="54" stroke="#525b70" strokeWidth="4.5" strokeDasharray="5 3" strokeLinecap="round" />
          <line x1="64" y1="30" x2="20" y2="54" stroke="#525b70" strokeWidth="4.5" strokeDasharray="5 3" strokeLinecap="round" />
          {/* Chunky 3D padlock */}
          <path d="M33 36 V29 A9 9 0 0 1 51 29 V36" fill="none" stroke="#d5dde8" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M33 36 V29 A9 9 0 0 1 51 29 V36" fill="none" stroke="#6d7891" strokeWidth="1.5" strokeLinecap="round" />
          <rect x="28" y="35" width="28" height="23" rx="6" fill="#9aa6bd" stroke="#3c4559" strokeWidth="2.4" />
          <rect x="31" y="38" width="22" height="7" rx="3" fill="#dce4f2" opacity="0.6" />
          {/* Keyhole */}
          <circle cx="42" cy="44" r="3" fill="#2c3345" />
          <path d="M40.5 45 L43.5 45 L44.2 52 L39.8 52 Z" fill="#2c3345" />
        </svg>
        <span
          className="-mt-2 px-2 py-0.5 rounded-full font-display text-[10px] tracking-wide text-[#5c3000] border border-white"
          style={{
            background: 'linear-gradient(180deg, #fff3a1, #ffbe0b)',
            boxShadow: '0 2px 0 #a35e00, 0 4px 8px rgba(20,10,50,0.3)',
          }}
        >
          WORLD {worldNum}
        </span>
      </div>
    )}
  </div>
);

// Welcoming stone courtyard + wooden "START" signpost anchoring Level 1 so the starting screen feels inviting
const StartingPlaza: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <div
    className="absolute z-[1] pointer-events-none select-none"
    style={{ left: x, top: y, transform: 'translate(-50%, -46%)' }}
    aria-hidden
  >
    <svg viewBox="0 0 220 130" className="w-[216px] h-[128px] overflow-visible">
      {/* Soft courtyard cast shadow */}
      <ellipse cx="110" cy="76" rx="88" ry="38" fill="rgba(18,12,54,0.22)" />
      {/* Warm stone/earth bevel rim */}
      <ellipse cx="110" cy="72" rx="84" ry="36" fill="#b87638" />
      {/* Sunlit sandstone plaza floor */}
      <ellipse cx="110" cy="67" rx="80" ry="33" fill="#f7dca4" stroke="#fff7df" strokeWidth="3" />
      {/* Cobblestone inner ring */}
      <ellipse
        cx="110"
        cy="67"
        rx="62"
        ry="24"
        fill="none"
        stroke="#d9a156"
        strokeWidth="3.5"
        strokeDasharray="12 7"
        strokeLinecap="round"
        opacity="0.72"
      />
      {/* Cute wooden "START" signpost tucked neatly on the upper-left edge of the plaza */}
      <g transform="translate(28, 30)">
        <ellipse cx="8" cy="36" rx="10" ry="4" fill="rgba(18,12,54,0.26)" />
        <rect x="5" y="12" width="6" height="24" rx="2.5" fill="#7c3f14" stroke="#4a2208" strokeWidth="1.5" />
        <path
          d="M-12 2 L24 2 L32 10 L24 18 L-12 18 Z"
          fill="#d98a3c"
          stroke="#5c2c0a"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <line x1="-8" y1="6" x2="22" y2="6" stroke="#ffe4b5" strokeWidth="1.5" opacity="0.7" />
        <text
          x="8"
          y="13.5"
          textAnchor="middle"
          fill="#fffdf5"
          fontSize="9"
          fontWeight="900"
          fontFamily="Lilita One, Nunito, sans-serif"
          letterSpacing="0.8"
        >
          START
        </text>
      </g>
      {/* Warm glowing welcome lantern on the right edge of the plaza */}
      <g transform="translate(178, 34)">
        <ellipse cx="8" cy="38" rx="9" ry="3.5" fill="rgba(18,12,54,0.24)" />
        <rect x="5.5" y="14" width="5" height="24" rx="2" fill="#6b3814" />
        <circle cx="8" cy="11" r="14" fill="#ffe066" opacity="0.28" />
        <rect x="2" y="5" width="12" height="12" rx="4" fill="#fff6b8" stroke="#9e5210" strokeWidth="2" />
        <path d="M0 6 L8 -1 L16 6 Z" fill="#d94652" stroke="#7d1e2b" strokeWidth="1.5" strokeLinejoin="round" />
      </g>
    </svg>
  </div>
);

// Glossy mid-world milestone treasure chest perched beside every 5th level (5, 15, 25...) as an exciting goal ahead
const MilestoneChest: React.FC<{
  levelNum: number;
  opened: boolean;
  onLeft: boolean;
  peekOpen: boolean;
  onTogglePeek: () => void;
}> = ({ levelNum, opened, onLeft, peekOpen, onTogglePeek }) => (
  <div
    className={`absolute top-1/2 -translate-y-1/2 z-[6] select-none ${
      onLeft ? 'right-full mr-2.5' : 'left-full ml-2.5'
    }`}
  >
    <button
      type="button"
      onClick={e => { e.stopPropagation(); sfx.tap(); onTogglePeek(); }}
      aria-label={`Level ${levelNum} milestone chest, ${opened ? 'opened' : 'tap to see rewards'}`}
      aria-expanded={peekOpen}
      className={`relative flex flex-col items-center cursor-pointer transition-transform active:scale-90 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd23f] rounded-xl ${
        !opened ? 'chest-wiggle' : ''
      }`}
    >
      {/* Golden aura behind unopened milestone chest */}
      {!opened && (
        <span
          className="absolute -inset-2 rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(255,224,102,0.72) 0%, transparent 70%)',
          }}
        />
      )}
      <svg viewBox="0 0 56 50" className="relative z-[1] w-[48px] h-[44px] drop-shadow-[0_4px_5px_rgba(20,10,55,0.38)]" aria-hidden>
        <ellipse cx="28" cy="44" rx="20" ry="5" fill="rgba(18,10,52,0.28)" />
        {/* Chest body */}
        <rect x="8" y="21" width="40" height="21" rx="5" fill={opened ? '#c97a2b' : '#b85d19'} stroke="#5c2808" strokeWidth="2.4" />
        {/* Gold corner bands */}
        <rect x="13" y="21" width="5" height="21" fill="#ffd43b" stroke="#9e5a00" strokeWidth="1.2" />
        <rect x="38" y="21" width="5" height="21" fill="#ffd43b" stroke="#9e5a00" strokeWidth="1.2" />
        {/* Chest lid */}
        <path
          d={opened ? 'M6 16 Q28 4 50 16 L48 22 L8 22 Z' : 'M7 22 Q28 8 49 22 Z'}
          fill={opened ? '#ffe066' : '#d97a26'}
          stroke="#5c2808"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Lid highlight */}
        <path d="M13 17 Q28 11 43 17" fill="none" stroke="#fff3b0" strokeWidth="2.4" strokeLinecap="round" opacity="0.75" />
        {/* Center gold clasp */}
        <rect x="23" y="19" width="10" height="11" rx="3" fill="#ffe066" stroke="#8f4b00" strokeWidth="1.8" />
        <circle cx="28" cy="24.5" r="2" fill="#5c2808" />
        {/* Twinkling star above closed chest */}
        {!opened && (
          <path d="M45 3 L47 8 L52 10 L47 12 L45 17 L43 12 L38 10 L43 8 Z" fill="#fff7b8" />
        )}
      </svg>
    </button>

    {peekOpen && (
      <div
        role="tooltip"
        onClick={e => e.stopPropagation()}
        className={`pop-in absolute bottom-full mb-2 w-[166px] rounded-2xl bg-white p-2.5 text-left z-30 ${
          onLeft ? 'left-0' : 'right-0'
        }`}
        style={{
          boxShadow: '0 5px 0 rgba(48, 28, 128, 0.28), 0 12px 24px rgba(18, 8, 65, 0.38)',
        }}
      >
        <div className="font-display text-[12px] text-[#3b2fae] leading-tight">
          {opened ? `Level ${levelNum} Cleared!` : `Level ${levelNum} Milestone`}
        </div>
        <div className="mt-1 flex items-center gap-1 text-[11px] font-extrabold text-[#5b4fd6] leading-snug">
          <CoinIcon className="w-3.5 h-3.5" />
          <span>{opened ? 'Replay for 3★ bonus' : 'Up to 60 Coins + 3★ Booster'}</span>
        </div>
      </div>
    )}
  </div>
);

interface LevelMapProps {
  cleared: number;
  stars: Record<number, number>;
  onPick: (index: number) => void;
  onWorldChange?: (worldIndex: number) => void;
  onCurrentOffscreen?: (dir: 'up' | 'down' | null) => void;
  scrollToCurrentTick?: number;
  levelUpAnim?: LevelUpAnim | null;
  onLevelUpDone?: () => void;
}

const BURST_SPARKS = Array.from({ length: 8 }, (_, i) => ({
  angle: `${i * 45}deg`,
  dist: `${i % 2 === 0 ? -52 : -40}px`,
  delay: `${(i % 2) * 0.04}s`,
  color: ['#fff59d', '#ffd23f', '#ffffff', '#7df9ff'][i % 4],
  size: i % 2 === 0 ? 9 : 7,
}));

const LevelMap: React.FC<LevelMapProps> = ({ cleared, stars, onPick, onWorldChange, onCurrentOffscreen, scrollToCurrentTick = 0, levelUpAnim, onLevelUpDone }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [peekChest, setPeekChest] = useState<number | null>(null);
  const onOffscreenRef = useRef(onCurrentOffscreen);
  onOffscreenRef.current = onCurrentOffscreen;
  const lastOffscreenRef = useRef<'up' | 'down' | null>(null);
  const nodeRefs = useRef<(HTMLDivElement | null)[]>([]);
  // The next-level bubble is shrunk to fit the room beside its node on narrow screens.
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const [bubbleFit, setBubbleFit] = useState({ room: NaN, scale: 1 });
  useLayoutEffect(() => {
    const el = bubbleRef.current;
    if (!el) return;
    const room = Number(el.dataset.room);
    const natural = el.offsetWidth; // layout width, ignores transforms
    if (!natural || !Number.isFinite(room)) return;
    // The map's 3D tilt enlarges nodes near the bottom; include that factor.
    const tilt = el.getBoundingClientRect().width / (natural * bubbleFit.scale) || 1;
    const scale = Math.min(1, Math.max(0.6, (room - 2) / (natural * tilt)));
    if (Math.abs(scale - bubbleFit.scale) > 0.005 || room !== bubbleFit.room) {
      setBubbleFit({ room, scale });
    }
  });
  const travelerRef = useRef<HTMLDivElement>(null);
  const trail1Ref = useRef<HTMLDivElement>(null);
  const trail2Ref = useRef<HTMLDivElement>(null);
  const animPathOuterRef = useRef<SVGPathElement>(null);
  const animPathInnerRef = useRef<SVGPathElement>(null);
  const animPathSheenRef = useRef<SVGPathElement>(null);
  const skipAnimRef = useRef<(() => void) | null>(null);
  const applyDepthRef = useRef<() => void>(() => {});
  const onLevelUpDoneRef = useRef(onLevelUpDone);
  onLevelUpDoneRef.current = onLevelUpDone;
  const onWorldChangeRef = useRef(onWorldChange);
  onWorldChangeRef.current = onWorldChange;
  const [w, setW] = useState(390);
  const lastWorldRef = useRef<number>(-1);
  const [animPhase, setAnimPhase] = useState<'burst' | 'travel' | 'arrive' | null>(null);
  const current = Math.min(cleared, LEVEL_COUNT - 1);
  const height = PAD_TOP + (LEVEL_COUNT - 1) * GAP + (WORLD_COUNT - 1) * WORLD_GAP + PAD_BOTTOM;

  const [visibleRange, setVisibleRange] = useState(() => {
    const initIdx = levelUpAnim ? levelUpAnim.from : current;
    const initW = Math.floor(initIdx / 10);
    return {
      minWorld: Math.max(0, initW - 1),
      maxWorld: Math.min(WORLD_COUNT - 1, initW + 1),
      minNode: Math.max(0, initIdx - 12),
      maxNode: Math.min(LEVEL_COUNT - 1, initIdx + 12),
    };
  });

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // Open centered on the current level (or the completed level when playing the level-up travel animation)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const targetIdx = levelUpAnim ? levelUpAnim.from : current;
    el.scrollTop = yOf(targetIdx) - el.clientHeight * 0.62;
    applyDepthRef.current();
  }, [current, levelUpAnim]);

  // Smoothly jump back to the current level when requested by the floating map button
  useEffect(() => {
    if (!scrollToCurrentTick) return;
    const el = scrollRef.current;
    if (!el) return;
    const top = Math.max(0, yOf(current) - el.clientHeight * 0.62);
    el.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [scrollToCurrentTick, current]);

  // 60fps scroll-driven 3D horizon foreshortening + parallax + virtualization + active world tracking
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let raf = 0;

    const applyDepth = () => {
      raf = 0;
      const scrollTop = el.scrollTop;
      const viewH = el.clientHeight || 800;

      // Drive background parallax cloud layer smoothly via CSS custom property
      el.style.setProperty('--map-scroll', `${scrollTop}px`);

      // Compute active world based on viewport center
      const midY = scrollTop + viewH * 0.5;
      let active = 0;
      for (let wi = 0; wi < WORLD_COUNT; wi++) {
        if (midY >= bandTop(wi) && midY <= bandBottom(wi, height)) {
          active = wi;
          break;
        }
      }
      if (onWorldChangeRef.current && active !== lastWorldRef.current) {
        lastWorldRef.current = active;
        onWorldChangeRef.current(active);
      }

      // Report if the current level node is scrolled outside the viewport so the map can show a Jump Back pill
      const curY = yOf(current);
      const offDir: 'up' | 'down' | null =
        curY < scrollTop + 110 ? 'up' : curY > scrollTop + viewH - 110 ? 'down' : null;
      if (onOffscreenRef.current && offDir !== lastOffscreenRef.current) {
        lastOffscreenRef.current = offDir;
        onOffscreenRef.current(offDir);
      }

      // Compute visible node range with generous ±12 node / ±1 world overscan for virtualization
      let firstVis = LEVEL_COUNT - 1;
      let lastVis = 0;
      for (let i = 0; i < LEVEL_COUNT; i++) {
        const py = yOf(i);
        if (py >= scrollTop && py <= scrollTop + viewH) {
          if (i < firstVis) firstVis = i;
          if (i > lastVis) lastVis = i;
        }
      }
      if (firstVis > lastVis) {
        firstVis = Math.max(0, active * 10);
        lastVis = Math.min(LEVEL_COUNT - 1, active * 10 + 9);
      }
      const nextMinWorld = Math.max(0, active - 1);
      const nextMaxWorld = Math.min(WORLD_COUNT - 1, active + 1);
      const nextMinNode = Math.max(0, firstVis - 12);
      const nextMaxNode = Math.min(LEVEL_COUNT - 1, lastVis + 12);

      setVisibleRange(prev => {
        if (
          prev.minWorld === nextMinWorld &&
          prev.maxWorld === nextMaxWorld &&
          Math.abs(prev.minNode - nextMinNode) < 4 &&
          Math.abs(prev.maxNode - nextMaxNode) < 4 &&
          (nextMinNode !== 0 || prev.minNode === 0) &&
          (nextMaxNode !== LEVEL_COUNT - 1 || prev.maxNode === LEVEL_COUNT - 1)
        ) {
          return prev;
        }
        return {
          minWorld: nextMinWorld,
          maxWorld: nextMaxWorld,
          minNode: nextMinNode,
          maxNode: nextMaxNode,
        };
      });

      // Where the floating HUD (top bar + world ribbon) ends, as a fraction of the view: levels passing under
      // it fade out so they never collide with the ribbon. The HUD's last 40px are its see-through fade.
      const hud = document.querySelector<HTMLElement>('.map-top-hud');
      const hudCut = hud ? Math.max(0, hud.offsetHeight - 40) / viewH : 0.14;

      // Apply 3D camera perspective foreshortening to mounted nodes near/inside the viewport:
      // Nodes near the top horizon shrink & tilt back into the distance; foreground nodes pop forward!
      for (let i = 0; i < LEVEL_COUNT; i++) {
        const node = nodeRefs.current[i];
        if (!node) continue;
        const relY = (yOf(i) - scrollTop) / viewH;
        if (relY < -0.25 || relY > 1.25) continue;

        const t = Math.max(0, Math.min(1, relY));
        // Smooth 3D perspective curve: 0.78x at distant top horizon → 1.06x in foreground
        const scale = 0.78 + 0.28 * Math.pow(t, 0.85);
        // Subtle 3D pitch: tilted further back near the horizon (22deg), flatter up close (6deg)
        const tilt = 22 - 16 * t;

        // Keep horizontal translation at 0 so every level medallion stays dead-center on the road
        node.style.transform = `perspective(560px) scale(${scale.toFixed(3)}) rotateX(${tilt.toFixed(1)}deg)`;
        // Fully shown a little below the HUD, gone once its centre is under the ribbon
        const fadeEnd = hudCut + 0.07;
        node.style.opacity = relY < fadeEnd ? String(Math.max(0, Math.min(1, (relY - hudCut + 0.01) / 0.08))) : '1';
        node.style.visibility = relY < hudCut - 0.01 ? 'hidden' : '';
      }
    };

    applyDepthRef.current = applyDepth;

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(applyDepth);
    };

    applyDepth();
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [height, w, current]);

  // Ensure newly mounted virtualized nodes immediately get their 3D depth transform
  useLayoutEffect(() => {
    applyDepthRef.current();
  }, [visibleRange]);

  const points = useMemo(
    () => Array.from({ length: LEVEL_COUNT }, (_, i) => ({ x: xOf(i, w), y: yOf(i) })),
    [w]
  );
  const pointsRef = useRef(points);
  pointsRef.current = points;
  const path = useMemo(() => road(points), [points]);

  // Run the celebratory level-up travel animation from `from` → `to`, driven via DOM refs at 60fps.
  // Only depends on `levelUpAnim` so parent re-renders (e.g. timers, world HUD updates) never restart it.
  useEffect(() => {
    if (!levelUpAnim) {
      setAnimPhase(null);
      skipAnimRef.current = null;
      return;
    }
    const reduced = prefersReducedMotion();
    const burstMs = reduced ? 40 : 320;
    const travelMs = reduced ? 80 : 850;
    const arriveMs = reduced ? 140 : 780;
    const totalMs = burstMs + travelMs + arriveMs;
    let startTime = performance.now();
    let currentPhase: 'burst' | 'travel' | 'arrive' | null = null;
    let finished = false;
    let raf = 0;

    const setPhase = (next: 'burst' | 'travel' | 'arrive' | null) => {
      if (currentPhase !== next) {
        currentPhase = next;
        setAnimPhase(next);
      }
    };

    const applyTravelerPos = (pos: { x: number; y: number }, scale = 1) => {
      if (travelerRef.current) {
        travelerRef.current.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) scale(${scale.toFixed(3)})`;
      }
    };

    const applyTrail = (
      ref: React.RefObject<HTMLDivElement | null>,
      pos: { x: number; y: number } | null,
      opacity: number,
      scale: number
    ) => {
      const node = ref.current;
      if (!node) return;
      if (!pos || opacity <= 0) {
        node.style.opacity = '0';
        return;
      }
      node.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) scale(${scale.toFixed(3)})`;
      node.style.opacity = opacity.toFixed(3);
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      skipAnimRef.current = null;
      setPhase(null);
      onLevelUpDoneRef.current?.();
    };

    skipAnimRef.current = () => {
      const el = scrollRef.current;
      const pts = pointsRef.current;
      if (currentPhase === 'arrive') {
        finish();
        return;
      }
      // Skip straight to arrival at `levelUpAnim.to`
      startTime = performance.now() - (burstMs + travelMs);
      const toPos = pts[levelUpAnim.to];
      if (toPos) applyTravelerPos(toPos);
      if (el) {
        el.scrollTop = yOf(levelUpAnim.to) - el.clientHeight * 0.62;
        applyDepthRef.current();
      }
      setPhase('arrive');
    };

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const el = scrollRef.current;
      const pts = pointsRef.current;

      if (elapsed < burstMs) {
        setPhase('burst');
        const fromPos = pts[levelUpAnim.from];
        if (fromPos) applyTravelerPos(fromPos);
      } else if (elapsed < burstMs + travelMs) {
        setPhase('travel');
        const raw = Math.min(1, Math.max(0, (elapsed - burstMs) / travelMs));
        const p = easeInOutCubic(raw);
        const pos = pointOnSegment(pts, levelUpAnim.from, p);
        const pulseScale = 1 + 0.22 * Math.sin(Math.PI * raw);
        applyTravelerPos(pos, pulseScale);

        const t1 = Math.max(0, p - 0.07);
        const t2 = Math.max(0, p - 0.15);
        const trailFade = Math.sin(Math.PI * raw);
        applyTrail(trail1Ref, pointOnSegment(pts, levelUpAnim.from, t1), trailFade * 0.85, 0.72);
        applyTrail(trail2Ref, pointOnSegment(pts, levelUpAnim.from, t2), trailFade * 0.5, 0.48);

        const offset = String(100 * (1 - p));
        if (animPathOuterRef.current) animPathOuterRef.current.style.strokeDashoffset = offset;
        if (animPathInnerRef.current) animPathInnerRef.current.style.strokeDashoffset = offset;
        if (animPathSheenRef.current) animPathSheenRef.current.style.strokeDashoffset = offset;
        if (el) {
          el.scrollTop = pos.y - el.clientHeight * 0.62;
          applyDepthRef.current();
        }
      } else if (elapsed < totalMs) {
        setPhase('arrive');
        const toPos = pts[levelUpAnim.to];
        if (toPos) applyTravelerPos(toPos);
        applyTrail(trail1Ref, null, 0, 0);
        applyTrail(trail2Ref, null, 0, 0);
        if (el) {
          el.scrollTop = yOf(levelUpAnim.to) - el.clientHeight * 0.62;
          applyDepthRef.current();
        }
      } else {
        finish();
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      skipAnimRef.current = null;
    };
  }, [levelUpAnim]);

  // While traveling from `from` → `to`, hold the static golden path at `from` and trace the new segment live
  const staticDoneEnd = levelUpAnim && animPhase !== 'arrive'
    ? Math.max(0, levelUpAnim.from)
    : current;
  const donePath = useMemo(
    () => (staticDoneEnd > 0 ? road(points.slice(0, staticDoneEnd + 1)) : ''),
    [points, staticDoneEnd]
  );
  const animSegment = useMemo(
    () => (levelUpAnim ? segmentPath(points, levelUpAnim.from) : ''),
    [points, levelUpAnim]
  );

  // Ensure level-up endpoints stay mounted during the animation
  const minWorld = levelUpAnim
    ? Math.min(visibleRange.minWorld, Math.floor(levelUpAnim.from / 10), Math.floor(levelUpAnim.to / 10))
    : visibleRange.minWorld;
  const maxWorld = levelUpAnim
    ? Math.max(visibleRange.maxWorld, Math.floor(levelUpAnim.from / 10), Math.floor(levelUpAnim.to / 10))
    : visibleRange.maxWorld;
  const minNode = levelUpAnim
    ? Math.min(visibleRange.minNode, levelUpAnim.from, levelUpAnim.to)
    : visibleRange.minNode;
  const maxNode = levelUpAnim
    ? Math.max(visibleRange.maxNode, levelUpAnim.from, levelUpAnim.to)
    : visibleRange.maxNode;

  const initialTravelerPos = levelUpAnim
    ? points[animPhase === 'arrive' ? levelUpAnim.to : levelUpAnim.from]
    : null;

  return (
    <div
      ref={scrollRef}
      className="level-map relative flex-1 min-h-0 overflow-y-auto overflow-x-hidden"
      role="list"
      aria-label="Levels"
      onPointerDown={() => {
        if (peekChest !== null) setPeekChest(null);
        if (levelUpAnim && skipAnimRef.current) {
          skipAnimRef.current();
        }
      }}
    >
      <div className="relative" style={{ height }}>
        {/* Virtualized illustrated themed world backdrops (only visible ±1 worlds mounted) */}
        {WORLDS.map((world, wi) => {
          if (wi < minWorld || wi > maxWorld) return null;
          const top = bandTop(wi);
          const bottom = bandBottom(wi, height);
          const isLocked = wi > Math.floor(cleared / 10);
          return <WorldBackdrop key={world.name} worldIndex={wi} top={top} height={bottom - top} isLocked={isLocked} />;
        })}

        {/* Welcoming sandstone courtyard plaza + START signpost anchoring Level 1 */}
        {minNode === 0 && points[0] && (
          <StartingPlaza x={points[0].x} y={points[0].y} />
        )}

        {/* Physical Tactile Boardwalk / Sandstone Trail + Radiant Completed Path */}
        <svg className="absolute inset-0 pointer-events-none z-[1]" width={w} height={height} aria-hidden>
          <defs>
            <linearGradient id="poly-road-done" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#ff9500" />
              <stop offset="50%" stopColor="#ffd43b" />
              <stop offset="100%" stopColor="#fff2a6" />
            </linearGradient>
          </defs>

          {/* 1. Deep grounded road shadow cast directly onto the hills below */}
          <path
            d={path}
            fill="none"
            stroke="#191042"
            strokeOpacity={0.34}
            strokeWidth={34}
            strokeLinecap="round"
            strokeLinejoin="round"
            transform="translate(0 7)"
          />
          {/* 2. Warm caramel/wood outer road curb */}
          <path
            d={path}
            fill="none"
            stroke="#8f4d19"
            strokeWidth={31}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* 3. Sunlit cream bevel rim */}
          <path
            d={path}
            fill="none"
            stroke="#fff4d6"
            strokeWidth={25}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* 4. Warm golden-sandstone inner road surface */}
          <path
            d={path}
            fill="none"
            stroke="#ebc074"
            strokeWidth={20}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* 5. Cookie-Jam-style recessed stepping stones along the trail */}
          <path
            d={path}
            fill="none"
            stroke="#b5702b"
            strokeOpacity={0.62}
            strokeWidth={11}
            strokeDasharray="1 24"
            strokeLinecap="round"
            transform="translate(0 1.5)"
          />
          <path
            d={path}
            fill="none"
            stroke="#fff7e0"
            strokeOpacity={0.85}
            strokeWidth={8.5}
            strokeDasharray="1 24"
            strokeLinecap="round"
          />

          {/* 6. Completed Radiant Golden Trail */}
          {donePath && (
            <>
              <path
                d={donePath}
                fill="none"
                stroke="#c76800"
                strokeWidth={26}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={donePath}
                fill="none"
                stroke="url(#poly-road-done)"
                strokeWidth={20}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={donePath}
                fill="none"
                stroke="#ffffff"
                strokeOpacity={0.88}
                strokeWidth={9}
                strokeDasharray="1 24"
                strokeLinecap="round"
              />
              <path
                d={donePath}
                fill="none"
                stroke="#ffffff"
                strokeOpacity={0.5}
                strokeWidth={3.5}
                strokeLinecap="round"
                transform="translate(-3 -3)"
              />
            </>
          )}
          {/* 7. Animated newly-unlocked golden path segment during level-up travel */}
          {animSegment && animPhase === 'travel' && (
            <>
              <path
                ref={animPathOuterRef}
                d={animSegment}
                pathLength={100}
                fill="none"
                stroke="#c76800"
                strokeWidth={26}
                strokeLinecap="round"
                strokeDasharray="100"
                strokeDashoffset={100}
              />
              <path
                ref={animPathInnerRef}
                d={animSegment}
                pathLength={100}
                fill="none"
                stroke="url(#poly-road-done)"
                strokeWidth={20}
                strokeLinecap="round"
                strokeDasharray="100"
                strokeDashoffset={100}
              />
              <path
                ref={animPathSheenRef}
                d={animSegment}
                pathLength={100}
                fill="none"
                stroke="#ffffff"
                strokeOpacity={0.8}
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeDasharray="100"
                strokeDashoffset={100}
                transform="translate(-2 -2)"
              />
            </>
          )}
        </svg>

        {/* Soft billowing cloud-bank seams straddling every world boundary so transitions never look flat */}
        {WORLDS.map((_, wi) => {
          if (wi === 0 || wi < minWorld || wi > maxWorld + 1) return null;
          const seamY = bandBottom(wi, height);
          const pal = WORLD_PALETTES[wi % WORLD_PALETTES.length];
          return (
            <svg
              key={`seam-${wi}`}
              className="absolute left-0 right-0 w-full h-[92px] pointer-events-none z-[1]"
              style={{ top: seamY - 46 }}
              viewBox="0 0 400 92"
              preserveAspectRatio="none"
              aria-hidden
            >
              {/* Soft tinted outer cloud puffs straddling both worlds */}
              <path
                d="M-10 46 Q24 14 64 34 Q108 10 156 34 Q202 12 248 34 Q294 10 340 34 Q376 16 410 46 Q376 76 338 58 Q292 82 246 58 Q200 80 154 58 Q106 82 62 58 Q22 76 -10 46 Z"
                fill={pal.cloudBot}
                opacity="0.72"
              />
              {/* Bright creamy inner cloud ribbon */}
              <path
                d="M-10 46 Q28 24 68 40 Q112 20 158 40 Q204 22 250 40 Q296 20 342 40 Q376 26 410 46 Q374 66 338 52 Q292 70 246 52 Q200 68 154 52 Q108 70 64 52 Q24 66 -10 46 Z"
                fill="#ffffff"
                opacity="0.92"
              />
            </svg>
          );
        })}

        {/* Physical wooden bridges & ornate padlocked world gates between every 10-level world */}
        {WORLDS.map((_, wi) => {
          if (wi === 0 || wi < minWorld || wi > maxWorld + 1) return null;
          const prevIdx = wi * 10 - 1;
          const mid = pointOnSegment(points, prevIdx, 0.5);
          const ahead = pointOnSegment(points, prevIdx, 0.56);
          const behind = pointOnSegment(points, prevIdx, 0.44);
          const angleDeg = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI + 90;
          const locked = cleared < wi * 10;
          return (
            <WorldBoundaryGate
              key={`gate-${wi}`}
              x={mid.x}
              y={mid.y}
              angleDeg={angleDeg}
              locked={locked}
              worldNum={wi + 1}
            />
          );
        })}

        {/* Comet tail orbs trailing behind the gliding traveler */}
        {initialTravelerPos && animPhase === 'travel' && levelUpAnim && (
          <>
            <div
              ref={trail2Ref}
              className="absolute z-[7] pointer-events-none"
              style={{ left: 0, top: 0, opacity: 0 }}
              aria-hidden
            >
              <span className="block -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#ffd93d]/65 blur-[4px]" />
            </div>
            <div
              ref={trail1Ref}
              className="absolute z-[7] pointer-events-none"
              style={{ left: 0, top: 0, opacity: 0 }}
              aria-hidden
            >
              <span className="block -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#fff59d]/85 blur-[2px] shadow-[0_0_16px_#ffd93d]" />
            </div>
          </>
        )}

        {/* Glowing Player Traveler Token gliding up the curve during level-up animation */}
        {initialTravelerPos && animPhase && levelUpAnim && (
          <div
            ref={travelerRef}
            className="absolute z-[8] pointer-events-none"
            style={{
              left: 0,
              top: 0,
              transform: `translate3d(${initialTravelerPos.x}px, ${initialTravelerPos.y}px, 0)`,
            }}
            aria-live="polite"
          >
            {animPhase === 'burst' && (
              <div className="relative -translate-x-1/2 -translate-y-1/2">
                <span className="level-ring-burst absolute -inset-9 rounded-full border-[4px] border-[#ffd93d]" />
                {BURST_SPARKS.map((s, idx) => (
                  <span
                    key={idx}
                    className="level-spark absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: s.size,
                      height: s.size,
                      background: s.color,
                      boxShadow: `0 0 8px ${s.color}`,
                      animationDelay: s.delay,
                      ['--ang' as string]: s.angle,
                      ['--dist' as string]: s.dist,
                    }}
                  />
                ))}
              </div>
            )}
            {animPhase === 'travel' && (
              <div className="relative -translate-x-1/2 -translate-y-1/2">
                <span className="absolute -inset-5 rounded-full bg-[#ffd93d]/65 blur-[10px]" />
                <span
                  className="relative w-12 h-12 rounded-full flex items-center justify-center border-[3.5px] border-white"
                  style={{
                    background: 'linear-gradient(180deg, #fff9c4 0%, #ffca28 55%, #f57c00 100%)',
                    boxShadow: '0 6px 0 #a35200, 0 0 24px rgba(255, 217, 61, 0.9), 0 12px 24px rgba(30, 12, 80, 0.45)',
                  }}
                >
                  <svg viewBox="0 0 24 24" className="traveler-spin w-6 h-6 text-white drop-shadow-[0_1.5px_0_rgba(140,60,0,0.6)]" aria-hidden>
                    <path d="M12 2l2.7 6.3L21 11l-6.3 2.7L12 20l-2.7-6.3L3 11l6.3-2.7L12 2z" fill="currentColor" />
                  </svg>
                </span>
              </div>
            )}
            {animPhase === 'arrive' && (
              <div className="relative -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                <span className="level-ring-burst absolute -inset-10 rounded-full border-[5px] border-[#ffd93d]" />
                <span className="level-ring-burst absolute -inset-7 rounded-full border-[3px] border-white/90" style={{ animationDelay: '0.1s' }} />
                {BURST_SPARKS.map((s, idx) => (
                  <span
                    key={idx}
                    className="level-spark absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: s.size + 1,
                      height: s.size + 1,
                      background: s.color,
                      boxShadow: `0 0 10px ${s.color}`,
                      animationDelay: s.delay,
                      ['--ang' as string]: s.angle,
                      ['--dist' as string]: s.dist,
                    }}
                  />
                ))}
                <span
                  className="pop-in -translate-y-16 px-4 py-1.5 rounded-full font-display text-[15px] text-[#6b3800] whitespace-nowrap border-2 border-white"
                  style={{
                    background: 'linear-gradient(180deg, #fff59d, #ffbe0b)',
                    boxShadow: '0 4px 0 #b86200, 0 10px 22px rgba(25, 10, 75, 0.35)',
                  }}
                >
                  ★ LEVEL {levelUpAnim.to + 1} UNLOCKED!
                </span>
              </div>
            )}
          </div>
        )}

        {/* Virtualized 3D Perspective-Tilted Cylindrical Game-Token Level Stops (only visible ±12 nodes mounted) */}
        {points.map((p, i) => {
          if (i < minNode || i > maxNode) return null;
          const holdingUnlock = Boolean(levelUpAnim && animPhase !== 'arrive');
          const isHoldingDest = holdingUnlock && i === levelUpAnim!.to;
          const justArrived = Boolean(levelUpAnim && animPhase === 'arrive' && i === levelUpAnim.to);
          const justCleared = Boolean(levelUpAnim && animPhase === 'burst' && i === levelUpAnim.from);
          const done = i < cleared;
          const next = i === current && cleared < LEVEL_COUNT && !isHoldingDest;
          const locked = i > cleared || isHoldingDest;
          const level = getLevel(i);
          const pal = WORLD_PALETTES[level.world % WORLD_PALETTES.length];
          const got = stars[i] ?? 0;

          const size = next ? 76 : level.boss ? 66 : done ? 62 : 52;

          let domeGrad: string;
          let lipColor: string;
          let textColor = '#ffffff';
          let textStroke = '0 2px 0 rgba(25,10,60,0.38)';
          let rimColor = '#ffffff';

          if (next) {
            domeGrad = 'linear-gradient(180deg, #ff70e0 0%, #d926c4 52%, #9a1094 100%)';
            lipColor = '#660863';
            rimColor = 'linear-gradient(180deg, #fff8c4 0%, #ffbe0b 100%)';
          } else if (done) {
            if (got >= 3) {
              domeGrad = 'linear-gradient(180deg, #fff176 0%, #ffb703 58%, #f58a07 100%)';
              lipColor = '#ad5200';
              textStroke = '0 2px 0 rgba(120, 50, 0, 0.55)';
              rimColor = 'linear-gradient(180deg, #ffffff 0%, #ffe066 100%)';
            } else {
              domeGrad = 'linear-gradient(180deg, #74dcff 0%, #2492ff 52%, #1362d6 100%)';
              lipColor = '#0c3e91';
              rimColor = 'linear-gradient(180deg, #fff5b8 0%, #f5a600 100%)';
            }
          } else {
            domeGrad = `linear-gradient(180deg, ${pal.padTop} 0%, ${pal.padBot} 100%)`;
            lipColor = pal.padLip;
            textColor = pal.padText;
            textStroke = '0 1.5px 0 rgba(20, 12, 55, 0.42)';
            rimColor = 'linear-gradient(180deg, #e8edf7 0%, #aeb8cc 100%)';
          }

          // The next-level bubble goes on whichever side of the node has more room,
          // and is scaled down to fit that room so it never runs off the screen edge.
          const bubbleGap = 14; // matches mr-3.5 / ml-3.5
          const bubbleEdge = 8;
          const roomLeft = p.x - size / 2 - bubbleGap - bubbleEdge;
          const roomRight = w - (p.x + size / 2) - bubbleGap - bubbleEdge;
          const rivalOnLeft = roomLeft > roomRight;
          const bubbleRoom = Math.max(0, rivalOnLeft ? roomLeft : roomRight);

          return (
            <div
              key={i}
              ref={el => { nodeRefs.current[i] = el; }}
              role="listitem"
              className="absolute z-[3]"
              style={{
                left: p.x,
                top: p.y,
                width: size,
                height: size,
                marginLeft: -size / 2,
                marginTop: -size / 2,
                transformOrigin: 'center center',
              }}
            >
              {/* Grounded elliptical 3D contact shadow (radial gradient avoids per-node GPU blur filter) */}
              <span
                className="pointer-events-none absolute -bottom-[10px] left-[4%] right-[4%] h-[18px] rounded-full"
                style={{ background: 'radial-gradient(ellipse at center, rgba(20, 10, 62, 0.34) 0%, rgba(20, 10, 62, 0.16) 55%, transparent 78%)' }}
                aria-hidden
              />

              {/* Bouncing 3D ruby-diamond pointer hovering above the active level */}
              {next && (
                <span
                  className="map-gem-bob absolute left-1/2 -top-[34px] pointer-events-none z-[5]"
                  aria-hidden
                >
                  <ActivePointerGem />
                </span>
              )}

              {/* Crown crest on boss levels OR 3-star completed levels */}
              {(level.boss || (done && got >= 3)) && !next && (
                <span
                  className={`absolute left-1/2 -translate-x-1/2 pointer-events-none z-[4] ${
                    level.boss ? '-top-[24px]' : '-top-[16px]'
                  }`}
                  aria-hidden
                >
                  <CrownCrest boss={level.boss} />
                </span>
              )}

              {/* Animated pulsing white border + glowing spotlight halo behind the active level */}
              {next && (
                <>
                  <span
                    className="map-ping absolute -inset-2.5 rounded-full border-[4px] border-white/90 pointer-events-none"
                    aria-hidden
                  />
                  <span
                    className="map-border-pulse absolute -inset-[5px] rounded-full border-[4.5px] border-white pointer-events-none z-[2]"
                    aria-hidden
                  />
                  <span
                    className="absolute -inset-4 rounded-full pointer-events-none"
                    style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.45) 35%, transparent 72%)' }}
                    aria-hidden
                  />
                </>
              )}

              <button
                onClick={() => onPick(i)}
                disabled={locked}
                aria-label={`Level ${i + 1}${level.boss ? ', boss' : ''}${
                  locked ? ', locked' : done ? `, ${got} stars` : ', next to play'
                }`}
                className={`map-node relative w-full h-full rounded-full transition-transform ${
                  locked ? 'cursor-default' : 'hover:scale-105 active:scale-95'
                } ${justArrived || justCleared ? 'level-unlock-pop' : ''}`}
                style={{
                  padding: next ? 5.5 : level.boss ? 5 : 4.5,
                  background: level.boss
                    ? 'linear-gradient(180deg, #fff5b8, #ffb703)'
                    : rimColor,
                  // Deeper 3D cylindrical pedestal extrusion for tactile board-game token depth
                  boxShadow: next
                    ? `0 9px 0 ${lipColor}, 0 15px 26px rgba(20, 10, 68, 0.42)`
                    : locked
                      ? `0 6px 0 ${lipColor}, 0 10px 14px rgba(25, 14, 72, 0.24)`
                      : `0 7px 0 ${lipColor}, 0 12px 18px rgba(22, 10, 72, 0.32)`,
                }}
              >
                <span
                  className="relative w-full h-full rounded-full flex items-center justify-center font-display leading-none overflow-hidden"
                  style={{
                    background: domeGrad,
                    boxShadow: 'inset 0 -5px 0 rgba(0,0,0,0.16), inset 0 2.5px 3px rgba(255,255,255,0.5)',
                    color: textColor,
                    fontSize: next ? 30 : level.boss ? 23 : done ? 22 : 17,
                    textShadow: textStroke,
                  }}
                >
                  {/* Curved glossy dome highlight */}
                  <span
                    className="pointer-events-none absolute top-[6%] left-[14%] right-[14%] h-[38%] rounded-full"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(255,255,255,0.68) 0%, rgba(255,255,255,0.06) 100%)',
                    }}
                    aria-hidden
                  />
                  {/* Subtle inner facet ring */}
                  <span
                    className="pointer-events-none absolute inset-[3px] rounded-full border border-white/25"
                    aria-hidden
                  />
                  <span className="relative z-[1] translate-y-[0.5px]">{i + 1}</span>
                </span>
              </button>

              {/* Plump 3-star cluster tucked neatly below completed levels */}
              {done && (
                <span
                  className="absolute left-1/2 -translate-x-1/2 -bottom-[20px] flex items-end gap-[1px] pointer-events-none z-[4]"
                  aria-hidden
                >
                  <MiniStar on={got >= 1} />
                  <MiniStar on={got >= 2} center />
                  <MiniStar on={got >= 3} />
                </span>
              )}

              {/* Mid-world milestone treasure chest perched beside every 5th level (when not showing the active rival bubble) */}
              {i % 10 === 4 && !next && (
                <MilestoneChest
                  levelNum={i + 1}
                  opened={done}
                  onLeft={rivalOnLeft}
                  peekOpen={peekChest === i}
                  onTogglePeek={() => setPeekChest(p => (p === i ? null : i))}
                />
              )}

              {/* Glossy Rival Badge floating cleanly beside the active level */}
              {next && (
                <div
                  className={`absolute top-1/2 -translate-y-1/2 z-[5] w-max pointer-events-none ${
                    rivalOnLeft ? 'right-full mr-3.5' : 'left-full ml-3.5'
                  }`}
                  aria-hidden
                >
                  <div
                    className={`relative inline-flex w-max items-center gap-2.5 ${
                      rivalOnLeft ? 'flex-row-reverse pl-5 pr-2' : 'pl-2 pr-5'
                    } py-1.5 rounded-full bg-white whitespace-nowrap`}
                    ref={el => {
                      bubbleRef.current = el;
                      if (el) el.dataset.room = String(bubbleRoom);
                    }}
                    style={{
                      transform: bubbleFit.scale < 1 ? `scale(${bubbleFit.scale})` : undefined,
                      transformOrigin: rivalOnLeft ? 'right center' : 'left center',
                      boxShadow:
                        '0 5px 0 rgba(48, 28, 128, 0.26), 0 10px 20px rgba(30, 14, 88, 0.24), inset 0 2px 0 #ffffff',
                    }}
                  >
                    <span
                      className={`absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-white rotate-45 ${
                        rivalOnLeft ? '-right-1' : '-left-1'
                      }`}
                    />
                    {i === 0 ? (
                      <>
                        <span
                          className="relative z-[1] w-8 h-8 rounded-full flex items-center justify-center text-[#6e3b00] shrink-0"
                          style={{
                            background: 'linear-gradient(180deg, #fff075, #ffba08)',
                            boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.6), 0 2px 0 rgba(140,80,0,0.28)',
                          }}
                        >
                          <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5" aria-hidden>
                            <path d="M10 2l9 4.5-9 4.5-9-4.5L10 2zm-5.5 7.3L10 12l5.5-2.7V13c0 1.7-2.5 3-5.5 3s-5.5-1.3-5.5-3V9.3z" />
                          </svg>
                        </span>
                        <span className="relative z-[1] flex flex-col shrink-0 leading-tight text-left">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#7265c9]">
                            How to Play
                          </span>
                          <span className="font-display text-[14px] text-[#2f2385]">
                            6 Quick Lessons
                          </span>
                        </span>
                      </>
                    ) : (
                      <>
                        <img
                          src={level.rival.avatar}
                          alt=""
                          aria-hidden
                          draggable={false}
                          className="relative z-[1] w-9 h-9 rounded-[10px] shrink-0 shadow-[0_2px_0_rgba(0,0,0,0.2)]"
                        />
                        <span className="relative z-[1] flex flex-col shrink-0 leading-tight text-left">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#7265c9]">
                            {level.boss ? 'Boss Fight' : 'Up Next'}
                          </span>
                          <span className="font-display text-[14px] text-[#2f2385]">
                            vs {level.rival.name}
                          </span>
                        </span>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default LevelMap;
