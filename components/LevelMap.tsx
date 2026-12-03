import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PIECES_TEMPLATE } from '../constants';
import { LEVEL_COUNT, WORLDS, getLevel } from '../utils/levels';
import { seededRandom } from '../utils/daily';
import { PieceGlyph } from './PieceTray';

const GAP = 104;       // vertical space between levels, in pixels
const WORLD_GAP = 96;  // extra space where one world ends and the next begins, for its banner
const PAD_TOP = 96;    // room above level 100 for its crown
const PAD_BOTTOM = 70;
const WORLD_COUNT = LEVEL_COUNT / 10;

// Level i (0-based) sits at the bottom for 0 and climbs upward
const yOf = (i: number) => PAD_TOP + (LEVEL_COUNT - 1 - i) * GAP + (WORLD_COUNT - 1 - Math.floor(i / 10)) * WORLD_GAP;
// Where world w's band starts (top edge) and ends (bottom edge)
const bandTop = (w: number) => (w === WORLD_COUNT - 1 ? 0 : yOf(w * 10 + 9) - GAP / 2 - WORLD_GAP / 2);
const bandBottom = (w: number, height: number) => (w === 0 ? height : yOf(w * 10) + GAP / 2 + WORLD_GAP / 2);
const xOf = (i: number, w: number) => w / 2 + Math.min(118, w * 0.3) * Math.sin(i * 0.62);

// Smooth road through the level points (Catmull-Rom as cubic curves)
function road(points: { x: number; y: number }[]): string {
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i], p1 = points[i], p2 = points[i + 1], p3 = points[i + 2] ?? p2;
    d += ` C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6}, ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6}, ${p2.x} ${p2.y}`;
  }
  return d;
}

const MiniStar: React.FC<{ on: boolean }> = ({ on }) => (
  <svg viewBox="0 0 20 20" className="w-[15px] h-[15px]" aria-hidden>
    <path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8L10 1.8z"
      fill={on ? '#ffd23f' : '#5d578f'} stroke={on ? '#a36400' : '#2c2766'} strokeWidth={1.6} strokeLinejoin="round" />
  </svg>
);

const LockIcon = () => (
  <svg viewBox="0 0 20 20" className="w-3 h-3" fill="currentColor" aria-hidden>
    <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
  </svg>
);

// Decorative pieces floating beside the road, a few per world
const DECOR = (() => {
  const rand = seededRandom(7);
  const shapes = PIECES_TEMPLATE.filter(p => p.size >= 3 && !p.shape.some(c => c.bridge));
  return Array.from({ length: LEVEL_COUNT / 10 * 5 }, (_, k) => ({
    world: Math.floor(k / 5),
    piece: shapes[Math.floor(rand() * shapes.length)],
    player: (rand() < 0.5 ? 1 : 2) as 1 | 2,
    side: k % 2 === 0 ? 'left' : 'right',
    y: rand(),
    size: 34 + Math.floor(rand() * 22),
    rot: Math.floor(rand() * 40) - 20,
  }));
})();

