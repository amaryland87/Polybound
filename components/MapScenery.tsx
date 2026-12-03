import React from 'react';
import { PIECES_TEMPLATE } from '../constants';
import { seededRandom } from '../utils/daily';
import { PieceGlyph } from './PieceTray';

export interface WorldPalette {
  bg: string;           // multi-stop sky/land gradient
  hillBack: string;     // distant hill fill
  hillFront: string;    // nearer hill fill
  hillRim: string;      // sunlit top rim on hills
  valley: string;       // broad winding scenic swath behind the road
  stripeA: string;      // candy-striped road primary color
  stripeB: string;      // candy-striped road secondary color
  cloudTop: string;
  cloudBot: string;
  propA: string;        // primary landmark color
  propB: string;        // secondary landmark color
  propC: string;        // accent landmark color
  padTop: string;       // upcoming (locked) stepping-stone top gradient
  padBot: string;       // upcoming stepping-stone bottom gradient
  padLip: string;       // upcoming stepping-stone 3D lip
  padText: string;      // upcoming stepping-stone number color
  bannerBg: string;     // world ribbon banner gradient
  bannerInk: string;    // world ribbon text color
  bannerTail: string;   // ribbon swallowtail darker shade
}

export const WORLD_PALETTES: WorldPalette[] = [
  // 0: Candy Sky — dreamy cotton-candy pink, sky lavender & cream clouds
  {
    bg: 'linear-gradient(180deg, #b8b8ff 0%, #e5b8ff 42%, #ffcae8 82%, #ffd9ec 100%)',
    hillBack: '#e0a6f7',
    hillFront: '#f79cd4',
    hillRim: '#ffe6f6',
    valley: '#fff1fa',
    stripeA: '#ff6eb8',
    stripeB: '#fff6fb',
    cloudTop: '#ffffff',
    cloudBot: '#f7c8eb',
    propA: '#ff5ea8',
    propB: '#66ccff',
    propC: '#ffd94a',
    padTop: '#ffb8df',
    padBot: '#ef86c0',
    padLip: '#c75b98',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #9b8cff 0%, #6d5ce8 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#4c3bc2',
  },
  // 1: Lime Lagoon — sunny mint meadows & sparkling lagoon pools
  {
    bg: 'linear-gradient(180deg, #98f0c8 0%, #6be3a8 50%, #44c98e 100%)',
    hillBack: '#4fd190',
    hillFront: '#31b376',
    hillRim: '#c7ffe1',
    valley: '#ebfff4',
    stripeA: '#30c778',
    stripeB: '#f4fff8',
    cloudTop: '#ffffff',
    cloudBot: '#c6f7df',
    propA: '#22c4a8',
    propB: '#ffca3a',
    propC: '#ff70a6',
    padTop: '#9ff2c4',
    padBot: '#5cd494',
    padLip: '#2c9961',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #43d988 0%, #1c9e5e 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#116e40',
  },
  // 2: Peach Peaks — warm sunset coral, apricot hills & cream snowcaps
  {
    bg: 'linear-gradient(180deg, #ffd3a8 0%, #ffab8c 52%, #ff8285 100%)',
    hillBack: '#ff947a',
    hillFront: '#f26b6e',
    hillRim: '#ffe8d4',
    valley: '#fff2e8',
    stripeA: '#ff6e5c',
    stripeB: '#fff6f0',
    cloudTop: '#fffaf5',
    cloudBot: '#ffc9b8',
    propA: '#ff5e6c',
    propB: '#ffd166',
    propC: '#83d4ff',
    padTop: '#ffc4ad',
    padBot: '#f58b76',
    padLip: '#c45649',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #ff9966 0%, #e04d58 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#ab2e3b',
  },
  // 3: Bubblegum Bay — crisp cerulean sky & bubblegum pink shores
  {
    bg: 'linear-gradient(180deg, #9be4ff 0%, #6ac8ff 50%, #4ca4f7 100%)',
    hillBack: '#5ab4f5',
    hillFront: '#3d94e8',
    hillRim: '#d9f4ff',
    valley: '#eefaff',
    stripeA: '#ff6ec7',
    stripeB: '#ffffff',
    cloudTop: '#ffffff',
    cloudBot: '#c7ecff',
    propA: '#ff5fa2',
    propB: '#ffd23f',
    propC: '#5ce1e6',
    padTop: '#a8e1ff',
    padBot: '#6cb9f7',
    padLip: '#367ec7',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #5cc4ff 0%, #247be0 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#1653a3',
  },
  // 4: Grape Grove — whimsical lavender & berry violet meadows
  {
    bg: 'linear-gradient(180deg, #e0bdff 0%, #c08dff 52%, #9a62f0 100%)',
    hillBack: '#b078f5',
    hillFront: '#8c52e0',
    hillRim: '#f0e0ff',
    valley: '#f7efff',
    stripeA: '#a55eea',
    stripeB: '#faf5ff',
    cloudTop: '#ffffff',
    cloudBot: '#dfc4ff',
    propA: '#ff6fb7',
    propB: '#ffd94a',
    propC: '#6ef2d6',
    padTop: '#d7b5ff',
    padBot: '#aa7af0',
    padLip: '#7645bf',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #b87dff 0%, #7834d6 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#521ea1',
  },
  // 5: Mint Mesa — bright turquoise canyon skies & frosted teal mesas
  {
    bg: 'linear-gradient(180deg, #a6f7ea 0%, #6be3d4 52%, #3bc2bc 100%)',
    hillBack: '#46cfc5',
    hillFront: '#28ada8',
    hillRim: '#d4fff8',
    valley: '#ebfffc',
    stripeA: '#26bfb8',
    stripeB: '#f2fffe',
    cloudTop: '#ffffff',
    cloudBot: '#c4f7f1',
    propA: '#ff8a5b',
    propB: '#ffd94a',
    propC: '#ff6fb7',
    padTop: '#9ef2e7',
    padBot: '#56cfc4',
    padLip: '#24948d',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #4cd9cb 0%, #168f8a 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#0e6361',
  },
  // 6: Berry Bluffs — vibrant raspberry rose & cream frosting cliffs
  {
    bg: 'linear-gradient(180deg, #ffb8df 0%, #f783bf 52%, #db4d94 100%)',
    hillBack: '#eb6cad',
    hillFront: '#cf4288',
    hillRim: '#ffe0f1',
    valley: '#fff0f8',
    stripeA: '#eb3b90',
    stripeB: '#fff5fa',
    cloudTop: '#ffffff',
    cloudBot: '#ffc2e2',
    propA: '#ffd23f',
    propB: '#70d6ff',
    propC: '#a6f07a',
    padTop: '#ffa8d4',
    padBot: '#e868a8',
    padLip: '#b03572',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #ff70b8 0%, #bf2474 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#8c1553',
  },
  // 7: Licorice Lane — starry twilight indigo with neon candy glows
  {
    bg: 'linear-gradient(180deg, #6a63ab 0%, #484085 52%, #312a63 100%)',
    hillBack: '#3e3775',
    hillFront: '#2a2457',
    hillRim: '#9992db',
    valley: '#dcd8fa',
    stripeA: '#8b6eff',
    stripeB: '#f4f2ff',
    cloudTop: '#c4bef7',
    cloudBot: '#7c74bd',
    propA: '#ff6ec7',
    propB: '#5ce1e6',
    propC: '#ffd94a',
    padTop: '#9d96d9',
    padBot: '#6f68b0',
    padLip: '#433d7d',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #7a73bf 0%, #3d3678 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#252052',
  },
  // 8: Ember Falls — glowing tangerine, cherry & warm golden mist
  {
    bg: 'linear-gradient(180deg, #ffc478 0%, #ff8547 52%, #d9462b 100%)',
    hillBack: '#eb6a38',
    hillFront: '#c93e24',
    hillRim: '#ffe4b8',
    valley: '#fff3e6',
    stripeA: '#ff662e',
    stripeB: '#fff7f0',
    cloudTop: '#fff8eb',
    cloudBot: '#ffc499',
    propA: '#ffd23f',
    propB: '#ff5277',
    propC: '#ff9f43',
    padTop: '#ffbd8c',
    padBot: '#ed7d4c',
    padLip: '#b54524',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #ff9947 0%, #c4361d 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#8f2210',
  },
  // 9: Golden Core — radiant sunlit gold citadel in the clouds
  {
    bg: 'linear-gradient(180deg, #fff099 0%, #ffd24d 50%, #f2a418 100%)',
    hillBack: '#f7be38',
    hillFront: '#e09612',
    hillRim: '#fff9d6',
    valley: '#fffbe8',
    stripeA: '#ffaa00',
    stripeB: '#fffdf2',
    cloudTop: '#ffffff',
    cloudBot: '#ffe8a3',
    propA: '#ff5ea8',
    propB: '#5ce1e6',
    propC: '#fff6b8',
    padTop: '#ffe585',
    padBot: '#f0b835',
    padLip: '#bd8009',
    padText: '#7a4500',
    bannerBg: 'linear-gradient(180deg, #ffd94a 0%, #d98200 100%)',
    bannerInk: '#6b3800',
    bannerTail: '#9e5a00',
  },
];

