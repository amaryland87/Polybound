import React from 'react';

// Glossy 3D miniature diorama landmarks — all 10 worlds exclusively showcase the 3D PNG set-pieces
// (legacy flat SVGs retired so every biome feels cohesive, tactile, and AAA-casual).

export interface LandmarkPalette {
  hillRim: string;
  hillFront: string;
  hillBack: string;
  hillDeep: string;
  accent1?: string;
  accent2?: string;
}

export interface LandmarkSlot {
  side: 'left' | 'right';
  topPct: number;
  xPct?: number;   // optional explicit horizontal percentage (centered) for wide-bend hero set-pieces
  offset?: number; // optional edge inset in px when using side
  render: (pal?: LandmarkPalette) => React.ReactNode;
}

// Glossy 3D miniature diorama set-piece anchored on a sculpted world-tinted island/courtyard ledge
const Landmark3D: React.FC<{
  src: string;
  w: number;
  pal?: LandmarkPalette;
  float?: boolean;
  flip?: boolean;
  hero?: boolean;
  sink?: number;
}> = ({ src, w, pal, float, flip, hero, sink }) => {
  const rim = pal?.hillRim ?? '#eef3ff';
  const front = pal?.hillFront ?? '#63d158';
  const back = pal?.hillBack ?? '#39a853';
  const deep = pal?.hillDeep ?? '#247a3f';
  const acc1 = pal?.accent1 ?? '#ff6b9d';
  const acc2 = pal?.accent2 ?? '#ffd93d';

  const padExtra = float ? 0 : hero ? 28 : 20;
  const imgMarginBottom = float ? 0 : -(sink ?? (hero ? 30 : 22));

  return (
    <div
      className={`relative flex flex-col items-center select-none pointer-events-none ${float ? 'float-slow' : ''}`}
      style={{ width: w + padExtra }}
      aria-hidden
    >
      {/* Warm atmospheric halo behind hero set-pieces so they pop against the landscape */}
      <span
        className="absolute inset-x-0 top-[4%] bottom-[14%] rounded-full pointer-events-none"
        style={{
          background: `radial-gradient(ellipse at center, ${rim} 0%, transparent 72%)`,
          opacity: hero ? 0.34 : float ? 0.28 : 0.22,
          transform: 'scale(1.2)',
        }}
      />

      {/* 3D Miniature Prop */}
      <img
        src={src}
        alt=""
        draggable={false}
        loading="lazy"
        decoding="async"
        className="relative z-[2] block h-auto"
        style={{
          width: w,
          marginBottom: imgMarginBottom,
          transform: flip ? 'scaleX(-1)' : undefined,
          filter: hero
            ? 'saturate(1.06) drop-shadow(0 8px 10px rgba(18,10,56,0.28))'
            : 'saturate(1.02) drop-shadow(0 5px 7px rgba(18,10,56,0.22))',
        }}
      />

      {/* Floating props cast a soft detached shadow far below */}
      {float && (
        <span
          className="block mt-2 rounded-full pointer-events-none"
          style={{
            width: w * 0.56,
            height: Math.max(10, w * 0.14),
            background: 'radial-gradient(ellipse at center, rgba(18,10,56,0.26) 0%, transparent 72%)',
          }}
        />
      )}

      {/* Sculpted 3/4-perspective diorama island/courtyard base anchoring grounded landmarks */}
      {!float && (
        <svg
          viewBox="0 0 160 52"
          className="relative z-[1] w-full h-auto block overflow-visible"
          aria-hidden
        >
          {/* Soft ambient shadow cast onto the hillside below */}
          <ellipse cx="80" cy="40" rx="70" ry="12" fill="rgba(16,10,52,0.28)" />
          {/* 3D island cliff underside */}
          <path
            d="M14 23 C14 36 44 45 80 45 C116 45 146 36 146 23 L146 16 C146 29 116 38 80 38 C44 38 14 29 14 16 Z"
            fill={deep}
          />
          {/* Mid-slope terrace lip */}
          <ellipse cx="80" cy="21" rx="67" ry="15" fill={back} />
          {/* Sunlit top meadow/courtyard plateau */}
          <ellipse cx="80" cy="17.5" rx="64" ry="13.5" fill={front} />
          {/* Glossy sunlit rim arc along the front-top crest */}
          <path
            d="M22 15 C40 6 120 6 138 15"
            fill="none"
            stroke={rim}
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.78"
          />
          {/* Decorative little bushes & flowers framing the hero base */}
          {hero && (
            <>
              <circle cx="26" cy="22" r="6" fill={deep} opacity="0.55" />
              <circle cx="32" cy="24" r="4.5" fill={back} />
              <circle cx="27" cy="21" r="2.2" fill={acc1} />
              <circle cx="134" cy="22" r="6" fill={deep} opacity="0.55" />
              <circle cx="128" cy="24" r="4.5" fill={back} />
              <circle cx="133" cy="21" r="2.2" fill={acc2} />
            </>
          )}
          {/* Grounded contact shadow directly beneath the building */}
          <ellipse cx="80" cy="18" rx="44" ry="8.5" fill="rgba(16,10,52,0.32)" />
        </svg>
      )}
    </div>
  );
};

