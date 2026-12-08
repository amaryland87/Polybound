import React from 'react';

// Handcrafted original SVG landmarks — 3 distinct bespoke items per world (30 unique illustrations, zero emojis).
// Each world's items reflect its biome while sharing Polybound's faceted geometric-tile art direction.

export interface LandmarkPalette {
  hillRim: string;
  hillFront: string;
  hillBack: string;
  hillDeep: string;
}

export interface LandmarkSlot {
  side: 'left' | 'right';
  topPct: number;
  render: (pal?: LandmarkPalette) => React.ReactNode;
}

// Landmarks render their own lightweight SVG contact-shadow ellipses, avoiding costly CSS drop-shadow filters.
const shadow = '';

// Glossy 3D miniature diorama sprite anchored on a world-tinted 3D island terrace ledge
const Landmark3D: React.FC<{
  src: string;
  w: number;
  pal?: LandmarkPalette;
  float?: boolean;
  flip?: boolean;
}> = ({ src, w, pal, float, flip }) => {
  const rim = pal?.hillRim ?? '#eef3ff';
  const front = pal?.hillFront ?? '#7d87f5';
  const back = pal?.hillBack ?? '#606ce0';
  const deep = pal?.hillDeep ?? '#4452c7';

  return (
    <div
      className={`relative flex flex-col items-center select-none pointer-events-none opacity-[0.94] ${float ? 'float-slow' : ''}`}
      style={{ width: w + (float ? 0 : 18) }}
      aria-hidden
    >
      {/* Subtle world-tinted atmospheric halo so the 3D prop breathes the same sky light */}
      <span
        className="absolute inset-x-0 top-[8%] bottom-[12%] rounded-full pointer-events-none"
        style={{
          background: `radial-gradient(ellipse at center, ${rim} 0%, transparent 72%)`,
          opacity: float ? 0.26 : 0.22,
          transform: 'scale(1.18)',
        }}
      />

      {/* 3D Miniature Prop */}
      <img
        src={src}
        alt=""
        draggable={false}
        loading="lazy"
        decoding="async"
        className={`relative z-[2] block h-auto ${float ? '' : '-mb-[14px]'}`}
        style={{
          width: w,
          transform: flip ? 'scaleX(-1)' : undefined,
          filter: 'saturate(0.95) drop-shadow(0 4px 5px rgba(20,10,60,0.2))',
        }}
      />

      {/* Sculpted 3D world-colored island terrace pad anchoring grounded buildings into the hillside */}
      {!float && (
        <svg
          viewBox="0 0 120 40"
          className="relative z-[1] w-full h-auto block overflow-visible"
          aria-hidden
        >
          {/* Soft ambient shadow cast onto the hillside below */}
          <ellipse cx="60" cy="31" rx="52" ry="10" fill="rgba(18,10,58,0.26)" />
          {/* 3D island cliff underside */}
          <path
            d="M12 18 C12 28 34 35 60 35 C86 35 108 28 108 18 L108 13 C108 23 86 30 60 30 C34 30 12 23 12 13 Z"
            fill={deep}
          />
          {/* Mid-slope terrace lip */}
          <ellipse cx="60" cy="17" rx="50" ry="12" fill={back} />
          {/* Sunlit top plateau */}
          <ellipse cx="60" cy="14" rx="48" ry="11" fill={front} />
          {/* Glossy sunlit rim arc along the front-top crest */}
          <path
            d="M16 12 C28 5 92 5 104 12"
            fill="none"
            stroke={rim}
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.7"
          />
          {/* Grounded contact shadow directly beneath the building */}
          <ellipse cx="60" cy="14" rx="32" ry="6.5" fill="rgba(18,10,58,0.28)" />
        </svg>
      )}
    </div>
  );
};

// ── WORLD 0: CANDY SKY (Sky Citadel & Prism Terraces) ──────────────────────────
const SkyArch: React.FC = () => (
  <svg viewBox="0 0 96 106" className={`w-[86px] h-[95px] ${shadow}`} aria-hidden>
    <ellipse cx="48" cy="98" rx="38" ry="7" fill="rgba(26,18,74,0.22)" />
    {/* Left & right faceted sky pillars */}
    <path d="M16 96 L20 44 L34 44 L32 96 Z" fill="#f3f0ff" />
    <path d="M27 44 L34 44 L32 96 L26 96 Z" fill="#c9c2f5" />
    <path d="M64 96 L62 44 L76 44 L80 96 Z" fill="#f3f0ff" />
    <path d="M71 44 L76 44 L80 96 L73 96 Z" fill="#c9c2f5" />
    {/* Stepped polyomino arch crown */}
    <path d="M14 48 C14 16 82 16 82 48 L66 48 C66 32 30 32 30 48 Z" fill="#6884ff" stroke="#ffffff" strokeWidth="2.5" />
    <path d="M22 44 C22 24 74 24 74 44" fill="none" stroke="#b9c8ff" strokeWidth="3" strokeLinecap="round" />
    {/* Floating prism keystone */}
    <polygon points="48,6 59,20 48,34 37,20" fill="#ffd94a" stroke="#ffffff" strokeWidth="2" />
    <polygon points="48,6 59,20 48,20" fill="#fff6b8" />
    <polygon points="48,34 37,20 48,20" fill="#f59e0b" />
    {/* Hanging geometric banner */}
    <rect x="42" y="42" width="12" height="18" rx="2" fill="#ff6b9d" stroke="#fff" strokeWidth="1.5" />
    <rect x="45" y="46" width="6" height="6" rx="1" fill="#ffd94a" />
  </svg>
);