// ---- Illustrated SVG Props ----

const FluffyCloud: React.FC<{ top: string; bot: string; scale?: number; flip?: boolean }> = ({
  top, bot, scale = 1, flip = false,
}) => (
  <svg
    viewBox="0 0 120 64"
    style={{ width: 112 * scale, height: 60 * scale, transform: flip ? 'scaleX(-1)' : undefined }}
    className="drop-shadow-[0_5px_6px_rgba(60,20,90,0.12)]"
    aria-hidden
  >
    <defs>
      <linearGradient id={`cl-${top.slice(1)}-${bot.slice(1)}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={top} />
        <stop offset="72%" stopColor={top} />
        <stop offset="100%" stopColor={bot} />
      </linearGradient>
    </defs>
    <path
      d="M20 54 C8 54 3 44 8 34 C11 28 18 25 24 26 C26 14 38 7 51 11 C58 5 73 6 80 16 C88 14 99 19 101 29 C110 30 116 39 112 47 C109 53 102 54 95 54 Z"
      fill={`url(#cl-${top.slice(1)}-${bot.slice(1)})`}
    />
    <path
      d="M28 28 C30 19 40 13 49 16"
      fill="none"
      stroke="white"
      strokeWidth="3.5"
      strokeLinecap="round"
      opacity="0.85"
    />
    <path
      d="M61 15 C67 12 75 14 78 20"
      fill="none"
      stroke="white"
      strokeWidth="3"
      strokeLinecap="round"
      opacity="0.75"
    />
  </svg>
);

const CandyTower: React.FC<{ colorA: string; colorB: string; colorC: string; flip?: boolean }> = ({
  colorA, colorB, colorC, flip = false,
}) => (
  <svg
    viewBox="0 0 88 118"
    className="w-[74px] h-[98px] drop-shadow-[0_6px_8px_rgba(45,15,85,0.2)]"
    style={{ transform: flip ? 'scaleX(-1)' : undefined }}
    aria-hidden
  >
    {/* Base shadow */}
    <ellipse cx="44" cy="110" rx="30" ry="6" fill="rgba(45,15,85,0.16)" />
    {/* Striped chimney / tower body */}
    <path d="M24 108 L30 42 L58 42 L64 108 Z" fill="#fff7fa" stroke="rgba(255,255,255,0.8)" strokeWidth="2" />
    <path d="M28 60 L60 52 L61 65 L27 73 Z" fill={colorA} />
    <path d="M26 84 L62 76 L63 89 L25 97 Z" fill={colorA} />
    {/* Gloss on body */}
    <path d="M33 46 L29 104" stroke="white" strokeWidth="4" strokeLinecap="round" opacity="0.55" />
    {/* Frosted dome cap */}
    <path d="M24 44 C24 26 64 26 64 44 Z" fill={colorB} />
    <path d="M22 44 C26 50 34 45 38 49 C43 52 50 45 55 49 C60 51 64 47 66 44 Z" fill="#ffffff" />
    {/* Top candy finial */}
    <circle cx="44" cy="22" r="9" fill={colorC} stroke="white" strokeWidth="2.5" />
    <circle cx="41" cy="19" r="2.8" fill="white" opacity="0.85" />
    {/* Cute round window */}
    <circle cx="44" cy="74" r="9" fill="#3a2c7a" stroke="white" strokeWidth="2.5" />
    <circle cx="41.5" cy="71.5" r="2.5" fill="#9bf6ff" opacity="0.85" />
  </svg>
);

const LollipopTree: React.FC<{ colorA: string; colorB: string; scale?: number }> = ({
  colorA, colorB, scale = 1,
}) => (
  <svg
    viewBox="0 0 72 96"
    style={{ width: 62 * scale, height: 82 * scale }}
    className="drop-shadow-[0_5px_6px_rgba(45,15,85,0.18)]"
    aria-hidden
  >
    <ellipse cx="36" cy="90" rx="16" ry="4.5" fill="rgba(45,15,85,0.16)" />
    {/* Candy stick */}
    <rect x="32" y="48" width="8" height="42" rx="4" fill="#fff7fa" />
    <rect x="33.5" y="50" width="2.5" height="38" rx="1.2" fill="white" />
    {/* Swirl head */}
    <circle cx="36" cy="30" r="23" fill={colorA} stroke="white" strokeWidth="3.5" />
    <path
      d="M36 30 m-14 0 a14 14 0 1 1 28 0 a10 10 0 1 1 -20 0 a6 6 0 1 1 12 0"
      fill="none"
      stroke={colorB}
      strokeWidth="4.5"
      strokeLinecap="round"
    />
    {/* Specular gloss */}
    <path d="M22 21 C25 14 33 11 40 13" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />
  </svg>
);

const CandyFactoryMachine: React.FC<{ colorA: string; colorB: string; colorC: string; flip?: boolean }> = ({
  colorA, colorB, colorC, flip = false,
}) => (
  <svg
    viewBox="0 0 96 108"
    className="w-[82px] h-[92px] drop-shadow-[0_6px_8px_rgba(45,15,85,0.22)]"
    style={{ transform: flip ? 'scaleX(-1)' : undefined }}
    aria-hidden
  >
    <ellipse cx="48" cy="100" rx="36" ry="6" fill="rgba(45,15,85,0.18)" />
    {/* Striped smokestack */}
    <path d="M58 40 L62 12 L78 12 L82 40 Z" fill="#ffffff" />
    <path d="M60 22 L80 18 L81 26 L59 30 Z" fill={colorA} />
    <circle cx="70" cy="7" r="6" fill="white" opacity="0.7" />
    <circle cx="78" cy="4" r="4" fill="white" opacity="0.55" />
    {/* Main blue/teal toy machine body */}
    <rect x="14" y="42" width="68" height="54" rx="14" fill={colorB} stroke="white" strokeWidth="3" />
    <rect x="20" y="48" width="56" height="10" rx="5" fill="white" opacity="0.28" />
    {/* Dial gauge on top */}
    <circle cx="42" cy="40" r="16" fill="#ffffff" stroke={colorB} strokeWidth="3.5" />
    <circle cx="42" cy="40" r="11" fill={colorC} />
    <path d="M42 40 L48 33" stroke="#3a2c7a" strokeWidth="3" strokeLinecap="round" />
    <circle cx="42" cy="40" r="3" fill="#3a2c7a" />
    {/* Candy dispenser chute */}
    <rect x="26" y="64" width="44" height="22" rx="8" fill="#2d2066" />
    <circle cx="38" cy="78" r="6" fill={colorA} stroke="white" strokeWidth="1.5" />
    <circle cx="52" cy="78" r="6" fill={colorC} stroke="white" strokeWidth="1.5" />
    <circle cx="64" cy="78" r="5" fill="#70f5a0" stroke="white" strokeWidth="1.5" />
  </svg>
);

const Sparkle: React.FC<{ size?: number; color?: string }> = ({ size = 16, color = '#ffffff' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <path
      d="M12 1 L14.6 9.4 L23 12 L14.6 14.6 L12 23 L9.4 14.6 L1 12 L9.4 9.4 Z"
      fill={color}
    />
  </svg>
);

// Deterministic floating polyomino crystals per world, placed in open pockets away from landmarks
const PIECE_PROPS = (() => {
  const rand = seededRandom(42);
  const shapes = PIECES_TEMPLATE.filter(p => p.size >= 3 && p.size <= 4 && !p.shape.some(c => c.bridge));
  const slots: { side: 'left' | 'right'; yPct: number }[] = [
    { side: 'left', yPct: 26 },
    { side: 'right', yPct: 47 },
    { side: 'right', yPct: 72 },
  ];
  return Array.from({ length: 10 }, () =>
    slots.map((slot, j) => ({
      piece: shapes[Math.floor(rand() * shapes.length)],
      player: (j % 2 === 0 ? 1 : 2) as 1 | 2,
      side: slot.side,
      yPct: slot.yPct,
      size: 36 + Math.floor(rand() * 10),
      rot: Math.floor(rand() * 30) - 15,
    }))
  );
})();

interface WorldBackdropProps {
  worldIndex: number;
  top: number;
  height: number;
}

export const WorldBackdrop: React.FC<WorldBackdropProps> = ({ worldIndex, top, height }) => {
  const pal = WORLD_PALETTES[worldIndex % WORLD_PALETTES.length];
  const pieces = PIECE_PROPS[worldIndex % PIECE_PROPS.length];

  return (
    <div
      className="absolute left-0 right-0 overflow-hidden pointer-events-none"
      style={{ top, height, background: pal.bg }}
      aria-hidden
    >
      {/* Subtle animated geometric sparkle/block texture */}
      <div className="absolute inset-0 opacity-[0.12] bg-pattern" />

      {/* Layered rolling hills along the left and right edges framing the central valley */}
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 400 1100"
        preserveAspectRatio="none"
        aria-hidden
      >
        {/* Distant soft hills */}
        <path
          d="M-30 160 C70 110 110 240 60 360 C15 470 95 570 50 710 C10 830 95 920 40 1120 L-30 1120 Z"
          fill={pal.hillBack}
          opacity="0.55"
        />
        <path
          d="M430 90 C320 140 290 270 345 390 C395 500 305 620 350 760 C395 890 315 980 360 1120 L430 1120 Z"
          fill={pal.hillBack}
          opacity="0.55"
        />
        {/* Foreground lush curved hills with sunlit rims */}
        <path
          d="M-30 270 C55 245 85 335 42 435 C5 520 75 640 30 770 C-5 870 70 970 25 1120 L-30 1120 Z"
          fill={pal.hillFront}
          opacity="0.52"
        />
        <path
          d="M430 210 C340 235 315 340 360 445 C400 540 325 655 370 790 C405 900 330 990 380 1120 L430 1120 Z"
          fill={pal.hillFront}
          opacity="0.52"
        />
        {/* Soft sunlit hill crests */}
        <ellipse cx="45" cy="960" rx="95" ry="52" fill={pal.hillRim} opacity="0.22" />
        <ellipse cx="360" cy="520" rx="85" ry="48" fill={pal.hillRim} opacity="0.22" />
        <ellipse cx="55" cy="210" rx="80" ry="44" fill={pal.hillRim} opacity="0.2" />
      </svg>

      {/* Fluffy illustrated clouds */}
      <div className="absolute -left-6 top-[7%] opacity-90">
        <FluffyCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.95} />
      </div>
      <div className="absolute -right-5 top-[28%] opacity-90">
        <FluffyCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.85} flip />
      </div>
      <div className="absolute -left-4 top-[62%] opacity-85">
        <FluffyCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.8} />
      </div>
      <div className="absolute -right-6 top-[84%] opacity-90">
        <FluffyCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.95} flip />
      </div>

      {/* Whimsical Candy Landmarks placed along alternating edges */}
      <div className="absolute right-1 top-[11%] float-slow">
        <CandyFactoryMachine colorA={pal.propA} colorB={pal.propB} colorC={pal.propC} />
      </div>
      <div className="absolute left-1 top-[37%]">
        <CandyTower colorA={pal.propA} colorB={pal.propB} colorC={pal.propC} />
      </div>
      <div className="absolute right-2 top-[58%]">
        <LollipopTree colorA={pal.propA} colorB="#ffffff" scale={0.95} />
      </div>
      <div className="absolute left-2 top-[76%]">
        <CandyTower colorA={pal.propC} colorB={pal.propA} colorC={pal.propB} flip />
      </div>
      <div className="absolute left-3 top-[15%]">
        <LollipopTree colorA={pal.propB} colorB={pal.propC} scale={0.72} />
      </div>

      {/* Signature floating Polybound polyomino gems */}
      {pieces.map((p, idx) => (
        <div
          key={idx}
          className="absolute opacity-85 drop-shadow-[0_5px_4px_rgba(35,12,75,0.22)]"
          style={{
            top: `${p.yPct}%`,
            [p.side]: 12,
            transform: `rotate(${p.rot}deg)`,
          }}
        >
          <PieceGlyph piece={p.piece} player={p.player} size={p.size} />
        </div>
      ))}

      {/* Twinkling magical sparkles */}
      <div className="absolute left-[14%] top-[14%] opacity-85"><Sparkle size={14} color="#ffffff" /></div>
      <div className="absolute right-[18%] top-[42%] opacity-80"><Sparkle size={18} color="#fff7b8" /></div>
      <div className="absolute left-[18%] top-[53%] opacity-75"><Sparkle size={12} color="#ffffff" /></div>
      <div className="absolute right-[14%] top-[73%] opacity-85"><Sparkle size={16} color="#fff7b8" /></div>
      <div className="absolute left-[11%] top-[90%] opacity-80"><Sparkle size={14} color="#ffffff" /></div>

      {/* Soft fluffy cloud-bank seam at the bottom of worlds 2..10 so world transitions blend organically */}
      {worldIndex > 0 && (
        <svg
          className="absolute bottom-0 left-0 right-0 w-full h-11"
          viewBox="0 0 400 44"
          preserveAspectRatio="none"
          aria-hidden
        >
          <path
            d="M0 44 L0 26 Q32 8 68 24 Q108 4 152 24 Q200 6 248 24 Q292 4 336 24 Q370 10 400 26 L400 44 Z"
            fill="#ffffff"
            opacity="0.42"
          />
          <path
            d="M0 44 L0 33 Q45 18 92 32 Q145 16 200 32 Q255 16 310 32 Q358 18 400 33 L400 44 Z"
            fill="#ffffff"
            opacity="0.58"
          />
        </svg>
      )}
    </div>
  );
};

