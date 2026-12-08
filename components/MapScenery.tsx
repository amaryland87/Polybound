import React from 'react';
import { WORLD_LANDMARKS } from './WorldLandmarks';

export interface WorldPalette {
  bg: string;           // multi-stop sky/horizon gradient
  hillDeep: string;     // deepest terraced ridge shadow
  hillBack: string;     // distant terraced hill
  hillFront: string;    // nearer terraced hill / sunlit meadow
  hillRim: string;      // sunlit rim highlight
  valley: string;       // broad recessed canyon/valley fill
  tileA: string;        // Polybound mosaic path primary tile color
  tileB: string;        // Polybound mosaic path secondary tile accent
  cloudTop: string;
  cloudBot: string;
  padTop: string;       // upcoming (locked) 3D pedestal top
  padBot: string;       // upcoming pedestal bottom
  padLip: string;       // upcoming pedestal 3D cylindrical rim
  padText: string;      // upcoming pedestal number color
  bannerBg: string;     // world crest banner gradient
  bannerInk: string;
  bannerTail: string;
  // Enhanced diorama terrain & atmosphere fields
  water: string;        // winding river / lagoon / lava / cloud-sea
  waterHi: string;      // shimmering water highlight
  peakCap: string;      // snow / crystal / sunlit mountain cap
  accent1: string;      // biome flora / blossom / gem accent 1
  accent2: string;      // biome flora / blossom / gem accent 2
  moteColor: string;    // ambient drifting particle color
  cliff: string;        // rich earth/rock cliff underside lip beneath bright terraces
  foliageLight: string; // sunlit stylized tree/bush canopy
  foliageDark: string;  // shaded tree/bush canopy
  terrainKind: 'meadow' | 'lagoon' | 'alpine' | 'reef' | 'crystal' | 'canyon' | 'garden' | 'astral' | 'volcano' | 'citadel';
}

