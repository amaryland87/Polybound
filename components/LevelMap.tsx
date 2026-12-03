import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LEVEL_COUNT, WORLDS, getLevel } from '../utils/levels';
import { WORLD_PALETTES, WorldBackdrop } from './MapScenery';

const GAP = 102;         // vertical space between levels, in pixels
const WORLD_GAP = 84;    // extra space between worlds for the cloud-bank transition
const PAD_TOP = 170;     // room above level 100 under the floating HUD
const PAD_BOTTOM = 220;  // room below level 1 above the floating PLAY bar & dock
const WORLD_COUNT = LEVEL_COUNT / 10;

// Level i (0-based) sits at the bottom for 0 and climbs upward
const yOf = (i: number) =>
  PAD_TOP + (LEVEL_COUNT - 1 - i) * GAP + (WORLD_COUNT - 1 - Math.floor(i / 10)) * WORLD_GAP;

// Where world w's band starts (top edge) and ends (bottom edge)
const bandTop = (w: number) =>
  w === WORLD_COUNT - 1 ? 0 : yOf(w * 10 + 9) - GAP / 2 - WORLD_GAP / 2;
const bandBottom = (w: number, height: number) =>
  w === 0 ? height : yOf(w * 10) + GAP / 2 + WORLD_GAP / 2;

// Gentle, clean S-curve that keeps nodes & rival badges comfortably inside the viewport
const xOf = (i: number, w: number) =>
  w / 2 + Math.min(88, w * 0.23) * Math.sin(i * 0.62 - 0.35);

// Smooth road through the level points (Catmull-Rom as cubic curves)
function road(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    d += ` C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6}, ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6}, ${p2.x} ${p2.y}`;
  }
  return d;
}

const MiniStar: React.FC<{ on: boolean; center?: boolean }> = ({ on, center }) => (
  <svg
    viewBox="0 0 24 24"
    className={`${center ? 'w-[20px] h-[20px] -translate-y-[3px]' : 'w-[17px] h-[17px]'} drop-shadow-[0_2px_1px_rgba(30,10,70,0.35)]`}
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
    className={`${boss ? 'w-[40px] h-[26px]' : 'w-[30px] h-[20px]'} drop-shadow-[0_3px_2px_rgba(40,12,70,0.35)]`}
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
    {/* Crown jewels */}
    <circle cx="22" cy="14" r="3.2" fill={boss ? '#ff3d77' : '#ff6ec7'} stroke="white" strokeWidth="1.2" />
    <circle cx="12" cy="17" r="2.2" fill="#5ce1e6" />
    <circle cx="32" cy="17" r="2.2" fill="#5ce1e6" />
    {/* Tip pearls */}
    <circle cx="2" cy="7" r="2.6" fill="#fff7b8" stroke="#9e4e00" strokeWidth="1.4" />
    <circle cx="22" cy="3.5" r="3" fill="#fff7b8" stroke="#9e4e00" strokeWidth="1.4" />
    <circle cx="42" cy="7" r="2.6" fill="#fff7b8" stroke="#9e4e00" strokeWidth="1.4" />
  </svg>
);

interface LevelMapProps {
  cleared: number;
  stars: Record<number, number>;
  onPick: (index: number) => void;
  onWorldChange?: (worldIndex: number) => void;
}

