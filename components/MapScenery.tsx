import React from 'react';
import { WORLD_LANDMARKS } from './WorldLandmarks';

export interface WorldPalette {
  bg: string;           // multi-stop sky/land gradient
  hillDeep: string;     // deepest terraced ridge shadow
  hillBack: string;     // distant terraced hill
  hillFront: string;    // nearer terraced hill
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
}

export const WORLD_PALETTES: WorldPalette[] = [
  // 0: Candy Sky — crisp cerulean sky & rich periwinkle terraces with high-contrast locked pads
  {
    bg: 'linear-gradient(180deg, #4b8bff 0%, #6b84ff 44%, #8f8cff 78%, #ad9eff 100%)',
    hillDeep: '#4452c7',
    hillBack: '#606ce0',
    hillFront: '#7d87f5',
    hillRim: '#eef3ff',
    valley: '#eef5ff',
    tileA: '#556dff',
    tileB: '#9bb6ff',
    cloudTop: '#ffffff',
    cloudBot: '#cfe0ff',
    padTop: '#6675e8',
    padBot: '#424ec2',
    padLip: '#272f8a',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #5c7dff 0%, #3d4bd4 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#262f9c',
  },
  // 1: Lime Lagoon — terraced jade cliffs & shimmering emerald lagoon pools
  {
    bg: 'linear-gradient(180deg, #5ae0b2 0%, #34c794 50%, #1da67d 100%)',
    hillDeep: '#117a5e',
    hillBack: '#1f9e78',
    hillFront: '#38bf92',
    hillRim: '#c7ffe9',
    valley: '#e6fff6',
    tileA: '#14b88a',
    tileB: '#7bf0c8',
    cloudTop: '#ffffff',
    cloudBot: '#c2f7e4',
    padTop: '#2ea87e',
    padBot: '#187858',
    padLip: '#0e4f39',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #2ed496 0%, #128c64 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#0a5e43',
  },
  // 2: Peach Peaks — sunlit apricot ridges & warm coral alpine terraces
  {
    bg: 'linear-gradient(180deg, #ffc894 0%, #ff9b7d 52%, #eb6c72 100%)',
    hillDeep: '#bd3f4d',
    hillBack: '#df5c62',
    hillFront: '#f78177',
    hillRim: '#ffead6',
    valley: '#fff3eb',
    tileA: '#f26457',
    tileB: '#ffb8a1',
    cloudTop: '#fffaf5',
    cloudBot: '#ffc9b8',
    padTop: '#e0675c',
    padBot: '#b53f43',
    padLip: '#7d222b',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #ff9161 0%, #d94652 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#9e2634',
  },
  // 3: Bubblegum Bay — crisp ocean azure, coral reef islands & sunlit surf
  {
    bg: 'linear-gradient(180deg, #6ed4ff 0%, #3fb5f7 52%, #248ce0 100%)',
    hillDeep: '#155ea8',
    hillBack: '#267bd1',
    hillFront: '#469ee8',
    hillRim: '#d9f5ff',
    valley: '#ebfaff',
    tileA: '#2498f0',
    tileB: '#8ad8ff',
    cloudTop: '#ffffff',
    cloudBot: '#c4ebff',
    padTop: '#3e92e6',
    padBot: '#1f64ba',
    padLip: '#114082',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #47bfff 0%, #1d72d6 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#114a96',
  },
  // 4: Grape Grove — twilight amethyst forest & bioluminescent lavender ridges
  {
    bg: 'linear-gradient(180deg, #c69eff 0%, #9b6cf2 52%, #7542d4 100%)',
    hillDeep: '#4c209e',
    hillBack: '#6836bd',
    hillFront: '#8854db',
    hillRim: '#ecd9ff',
    valley: '#f5edff',
    tileA: '#8b4ef0',
    tileB: '#cfa8ff',
    cloudTop: '#ffffff',
    cloudBot: '#dec4ff',
    padTop: '#8d5be0',
    padBot: '#5d2fb5',
    padLip: '#3a197d',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #ad73ff 0%, #6d2ed1 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#461796',
  },
  // 5: Mint Mesa — turquoise desert plateaus & warm sandstone canyons
  {
    bg: 'linear-gradient(180deg, #7bece0 0%, #44cfc7 52%, #20a6a8 100%)',
    hillDeep: '#116e75',
    hillBack: '#1b8d94',
    hillFront: '#38b5b8',
    hillRim: '#d1fff9',
    valley: '#ebfffd',
    tileA: '#1eb2b5',
    tileB: '#85ede8',
    cloudTop: '#ffffff',
    cloudBot: '#c2f5f2',
    padTop: '#2da6a3',
    padBot: '#167578',
    padLip: '#0c4e52',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #3fd4cc 0%, #13858a 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#0a595e',
  },
  // 6: Berry Bluffs — rose-quartz highlands & crisp crimson-blossom cliffs
  {
    bg: 'linear-gradient(180deg, #ff99cc 0%, #e862a5 52%, #bf3479 100%)',
    hillDeep: '#871850',
    hillBack: '#ad2a6b',
    hillFront: '#d44c8f',
    hillRim: '#ffddf0',
    valley: '#fff0f7',
    tileA: '#db3788',
    tileB: '#ff9ece',
    cloudTop: '#ffffff',
    cloudBot: '#ffc2e0',
    padTop: '#d44890',
    padBot: '#9e2464',
    padLip: '#6b1242',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #f564ad 0%, #b31e6a 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#7d1048',
  },
  // 7: Licorice Lane — deep astral observatory indigo & neon starlight
  {
    bg: 'linear-gradient(180deg, #4b458c 0%, #322c6b 52%, #1f1a4d 100%)',
    hillDeep: '#120f33',
    hillBack: '#211c52',
    hillFront: '#342e73',
    hillRim: '#8d85d6',
    valley: '#d8d4f7',
    tileA: '#6c5ce7',
    tileB: '#b2a8ff',
    cloudTop: '#b9b2f0',
    cloudBot: '#6b63b0',
    padTop: '#968fd4',
    padBot: '#625ba6',
    padLip: '#373170',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #6960b8 0%, #342c75 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#1e184f',
  },
  // 8: Ember Falls — volcanic basalt terraces & molten amber glow
  {
    bg: 'linear-gradient(180deg, #ffb463 0%, #f06e35 52%, #b82f1d 100%)',
    hillDeep: '#75180d',
    hillBack: '#9e2817',
    hillFront: '#cf4827',
    hillRim: '#ffe0b0',
    valley: '#fff2e6',
    tileA: '#e85225',
    tileB: '#ffb27d',
    cloudTop: '#fff5e6',
    cloudBot: '#ffc194',
    padTop: '#ffb680',
    padBot: '#e36f3d',
    padLip: '#9e3418',
    padText: '#ffffff',
    bannerBg: 'linear-gradient(180deg, #f58838 0%, #b82d16 100%)',
    bannerInk: '#ffffff',
    bannerTail: '#801a0a',
  },
  // 9: Golden Core — radiant sovereign gold citadel above sunlit clouds
  {
    bg: 'linear-gradient(180deg, #ffe885 0%, #f7be38 50%, #d9870b 100%)',
    hillDeep: '#9c5800',
    hillBack: '#c47506',
    hillFront: '#e89c17',
    hillRim: '#fff8cf',
    valley: '#fffbe8',
    tileA: '#f09a00',
    tileB: '#ffe07d',
    cloudTop: '#ffffff',
    cloudBot: '#ffe499',
    padTop: '#ffe07d',
    padBot: '#ebad28',
    padLip: '#ab6e05',
    padText: '#6b3b00',
    bannerBg: 'linear-gradient(180deg, #ffd43b 0%, #cf7900 100%)',
    bannerInk: '#5c3000',
    bannerTail: '#945200',
  },
];