const LevelMap: React.FC<{ cleared: number; stars: Record<number, number>; onPick: (index: number) => void }> = ({ cleared, stars, onPick }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(360);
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

  // Open on the current level
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = yOf(current) - el.clientHeight * 0.55;
  }, [current]);

  const points = useMemo(() => Array.from({ length: LEVEL_COUNT }, (_, i) => ({ x: xOf(i, w), y: yOf(i) })), [w]);
  const path = useMemo(() => road(points), [points]);
  const donePath = useMemo(() => (current > 0 ? road(points.slice(0, current + 1)) : ''), [points, current]);

  return (
    <div ref={scrollRef} className="level-map relative flex-1 min-h-0 overflow-y-auto overflow-x-hidden rounded-[26px] mt-2 shadow-[inset_0_0_0_3px_rgba(255,255,255,0.25)]"
      role="list" aria-label="Levels">
      <div className="relative" style={{ height }}>
        {/* Worlds: a band of colour every ten levels, level 1's world at the bottom */}
        {WORLDS.map((world, wi) => {
          const top = bandTop(wi), bottom = bandBottom(wi, height);
          return (
            <div key={world.name} className="absolute left-0 right-0 overflow-hidden" aria-hidden
              style={{ top, height: bottom - top, background: `linear-gradient(180deg, ${world.sky[0]}, ${world.sky[1]})` }}>
              <div className="absolute inset-0 opacity-20 bg-pattern" />
              {/* Soft hills and glows so each world has some depth */}
              <span className="absolute -left-24 bottom-[-60px] w-72 h-72 rounded-full" style={{ background: world.sky[0], opacity: 0.55 }} />
              <span className="absolute -right-28 bottom-[-90px] w-80 h-80 rounded-full" style={{ background: world.sky[0], opacity: 0.4 }} />
              <span className="absolute left-[8%] top-[18%] w-40 h-40 rounded-full bg-white opacity-[0.08]" />
              <span className="absolute right-[6%] top-[52%] w-28 h-28 rounded-full bg-white opacity-[0.08]" />
            </div>
          );
        })}
        {/* World name banners in the gap where each world begins */}
        {WORLDS.map((world, wi) => (
          <div key={`b-${world.name}`} className="absolute left-0 right-0 z-[4] flex justify-center pointer-events-none"
            style={{ top: (wi === 0 ? height - PAD_BOTTOM + 24 : bandBottom(wi, height)) - 22 }} aria-hidden>
            <span className="flex items-center gap-2 px-4 py-1.5 rounded-full font-display text-[14px] text-white whitespace-nowrap shadow-[0_4px_0_rgba(0,0,0,0.25)]"
              style={{ background: `linear-gradient(180deg, ${world.sky[0]}, ${world.sky[1]})`, boxShadow: '0 0 0 3px white, 0 5px 0 rgba(27,18,80,0.35)' }}>
              <span className="text-[11px] opacity-90">WORLD {wi + 1}</span> {world.name}
            </span>
          </div>
        ))}
        {DECOR.map((d, k) => {
          const top = bandTop(d.world), span = bandBottom(d.world, height) - top - 80;
          const y = top + 40 + d.y * span;
          return (
            <div key={k} className="absolute opacity-50 pointer-events-none drop-shadow-[0_3px_0_rgba(0,0,0,0.15)]" aria-hidden
              style={{ top: y, [d.side]: 6, transform: `rotate(${d.rot}deg)` }}>
              <PieceGlyph piece={d.piece} player={d.player} size={d.size} />
            </div>
          );
        })}

        <svg className="absolute inset-0 pointer-events-none" width={w} height={height} aria-hidden>
          <path d={path} fill="none" stroke="#1b1250" strokeOpacity={0.3} strokeWidth={34} strokeLinecap="round" transform="translate(0 5)" />
          <path d={path} fill="none" stroke="white" strokeOpacity={0.9} strokeWidth={30} strokeLinecap="round" />
          <path d={path} fill="none" stroke="#e7e3ff" strokeWidth={22} strokeLinecap="round" />
          {donePath && <path d={donePath} fill="none" stroke="#ffd23f" strokeWidth={22} strokeLinecap="round" />}
          <path d={path} fill="none" stroke="#b9b2f2" strokeWidth={3} strokeDasharray="1 12" strokeLinecap="round" />
        </svg>

        {points.map((p, i) => {
          const done = i < cleared;
          const next = i === current && cleared < LEVEL_COUNT;
          const locked = i > cleared;
          const level = getLevel(i);
          const size = next ? 72 : level.boss ? 64 : 56;
          const got = stars[i] ?? 0;
          const fill = locked
            ? 'linear-gradient(180deg,#a9a5cc,#6f6a9e)'
            : done
              ? 'linear-gradient(180deg,#fff27a,#ffb800)'
              : 'linear-gradient(180deg,#9df56a,#26a63f)';
          return (
            <div key={i} role="listitem" className="absolute z-[3]" style={{ left: p.x, top: p.y, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }}>
              {level.boss && <span className="absolute left-1/2 -translate-x-1/2 -top-8 text-[26px] leading-none drop-shadow-[0_2px_0_rgba(0,0,0,0.25)]" aria-hidden>👑</span>}
              {next && <span className="map-ping absolute inset-0 rounded-full border-[5px] border-white pointer-events-none" aria-hidden />}
              <button onClick={() => onPick(i)} disabled={locked}
                aria-label={`Level ${i + 1}${level.boss ? ', boss' : ''}${locked ? ', locked' : done ? `, ${got} stars` : ', next to play'}`}
                className="map-node relative w-full h-full rounded-full p-[4px] bg-white active:scale-95 transition-transform"
                style={{ boxShadow: `0 6px 0 ${locked ? '#4a4580' : done ? '#c27a00' : '#16702a'}, 0 10px 18px rgba(20,8,80,0.3)` }}>
                <span className="w-full h-full rounded-full flex items-center justify-center font-display leading-none"
                  style={{
                    background: fill,
                    boxShadow: 'inset 0 4px 0 rgba(255,255,255,0.55), inset 0 -4px 0 rgba(0,0,0,0.12)',
                    color: done ? '#7a4300' : 'white',
                    fontSize: next ? 28 : 22,
                    textShadow: done ? 'none' : '0 2px 0 rgba(0,0,0,0.25)',
                    opacity: locked ? 0.9 : 1,
                  }}>
                  {i + 1}
                </span>
                {locked && (
                  <span className="absolute -bottom-1 -right-1 w-[22px] h-[22px] rounded-full bg-[#4a4580] text-white flex items-center justify-center shadow-[0_0_0_2px_white]" aria-hidden>
                    <LockIcon />
                  </span>
                )}
              </button>
              {done && (
                <span className="absolute left-1/2 -translate-x-1/2 -bottom-[18px] flex items-end gap-px" aria-hidden>
                  <MiniStar on={got >= 1} /><span className="-translate-y-[3px]"><MiniStar on={got >= 2} /></span><MiniStar on={got >= 3} />
                </span>
              )}
              {next && (
                // Who you face, on the open side of the road
                <span className={`absolute top-1/2 -translate-y-1/2 ${p.x > w / 2 ? 'right-full mr-3 flex-row-reverse' : 'left-full ml-3'} flex items-center gap-1.5 pl-1 pr-3 py-1 rounded-full bg-white whitespace-nowrap shadow-[0_3px_0_rgba(0,0,0,0.2)]`} aria-hidden>
                  <span className="w-7 h-7 rounded-full flex items-center justify-center font-display text-[14px] text-white"
                    style={{ background: `linear-gradient(180deg, color-mix(in srgb, ${level.rival.color} 55%, white), ${level.rival.color})` }}>{level.rival.name[0]}</span>
                  <span className="font-display text-[13px] leading-none text-[#3b2fae]">
                    {level.boss ? 'BOSS ' : 'vs '}{level.rival.name}
                  </span>
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default LevelMap;