// Festive Candy-Crush-style arched ribbon banner for the active world / zone transitions
export const WorldRibbon: React.FC<{
  worldIndex: number;
  name: string;
  progressText?: string;
  compact?: boolean;
}> = ({ worldIndex, name, progressText, compact = false }) => {
  const pal = WORLD_PALETTES[worldIndex % WORLD_PALETTES.length];
  return (
    <div className={`relative inline-flex items-center justify-center select-none ${compact ? 'scale-95' : ''}`}>
      {/* Left swallowtail ribbon end */}
      <svg
        viewBox="0 0 28 32"
        className="w-6 h-7 -mr-2.5 translate-y-[2px] drop-shadow-[0_3px_2px_rgba(30,10,70,0.28)]"
        aria-hidden
      >
        <path d="M28 4 L2 4 L10 16 L2 28 L28 28 Z" fill={pal.bannerTail} stroke="white" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>

      {/* Main ribbon plaque */}
      <div
        className="relative z-10 flex items-center gap-2.5 px-4 py-1.5 rounded-full whitespace-nowrap"
        style={{
          background: pal.bannerBg,
          color: pal.bannerInk,
          boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.55), 0 0 0 2.5px #ffffff, 0 5px 0 rgba(35,15,85,0.32), 0 8px 16px rgba(35,15,85,0.22)',
        }}
      >
        <span className="font-display text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-black/15">
          W{worldIndex + 1}
        </span>
        <span className="font-display text-[16px] leading-none tracking-wide" style={{ textShadow: pal.bannerInk === '#ffffff' ? '0 1.5px 0 rgba(20,8,60,0.32)' : 'none' }}>
          {name}
        </span>
        {progressText && (
          <span className="font-display text-[12px] leading-none px-2 py-0.5 rounded-full bg-white/25">
            {progressText}
          </span>
        )}
      </div>

      {/* Right swallowtail ribbon end */}
      <svg
        viewBox="0 0 28 32"
        className="w-6 h-7 -ml-2.5 translate-y-[2px] drop-shadow-[0_3px_2px_rgba(30,10,70,0.28)]"
        aria-hidden
      >
        <path d="M0 4 L26 4 L18 16 L26 28 L0 28 Z" fill={pal.bannerTail} stroke="white" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
    </div>
  );
};