// ---- Layered Clouds & Sparkles ----

const SculptedCloud: React.FC<{ top: string; bot: string; scale?: number; flip?: boolean }> = ({
  top, bot, scale = 1, flip = false,
}) => {
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const gradId = `cl-${uid}`;
  return (
    <svg
      viewBox="0 0 120 64"
      style={{ width: 112 * scale, height: 60 * scale, transform: flip ? 'scaleX(-1)' : undefined }}
      aria-hidden
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={top} />
          <stop offset="68%" stopColor={top} />
          <stop offset="100%" stopColor={bot} />
        </linearGradient>
      </defs>
      <path
        d="M20 54 C8 54 3 44 8 34 C11 28 18 25 24 26 C26 14 38 7 51 11 C58 5 73 6 80 16 C88 14 99 19 101 29 C110 30 116 39 112 47 C109 53 102 54 95 54 Z"
        fill={`url(#${gradId})`}
      />
      <path d="M28 28 C30 19 40 13 49 16" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
};

const Sparkle: React.FC<{ size?: number; color?: string }> = ({ size = 16, color = '#ffffff' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <path d="M12 1 L14.6 9.4 L23 12 L14.6 14.6 L12 23 L9.4 14.6 L1 12 L9.4 9.4 Z" fill={color} />
  </svg>
);

interface WorldBackdropProps {
  worldIndex: number;
  top: number;
  height: number;
}

export const WorldBackdrop = React.memo<WorldBackdropProps>(({ worldIndex, top, height }) => {
  const pal = WORLD_PALETTES[worldIndex % WORLD_PALETTES.length];
  const landmarks = WORLD_LANDMARKS[worldIndex % WORLD_LANDMARKS.length];

  return (
    <div
      className="absolute left-0 right-0 overflow-hidden pointer-events-none"
      style={{ top, height, background: pal.bg }}
      aria-hidden
    >
      {/* Subtle geometric tile backdrop pattern */}
      <div className="absolute inset-0 opacity-[0.11] bg-pattern" />

      {/* Atmospheric sunlit radial dome + soft diagonal Candy Crush god-rays */}
      <div
        className="absolute inset-0"
        style={{
          background:
            `radial-gradient(ellipse 85% 38% at 50% 8%, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 70%), ` +
            `linear-gradient(125deg, rgba(255,255,255,0) 18%, rgba(255,255,255,0.12) 26%, rgba(255,255,255,0) 34%, rgba(255,255,255,0) 56%, rgba(255,255,255,0.09) 64%, rgba(255,255,255,0) 72%)`,
        }}
      />

      {/* 3-tier 3D terraced hills with gradient shading & luminous sunlit rims */}
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 400 1100"
        preserveAspectRatio="none"
        aria-hidden
      >
        <defs>
          <linearGradient id={`hill-back-${worldIndex}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.hillRim} stopOpacity="0.45" />
            <stop offset="18%" stopColor={pal.hillBack} stopOpacity="0.95" />
            <stop offset="100%" stopColor={pal.hillDeep} stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id={`hill-front-${worldIndex}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.hillRim} stopOpacity="0.6" />
            <stop offset="14%" stopColor={pal.hillFront} stopOpacity="1" />
            <stop offset="100%" stopColor={pal.hillBack} stopOpacity="1" />
          </linearGradient>
        </defs>

        {/* Tier 1: Distant deep ridge */}
        <path
          d="M-30 120 C75 75 118 220 68 355 C22 475 104 590 56 735 C14 865 98 945 48 1120 L-30 1120 Z"
          fill={pal.hillDeep}
          opacity="0.52"
        />
        <path
          d="M430 80 C315 130 284 265 342 395 C394 510 302 635 352 775 C398 900 310 990 362 1120 L430 1120 Z"
          fill={pal.hillDeep}
          opacity="0.52"
        />

        {/* Tier 2: Mid-ground terraced hill with sunlit rim */}
        <path
          d="M-30 205 C62 175 96 290 52 405 C12 505 86 625 40 760 C4 870 78 960 32 1120 L-30 1120 Z"
          fill={`url(#hill-back-${worldIndex})`}
          stroke={pal.hillRim}
          strokeOpacity="0.32"
          strokeWidth="3"
          opacity="0.72"
        />
        <path
          d="M430 175 C330 205 304 320 352 435 C396 540 316 655 362 790 C402 905 322 995 372 1120 L430 1120 Z"
          fill={`url(#hill-back-${worldIndex})`}
          stroke={pal.hillRim}
          strokeOpacity="0.32"
          strokeWidth="3"
          opacity="0.72"
        />

        {/* Tier 3: Foreground sunlit hill crest with crisp 3D glossy rim */}
        <path
          d="M-30 300 C46 280 72 370 36 465 C4 550 64 665 24 795 C-8 895 58 985 18 1120 L-30 1120 Z"
          fill={`url(#hill-front-${worldIndex})`}
          stroke={pal.hillRim}
          strokeOpacity="0.55"
          strokeWidth="4"
          opacity="0.86"
        />
        <path
          d="M430 250 C348 275 328 375 368 475 C404 565 336 680 378 815 C410 915 340 1005 384 1120 L430 1120 Z"
          fill={`url(#hill-front-${worldIndex})`}
          stroke={pal.hillRim}
          strokeOpacity="0.55"
          strokeWidth="4"
          opacity="0.86"
        />

        {/* Sunlit terrace highlight bands */}
        <ellipse cx="42" cy="950" rx="90" ry="44" fill={pal.hillRim} opacity="0.26" />
        <ellipse cx="362" cy="510" rx="82" ry="40" fill={pal.hillRim} opacity="0.26" />
        <ellipse cx="52" cy="195" rx="74" ry="38" fill={pal.hillRim} opacity="0.24" />
      </svg>

      {/* Parallax Cloud Layer — drifts subtly slower than foreground during scroll for 3D depth */}
      <div
        className="absolute inset-0"
        style={{ transform: 'translate3d(0, calc(var(--map-scroll, 0px) * 0.035), 0)' }}
      >
        <div className="absolute -left-6 top-[6%] opacity-90">
          <SculptedCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.92} />
        </div>
        <div className="absolute -right-5 top-[27%] opacity-85">
          <SculptedCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.82} flip />
        </div>
        <div className="absolute -left-5 top-[60%] opacity-85">
          <SculptedCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.78} />
        </div>
        <div className="absolute -right-6 top-[86%] opacity-90">
          <SculptedCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.92} flip />
        </div>
      </div>

      {/* World-specific 3D diorama landmarks anchored on world-tinted island ledges */}
      {landmarks.map((lm, idx) => (
        <div
          key={idx}
          className="absolute"
          style={{
            top: `${lm.topPct}%`,
            [lm.side]: 2,
          }}
        >
          {lm.render(pal)}
        </div>
      ))}

      {/* Soft translucent foreground cloud wisps passing gently across landmark bases for 3-plane diorama depth */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ transform: 'translate3d(0, calc(var(--map-scroll, 0px) * 0.06), 0)' }}
      >
        <div className="absolute -right-8 top-[22%] opacity-40">
          <SculptedCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.58} flip />
        </div>
        <div className="absolute -left-8 top-[58%] opacity-40">
          <SculptedCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.56} />
        </div>
        <div className="absolute -right-7 top-[70%] opacity-35">
          <SculptedCloud top={pal.cloudTop} bot={pal.cloudBot} scale={0.52} flip />
        </div>
      </div>

      {/* Twinkling atmospheric sparkles & floating candy gem motes */}
      <div className="absolute left-[14%] top-[15%] opacity-85"><Sparkle size={14} color="#ffffff" /></div>
      <div className="absolute right-[16%] top-[41%] opacity-80"><Sparkle size={16} color="#fff7b8" /></div>
      <div className="absolute left-[17%] top-[55%] opacity-75"><Sparkle size={12} color="#ffffff" /></div>
      <div className="absolute right-[13%] top-[74%] opacity-85"><Sparkle size={15} color="#fff7b8" /></div>
      <div className="absolute left-[10%] top-[33%] opacity-70"><Sparkle size={10} color="#fff7b8" /></div>
      <div className="absolute right-[11%] top-[88%] opacity-75"><Sparkle size={12} color="#ffffff" /></div>
      <span
        className="absolute left-[9%] top-[23%] w-3.5 h-3.5 rounded-[5px] rotate-12 opacity-45"
        style={{ background: pal.tileB, boxShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.8)' }}
      />
      <span
        className="absolute right-[8%] top-[52%] w-3 h-3 rounded-[4px] -rotate-12 opacity-45"
        style={{ background: pal.hillRim, boxShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.85)' }}
      />
      <span
        className="absolute left-[11%] top-[85%] w-3.5 h-3.5 rounded-[5px] rotate-45 opacity-40"
        style={{ background: pal.tileB, boxShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.8)' }}
      />

      {/* Organic cloud-mist terrace seam between worlds */}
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
            opacity="0.38"
          />
          <path
            d="M0 44 L0 34 Q45 20 92 33 Q145 18 200 33 Q255 18 310 33 Q358 20 400 34 L400 44 Z"
            fill="#ffffff"
            opacity="0.54"
          />
        </svg>
      )}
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
