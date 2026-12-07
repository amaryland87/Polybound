import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LEVEL_COUNT, WORLDS, getLevel } from '../utils/levels';
import { prefersReducedMotion } from '../utils/native';
import { WORLD_PALETTES, WorldBackdrop } from './MapScenery';

export interface LevelUpAnim {
  from: number;          // 0-based level index just completed
  to: number;            // 0-based next level index unlocked
  stars: number;         // stars earned on `from`
  autoOpenNext?: boolean; // whether to open LevelIntro for `to` right after arriving
}

const GAP = 104;         // vertical space between levels, in pixels
const WORLD_GAP = 86;    // extra space between worlds for the cloud-bank transition
const PAD_TOP = 215;     // room above level 100 under the floating HUD & world ribbon
const PAD_BOTTOM = 148;  // room below level 1 above the bottom tab dock
const WORLD_COUNT = LEVEL_COUNT / 10;

// Level i (0-based) sits at the bottom for 0 and climbs upward
const yOf = (i: number) =>
  PAD_TOP + (LEVEL_COUNT - 1 - i) * GAP + (WORLD_COUNT - 1 - Math.floor(i / 10)) * WORLD_GAP;

// Where world w's band starts (top edge) and ends (bottom edge)
const bandTop = (w: number) =>
  w === WORLD_COUNT - 1 ? 0 : yOf(w * 10 + 9) - GAP / 2 - WORLD_GAP / 2;
const bandBottom = (w: number, height: number) =>
  w === 0 ? height : yOf(w * 10) + GAP / 2 + WORLD_GAP / 2;

// Organic S-curve that keeps nodes & rival callouts comfortably inside the viewport
const xOf = (i: number, w: number) =>
  w / 2 + Math.min(86, w * 0.225) * Math.sin(i * 0.62 - 0.35);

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