export const WORLD_PALETTES: WorldPalette[] = [
  // 0: Candy Sky — bright cerulean sky, lush sunlit emerald-lime meadows & snowy sky peaks
  {
    bg: 'linear-gradient(180deg, #38b6ff 0%, #6cd4ff 42%, #9be8ff 74%, #c6f3ff 100%)',
    hillDeep: '#247a3f',
    hillBack: '#39a853',
    hillFront: '#63d158',
    hillRim: '#e9ffba',
    valley: '#fff6e0',
    tileA: '#f59e0b',
    tileB: '#ffe082',
    cloudTop: '#ffffff',
    cloudBot: '#cfe8ff',
    padTop: '#899bb8',
    padBot: '#5c6e8c',
    padLip: '#37445e',
    padText: '#f4f8ff',
    bannerBg: 'linear-gradient(180deg, #4f9dff 0%, #2b5be0 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#1c3ea8',
    water: '#2ec4ff',
    waterHi: '#c4f4ff',
    peakCap: '#ffffff',
    accent1: '#ff6b9d',
    accent2: '#ffd93d',
    moteColor: '#fff9c4',
    cliff: '#8c5128',
    foliageLight: '#5ee062',
    foliageDark: '#1f8a3f',
    terrainKind: 'meadow',
  },
  // 1: Lime Lagoon — sunlit turquoise waters, terraced jade islands & golden sandbars
  {
    bg: 'linear-gradient(180deg, #2ad4c9 0%, #4ee6d4 45%, #8ef5e4 78%, #b9fff0 100%)',
    hillDeep: '#0d6b4e',
    hillBack: '#1c9c6b',
    hillFront: '#46cc7a',
    hillRim: '#d4ffb8',
    valley: '#fff5d6',
    tileA: '#e89d2c',
    tileB: '#ffe094',
    cloudTop: '#ffffff',
    cloudBot: '#c6f7ee',
    padTop: '#6b9e96',
    padBot: '#42736b',
    padLip: '#244a44',
    padText: '#f2fffc',
    bannerBg: 'linear-gradient(180deg, #2ed496 0%, #0e8a5f 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#085c3e',
    water: '#15aabf',
    waterHi: '#b2f7ff',
    peakCap: '#e6fff7',
    accent1: '#ff85b3',
    accent2: '#ffe066',
    moteColor: '#d9ffe8',
    cliff: '#125c4b',
    foliageLight: '#52e088',
    foliageDark: '#0f7a53',
    terrainKind: 'lagoon',
  },
  // 2: Peach Peaks — warm apricot sunset sky, rich rose-terracotta peaks with crisp snow & sunlit grass
  {
    bg: 'linear-gradient(180deg, #ffb87a 0%, #ff9982 48%, #f27983 82%, #e06377 100%)',
    hillDeep: '#8c2f39',
    hillBack: '#c44d56',
    hillFront: '#e87a64',
    hillRim: '#ffecd1',
    valley: '#fff3e0',
    tileA: '#f59e0b',
    tileB: '#ffd89b',
    cloudTop: '#fffaf2',
    cloudBot: '#ffc9b5',
    padTop: '#a87272',
    padBot: '#7a484c',
    padLip: '#4f282d',
    padText: '#fff5f2',
    bannerBg: 'linear-gradient(180deg, #ff9161 0%, #d94652 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#9e2634',
    water: '#56c2ff',
    waterHi: '#dcf4ff',
    peakCap: '#fffaf5',
    accent1: '#ffe066',
    accent2: '#7ce38b',
    moteColor: '#ffeed1',
    cliff: '#6e222b',
    foliageLight: '#ff9e7d',
    foliageDark: '#b83c48',
    terrainKind: 'alpine',
  },
  // 3: Bubblegum Bay — sparkling ocean azure, golden sandy coral atolls & pink reef blooms
  {
    bg: 'linear-gradient(180deg, #2ea8ff 0%, #56c4ff 48%, #8ae0ff 82%, #b5f0ff 100%)',
    hillDeep: '#b8742a',
    hillBack: '#e3a249',
    hillFront: '#fad07a',
    hillRim: '#fff7d6',
    valley: '#fff8e6',
    tileA: '#ff6b9d',
    tileB: '#ffc2d6',
    cloudTop: '#ffffff',
    cloudBot: '#c7ecff',
    padTop: '#769cb8',
    padBot: '#4c718f',
    padLip: '#2c4963',
    padText: '#f0faff',
    bannerBg: 'linear-gradient(180deg, #47bfff 0%, #1d72d6 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#114a96',
    water: '#1e90e8',
    waterHi: '#b3ebff',
    peakCap: '#fff4d4',
    accent1: '#ff6ba9',
    accent2: '#5ce6b8',
    moteColor: '#e0f8ff',
    cliff: '#9e5d1e',
    foliageLight: '#5ce69d',
    foliageDark: '#1b9967',
    terrainKind: 'reef',
  },
  // 4: Grape Grove — enchanted twilight sky, velvety amethyst hills & bioluminescent teal-gold flora
  {
    bg: 'linear-gradient(180deg, #8b5cf6 0%, #a875ff 46%, #c79cff 80%, #dfc2ff 100%)',
    hillDeep: '#3d1c7a',
    hillBack: '#5e32a8',
    hillFront: '#7d4fd1',
    hillRim: '#f0dbff',
    valley: '#f7edff',
    tileA: '#f5b700',
    tileB: '#ffe88a',
    cloudTop: '#ffffff',
    cloudBot: '#dec4ff',
    padTop: '#8a74b8',
    padBot: '#5f498f',
    padLip: '#3a2763',
    padText: '#f8f2ff',
    bannerBg: 'linear-gradient(180deg, #ad73ff 0%, #6d2ed1 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#461796',
    water: '#45d9d9',
    waterHi: '#c4ffff',
    peakCap: '#f5e8ff',
    accent1: '#52f2c8',
    accent2: '#ffd93d',
    moteColor: '#99ffe6',
    cliff: '#2b125c',
    foliageLight: '#b37aff',
    foliageDark: '#4f249e',
    terrainKind: 'crystal',
  },
  // 5: Mint Mesa — crisp desert turquoise sky, warm terracotta sandstone mesas & oasis pools
  {
    bg: 'linear-gradient(180deg, #4ad9d9 0%, #7bece0 48%, #b3f7eb 82%, #d9fff7 100%)',
    hillDeep: '#9e4728',
    hillBack: '#cc683b',
    hillFront: '#eb9052',
    hillRim: '#ffe5ba',
    valley: '#fff6e3',
    tileA: '#1eb8b5',
    tileB: '#99f2eb',
    cloudTop: '#ffffff',
    cloudBot: '#c9f5f0',
    padTop: '#9c8678',
    padBot: '#705a4d',
    padLip: '#47362c',
    padText: '#fff8f2',
    bannerBg: 'linear-gradient(180deg, #3fd4cc 0%, #13858a 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#0a595e',
    water: '#22c7c7',
    waterHi: '#c7ffff',
    peakCap: '#ffebd1',
    accent1: '#4ade80',
    accent2: '#ff6b9d',
    moteColor: '#fff4cc',
    cliff: '#752f16',
    foliageLight: '#4ade80',
    foliageDark: '#15803d',
    terrainKind: 'canyon',
  },
  // 6: Berry Bluffs — pastel rose sky, lush garden-emerald bluffs & crimson blossom terraces
  {
    bg: 'linear-gradient(180deg, #ff99cc 0%, #ffb5db 46%, #ffd1e8 80%, #ffe8f3 100%)',
    hillDeep: '#276e3f',
    hillBack: '#3e9956',
    hillFront: '#62c46c',
    hillRim: '#e0ffc4',
    valley: '#fff5fa',
    tileA: '#e84393',
    tileB: '#ffb3d9',
    cloudTop: '#ffffff',
    cloudBot: '#ffcce6',
    padTop: '#a67b94',
    padBot: '#785068',
    padLip: '#4d2c40',
    padText: '#fff2f8',
    bannerBg: 'linear-gradient(180deg, #f564ad 0%, #b31e6a 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#7d1048',
    water: '#5cc8ff',
    waterHi: '#dcf4ff',
    peakCap: '#fff0f7',
    accent1: '#ff477e',
    accent2: '#ffd93d',
    moteColor: '#ffd6ec',
    cliff: '#6b2a42',
    foliageLight: '#7ce878',
    foliageDark: '#268043',
    terrainKind: 'garden',
  },
  // 7: Licorice Lane — deep starlit astral indigo sky, velvet cosmic ridges & neon cyan-gold stardust
  {
    bg: 'linear-gradient(180deg, #1b1742 0%, #2d2666 48%, #41378a 82%, #5347a6 100%)',
    hillDeep: '#120e2e',
    hillBack: '#241e54',
    hillFront: '#38307a',
    hillRim: '#9d94f0',
    valley: '#e6e2ff',
    tileA: '#38bdf8',
    tileB: '#a5f3fc',
    cloudTop: '#9c94e8',
    cloudBot: '#504799',
    padTop: '#6c66a3',
    padBot: '#464078',
    padLip: '#27224d',
    padText: '#f0eeff',
    bannerBg: 'linear-gradient(180deg, #6960b8 0%, #342c75 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#1e184f',
    water: '#38bdf8',
    waterHi: '#bae6fd',
    peakCap: '#c4bfff',
    accent1: '#38bdf8',
    accent2: '#ffd93d',
    moteColor: '#fff5b8',
    cliff: '#0c0921',
    foliageLight: '#6b63c9',
    foliageDark: '#251e61',
    terrainKind: 'astral',
  },
  // 8: Ember Falls — smoky twilight-amber sky, dark volcanic basalt cliffs & glowing molten rivers
  {
    bg: 'linear-gradient(180deg, #ff9947 0%, #e85d35 48%, #b02e26 82%, #7d1b22 100%)',
    hillDeep: '#33161c',
    hillBack: '#542329',
    hillFront: '#753334',
    hillRim: '#ffb870',
    valley: '#fff0db',
    tileA: '#ff8800',
    tileB: '#ffd166',
    cloudTop: '#ffd9b3',
    cloudBot: '#c46049',
    padTop: '#8f6158',
    padBot: '#613c36',
    padLip: '#3b201c',
    padText: '#fff3eb',
    bannerBg: 'linear-gradient(180deg, #f58838 0%, #b82d16 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#801a0a',
    water: '#ff7b00',
    waterHi: '#fff08a',
    peakCap: '#ffaa44',
    accent1: '#ffd93d',
    accent2: '#ff5400',
    moteColor: '#ffe07d',
    cliff: '#210c10',
    foliageLight: '#9e4433',
    foliageDark: '#471b1c',
    terrainKind: 'volcano',
  },
  // 9: Golden Core — sovereign sunlit blue-gold sky, ivory marble cloud terraces & gilded hills
  {
    bg: 'linear-gradient(180deg, #4db8ff 0%, #8cd9ff 36%, #ffe699 74%, #ffca47 100%)',
    hillDeep: '#9e5d06',
    hillBack: '#cf8411',
    hillFront: '#f2b129',
    hillRim: '#fff9d6',
    valley: '#fffdf0',
    tileA: '#f59e0b',
    tileB: '#fff099',
    cloudTop: '#ffffff',
    cloudBot: '#ffe6a3',
    padTop: '#d4b46a',
    padBot: '#a68238',
    padLip: '#6e5118',
    padText: '#fffdf5',
    bannerBg: 'linear-gradient(180deg, #ffd43b 0%, #cf7900 100%)',
    bannerInk: '#5c3000',
    bannerTail: '#945200',
    water: '#5cc8ff',
    waterHi: '#ffffff',
    peakCap: '#ffffff',
    accent1: '#ff6b9d',
    accent2: '#38bdf8',
    moteColor: '#ffffff',
    cliff: '#7a4504',
    foliageLight: '#ffe066',
    foliageDark: '#c97e08',
    terrainKind: 'citadel',
  },
];