// Organic 3-tree enchanted crystal grove sharing one unified sculpted island terrace (Grape Grove)
const CrystalGrove3D: React.FC<{ pal?: LandmarkPalette }> = ({ pal }) => {
  const rim = pal?.hillRim ?? '#f0dbff';
  const front = pal?.hillFront ?? '#7d4fd1';
  const back = pal?.hillBack ?? '#5e32a8';
  const deep = pal?.hillDeep ?? '#3d1c7a';
  const acc1 = pal?.accent1 ?? '#52f2c8';
  const acc2 = pal?.accent2 ?? '#ffd93d';

  return (
    <div className="relative flex flex-col items-center select-none pointer-events-none" style={{ width: 174 }} aria-hidden>
      {/* Soft bioluminescent grove halo */}
      <span
        className="absolute inset-x-0 top-[4%] bottom-[14%] rounded-full pointer-events-none"
        style={{
          background: `radial-gradient(ellipse at center, ${rim} 0%, transparent 72%)`,
          opacity: 0.34,
          transform: 'scale(1.18)',
        }}
      />

      {/* Clustered 3-tree silhouette: 1 large center tree + 2 smaller trees tucked organically beside it */}
      <div className="relative z-[2] w-[162px] h-[142px] -mb-[26px]">
        {/* Back-left smaller tree */}
        <img
          src="./landmarks/crystal-tree.png"
          alt=""
          draggable={false}
          loading="lazy"
          decoding="async"
          className="absolute left-[2px] bottom-[10px] w-[72px] h-auto z-[1]"
          style={{
            transform: 'scaleX(-1)',
            filter: 'brightness(0.92) saturate(0.95) drop-shadow(0 4px 5px rgba(18,10,56,0.24))',
          }}
        />
        {/* Center hero tree */}
        <img
          src="./landmarks/crystal-tree.png"
          alt=""
          draggable={false}
          loading="lazy"
          decoding="async"
          className="absolute left-1/2 -translate-x-1/2 bottom-[2px] w-[114px] h-auto z-[2]"
          style={{
            filter: 'saturate(1.06) drop-shadow(0 8px 10px rgba(18,10,56,0.3))',
          }}
        />
        {/* Front-right smaller sapling */}
        <img
          src="./landmarks/crystal-tree.png"
          alt=""
          draggable={false}
          loading="lazy"
          decoding="async"
          className="absolute right-[4px] bottom-[4px] w-[62px] h-auto z-[3]"
          style={{
            transform: 'scaleX(-1)',
            filter: 'saturate(1.04) drop-shadow(0 5px 6px rgba(18,10,56,0.26))',
          }}
        />
      </div>

      {/* Single unified grove island base */}
      <svg viewBox="0 0 180 54" className="relative z-[1] w-full h-auto block overflow-visible" aria-hidden>
        <ellipse cx="90" cy="42" rx="80" ry="12.5" fill="rgba(16,10,52,0.28)" />
        <path
          d="M14 24 C14 37 48 47 90 47 C132 47 166 37 166 24 L166 17 C166 30 132 40 90 40 C48 40 14 30 14 17 Z"
          fill={deep}
        />
        <ellipse cx="90" cy="22" rx="77" ry="15.5" fill={back} />
        <ellipse cx="90" cy="18.5" rx="74" ry="14" fill={front} />
        <path d="M24 16 C46 7 134 7 156 16" fill="none" stroke={rim} strokeWidth="3" strokeLinecap="round" opacity="0.78" />
        <circle cx="28" cy="23" r="5.5" fill={deep} opacity="0.52" />
        <circle cx="29" cy="22" r="2.2" fill={acc1} />
        <circle cx="152" cy="23" r="5.5" fill={deep} opacity="0.52" />
        <circle cx="151" cy="22" r="2.2" fill={acc2} />
        <ellipse cx="90" cy="19" rx="56" ry="9" fill="rgba(16,10,52,0.3)" />
      </svg>
    </div>
  );
};