const PrismBalloon: React.FC = () => (
  <svg viewBox="0 0 84 112" className={`w-[74px] h-[98px] ${shadow} float-slow`} aria-hidden>
    {/* Tether ropes */}
    <line x1="34" y1="68" x2="36" y2="84" stroke="#e2d9ff" strokeWidth="2" />
    <line x1="50" y1="68" x2="48" y2="84" stroke="#e2d9ff" strokeWidth="2" />
    {/* Faceted geometric hot-air envelope */}
    <path d="M42 8 C64 8 74 26 70 46 C66 60 54 68 42 70 C30 68 18 60 14 46 C10 26 20 8 42 8 Z" fill="#4cc9f0" stroke="#ffffff" strokeWidth="2.5" />
    <path d="M42 8 C54 14 58 34 54 54 C51 64 46 68 42 70 C38 68 33 64 30 54 C26 34 30 14 42 8 Z" fill="#ffd166" />
    <path d="M42 8 C46 22 46 50 42 70 C34 62 30 34 42 8 Z" fill="#ff6b9d" opacity="0.9" />
    {/* Specular gleam */}
    <path d="M24 22 C28 15 35 12 40 13" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />
    {/* Polyomino tile basket */}
    <rect x="33" y="83" width="18" height="14" rx="4" fill="#8b5cf6" stroke="#ffffff" strokeWidth="2" />
    <rect x="36" y="86" width="5" height="5" rx="1" fill="#ffd166" />
    <rect x="43" y="86" width="5" height="5" rx="1" fill="#4cc9f0" />
  </svg>
);

const TileWindmill: React.FC = () => (
  <svg viewBox="0 0 92 108" className={`w-[82px] h-[96px] ${shadow}`} aria-hidden>
    <ellipse cx="46" cy="100" rx="30" ry="6" fill="rgba(26,18,74,0.2)" />
    {/* Tower */}
    <path d="M28 98 L35 44 L57 44 L64 98 Z" fill="#ffffff" />
    <path d="M48 44 L57 44 L64 98 L50 98 Z" fill="#d9d4ff" />
    <rect x="40" y="74" width="12" height="24" rx="6" fill="#5a4ae3" />
    {/* Tile-patterned sails */}
    <g transform="translate(46,40) rotate(22)">
      <rect x="-6" y="-34" width="12" height="30" rx="3" fill="#ff6b9d" stroke="#fff" strokeWidth="2" />
      <rect x="-6" y="4" width="12" height="30" rx="3" fill="#4cc9f0" stroke="#fff" strokeWidth="2" />
      <rect x="-34" y="-6" width="30" height="12" rx="3" fill="#ffd166" stroke="#fff" strokeWidth="2" />
      <rect x="4" y="-6" width="30" height="12" rx="3" fill="#70f5a0" stroke="#fff" strokeWidth="2" />
      <circle cx="0" cy="0" r="8" fill="#5a4ae3" stroke="#fff" strokeWidth="2.5" />
      <circle cx="0" cy="0" r="3" fill="#ffd94a" />
    </g>
  </svg>
);

// ── WORLD 1: LIME LAGOON (Jade Pagodas & Terraced Lily Pools) ─────────────────
const JadePagoda: React.FC = () => (
  <svg viewBox="0 0 96 108" className={`w-[84px] h-[94px] ${shadow}`} aria-hidden>
    <ellipse cx="48" cy="100" rx="36" ry="7" fill="rgba(10,60,40,0.24)" />
    {/* Stone pedestal */}
    <rect x="20" y="84" width="56" height="14" rx="4" fill="#d9f9e6" />
    <rect x="28" y="56" width="40" height="28" rx="3" fill="#fef3c7" stroke="#ffffff" strokeWidth="2" />
    <rect x="41" y="64" width="14" height="20" rx="7" fill="#0f766e" />
    {/* Curved tier 1 roof */}
    <path d="M12 58 Q48 40 84 58 L74 44 Q48 34 22 44 Z" fill="#10b981" stroke="#ffffff" strokeWidth="2" />
    {/* Upper tier */}
    <rect x="34" y="30" width="28" height="16" rx="2" fill="#fef3c7" />
    <path d="M18 34 Q48 16 78 34 L66 20 Q48 12 30 20 Z" fill="#059669" stroke="#ffffff" strokeWidth="2" />
    {/* Spire jewel */}
    <polygon points="48,4 54,15 48,22 42,15" fill="#fde047" stroke="#fff" strokeWidth="1.5" />
  </svg>
);