// ---- Lush Multi-Puff Sculpted Clouds (Cookie Jam / Panda Pop style) ----

const SculptedCloud: React.FC<{ top: string; bot: string; scale?: number; flip?: boolean }> = ({
  top, bot, scale = 1, flip = false,
}) => {
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const gradId = `cl-${uid}`;
  return (
    <svg
      viewBox="0 0 150 80"
      style={{ width: 142 * scale, height: 76 * scale, transform: flip ? 'scaleX(-1)' : undefined }}
      aria-hidden
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={top} />
          <stop offset="62%" stopColor={top} />
          <stop offset="100%" stopColor={bot} />
        </linearGradient>
      </defs>
      {/* Soft cast shadow under cloud */}
      <ellipse cx="76" cy="68" rx="56" ry="9" fill="rgba(20,16,60,0.12)" />
      {/* Fluffy multi-puff silhouette */}
      <path
        d="M24 62 C10 62 4 51 10 40 C13 33 21 30 28 31 C31 17 45 9 60 13 C69 5 87 6 96 18 C106 14 120 20 123 32 C135 33 143 43 138 53 C134 60 125 62 116 62 Z"
        fill={`url(#${gradId})`}
      />
      {/* Warm cream inner puffs for plump storybook volume */}
      <path
        d="M34 34 C37 22 49 16 60 19 M69 16 C77 11 89 13 94 21 M103 25 C111 23 118 27 120 35"
        fill="none"
        stroke="white"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.82"
      />
      {/* Gentle bottom crease curl */}
      <path
        d="M36 55 Q54 49 70 55 Q90 48 112 55"
        fill="none"
        stroke={bot}
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
};

// Soft atmospheric mist + layered fluffy cloud banks covering locked worlds (no hard-edged ovals)
const LockedCloudFog: React.FC<{ top: string; bot: string }> = ({ top, bot }) => (
  <div className="absolute inset-0 pointer-events-none z-[2]" aria-hidden>
    {/* Feathered atmospheric mist veiling upper unexplored territory */}
    <div
      className="absolute inset-0"
      style={{
        background: `linear-gradient(180deg, ${top}88 0%, ${bot}38 45%, transparent 88%)`,
      }}
    />
    {/* Layered fluffy storybook clouds tucked along the upper margins */}
    <div className="absolute -left-10 top-[2%] opacity-90">
      <SculptedCloud top={top} bot={bot} scale={1.25} />
    </div>
    <div className="absolute -right-12 top-[9%] opacity-85">
      <SculptedCloud top={top} bot={bot} scale={1.15} flip />
    </div>
    <div className="absolute -left-12 top-[34%] opacity-75">
      <SculptedCloud top={top} bot={bot} scale={1.05} />
    </div>
    <div className="absolute -right-12 top-[52%] opacity-70">
      <SculptedCloud top={top} bot={bot} scale={1.0} flip />
    </div>
  </div>
);

const Sparkle: React.FC<{ size?: number; color?: string }> = ({ size = 16, color = '#ffffff' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <path d="M12 1 L14.6 9.4 L23 12 L14.6 14.6 L12 23 L9.4 14.6 L1 12 L9.4 9.4 Z" fill={color} />
  </svg>
);

// Deterministic per-world ambient motes (petals, fireflies, snow, bubbles, embers, starlight)
const AMBIENT_MOTES = [
  { left: '12%', top: '12%', size: 8, dur: '5.2s', delay: '0s', mx: '10px', my: '-16px' },
  { left: '84%', top: '21%', size: 6, dur: '6.4s', delay: '1.1s', mx: '-12px', my: '-18px' },
  { left: '22%', top: '37%', size: 7, dur: '5.8s', delay: '2.2s', mx: '14px', my: '-12px' },
  { left: '78%', top: '48%', size: 9, dur: '4.9s', delay: '0.7s', mx: '-10px', my: '-20px' },
  { left: '16%', top: '64%', size: 6, dur: '6.1s', delay: '1.8s', mx: '12px', my: '-14px' },
  { left: '86%', top: '76%', size: 8, dur: '5.4s', delay: '0.4s', mx: '-14px', my: '-16px' },
  { left: '28%', top: '87%', size: 7, dur: '6.6s', delay: '2.6s', mx: '9px', my: '-15px' },
  { left: '70%', top: '92%', size: 6, dur: '5.0s', delay: '1.5s', mx: '-8px', my: '-12px' },
];

interface WorldBackdropProps {
  worldIndex: number;
  top: number;
  height: number;
  isLocked?: boolean;
}

export const WorldBackdrop = React.memo<WorldBackdropProps>(({ worldIndex, top, height, isLocked = false }) => {
  const pal = WORLD_PALETTES[worldIndex % WORLD_PALETTES.length];
  const landmarks = WORLD_LANDMARKS[worldIndex % WORLD_LANDMARKS.length];
  const isNight = pal.terrainKind === 'astral' || pal.terrainKind === 'volcano';
  const hasPeaks = pal.terrainKind === 'alpine' || pal.terrainKind === 'meadow' || pal.terrainKind === 'volcano' || pal.terrainKind === 'canyon';

  return (
    <div
      className="absolute left-0 right-0 overflow-hidden pointer-events-none"
      style={{ top, height, background: pal.bg }}
      aria-hidden
    >
      {/* Subtle geometric tile backdrop pattern */}
      <div className="absolute inset-0 opacity-[0.07] bg-pattern" />

      {/* Warm sunlit radial sky dome + soft storybook god-rays */}
      <div
        className="absolute inset-0"
        style={{
          background:
            `radial-gradient(ellipse 90% 34% at 50% 6%, rgba(255,255,255,${isNight ? 0.16 : 0.36}) 0%, rgba(255,255,255,0) 70%), ` +
            `linear-gradient(125deg, rgba(255,255,255,0) 16%, rgba(255,255,255,0.12) 25%, rgba(255,255,255,0) 34%, rgba(255,255,255,0) 56%, rgba(255,255,255,0.1) 65%, rgba(255,255,255,0) 74%)`,
        }}
      />

      {/* Full-width 3/4-perspective illustrated diorama landscape */}
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 400 1100"
        preserveAspectRatio="none"
        aria-hidden
      >
        <defs>
          <linearGradient id={`hill-back-${worldIndex}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.hillRim} stopOpacity="0.55" />
            <stop offset="16%" stopColor={pal.hillBack} stopOpacity="1" />
            <stop offset="100%" stopColor={pal.hillDeep} stopOpacity="1" />
          </linearGradient>
          <linearGradient id={`hill-front-${worldIndex}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.hillRim} stopOpacity="0.65" />
            <stop offset="14%" stopColor={pal.hillFront} stopOpacity="1" />
            <stop offset="100%" stopColor={pal.hillBack} stopOpacity="1" />
          </linearGradient>
          <linearGradient id={`water-${worldIndex}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={pal.waterHi} stopOpacity="0.85" />
            <stop offset="45%" stopColor={pal.water} stopOpacity="0.95" />
            <stop offset="100%" stopColor={pal.hillDeep} stopOpacity="0.7" />
          </linearGradient>
          {/* Subtle storybook painterly stipple texture */}
          <pattern id={`grain-${worldIndex}`} width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="5" cy="7" r="1.2" fill="#ffffff" opacity="0.09" />
            <circle cx="19" cy="14" r="1.5" fill={pal.hillDeep} opacity="0.08" />
            <circle cx="11" cy="23" r="1.1" fill="#ffffff" opacity="0.07" />
            <circle cx="24" cy="4" r="1.3" fill={pal.hillDeep} opacity="0.06" />
          </pattern>
        </defs>

        {/* Distant mountain / peak silhouettes near upper horizon of each world */}
        {hasPeaks ? (
          <g opacity="0.88">
            <path
              d="M-10 230 L68 78 L150 210 L238 96 L332 220 L410 118 L410 340 L-10 340 Z"
              fill={pal.hillDeep}
              opacity="0.55"
            />
            {/* Sunlit snow / frosting / crystal caps */}
            <path
              d="M68 78 L46 122 Q60 114 70 124 Q82 112 94 124 Z"
              fill={pal.peakCap}
              opacity="0.9"
            />
            <path
              d="M238 96 L216 138 Q230 130 242 140 Q254 128 266 140 Z"
              fill={pal.peakCap}
              opacity="0.84"
            />
          </g>
        ) : (
          <g opacity="0.58">
            <path
              d="M-10 220 Q90 125 205 190 Q315 110 410 185 L410 330 L-10 330 Z"
              fill={pal.hillDeep}
            />
          </g>
        )}

        {/* Full-width rolling mid-ground terraced hills (crossing BEHIND the road) */}
        <path
          d="M-20 265 C75 205 170 285 275 235 C340 205 385 225 420 250 L420 560 L-20 560 Z"
          fill={`url(#hill-back-${worldIndex})`}
          stroke={pal.hillRim}
          strokeOpacity="0.55"
          strokeWidth="4"
        />

        {/* Upper winding river / lagoon / lava stream with earthen bank lip */}
        <g>
          <path
            d="M-25 412 C85 367 180 457 290 417 C345 397 385 412 425 432 L425 504 C375 486 335 470 280 490 C170 528 80 440 -25 486 Z"
            fill={pal.cliff}
            opacity="0.55"
          />
          <path
            d="M-25 422 C85 377 180 467 290 427 C345 407 385 422 425 442 L425 496 C375 478 335 462 280 482 C170 520 80 432 -25 478 Z"
            fill={`url(#water-${worldIndex})`}
          />
          {/* Sunlit river bank rim */}
          <path
            d="M-25 422 C85 377 180 467 290 427 C345 407 385 422 425 442"
            fill="none"
            stroke={pal.hillRim}
            strokeWidth="4"
            opacity="0.65"
          />
          {/* Shimmering water highlights */}
          <path
            d="M35 438 Q68 426 102 438 M175 466 Q212 456 246 464 M310 450 Q342 440 372 450"
            fill="none"
            stroke={pal.waterHi}
            strokeWidth="3.5"
            strokeLinecap="round"
            className="map-shimmer"
          />
        </g>

        {/* Central lush terraced meadow with rich Cookie-Jam-style cliff underside */}
        <path
          d="M-20 520 C75 470 165 535 265 495 C335 468 380 488 420 512 L420 830 L-20 830 Z"
          fill={`url(#hill-front-${worldIndex})`}
          stroke={pal.hillRim}
          strokeOpacity="0.68"
          strokeWidth="4.5"
        />

        {/* Sculpted earth/rock cliff ledge dividing mid & lower terraces */}
        <path
          d="M-20 676 C95 636 205 716 315 669 C362 649 395 657 420 673 L420 742 C385 724 355 716 310 736 C200 780 92 704 -20 742 Z"
          fill={pal.cliff}
          opacity="0.48"
        />

        {/* Lower sunlit foreground terrace hills */}
        <path
          d="M-20 756 C82 706 190 791 305 738 C358 714 392 728 420 748 L420 1120 L-20 1120 Z"
          fill={`url(#hill-back-${worldIndex})`}
          stroke={pal.hillRim}
          strokeOpacity="0.58"
          strokeWidth="4.5"
        />
        {/* Foreground cliff lip */}
        <path
          d="M-20 912 C95 867 215 947 325 897 C368 877 398 888 420 904 L420 950 C395 936 365 928 320 946 C210 996 92 918 -20 956 Z"
          fill={pal.cliff}
          opacity="0.42"
        />
        <path
          d="M-20 924 C95 879 215 959 325 909 C368 889 398 900 420 916 L420 1120 L-20 1120 Z"
          fill={`url(#hill-front-${worldIndex})`}
          stroke={pal.hillRim}
          strokeOpacity="0.65"
          strokeWidth="4.5"
        />

        {/* Soft painterly grain overlay across the hills */}
        <rect x="0" y="210" width="400" height="890" fill={`url(#grain-${worldIndex})`} />

        {/* Sunlit hill crest highlights (adds plump 3D painted volume) */}
        <ellipse cx="95" cy="312" rx="82" ry="26" fill={pal.hillRim} opacity="0.22" />
        <ellipse cx="305" cy="565" rx="92" ry="30" fill={pal.hillRim} opacity="0.24" />
        <ellipse cx="115" cy="805" rx="88" ry="28" fill={pal.hillRim} opacity="0.22" />
        <ellipse cx="295" cy="985" rx="96" ry="32" fill={pal.hillRim} opacity="0.22" />

        {/* Stylized storybook micro-scenery: shaded trees, rock outcrops, bushes & flower beds filling bare spaces */}
        <g>
          {/* Small distant trees perched along the upper-left ridge */}
          {[
            { x: 34, y: 274, s: 0.72 },
            { x: 64, y: 264, s: 0.85 },
            { x: 92, y: 278, s: 0.68 },
            { x: 356, y: 296, s: 0.76 },
            { x: 378, y: 310, s: 0.64 },
          ].map((tr, i) => (
            <g key={`dt-${i}`} transform={`translate(${tr.x} ${tr.y}) scale(${tr.s})`}>
              <ellipse cx="0" cy="15" rx="14" ry="5" fill="rgba(16,12,48,0.22)" />
              <rect x="-3.5" y="2" width="7" height="13" rx="2.5" fill={pal.cliff} />
              <circle cx="-7" cy="-3" r="10" fill={pal.foliageDark} />
              <circle cx="7" cy="-3" r="10" fill={pal.foliageDark} />
              <circle cx="0" cy="-11" r="12" fill={pal.foliageLight} />
              <path d="M-6 -16 Q0 -21 6 -16" fill="none" stroke={pal.hillRim} strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
            </g>
          ))}

          {/* Medium plush tree clusters & rock outcrops flanking the right & left mid-hillsides */}
          {[
            { x: 364, y: 545, s: 0.96 },
            { x: 334, y: 562, s: 0.76 },
            { x: 368, y: 780, s: 0.92 },
            { x: 340, y: 800, s: 0.74 },
            { x: 38, y: 404, s: 0.84 },
            { x: 360, y: 974, s: 0.98 },
            { x: 326, y: 992, s: 0.78 },
            { x: 42, y: 968, s: 0.94 },
            { x: 74, y: 988, s: 0.76 },
          ].map((tr, i) => (
            <g key={`mt-${i}`} transform={`translate(${tr.x} ${tr.y}) scale(${tr.s})`}>
              <ellipse cx="0" cy="17" rx="17" ry="6" fill="rgba(16,12,48,0.26)" />
              <rect x="-4" y="2" width="8" height="15" rx="3" fill={pal.cliff} />
              <circle cx="-9" cy="-4" r="11.5" fill={pal.foliageDark} />
              <circle cx="9" cy="-4" r="11.5" fill={pal.foliageDark} />
              <circle cx="0" cy="-13" r="13.5" fill={pal.foliageLight} />
              <circle cx="-4" cy="-16" r="4" fill={pal.hillRim} opacity="0.38" />
              {i % 2 === 0 && (
                <>
                  <circle cx="-6" cy="-7" r="2.2" fill={pal.accent1} />
                  <circle cx="6" cy="-10" r="2" fill={pal.accent2} />
                </>
              )}
            </g>
          ))}

          {/* Sculpted mossy rock outcrops */}
          {[
            { x: 162, y: 344, s: 0.85 },
            { x: 248, y: 530, s: 0.9 },
            { x: 175, y: 760, s: 0.88 },
            { x: 244, y: 942, s: 0.92 },
          ].map((rk, i) => (
            <g key={`rk-${i}`} transform={`translate(${rk.x} ${rk.y}) scale(${rk.s})`}>
              <ellipse cx="0" cy="7" rx="18" ry="5.5" fill="rgba(16,12,48,0.2)" />
              <path d="M-15 6 C-15 -6 -4 -10 5 -8 C13 -6 17 0 15 6 Z" fill={pal.cliff} opacity="0.72" />
              <path d="M-12 4 C-11 -4 -3 -7 4 -5 C9 -4 12 0 11 4 Z" fill={pal.hillRim} opacity="0.35" />
            </g>
          ))}

          {/* Lush foreground shrubs & bright flower beds tucked along terrace rims */}
          {[
            { x: 46, y: 356 },
            { x: 294, y: 406 },
            { x: 354, y: 612 },
            { x: 196, y: 636 },
            { x: 48, y: 866 },
            { x: 266, y: 846 },
            { x: 348, y: 1038 },
            { x: 64, y: 1044 },
          ].map((fl, i) => (
            <g key={`fl-${i}`} transform={`translate(${fl.x} ${fl.y})`}>
              <ellipse cx="0" cy="4" rx="22" ry="6" fill="rgba(16,12,48,0.18)" />
              <path d="M-20 3 Q-10 -12 0 -4 Q10 -14 20 3 Z" fill={pal.foliageDark} opacity="0.82" />
              <path d="M-14 2 Q-6 -8 2 -2 Q10 -9 15 2 Z" fill={pal.foliageLight} opacity="0.88" />
              <circle cx="-8" cy="-3" r="3.4" fill={pal.accent1} />
              <circle cx="4" cy="-5" r="3.6" fill={pal.accent2} />
              <circle cx="11" cy="-1" r="2.8" fill="#ffffff" opacity="0.9" />
            </g>
          ))}

          {/* Smooth stepping pebbles & sunlit grass tufts */}
          <ellipse cx="288" cy="318" rx="9" ry="4.5" fill={pal.hillRim} opacity="0.55" />
          <ellipse cx="302" cy="322" rx="5.5" ry="3" fill={pal.hillDeep} opacity="0.35" />
          <ellipse cx="82" cy="618" rx="10" ry="4.8" fill={pal.hillRim} opacity="0.5" />
          <ellipse cx="97" cy="622" rx="6" ry="3.2" fill={pal.hillDeep} opacity="0.32" />
          <ellipse cx="275" cy="856" rx="9" ry="4.5" fill={pal.hillRim} opacity="0.5" />
          <ellipse cx="122" cy="1028" rx="10" ry="4.5" fill={pal.hillRim} opacity="0.48" />
        </g>
      </svg>

      {/* Parallax Cloud Layer — drifts subtly slower than foreground during scroll for 3D depth */}
      <div
        className="absolute inset-0"
        style={{ transform: 'translate3d(0, calc(var(--map-scroll, 0px) * 0.035), 0)' }}
      >
        <div className="absolute -left-8 top-[4%] opacity-92">
          <SculptedCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.96} />
        </div>
        <div className="absolute -right-7 top-[26%] opacity-88">
          <SculptedCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.86} flip />
        </div>
        <div className="absolute -left-7 top-[58%] opacity-86">
          <SculptedCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.82} />
        </div>
        <div className="absolute -right-8 top-[85%] opacity-90">
          <SculptedCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.92} flip />
        </div>
      </div>

      {/* Hero 3D diorama landmarks anchored in the wide inner bends of the road */}
      {landmarks.map((lm, idx) => (
        <div
          key={idx}
          className="absolute"
          style={{
            top: `${lm.topPct}%`,
            ...(lm.xPct !== undefined
              ? { left: `${lm.xPct}%`, transform: 'translateX(-50%)' }
              : { [lm.side]: lm.offset ?? 4 }),
          }}
        >
          {lm.render(pal)}
        </div>
      ))}

      {/* Soft foreground cloud wisps for 3-plane diorama depth */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ transform: 'translate3d(0, calc(var(--map-scroll, 0px) * 0.06), 0)' }}
      >
        <div className="absolute -right-10 top-[18%] opacity-38">
          <SculptedCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.62} flip />
        </div>
        <div className="absolute -left-10 top-[54%] opacity-38">
          <SculptedCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.58} />
        </div>
        <div className="absolute -right-9 top-[73%] opacity-34">
          <SculptedCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.54} flip />
        </div>
      </div>

      {/* Per-biome ambient drifting motes (petals, fireflies, snow, bubbles, embers) */}
      {AMBIENT_MOTES.map((m, idx) => (
        <span
          key={idx}
          className="map-mote absolute rounded-full pointer-events-none"
          style={{
            left: m.left,
            top: m.top,
            width: m.size,
            height: m.size,
            background: idx % 3 === 0 ? pal.accent2 : pal.moteColor,
            boxShadow: `0 0 ${m.size + 4}px ${pal.moteColor}`,
            ['--dur' as string]: m.dur,
            ['--delay' as string]: m.delay,
            ['--mx' as string]: m.mx,
            ['--my' as string]: m.my,
          }}
        />
      ))}

      {/* Twinkling atmospheric sparkles */}
      <div className="absolute left-[14%] top-[15%] opacity-85"><Sparkle size={14} color="#ffffff" /></div>
      <div className="absolute right-[16%] top-[41%] opacity-80"><Sparkle size={16} color="#fff7b8" /></div>
      <div className="absolute left-[17%] top-[55%] opacity-75"><Sparkle size={12} color="#ffffff" /></div>
      <div className="absolute right-[13%] top-[74%] opacity-85"><Sparkle size={15} color="#fff7b8" /></div>

      {/* Illustrated swirling cloud fog veiling locked worlds ahead */}
      {isLocked && <LockedCloudFog top={pal.cloudTop} bot={pal.cloudBot} />}
    </div>
  );
});