interface LevelMapProps {
  cleared: number;
  stars: Record<number, number>;
  onPick: (index: number) => void;
  onWorldChange?: (worldIndex: number) => void;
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

const LevelMap: React.FC<LevelMapProps> = ({ cleared, stars, onPick, onWorldChange, levelUpAnim, onLevelUpDone }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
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

      // Apply 3D camera perspective foreshortening to mounted nodes near/inside the viewport:
      // Nodes near the top horizon shrink & tilt back into the distance; foreground nodes pop forward!
      for (let i = 0; i < LEVEL_COUNT; i++) {
        const node = nodeRefs.current[i];
        if (!node) continue;
        const relY = (yOf(i) - scrollTop) / viewH;
        if (relY < -0.25 || relY > 1.25) continue;

        const t = Math.max(0, Math.min(1, relY));
        // Smooth 3D perspective curve: 0.74x at distant top horizon → 1.08x in foreground
        const scale = 0.74 + 0.34 * Math.pow(t, 0.85);
        // Subtle 3D pitch: tilted further back near the horizon (26deg), flatter up close (8deg)
        const tilt = 26 - 18 * t;
        // Slight horizontal convergence toward center at the horizon (true vanishing-point feel!)
        const horizonPull = (1 - t) * (1 - t) * 0.16;
        const dx = (w / 2 - xOf(i, w)) * horizonPull;

        node.style.transform = `translate3d(${dx.toFixed(1)}px, 0, 0) perspective(560px) scale(${scale.toFixed(3)}) rotateX(${tilt.toFixed(1)}deg)`;
        node.style.opacity = t < 0.14 ? String(Math.max(0.18, t / 0.14)) : '1';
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
  }, [height, w]);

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
          return <WorldBackdrop key={world.name} worldIndex={wi} top={top} height={bottom - top} />;
        })}

        {/* Original Polybound 3D Recessed Valley + Beveled Mosaic Tile Path */}
        <svg className="absolute inset-0 pointer-events-none z-[1]" width={w} height={height} aria-hidden>
          <defs>
            <linearGradient id="poly-road-done" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#ff9f00" />
              <stop offset="50%" stopColor="#ffd43b" />
              <stop offset="100%" stopColor="#fff099" />
            </linearGradient>
          </defs>

          {/* 1. Deep 3D recessed valley rim shadow */}
          <path
            d={path}
            fill="none"
            stroke="#1f1654"
            strokeOpacity={0.14}
            strokeWidth={Math.min(162, w * 0.43)}
            strokeLinecap="round"
            strokeLinejoin="round"
            transform="translate(0 6)"
          />
          {/* 2. Broad sunlit terraced valley swath framing the route */}
          <path
            d={path}
            fill="none"
            stroke="#f5f8ff"
            strokeOpacity={0.56}
            strokeWidth={Math.min(152, w * 0.41)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* 3. Inner luminous floor highlight */}
          <path
            d={path}
            fill="none"
            stroke="#ffffff"
            strokeOpacity={0.38}
            strokeWidth={Math.min(108, w * 0.29)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* 4. Raised 3D Tile Causeway — deep cast shadow */}
          <path
            d={path}
            fill="none"
            stroke="#1b1250"
            strokeOpacity={0.28}
            strokeWidth={30}
            strokeLinecap="round"
            transform="translate(0 7)"
          />
          {/* 5. Sculpted stone/ivory bridge bevel casing */}
          <path
            d={path}
            fill="none"
            stroke="#ffffff"
            strokeWidth={27}
            strokeLinecap="round"
          />
          {/* 6. Recessed tile channel groove */}
          <path
            d={path}
            fill="none"
            stroke="#d6defa"
            strokeWidth={20}
            strokeLinecap="round"
          />
          {/* 7. Signature Polybound Mosaic Stepping-Stone Tiles along the path */}
          <path
            d={path}
            fill="none"
            stroke="#6a7eff"
            strokeOpacity={0.62}
            strokeWidth={14}
            strokeDasharray="13 7"
            strokeLinecap="butt"
          />
          {/* Subtle highlight seam along each tile */}
          <path
            d={path}
            fill="none"
            stroke="#ffffff"
            strokeOpacity={0.5}
            strokeWidth={4}
            strokeDasharray="10 10"
            strokeLinecap="round"
            transform="translate(-2 -2)"
          />

          {/* 8. Completed Radiant Golden Energy Tile Path */}
          {donePath && (
            <>
              <path
                d={donePath}
                fill="none"
                stroke="#f59e0b"
                strokeWidth={20}
                strokeLinecap="round"
              />
              <path
                d={donePath}
                fill="none"
                stroke="url(#poly-road-done)"
                strokeWidth={14}
                strokeDasharray="13 6"
                strokeLinecap="butt"
              />
              <path
                d={donePath}
                fill="none"
                stroke="#ffffff"
                strokeOpacity={0.65}
                strokeWidth={4}
                strokeLinecap="round"
                transform="translate(-2 -2)"
              />
            </>
          )}
          {/* 9. Animated newly-unlocked golden path segment during level-up travel */}
          {animSegment && animPhase === 'travel' && (
            <>
              <path
                ref={animPathOuterRef}
                d={animSegment}
                pathLength={100}
                fill="none"
                stroke="#f59e0b"
                strokeWidth={22}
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
                strokeWidth={15}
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
                strokeOpacity={0.75}
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeDasharray="100"
                strokeDashoffset={100}
                transform="translate(-2 -2)"
              />
            </>
          )}
        </svg>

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
            domeGrad = 'linear-gradient(180deg, #98f768 0%, #2ec748 56%, #1b9935 100%)';
            lipColor = '#126924';
            rimColor = '#fffdf5';
          } else if (done) {
            if (got >= 3) {
              domeGrad = 'linear-gradient(180deg, #fff176 0%, #ffb703 58%, #f58a07 100%)';
              lipColor = '#ad5200';
              textStroke = '0 2px 0 rgba(120, 50, 0, 0.55)';
            } else if (got === 2) {
              domeGrad = 'linear-gradient(180deg, #ff99d6 0%, #f0389f 55%, #c71a79 100%)';
              lipColor = '#870e52';
            } else {
              domeGrad = 'linear-gradient(180deg, #7cd9ff 0%, #2d8cff 55%, #1a63d6 100%)';
              lipColor = '#104196';
            }
          } else {
            domeGrad = `linear-gradient(180deg, ${pal.padTop} 0%, ${pal.padBot} 100%)`;
            lipColor = pal.padLip;
            textColor = pal.padText;
            textStroke = '0 1.5px 0 rgba(35, 18, 85, 0.34)';
            rimColor = '#f7f9ff';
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
              {/* Grounded elliptical 3D contact shadow */}
              <span
                className="pointer-events-none absolute -bottom-[10px] left-[6%] right-[6%] h-[16px] rounded-full blur-[3px]"
                style={{ background: 'rgba(20, 10, 62, 0.32)' }}
                aria-hidden
              />

              {/* Crown crest on boss levels OR 3-star completed levels */}
              {(level.boss || (done && got >= 3)) && (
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
                    className="absolute -inset-3 rounded-full bg-white/40 blur-[6px] pointer-events-none"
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

              {/* Glossy Rival Badge floating cleanly beside the active level */}
              {/* w-max: the wrapper sits outside its node with no width to spare, and Safari
                  would otherwise squeeze the bubble narrower than its text. */}
              {next && (
                <div
                  className={`absolute top-1/2 -translate-y-1/2 z-[5] w-max pointer-events-none ${
                    rivalOnLeft ? 'right-full mr-3.5' : 'left-full ml-3.5'
                  }`}
                  aria-hidden
                >
                  <div
                    className={`relative flex w-max items-center gap-2 ${
                      rivalOnLeft ? 'flex-row-reverse pl-4 pr-1.5' : 'pl-1.5 pr-4'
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
                        <span className="relative z-[1] flex flex-col leading-tight">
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
                        <span className="relative z-[1] flex flex-col leading-tight">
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