const LilyPool: React.FC = () => (
  <svg viewBox="0 0 96 72" className={`w-[86px] h-[64px] ${shadow}`} aria-hidden>
    <ellipse cx="48" cy="40" rx="42" ry="24" fill="#14b8a6" stroke="#a7f3d0" strokeWidth="3.5" />
    <ellipse cx="48" cy="38" rx="33" ry="17" fill="#2dd4bf" />
    {/* Geometric lily pads */}
    <path d="M32 34 m-13 0 a13 9 0 1 0 24 -3 L32 34 Z" fill="#4ade80" stroke="#dcfce7" strokeWidth="1.5" />
    <path d="M64 44 m-12 0 a12 8 0 1 0 22 3 L64 44 Z" fill="#22c55e" stroke="#dcfce7" strokeWidth="1.5" />
    {/* Lotus prism flower */}
    <polygon points="34,26 40,18 46,26 40,32" fill="#f472b6" stroke="#fff" strokeWidth="1.5" />
    <polygon points="40,24 44,16 48,24 44,29" fill="#fbcfe8" />
    <circle cx="40" cy="24" r="3" fill="#fde047" />
    {/* Water ripples */}
    <path d="M52 28 Q60 25 68 28" fill="none" stroke="#ccfbf1" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const CarvedTotem: React.FC = () => (
  <svg viewBox="0 0 76 106" className={`w-[68px] h-[94px] ${shadow}`} aria-hidden>
    <ellipse cx="38" cy="98" rx="24" ry="5.5" fill="rgba(10,60,40,0.22)" />
    {/* Stacked polyomino stone blocks */}
    <rect x="20" y="68" width="36" height="28" rx="6" fill="#6ee7b7" stroke="#fff" strokeWidth="2.5" />
    <rect x="23" y="40" width="30" height="28" rx="6" fill="#34d399" stroke="#fff" strokeWidth="2.5" />
    <rect x="26" y="14" width="24" height="26" rx="6" fill="#10b981" stroke="#fff" strokeWidth="2.5" />
    {/* Glowing carved rune eyes */}
    <rect x="31" y="22" width="5" height="5" rx="1" fill="#fef08a" />
    <rect x="40" y="22" width="5" height="5" rx="1" fill="#fef08a" />
    <rect x="30" y="50" width="16" height="6" rx="3" fill="#a7f3d0" />
    <polygon points="38,74 44,82 38,90 32,82" fill="#fde047" />
  </svg>
);

// ── WORLD 2: PEACH PEAKS (Coral Spires, Cliff Shrine & Gondola) ───────────────
const CoralPeaks: React.FC = () => (
  <svg viewBox="0 0 104 96" className={`w-[92px] h-[85px] ${shadow}`} aria-hidden>
    <ellipse cx="52" cy="88" rx="44" ry="7" fill="rgba(90,20,30,0.2)" />
    {/* Back peak */}
    <polygon points="10,88 38,24 66,88" fill="#fb7185" />
    <polygon points="38,24 52,56 38,88 66,88" fill="#e11d48" opacity="0.35" />
    <polygon points="38,24 30,42 38,38 46,42" fill="#fff7ed" />
    {/* Front main faceted peak */}
    <polygon points="32,88 66,12 96,88" fill="#fdba74" stroke="#fff7ed" strokeWidth="2" strokeLinejoin="round" />
    <polygon points="66,12 96,88 66,88" fill="#f97316" opacity="0.45" />
    <polygon points="66,12 56,36 66,31 76,36" fill="#ffffff" />
  </svg>
);

const SunsetLanternPillar: React.FC = () => (
  <svg viewBox="0 0 76 106" className={`w-[68px] h-[94px] ${shadow}`} aria-hidden>
    <ellipse cx="38" cy="98" rx="22" ry="5" fill="rgba(90,20,30,0.2)" />
    <rect x="32" y="52" width="12" height="44" rx="4" fill="#fed7aa" stroke="#fff" strokeWidth="2" />
    <rect x="22" y="88" width="32" height="9" rx="4" fill="#fb923c" stroke="#fff" strokeWidth="2" />
    {/* Glowing lantern chamber */}
    <rect x="22" y="24" width="32" height="30" rx="8" fill="#fffbeb" stroke="#f97316" strokeWidth="3" />
    <circle cx="38" cy="39" r="9" fill="#fde047" />
    <circle cx="38" cy="39" r="4.5" fill="#ffffff" />
    {/* Pagoda cap */}
    <path d="M14 26 L38 8 L62 26 Z" fill="#f43f5e" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);

const CliffShrine: React.FC = () => (
  <svg viewBox="0 0 92 98" className={`w-[82px] h-[88px] ${shadow}`} aria-hidden>
    <ellipse cx="46" cy="90" rx="34" ry="6" fill="rgba(90,20,30,0.2)" />
    <rect x="24" y="42" width="10" height="48" rx="3" fill="#ffedd5" stroke="#fff" strokeWidth="1.5" />
    <rect x="58" y="42" width="10" height="48" rx="3" fill="#ffedd5" stroke="#fff" strokeWidth="1.5" />
    <rect x="14" y="34" width="64" height="11" rx="4" fill="#f43f5e" stroke="#fff" strokeWidth="2" />
    <rect x="20" y="22" width="52" height="9" rx="3" fill="#fb923c" stroke="#fff" strokeWidth="2" />
    <polygon points="46,8 54,20 38,20" fill="#fde047" stroke="#fff" strokeWidth="1.5" />
  </svg>
);

// ── WORLD 3: BUBBLEGUM BAY (Reef Lighthouse, Poly-Sailboat & Pearl Shell) ─────
const ReefLighthouse: React.FC = () => (
  <svg viewBox="0 0 88 114" className={`w-[78px] h-[100px] ${shadow}`} aria-hidden>
    <ellipse cx="44" cy="105" rx="30" ry="6" fill="rgba(12,50,110,0.24)" />
    {/* Rotating beacon beam */}
    <polygon points="44,24 88,8 88,38" fill="#fef08a" opacity="0.42" />
    {/* Tower */}
    <path d="M26 102 L34 36 L54 36 L62 102 Z" fill="#ffffff" stroke="#e0f2fe" strokeWidth="2" />
    <path d="M31 58 L57 52 L59 66 L29 72 Z" fill="#f43f5e" />
    <path d="M28 84 L60 78 L61 90 L27 96 Z" fill="#f43f5e" />
    {/* Lantern deck */}
    <rect x="30" y="20" width="28" height="16" rx="4" fill="#38bdf8" stroke="#fff" strokeWidth="2" />
    <circle cx="44" cy="28" r="5" fill="#fef08a" />
    <path d="M28 21 L44 6 L60 21 Z" fill="#fb7185" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);

const PolySailboat: React.FC = () => (
  <svg viewBox="0 0 96 92" className={`w-[86px] h-[82px] ${shadow} float-slow`} aria-hidden>
    {/* Water ripple */}
    <ellipse cx="48" cy="80" rx="38" ry="7" fill="#bae6fd" opacity="0.7" />
    {/* Hull */}
    <path d="M14 62 L82 62 L70 78 L26 78 Z" fill="#ff6b9d" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
    <rect x="45" y="14" width="5" height="48" rx="2.5" fill="#fef3c7" />
    {/* Faceted geometric sails */}
    <polygon points="50,16 80,56 50,56" fill="#ffffff" stroke="#bae6fd" strokeWidth="2" strokeLinejoin="round" />
    <polygon points="44,22 20,56 44,56" fill="#fde047" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);

const PearlShell: React.FC = () => (
  <svg viewBox="0 0 84 76" className={`w-[74px] h-[66px] ${shadow}`} aria-hidden>
    <ellipse cx="42" cy="68" rx="30" ry="6" fill="rgba(12,50,110,0.2)" />
    <path d="M12 52 C10 24 28 12 42 12 C56 12 74 24 72 52 L58 64 L26 64 Z" fill="#f9a8d4" stroke="#fff" strokeWidth="2.5" />
    <path d="M24 52 C24 30 34 20 42 20 C50 20 60 30 60 52 Z" fill="#fbcfe8" />
    {/* Glowing pearl prism */}
    <circle cx="42" cy="44" r="12" fill="#fffbeb" stroke="#7dd3fc" strokeWidth="2.5" />
    <circle cx="38" cy="40" r="4" fill="#ffffff" />
  </svg>
);

// ── WORLD 4: GRAPE GROVE (Bioluminescent Trees & Star-Lantern Arch) ───────────
const CrystalTree: React.FC = () => (
  <svg viewBox="0 0 88 108" className={`w-[78px] h-[96px] ${shadow}`} aria-hidden>
    <ellipse cx="44" cy="100" rx="26" ry="6" fill="rgba(45,12,95,0.26)" />
    <path d="M36 98 L40 52 L48 52 L52 98 Z" fill="#ede9fe" stroke="#fff" strokeWidth="1.5" />
    {/* Layered faceted crystal canopy */}
    <polygon points="44,6 76,40 44,58 12,40" fill="#a855f7" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
    <polygon points="44,6 76,40 44,36" fill="#d8b4fe" />
    <polygon points="44,24 68,54 44,68 20,54" fill="#ec4899" stroke="#fff" strokeWidth="2" strokeLinejoin="round" opacity="0.92" />
    <circle cx="32" cy="44" r="3" fill="#fef08a" />
    <circle cx="56" cy="36" r="3.5" fill="#67e8f9" />
  </svg>
);

const AmethystCluster: React.FC = () => (
  <svg viewBox="0 0 86 84" className={`w-[76px] h-[74px] ${shadow}`} aria-hidden>
    <ellipse cx="43" cy="76" rx="34" ry="6" fill="rgba(45,12,95,0.24)" />
    <polygon points="22,74 14,34 28,22 38,74" fill="#c084fc" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
    <polygon points="48,74 58,28 74,38 64,74" fill="#a855f7" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
    <polygon points="30,76 43,10 56,76" fill="#f472b6" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
    <polygon points="43,10 56,76 43,76" fill="#db2777" opacity="0.35" />
  </svg>
);

const StarLanternArch: React.FC = () => (
  <svg viewBox="0 0 88 98" className={`w-[78px] h-[88px] ${shadow}`} aria-hidden>
    <ellipse cx="44" cy="90" rx="32" ry="6" fill="rgba(45,12,95,0.24)" />
    <path d="M18 88 L18 42 A26 26 0 0 1 70 42 L70 88" fill="none" stroke="#f5d0fe" strokeWidth="10" strokeLinecap="round" />
    <path d="M18 88 L18 42 A26 26 0 0 1 70 42 L70 88" fill="none" stroke="#9333ea" strokeWidth="5" strokeLinecap="round" />
    <line x1="44" y1="18" x2="44" y2="38" stroke="#fde047" strokeWidth="2.5" />
    <polygon points="44,32 51,44 44,56 37,44" fill="#fde047" stroke="#fff" strokeWidth="2" />
  </svg>
);

// ── WORLD 5: MINT MESA (Canyon Arch, Crystal Saguaro & Sun-Dial Obelisk) ─────
const CanyonArch: React.FC = () => (
  <svg viewBox="0 0 100 90" className={`w-[88px] h-[80px] ${shadow}`} aria-hidden>
    <ellipse cx="50" cy="82" rx="40" ry="6" fill="rgba(8,65,70,0.24)" />
    <path d="M12 80 C12 22 30 14 50 14 C70 14 88 22 88 80 L68 80 C68 46 60 36 50 36 C40 36 32 46 32 80 Z" fill="#fb923c" stroke="#fff7ed" strokeWidth="2.5" />
    <path d="M18 52 L34 52 M66 52 L82 52 M24 28 L76 28" stroke="#fed7aa" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
  </svg>
);

const CrystalSaguaro: React.FC = () => (
  <svg viewBox="0 0 76 102" className={`w-[68px] h-[90px] ${shadow}`} aria-hidden>
    <ellipse cx="38" cy="94" rx="22" ry="5" fill="rgba(8,65,70,0.22)" />
    <rect x="30" y="18" width="16" height="76" rx="8" fill="#14b8a6" stroke="#fff" strokeWidth="2.5" />
    <path d="M30 56 L18 56 Q12 56 12 48 L12 36" fill="none" stroke="#2dd4bf" strokeWidth="10" strokeLinecap="round" />
    <path d="M46 46 L58 46 Q64 46 64 38 L64 28" fill="none" stroke="#2dd4bf" strokeWidth="10" strokeLinecap="round" />
    <circle cx="38" cy="15" r="6" fill="#f472b6" stroke="#fff" strokeWidth="2" />
  </svg>
);

const SundialObelisk: React.FC = () => (
  <svg viewBox="0 0 76 108" className={`w-[68px] h-[96px] ${shadow}`} aria-hidden>
    <ellipse cx="38" cy="100" rx="24" ry="5.5" fill="rgba(8,65,70,0.22)" />
    <polygon points="24,98 30,22 38,8 46,22 52,98" fill="#fef3c7" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
    <polygon points="38,8 46,22 52,98 38,98" fill="#f59e0b" opacity="0.32" />
    <circle cx="38" cy="40" r="9" fill="#2dd4bf" stroke="#fff" strokeWidth="2" />
    <circle cx="38" cy="40" r="3.5" fill="#fde047" />
  </svg>
);

// ── WORLD 6: BERRY BLUFFS (Rose-Quartz Spire, Chime Gazebo & Berry Trellis) ──
const RoseQuartzSpire: React.FC = () => (
  <svg viewBox="0 0 88 96" className={`w-[78px] h-[86px] ${shadow}`} aria-hidden>
    <ellipse cx="44" cy="88" rx="34" ry="6" fill="rgba(95,12,55,0.24)" />
    <polygon points="16,86 28,28 42,86" fill="#fda4af" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
    <polygon points="46,86 64,34 74,86" fill="#f43f5e" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
    <polygon points="28,88 46,10 62,88" fill="#fb7185" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
    <polygon points="46,10 62,88 46,88" fill="#be123c" opacity="0.3" />
  </svg>
);

const ChimeGazebo: React.FC = () => (
  <svg viewBox="0 0 90 104" className={`w-[80px] h-[92px] ${shadow}`} aria-hidden>
    <ellipse cx="45" cy="96" rx="32" ry="6" fill="rgba(95,12,55,0.24)" />
    <rect x="22" y="84" width="46" height="10" rx="4" fill="#ffe4e6" />
    <rect x="28" y="42" width="7" height="44" rx="2" fill="#ffffff" />
    <rect x="55" y="42" width="7" height="44" rx="2" fill="#ffffff" />
    <path d="M14 44 Q45 14 76 44 Z" fill="#ec4899" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
    <circle cx="45" cy="14" r="6" fill="#fde047" stroke="#fff" strokeWidth="2" />
    {/* Wind chime prisms */}
    <rect x="42" y="46" width="6" height="18" rx="3" fill="#fde047" />
  </svg>
);

const BerryTerrace: React.FC = () => (
  <svg viewBox="0 0 88 80" className={`w-[78px] h-[72px] ${shadow}`} aria-hidden>
    <ellipse cx="44" cy="72" rx="34" ry="6" fill="rgba(95,12,55,0.22)" />
    <rect x="16" y="44" width="56" height="24" rx="10" fill="#f472b6" stroke="#fff" strokeWidth="2.5" />
    <rect x="24" y="24" width="40" height="22" rx="8" fill="#fbcfe8" stroke="#fff" strokeWidth="2.5" />
    <circle cx="34" cy="34" r="5" fill="#e11d48" />
    <circle cx="46" cy="30" r="6" fill="#fb7185" />
    <circle cx="56" cy="36" r="5" fill="#e11d48" />
  </svg>
);

// ── WORLD 7: LICORICE LANE (Astral Observatory, Clocktower & Crescent Ring) ──
const AstralObservatory: React.FC = () => (
  <svg viewBox="0 0 94 102" className={`w-[84px] h-[92px] ${shadow}`} aria-hidden>
    <ellipse cx="47" cy="94" rx="36" ry="6" fill="rgba(10,6,35,0.38)" />
    <rect x="20" y="54" width="54" height="38" rx="6" fill="#4c4396" stroke="#c4b5fd" strokeWidth="2.5" />
    {/* Brass telescope */}
    <line x1="56" y1="36" x2="82" y2="16" stroke="#fbbf24" strokeWidth="8" strokeLinecap="round" />
    <line x1="56" y1="36" x2="82" y2="16" stroke="#fef08a" strokeWidth="3" strokeLinecap="round" />
    {/* Starry dome */}
    <path d="M18 56 A29 29 0 0 1 76 56 Z" fill="#6366f1" stroke="#e0e7ff" strokeWidth="2.5" />
    <circle cx="47" cy="72" r="9" fill="#fde047" stroke="#fff" strokeWidth="2" />
  </svg>
);

const NeonClocktower: React.FC = () => (
  <svg viewBox="0 0 76 112" className={`w-[68px] h-[100px] ${shadow}`} aria-hidden>
    <ellipse cx="38" cy="104" rx="24" ry="5.5" fill="rgba(10,6,35,0.38)" />
    <rect x="22" y="34" width="32" height="68" rx="5" fill="#312e81" stroke="#a5b4fc" strokeWidth="2.5" />
    <polygon points="18,36 38,8 58,36" fill="#ec4899" stroke="#fbcfe8" strokeWidth="2" strokeLinejoin="round" />
    <circle cx="38" cy="56" r="13" fill="#eef2ff" stroke="#38bdf8" strokeWidth="3" />
    <path d="M38 56 L38 48 M38 56 L45 58" stroke="#312e81" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

const CrescentAstrolabe: React.FC = () => (
  <svg viewBox="0 0 84 88" className={`w-[74px] h-[78px] ${shadow} float-slow`} aria-hidden>
    <circle cx="42" cy="44" r="28" fill="none" stroke="#38bdf8" strokeWidth="3" strokeDasharray="6 4" />
    <circle cx="42" cy="44" r="20" fill="none" stroke="#fbbf24" strokeWidth="2.5" />
    <path d="M46 28 A16 16 0 1 0 46 60 A12 12 0 1 1 46 28 Z" fill="#fef08a" stroke="#fff" strokeWidth="1.5" />
  </svg>
);

// ── WORLD 8: EMBER FALLS (Basalt Spires, Forge Wheel & Ember Brazier) ────────
const BasaltSpires: React.FC = () => (
  <svg viewBox="0 0 96 98" className={`w-[86px] h-[88px] ${shadow}`} aria-hidden>
    <ellipse cx="48" cy="90" rx="38" ry="6" fill="rgba(75,12,8,0.32)" />
    <rect x="16" y="42" width="18" height="46" rx="3" fill="#44403c" stroke="#fdba74" strokeWidth="2" />
    <rect x="62" y="34" width="18" height="54" rx="3" fill="#44403c" stroke="#fdba74" strokeWidth="2" />
    <rect x="36" y="18" width="24" height="70" rx="4" fill="#292524" stroke="#fb923c" strokeWidth="2.5" />
    {/* Glowing lava veins */}
    <path d="M48 24 L44 44 L52 60 L46 82" fill="none" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
    <polygon points="48,6 54,18 42,18" fill="#fb923c" />
  </svg>
);

const EmberBrazier: React.FC = () => (
  <svg viewBox="0 0 80 94" className={`w-[72px] h-[84px] ${shadow}`} aria-hidden>
    <ellipse cx="40" cy="86" rx="26" ry="5.5" fill="rgba(75,12,8,0.3)" />
    <path d="M28 84 L34 54 L46 54 L52 84 Z" fill="#57534e" stroke="#fed7aa" strokeWidth="2" />
    <path d="M16 42 L64 42 L54 58 L26 58 Z" fill="#78716c" stroke="#fdba74" strokeWidth="2" strokeLinejoin="round" />
    {/* Geometric flame */}
    <polygon points="40,10 54,36 40,44 26,36" fill="#f97316" stroke="#fef08a" strokeWidth="2" strokeLinejoin="round" />
    <polygon points="40,20 48,36 40,42 32,36" fill="#fef08a" />
  </svg>
);

const ForgeWheel: React.FC = () => (
  <svg viewBox="0 0 86 86" className={`w-[76px] h-[76px] ${shadow}`} aria-hidden>
    <circle cx="43" cy="43" r="30" fill="#7c2d12" stroke="#fdba74" strokeWidth="5" />
    <circle cx="43" cy="43" r="14" fill="#fb923c" stroke="#fef08a" strokeWidth="3" />
    <line x1="43" y1="13" x2="43" y2="73" stroke="#fed7aa" strokeWidth="4" />
    <line x1="13" y1="43" x2="73" y2="43" stroke="#fed7aa" strokeWidth="4" />
    <circle cx="43" cy="43" r="6" fill="#fef08a" />
  </svg>
);

// ── WORLD 9: GOLDEN CORE (Grand Core Citadel, Royal Astrolabe & Obelisk) ─────
const GoldenCoreCitadel: React.FC = () => (
  <svg viewBox="0 0 104 114" className={`w-[92px] h-[100px] ${shadow}`} aria-hidden>
    <ellipse cx="52" cy="105" rx="40" ry="7" fill="rgba(120,65,0,0.26)" />
    {/* Twin side turrets */}
    <rect x="16" y="54" width="18" height="48" rx="4" fill="#fef08a" stroke="#fff" strokeWidth="2" />
    <polygon points="14,56 25,34 36,56" fill="#f59e0b" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
    <rect x="70" y="54" width="18" height="48" rx="4" fill="#fef08a" stroke="#fff" strokeWidth="2" />
    <polygon points="68,56 79,34 90,56" fill="#f59e0b" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
    {/* Central Core Keep with glowing 2x2 Polybound Core emblem */}
    <rect x="34" y="34" width="36" height="68" rx="6" fill="#ffffff" stroke="#fde047" strokeWidth="3" />
    <polygon points="30,36 52,8 74,36" fill="#fbbf24" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
    <rect x="42" y="48" width="9" height="9" rx="2" fill="#f43f5e" />
    <rect x="53" y="48" width="9" height="9" rx="2" fill="#38bdf8" />
    <rect x="42" y="59" width="9" height="9" rx="2" fill="#38bdf8" />
    <rect x="53" y="59" width="9" height="9" rx="2" fill="#f43f5e" />
  </svg>
);

const RoyalAstrolabe: React.FC = () => (
  <svg viewBox="0 0 88 92" className={`w-[78px] h-[82px] ${shadow} float-slow`} aria-hidden>
    <circle cx="44" cy="44" r="30" fill="none" stroke="#ffffff" strokeWidth="3.5" />
    <ellipse cx="44" cy="44" rx="30" ry="13" fill="none" stroke="#f59e0b" strokeWidth="3" transform="rotate(-25 44 44)" />
    <ellipse cx="44" cy="44" rx="30" ry="13" fill="none" stroke="#fef08a" strokeWidth="3" transform="rotate(25 44 44)" />
    <polygon points="44,28 56,44 44,60 32,44" fill="#38bdf8" stroke="#fff" strokeWidth="2.5" />
  </svg>
);

const GildedObelisk: React.FC = () => (
  <svg viewBox="0 0 76 108" className={`w-[68px] h-[96px] ${shadow}`} aria-hidden>
    <ellipse cx="38" cy="100" rx="24" ry="5.5" fill="rgba(120,65,0,0.24)" />
    <polygon points="24,98 30,22 38,6 46,22 52,98" fill="#fef08a" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
    <polygon points="38,6 46,22 52,98 38,98" fill="#f59e0b" opacity="0.4" />
    <polygon points="38,34 45,46 38,58 31,46" fill="#ec4899" stroke="#fff" strokeWidth="1.5" />
  </svg>
);

// Map each of the 10 worlds to its own unique set of landmarks placed in collision-free pockets
export const WORLD_LANDMARKS: LandmarkSlot[][] = [
  // 0: Candy Sky (all 3 glossy 3D miniatures)
  [
    { side: 'right', topPct: 14, render: pal => <Landmark3D src="./landmarks/prism-balloon.png" w={72} pal={pal} float /> },
    { side: 'left', topPct: 50, render: pal => <Landmark3D src="./landmarks/sky-arch.png" w={76} pal={pal} /> },
    { side: 'right', topPct: 61, render: pal => <Landmark3D src="./landmarks/tile-windmill.png" w={74} pal={pal} /> },
    { side: 'left', topPct: 74, render: pal => <Landmark3D src="./landmarks/prism-balloon.png" w={68} pal={pal} float flip /> },
  ],
  // 1: Lime Lagoon
  [
    { side: 'right', topPct: 14, render: pal => <Landmark3D src="./landmarks/jade-pagoda.png" w={80} pal={pal} /> },
    { side: 'left', topPct: 45, render: () => <LilyPool /> },
    { side: 'right', topPct: 63, render: pal => <Landmark3D src="./landmarks/carved-totem.png" w={56} pal={pal} /> },
    { side: 'left', topPct: 75, render: pal => <Landmark3D src="./landmarks/jade-pagoda.png" w={76} pal={pal} flip /> },
  ],
  // 2: Peach Peaks
  [
    { side: 'right', topPct: 14, render: pal => <Landmark3D src="./landmarks/coral-peaks.png" w={80} pal={pal} /> },
    { side: 'left', topPct: 45, render: pal => <Landmark3D src="./landmarks/sunset-lantern.png" w={62} pal={pal} /> },
    { side: 'right', topPct: 62, render: () => <CliffShrine /> },
    { side: 'left', topPct: 75, render: pal => <Landmark3D src="./landmarks/coral-peaks.png" w={76} pal={pal} flip /> },
  ],
  // 3: Bubblegum Bay
  [
    { side: 'right', topPct: 14, render: pal => <Landmark3D src="./landmarks/reef-lighthouse.png" w={62} pal={pal} /> },
    { side: 'left', topPct: 45, render: () => <PolySailboat /> },
    { side: 'right', topPct: 63, render: () => <PearlShell /> },
    { side: 'left', topPct: 75, render: pal => <Landmark3D src="./landmarks/reef-lighthouse.png" w={60} pal={pal} flip /> },
  ],
  // 4: Grape Grove
  [
    { side: 'right', topPct: 14, render: pal => <Landmark3D src="./landmarks/crystal-tree.png" w={78} pal={pal} /> },
    { side: 'left', topPct: 45, render: () => <StarLanternArch /> },
    { side: 'right', topPct: 63, render: () => <AmethystCluster /> },
    { side: 'left', topPct: 75, render: pal => <Landmark3D src="./landmarks/crystal-tree.png" w={74} pal={pal} flip /> },
  ],
  // 5: Mint Mesa
  [
    { side: 'right', topPct: 14, render: pal => <Landmark3D src="./landmarks/canyon-arch.png" w={80} pal={pal} /> },
    { side: 'left', topPct: 45, render: () => <CrystalSaguaro /> },
    { side: 'right', topPct: 61, render: () => <SundialObelisk /> },
    { side: 'left', topPct: 75, render: pal => <Landmark3D src="./landmarks/canyon-arch.png" w={76} pal={pal} flip /> },
  ],
  // 6: Berry Bluffs
  [
    { side: 'right', topPct: 14, render: pal => <Landmark3D src="./landmarks/chime-gazebo.png" w={76} pal={pal} /> },
    { side: 'left', topPct: 45, render: () => <RoseQuartzSpire /> },
    { side: 'right', topPct: 64, render: () => <BerryTerrace /> },
    { side: 'left', topPct: 75, render: pal => <Landmark3D src="./landmarks/chime-gazebo.png" w={72} pal={pal} flip /> },
  ],
  // 7: Licorice Lane
  [
    { side: 'right', topPct: 14, render: pal => <Landmark3D src="./landmarks/astral-observatory.png" w={76} pal={pal} /> },
    { side: 'left', topPct: 45, render: () => <NeonClocktower /> },
    { side: 'right', topPct: 63, render: () => <CrescentAstrolabe /> },
    { side: 'left', topPct: 75, render: pal => <Landmark3D src="./landmarks/astral-observatory.png" w={72} pal={pal} flip /> },
  ],
  // 8: Ember Falls
  [
    { side: 'right', topPct: 14, render: pal => <Landmark3D src="./landmarks/basalt-spires.png" w={80} pal={pal} /> },
    { side: 'left', topPct: 45, render: () => <EmberBrazier /> },
    { side: 'right', topPct: 63, render: () => <ForgeWheel /> },
    { side: 'left', topPct: 75, render: pal => <Landmark3D src="./landmarks/basalt-spires.png" w={76} pal={pal} flip /> },
  ],
  // 9: Golden Core
  [
    { side: 'right', topPct: 14, render: pal => <Landmark3D src="./landmarks/golden-core-citadel.png" w={84} pal={pal} /> },
    { side: 'left', topPct: 45, render: () => <RoyalAstrolabe /> },
    { side: 'right', topPct: 62, render: () => <GildedObelisk /> },
    { side: 'left', topPct: 75, render: pal => <Landmark3D src="./landmarks/golden-core-citadel.png" w={80} pal={pal} flip /> },
  ],
];