// Polybound World Crest Banner with faceted prism icon & swallowtail ribbons
export const WorldRibbon: React.FC<{
  worldIndex: number;
  name: string;
  progressText?: string;
  compact?: boolean;
}> = ({ worldIndex, name, progressText, compact = false }) => {
  const pal = WORLD_PALETTES[worldIndex % WORLD_PALETTES.length];
  return (
    <div className={`relative inline-flex items-center justify-center select-none ${compact ? 'scale-95' : ''}`}>
      {/* Left swallowtail ribbon */}
      <svg
        viewBox="0 0 28 32"
        className="w-6 h-7 -mr-2.5 translate-y-[2px] drop-shadow-[0_3px_2px_rgba(25,10,65,0.3)]"
        aria-hidden
      >
        <path d="M28 4 L2 4 L10 16 L2 28 L28 28 Z" fill={pal.bannerTail} stroke="white" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>

      {/* Main crest plaque */}
      <div
        className="relative z-10 flex items-center gap-2 px-4 py-1.5 rounded-full whitespace-nowrap"
        style={{
          background: pal.bannerBg,
          color: pal.bannerInk,
          boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.55), 0 0 0 2.5px #ffffff, 0 5px 0 rgba(25,12,72,0.34), 0 10px 18px rgba(25,12,72,0.22)',
        }}
      >
        {/* Tiny faceted diamond crest */}
        <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 shrink-0" aria-hidden>
          <polygon points="8,1 15,8 8,15 1,8" fill="#ffe066" stroke="white" strokeWidth="1.5" />
        </svg>
        <span className="font-display text-[11px] uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-black/15">
          W{worldIndex + 1}
        </span>
        <span
          className="font-display text-[16px] leading-none tracking-wide"
          style={{ textShadow: pal.bannerInk === '#ffffff' ? '0 1.5px 0 rgba(20,8,60,0.35)' : 'none' }}
        >
          {name}
        </span>
        {progressText && (
          <span className="font-display text-[12px] leading-none px-2 py-0.5 rounded-full bg-white/25">
            {progressText}
          </span>
        )}
      </div>

      {/* Right swallowtail ribbon */}
      <svg
        viewBox="0 0 28 32"
        className="w-6 h-7 -ml-2.5 translate-y-[2px] drop-shadow-[0_3px_2px_rgba(25,10,65,0.3)]"
        aria-hidden
      >
        <path d="M0 4 L26 4 L18 16 L26 28 L0 28 Z" fill={pal.bannerTail} stroke="white" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
    </div>
  );
};