// Each of the 10 worlds places ONLY its own biome's 3D landmarks inside the two deepest
// collision-free pockets of the 10-level periodic S-curve:
//   - Upper-Right pocket: topPct 9..22% (path is at peak LEFT around levels 8..9 → 240px+ clear)
//   - Lower-Left pocket:  topPct 53..71% (path is at peak RIGHT around levels 2..4 → 240px+ clear)
// Zero cross-world borrowing and zero same-side duplicates.
export const WORLD_LANDMARKS: LandmarkSlot[][] = [
  // 0: Candy Sky (Sky Arch, Tile Windmill, Prism Balloon — ≥80px vertical gap between all items)
  [
    { side: 'right', topPct: 14, offset: 4, render: pal => <Landmark3D src="./landmarks/sky-arch.png" w={126} pal={pal} hero sink={36} /> },
    { side: 'left', topPct: 50, offset: 4, render: pal => <Landmark3D src="./landmarks/tile-windmill.png" w={132} pal={pal} hero /> },
    { side: 'left', topPct: 71, offset: 10, render: pal => <Landmark3D src="./landmarks/prism-balloon.png" w={88} pal={pal} float /> },
  ],
  // 1: Lime Lagoon (Jade Pagoda, Lily Pool, Carved Totem)
  [
    { side: 'right', topPct: 14, offset: 4, render: pal => <Landmark3D src="./landmarks/jade-pagoda.png" w={140} pal={pal} hero /> },
    { side: 'left', topPct: 50, offset: 4, render: pal => <Landmark3D src="./landmarks/lily-pool.png" w={120} pal={pal} hero /> },
    { side: 'left', topPct: 68, offset: 10, render: pal => <Landmark3D src="./landmarks/carved-totem.png" w={82} pal={pal} sink={24} /> },
  ],
  // 2: Peach Peaks (Coral Peaks, Sunset Lantern, Cliff Shrine)
  [
    { side: 'right', topPct: 15, offset: 4, render: pal => <Landmark3D src="./landmarks/coral-peaks.png" w={142} pal={pal} hero /> },
    { side: 'left', topPct: 50, offset: 8, render: pal => <Landmark3D src="./landmarks/sunset-lantern.png" w={98} pal={pal} hero /> },
    { side: 'left', topPct: 68, offset: 6, render: pal => <Landmark3D src="./landmarks/cliff-shrine.png" w={108} pal={pal} sink={24} /> },
  ],
  // 3: Bubblegum Bay (Reef Lighthouse, Poly Sailboat, Pearl Shell)
  [
    { side: 'right', topPct: 13, offset: 6, render: pal => <Landmark3D src="./landmarks/reef-lighthouse.png" w={108} pal={pal} hero /> },
    { side: 'left', topPct: 49, offset: 6, render: pal => <Landmark3D src="./landmarks/poly-sailboat.png" w={110} pal={pal} float /> },
    { side: 'left', topPct: 68, offset: 6, render: pal => <Landmark3D src="./landmarks/pearl-shell.png" w={116} pal={pal} hero /> },
  ],
  // 4: Grape Grove (Crystal Tree, Star Lantern Arch, Amethyst Cluster)
  [
    { side: 'right', topPct: 15, offset: 4, render: pal => <Landmark3D src="./landmarks/crystal-tree.png" w={138} pal={pal} hero /> },
    { side: 'left', topPct: 50, offset: 4, render: pal => <Landmark3D src="./landmarks/star-lantern-arch.png" w={122} pal={pal} hero sink={30} /> },
    { side: 'left', topPct: 69, offset: 8, render: pal => <Landmark3D src="./landmarks/amethyst-cluster.png" w={106} pal={pal} /> },
  ],
  // 5: Mint Mesa (Canyon Arch, Sundial Obelisk, Oasis Fountain)
  [
    { side: 'right', topPct: 15, offset: 4, render: pal => <Landmark3D src="./landmarks/canyon-arch.png" w={142} pal={pal} hero /> },
    { side: 'left', topPct: 50, offset: 8, render: pal => <Landmark3D src="./landmarks/sundial-obelisk.png" w={100} pal={pal} hero /> },
    { side: 'left', topPct: 69, offset: 4, render: pal => <Landmark3D src="./landmarks/oasis-fountain.png" w={116} pal={pal} /> },
  ],
  // 6: Berry Bluffs (Chime Gazebo, Berry Fountain, Blossom Arch)
  [
    { side: 'right', topPct: 15, offset: 4, render: pal => <Landmark3D src="./landmarks/chime-gazebo.png" w={140} pal={pal} hero /> },
    { side: 'left', topPct: 50, offset: 6, render: pal => <Landmark3D src="./landmarks/berry-fountain.png" w={116} pal={pal} hero /> },
    { side: 'left', topPct: 69, offset: 6, render: pal => <Landmark3D src="./landmarks/blossom-arch.png" w={110} pal={pal} sink={26} /> },
  ],
  // 7: Licorice Lane (Astral Observatory, Orrery Tower, Starlight Lantern)
  [
    { side: 'right', topPct: 15, offset: 4, render: pal => <Landmark3D src="./landmarks/astral-observatory.png" w={140} pal={pal} hero /> },
    { side: 'left', topPct: 50, offset: 6, render: pal => <Landmark3D src="./landmarks/orrery-tower.png" w={118} pal={pal} hero /> },
    { side: 'left', topPct: 69, offset: 10, render: pal => <Landmark3D src="./landmarks/starlight-lantern.png" w={96} pal={pal} /> },
  ],
  // 8: Ember Falls (Basalt Spires, Magma Forge, Obsidian Arch)
  [
    { side: 'right', topPct: 15, offset: 4, render: pal => <Landmark3D src="./landmarks/basalt-spires.png" w={142} pal={pal} hero sink={32} /> },
    { side: 'left', topPct: 50, offset: 4, render: pal => <Landmark3D src="./landmarks/magma-forge.png" w={122} pal={pal} hero sink={28} /> },
    { side: 'left', topPct: 69, offset: 6, render: pal => <Landmark3D src="./landmarks/obsidian-arch.png" w={114} pal={pal} sink={26} /> },
  ],
  // 9: Golden Core (Golden Core Citadel, Gilded Arch, Sun Monument)
  [
    { side: 'right', topPct: 14, offset: 4, render: pal => <Landmark3D src="./landmarks/golden-core-citadel.png" w={146} pal={pal} hero /> },
    { side: 'left', topPct: 50, offset: 4, render: pal => <Landmark3D src="./landmarks/gilded-arch.png" w={128} pal={pal} hero sink={28} /> },
    { side: 'left', topPct: 69, offset: 6, render: pal => <Landmark3D src="./landmarks/sun-monument.png" w={116} pal={pal} /> },
  ],
];