const LevelMap: React.FC<LevelMapProps> = ({ cleared, stars, onPick, onWorldChange }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(390);
  const lastWorldRef = useRef<number>(-1);
  const current = Math.min(cleared, LEVEL_COUNT - 1);
  const height = PAD_TOP + (LEVEL_COUNT - 1) * GAP + (WORLD_COUNT - 1) * WORLD_GAP + PAD_BOTTOM;

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // Open centered on the current level (placed comfortably in the lower-middle viewport)
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = yOf(current) - el.clientHeight * 0.6;
    }
  }, [current]);

  // Notify parent of whichever world is currently in the center of the viewport
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !onWorldChange) return;
    const checkWorld = () => {
      const midY = el.scrollTop + el.clientHeight * 0.5;
      let active = 0;
      for (let wi = 0; wi < WORLD_COUNT; wi++) {
        if (midY >= bandTop(wi) && midY <= bandBottom(wi, height)) {
          active = wi;
          break;
        }
      }
      if (active !== lastWorldRef.current) {
        lastWorldRef.current = active;
        onWorldChange(active);
      }
    };
    checkWorld();
    el.addEventListener('scroll', checkWorld, { passive: true });
    return () => el.removeEventListener('scroll', checkWorld);
  }, [height, onWorldChange]);

  const points = useMemo(
    () => Array.from({ length: LEVEL_COUNT }, (_, i) => ({ x: xOf(i, w), y: yOf(i) })),
    [w]
  );
  const path = useMemo(() => road(points), [points]);
  const donePath = useMemo(() => (current > 0 ? road(points.slice(0, current + 1)) : ''), [points, current]);

  return (
    <div
      ref={scrollRef}
      className="level-map relative flex-1 min-h-0 overflow-y-auto overflow-x-hidden"
      role="list"
      aria-label="Levels"
    >
      <div className="relative" style={{ height }}>
        {/* Illustrated themed world backdrops */}
        {WORLDS.map((world, wi) => {
          const top = bandTop(wi);
          const bottom = bandBottom(wi, height);
          return <WorldBackdrop key={world.name} worldIndex={wi} top={top} height={bottom - top} />;
        })}

        {/* Multi-layered Candy Crush scenic valley + candy-striped winding road */}
        <svg className="absolute inset-0 pointer-events-none z-[1]" width={w} height={height} aria-hidden>
          <defs>
            {/* Candy-cane diagonal stripe pattern for the upcoming road */}
            <pattern id="candy-road-stripes" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <rect width="22" height="22" fill="#fff7fc" />
              <rect width="11" height="22" fill="#ff5ca8" />
            </pattern>
            {/* Radiant golden-amber stripe pattern for completed trail */}
            <pattern id="gold-road-stripes" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <rect width="22" height="22" fill="#fff099" />
              <rect width="11" height="22" fill="#ffb703" />
            </pattern>
          </defs>

          {/* 1. Broad, clean creamy scenic valley/swath framing the route (signature Candy Crush clarity!) */}
          <path
            d={path}
            fill="none"
            stroke="#fff7fc"
            strokeOpacity={0.58}
            strokeWidth={Math.min(156, w * 0.42)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Subtle inner bright highway ribbon */}
          <path
            d={path}
            fill="none"
            stroke="#ffffff"
            strokeOpacity={0.34}
            strokeWidth={Math.min(114, w * 0.3)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* 2. Road drop shadow */}
          <path
            d={path}
            fill="none"
            stroke="#3a1c6e"
            strokeOpacity={0.22}
            strokeWidth={24}
            strokeLinecap="round"
            transform="translate(0 5)"
          />
          {/* 3. Crisp cream-white outer road border */}
          <path
            d={path}
            fill="none"
            stroke="#ffffff"
            strokeWidth={22}
            strokeLinecap="round"
          />
          {/* 4. Candy-striped ribbon path */}
          <path
            d={path}
            fill="none"
            stroke="url(#candy-road-stripes)"
            strokeWidth={15}
            strokeLinecap="round"
          />
          {/* 5. Completed golden ribbon path */}
          {donePath && (
            <path
              d={donePath}
              fill="none"
              stroke="url(#gold-road-stripes)"
              strokeWidth={16}
              strokeLinecap="round"
            />
          )}
          {/* 6. Glossy specular sheen along the center of the road */}
          <path
            d={path}
            fill="none"
            stroke="#ffffff"
            strokeOpacity={0.45}
            strokeWidth={4}
            strokeLinecap="round"
            transform="translate(-2 -2)"
          />
        </svg>

        {/* Glossy 3D Candy Level Stops */}
        {points.map((p, i) => {
          const done = i < cleared;
          const next = i === current && cleared < LEVEL_COUNT;
          const locked = i > cleared;
          const level = getLevel(i);
          const pal = WORLD_PALETTES[level.world % WORLD_PALETTES.length];
          const got = stars[i] ?? 0;

          // Candy-Crush-inspired sizing: Hero current node stands out, boss nodes are grand, locked pads are sleek
          const size = next ? 74 : level.boss ? 64 : done ? 60 : 50;

          // Distinct glossy jewel palettes by state & star mastery
          let domeGrad: string;
          let lipColor: string;
          let textColor = '#ffffff';
          let textStroke = '0 2px 0 rgba(30,10,60,0.35)';
          let rimColor = '#ffffff';

          if (next) {
            // Hero active stop: vibrant royal emerald / jade jewel
            domeGrad = 'linear-gradient(180deg, #98f768 0%, #34c749 55%, #1ea138 100%)';
            lipColor = '#146e26';
            rimColor = '#fffdf5';
          } else if (done) {
            if (got >= 3) {
              // 3-Star mastery: radiant golden medallion
              domeGrad = 'linear-gradient(180deg, #fff176 0%, #ffb703 58%, #f58a07 100%)';
              lipColor = '#b35400';
              textColor = '#ffffff';
              textStroke = '0 2px 0 rgba(130, 56, 0, 0.55)';
            } else if (got === 2) {
              // 2-Star: juicy berry magenta jewel
              domeGrad = 'linear-gradient(180deg, #ff99d6 0%, #f0389f 55%, #c71a79 100%)';
              lipColor = '#870e52';
            } else {
              // 1-Star: bright sapphire blue jewel
              domeGrad = 'linear-gradient(180deg, #7cd9ff 0%, #2d8cff 55%, #1a63d6 100%)';
              lipColor = '#104196';
            }
          } else {
            // Upcoming stepping stone: clean pastel candy pad matching the world
            domeGrad = `linear-gradient(180deg, ${pal.padTop} 0%, ${pal.padBot} 100%)`;
            lipColor = pal.padLip;
            textColor = pal.padText;
            textStroke = '0 1.5px 0 rgba(60, 20, 90, 0.28)';
            rimColor = '#fff9fc';
          }

          const rivalOnLeft = p.x > w * 0.52;

          return (
            <div
              key={i}
              role="listitem"
              className="absolute z-[3]"
              style={{
                left: p.x,
                top: p.y,
                width: size,
                height: size,
                marginLeft: -size / 2,
                marginTop: -size / 2,
              }}
            >
              {/* Crown crest on boss levels OR 3-star completed levels */}
              {(level.boss || (done && got >= 3)) && (
                <span
                  className={`absolute left-1/2 -translate-x-1/2 pointer-events-none z-[4] ${
                    level.boss ? '-top-[22px]' : '-top-[15px]'
                  }`}
                  aria-hidden
                >
                  <CrownCrest boss={level.boss} />
                </span>
              )}

              {/* Animated glowing spotlight halo behind the active level */}
              {next && (
                <>
                  <span
                    className="map-ping absolute -inset-1.5 rounded-full border-[4px] border-white/90 pointer-events-none"
                    aria-hidden
                  />
                  <span
                    className="absolute -inset-2.5 rounded-full bg-white/40 blur-[4px] pointer-events-none"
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
                }`}
                style={{
                  padding: next ? 5 : level.boss ? 4.5 : 4,
                  background: level.boss
                    ? 'linear-gradient(180deg, #fff5b8, #ffb703)'
                    : rimColor,
                  boxShadow: next
                    ? `0 7px 0 ${lipColor}, 0 12px 22px rgba(30, 12, 80, 0.36)`
                    : locked
                      ? `0 4px 0 ${lipColor}, 0 7px 12px rgba(45, 18, 90, 0.18)`
                      : `0 5px 0 ${lipColor}, 0 9px 16px rgba(35, 12, 85, 0.28)`,
                }}
              >
                <span
                  className="relative w-full h-full rounded-full flex items-center justify-center font-display leading-none overflow-hidden"
                  style={{
                    background: domeGrad,
                    boxShadow: 'inset 0 -4px 0 rgba(0,0,0,0.14), inset 0 2px 3px rgba(255,255,255,0.45)',
                    color: textColor,
                    fontSize: next ? 30 : level.boss ? 23 : done ? 22 : 17,
                    textShadow: textStroke,
                  }}
                >
                  {/* Curved glossy candy dome highlight */}
                  <span
                    className="pointer-events-none absolute top-[6%] left-[14%] right-[14%] h-[38%] rounded-full"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(255,255,255,0.68) 0%, rgba(255,255,255,0.06) 100%)',
                    }}
                    aria-hidden
                  />
                  <span className="relative z-[1] translate-y-[0.5px]">{i + 1}</span>
                </span>
              </button>

              {/* Plump 3-star cluster tucked neatly below completed levels */}
              {done && (
                <span
                  className="absolute left-1/2 -translate-x-1/2 -bottom-[17px] flex items-end gap-[1px] pointer-events-none z-[4]"
                  aria-hidden
                >
                  <MiniStar on={got >= 1} />
                  <MiniStar on={got >= 2} center />
                  <MiniStar on={got >= 3} />
                </span>
              )}

              {/* Charming glossy Rival Badge floating cleanly beside the active level */}
              {next && (
                <div
                  className={`absolute top-1/2 -translate-y-1/2 z-[5] pointer-events-none ${
                    rivalOnLeft ? 'right-full mr-3' : 'left-full ml-3'
                  }`}
                  aria-hidden
                >
                  <div
                    className={`relative flex items-center gap-2 ${
                      rivalOnLeft ? 'flex-row-reverse pl-3 pr-1.5' : 'pl-1.5 pr-3.5'
                    } py-1.5 rounded-full bg-white whitespace-nowrap`}
                    style={{
                      boxShadow:
                        '0 4px 0 rgba(68, 38, 138, 0.24), 0 8px 18px rgba(40, 15, 95, 0.22), inset 0 2px 0 #ffffff',
                    }}
                  >
                    {/* Speech pointer triangle toward the level node */}
                    <span
                      className={`absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-white rotate-45 ${
                        rivalOnLeft ? '-right-1' : '-left-1'
                      }`}
                    />
                    <span
                      className="relative z-[1] w-8 h-8 rounded-full flex items-center justify-center font-display text-[15px] text-white shrink-0"
                      style={{
                        background: `linear-gradient(180deg, color-mix(in srgb, ${level.rival.color} 45%, white), ${level.rival.color})`,
                        boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.55), 0 2px 0 rgba(0,0,0,0.18)',
                        textShadow: '0 1.5px 0 rgba(0,0,0,0.25)',
                      }}
                    >
                      {level.rival.name[0]}
                    </span>
                    <span className="relative z-[1] flex flex-col leading-tight">
                      <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#9278cc]">
                        {level.boss ? 'Boss Fight' : 'Up Next'}
                      </span>
                      <span className="font-display text-[14px] text-[#3a2594]">
                        vs {level.rival.name}
                      </span>
                    </span>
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
