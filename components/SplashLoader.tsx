import React, { useEffect, useState } from 'react';
import { prefersReducedMotion } from '../utils/native';

interface SplashLoaderProps {
  onDone: () => void;
}

interface FloatingPieceSpec {
  id: string;
  cells: [number, number][];
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  rimTop: string;
  mid: string;
  rimBot: string;
  rot: number;
  drot: number;
  dy: number;
  dur: number;
  delay: number;
  scale: number;
  opacity: number;
}

// Glossy 3D polyomino pieces floating around the edges of the load screen
const FLOATING_PIECES: FloatingPieceSpec[] = [
  {
    // Crimson T-piece top-left
    id: 'cr-t',
    cells: [[0, 0], [1, 0], [2, 0], [1, 1]],
    top: '8%', left: '-2%',
    rimTop: '#ff9aa8', mid: '#ff3d5a', rimBot: '#b0102e',
    rot: -18, drot: 7, dy: -12, dur: 4.8, delay: 0, scale: 1.05, opacity: 0.92,
  },
  {
    // Cobalt L-piece top-right
    id: 'co-l',
    cells: [[0, 0], [0, 1], [0, 2], [1, 2]],
    top: '10%', right: '-1%',
    rimTop: '#8fd2ff', mid: '#1f9bff', rimBot: '#0b4fc4',
    rot: 16, drot: -6, dy: -14, dur: 5.2, delay: 0.4, scale: 1.0, opacity: 0.9,
  },
  {
    // Gold Z-piece mid-left
    id: 'gd-z',
    cells: [[0, 0], [1, 0], [1, 1], [2, 1]],
    top: '36%', left: '-5%',
    rimTop: '#fff3a0', mid: '#ffc928', rimBot: '#c27a00',
    rot: 24, drot: -8, dy: -10, dur: 4.3, delay: 0.8, scale: 0.82, opacity: 0.78,
  },
  {
    // Emerald + piece mid-right
    id: 'em-p',
    cells: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
    top: '38%', right: '-6%',
    rimTop: '#a6ff7a', mid: '#2fbf3a', rimBot: '#147a22',
    rot: -14, drot: 6, dy: -11, dur: 5.0, delay: 0.2, scale: 0.78, opacity: 0.78,
  },
  {
    // Magenta 2x2 square bottom-left
    id: 'mg-sq',
    cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
    bottom: '13%', left: '4%',
    rimTop: '#ff9ed8', mid: '#ee3fa0', rimBot: '#991561',
    rot: -22, drot: 8, dy: -13, dur: 4.6, delay: 0.6, scale: 0.88, opacity: 0.85,
  },
  {
    // Cyan 3-bar bottom-right
    id: 'cy-bar',
    cells: [[0, 0], [1, 0], [2, 0]],
    bottom: '15%', right: '3%',
    rimTop: '#9beeff', mid: '#22c7f0', rimBot: '#0b6fa6',
    rot: 20, drot: -7, dy: -12, dur: 4.4, delay: 1.0, scale: 0.92, opacity: 0.85,
  },
];

const SPARKLES = [
  { top: '16%', left: '28%', size: 16, dur: 2.1, delay: 0.1 },
  { top: '22%', right: '24%', size: 13, dur: 2.6, delay: 0.6 },
  { top: '31%', left: '16%', size: 10, dur: 2.3, delay: 1.1 },
  { top: '28%', right: '15%', size: 14, dur: 2.0, delay: 0.3 },
  { bottom: '28%', left: '20%', size: 12, dur: 2.5, delay: 0.8 },
  { bottom: '24%', right: '22%', size: 15, dur: 2.2, delay: 0.4 },
  { bottom: '10%', left: '44%', size: 11, dur: 2.8, delay: 1.2 },
];

const FloatingPolyomino: React.FC<{ spec: FloatingPieceSpec }> = ({ spec }) => {
  const cell = 24;
  const gap = 3;
  const step = cell + gap;
  const maxX = Math.max(...spec.cells.map(c => c[0])) + 1;
  const maxY = Math.max(...spec.cells.map(c => c[1])) + 1;
  const w = maxX * step + 4;
  const h = maxY * step + 8;
  const gradId = `sp-rim-${spec.id}`;

  return (
    <div
      className="loader-piece absolute pointer-events-none"
      style={{
        top: spec.top,
        bottom: spec.bottom,
        left: spec.left,
        right: spec.right,
        opacity: spec.opacity,
        ['--rot' as string]: `${spec.rot}deg`,
        ['--drot' as string]: `${spec.drot}deg`,
        ['--dy' as string]: `${spec.dy}px`,
        ['--dur' as string]: `${spec.dur}s`,
        ['--delay' as string]: `${spec.delay}s`,
      }}
      aria-hidden
    >
      <svg
        width={Math.round(w * spec.scale)}
        height={Math.round(h * spec.scale)}
        viewBox={`0 0 ${w} ${h}`}
        className="drop-shadow-[0_10px_16px_rgba(20,8,72,0.4)]"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={spec.rimTop} />
            <stop offset="45%" stopColor={spec.mid} />
            <stop offset="100%" stopColor={spec.rimBot} />
          </linearGradient>
        </defs>
        {spec.cells.map(([cx, cy], idx) => {
          const x = cx * step + 2;
          const y = cy * step + 2;
          return (
            <g key={idx}>
              <rect x={x} y={y + 3} width={cell} height={cell} rx={6} fill="#1b1250" opacity={0.35} />
              <rect x={x} y={y} width={cell} height={cell} rx={6} fill={`url(#${gradId})`} />
              <rect x={x + 3} y={y + 3} width={cell - 6} height={cell - 7} rx={3.5} fill={spec.mid} />
              <rect x={x + 5} y={y + 4.5} width={10} height={3} rx={1.5} fill="#ffffff" opacity={0.65} />
            </g>
          );
        })}
      </svg>
    </div>
  );
};

const PolyboundEmblem: React.FC = () => (
  <svg
    viewBox="170 80 684 864"
    className="w-24 h-28 sm:w-28 sm:h-32 drop-shadow-[0_14px_24px_rgba(20,8,75,0.45)]"
    aria-hidden
  >
    <defs>
      <linearGradient id="sl-rimr" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ff9aa8" />
        <stop offset="45%" stopColor="#ff3d5a" />
        <stop offset="100%" stopColor="#b0102e" />
      </linearGradient>
      <linearGradient id="sl-rimb" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#8fd2ff" />
        <stop offset="45%" stopColor="#1f9bff" />
        <stop offset="100%" stopColor="#0b4fc4" />
      </linearGradient>
      <linearGradient id="sl-star" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fff8b8" />
        <stop offset="55%" stopColor="#ffd23f" />
        <stop offset="100%" stopColor="#f59e0b" />
      </linearGradient>
    </defs>

    {/* Crimson stem */}
    {[
      [218, 116],
      [218, 320],
      [218, 524],
      [218, 728],
    ].map(([x, y], i) => (
      <g key={`r-${i}`}>
        <rect x={x} y={y + 14} width="180" height="180" rx="36" fill="#1b1250" opacity="0.38" />
        <rect x={x} y={y} width="180" height="180" rx="36" fill="url(#sl-rimr)" />
        <rect x={x + 23} y={y + 23} width="134" height="124" rx="22" fill="#ff3d5a" />
        <rect x={x + 35} y={y + 30} width="76" height="22" rx="11" fill="#ffffff" opacity="0.62" />
        <rect x={x + 35} y={y + 59} width="22" height="22" rx="11" fill="#ffffff" opacity="0.45" />
      </g>
    ))}

    {/* Cobalt bowl */}
    {[
      [422, 116],
      [626, 116],
      [626, 320],
      [626, 524],
      [422, 524],
    ].map(([x, y], i) => (
      <g key={`b-${i}`}>
        <rect x={x} y={y + 14} width="180" height="180" rx="36" fill="#1b1250" opacity="0.38" />
        <rect x={x} y={y} width="180" height="180" rx="36" fill="url(#sl-rimb)" />
        <rect x={x + 23} y={y + 23} width="134" height="124" rx="22" fill="#1f9bff" />
        <rect x={x + 35} y={y + 30} width="76" height="22" rx="11" fill="#ffffff" opacity="0.62" />
        <rect x={x + 35} y={y + 59} width="22" height="22" rx="11" fill="#ffffff" opacity="0.45" />
      </g>
    ))}

    {/* Glowing golden 4-point star inside the P counter */}
    <path d="M512 312 L542 384 L614 414 L542 444 L512 516 L482 444 L410 414 L482 384 Z" fill="#1b1250" opacity="0.35" />
    <path d="M512 304 L542 376 L614 406 L542 436 L512 508 L482 436 L410 406 L482 376 Z" fill="url(#sl-star)" />
    <path d="M512 340 L530 388 L578 406 L530 424 L512 472 L494 424 L446 406 L494 388 Z" fill="#fffdf0" />
  </svg>
);

const TIPS = [
  'Bridges hop over Water — but solid Rocks block even Bridges!',
  'Place a piece next to Cracked Ice to shatter it open.',
  'Race for +2 Bonus Gems scattered outside the Core!',
  'Claim the golden Core in the center for ×2 points.',
  'Box in all sides of a rival piece to score +2!',
  'Pieces can share edges only inside the golden Core.',
];

const SplashCloud: React.FC<{ scale?: number; flip?: boolean }> = ({ scale = 1, flip = false }) => (
  <svg
    viewBox="0 0 150 80"
    style={{ width: 138 * scale, height: 74 * scale, transform: flip ? 'scaleX(-1)' : undefined }}
    aria-hidden
  >
    <path
      d="M24 62 C10 62 4 51 10 40 C13 33 21 30 28 31 C31 17 45 9 60 13 C69 5 87 6 96 18 C106 14 120 20 123 32 C135 33 143 43 138 53 C134 60 125 62 116 62 Z"
      fill="#ffffff"
      opacity="0.92"
    />
    <path
      d="M34 34 C37 22 49 16 60 19 M69 16 C77 11 89 13 94 21"
      fill="none"
      stroke="#ffffff"
      strokeWidth="4"
      strokeLinecap="round"
    />
  </svg>
);

const SplashLoader: React.FC<SplashLoaderProps> = ({ onDone }) => {
  const [progress, setProgress] = useState(16);
  const [exiting, setExiting] = useState(false);
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)]);

  useEffect(() => {
    let cancelled = false;
    const reduced = prefersReducedMotion();
    const delayMs = reduced ? 80 : 120;
    const durationMs = reduced ? 600 : 1550;
    const start = performance.now() + delayMs;
    let fontsReady = false;
    let raf = 0;
    let exitTimer = 0;

    const fontsPromise =
      typeof document !== 'undefined' && 'fonts' in document
        ? document.fonts.ready.catch(() => {})
        : Promise.resolve();
    void fontsPromise.then(() => {
      fontsReady = true;
    });

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = Math.max(0, now - start);
      const t = Math.min(1, elapsed / durationMs);
      // Smooth ease-out curve starting at 16% (matching the native splash), capped at 92% until fonts finish loading
      const eased = 1 - Math.pow(1 - t, 2.2);
      const rawPct = 16 + eased * 84;
      const pct = fontsReady ? rawPct : Math.min(92, rawPct);
      setProgress(pct);

      if (t >= 1 && fontsReady) {
        setProgress(100);
        setExiting(true);
        exitTimer = window.setTimeout(() => {
          if (!cancelled) onDone();
        }, reduced ? 100 : 280);
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(exitTimer);
    };
  }, [onDone]);

  const pctRounded = Math.round(progress);
  const statusLabel =
    pctRounded >= 98 ? 'Ready!' : pctRounded >= 55 ? 'Setting up the board…' : 'Loading…';

  return (
    <div
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center overflow-hidden select-none transition-all duration-300 ease-out ${
        exiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          'radial-gradient(100% 48% at 50% 8%, rgba(255, 250, 210, 0.55), transparent 60%), linear-gradient(180deg, #279eff 0%, #58c8ff 46%, #94e6ff 78%, #c6f5ff 100%)',
      }}
      role="status"
      aria-live="polite"
      aria-label="Loading Polybound"
    >
      {/* Subtle geometric tile backdrop */}
      <div className="absolute inset-0 bg-pattern opacity-35 pointer-events-none" aria-hidden />

      {/* Rotating golden sunburst rays behind the emblem */}
      <div
        className="rays pointer-events-none"
        style={{
          width: 820,
          height: 820,
          margin: '-410px 0 0 -410px',
          top: '38%',
          opacity: 0.95,
        }}
        aria-hidden
      />

      {/* Fluffy storybook clouds framing the upper sky */}
      <div className="pointer-events-none absolute -left-8 top-[6%] opacity-90" aria-hidden>
        <SplashCloud scale={1.05} />
      </div>
      <div className="pointer-events-none absolute -right-10 top-[14%] opacity-85" aria-hidden>
        <SplashCloud scale={0.92} flip />
      </div>
      <div className="pointer-events-none absolute left-[12%] top-[28%] opacity-55" aria-hidden>
        <SplashCloud scale={0.62} />
      </div>

      {/* Floating 3D Prism Balloon in the upper-right sky */}
      <img
        src="./landmarks/prism-balloon.png"
        alt=""
        draggable={false}
        className="float-slow pointer-events-none absolute right-[5%] sm:right-[14%] top-[15%] w-[78px] sm:w-[96px] h-auto drop-shadow-[0_12px_16px_rgba(18,24,78,0.28)]"
        aria-hidden
      />

      {/* Sunny 3/4-perspective storybook hills & 3D landmark diorama along the bottom */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[36%] overflow-hidden" aria-hidden>
        {/* Distant snow-capped peaks & rolling terraced emerald hills */}
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 280" preserveAspectRatio="none">
          <defs>
            <linearGradient id="sl-hill-back" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#63d96b" />
              <stop offset="100%" stopColor="#268c48" />
            </linearGradient>
            <linearGradient id="sl-hill-front" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7ee868" />
              <stop offset="100%" stopColor="#32a852" />
            </linearGradient>
          </defs>
          {/* Distant peaks */}
          <path d="M-10 155 L74 44 L158 145 L254 36 L346 142 L415 62 L415 280 L-10 280 Z" fill="#2d84b8" opacity="0.34" />
          <path d="M74 44 L54 78 Q66 72 76 80 Q86 70 96 79 Z" fill="#ffffff" opacity="0.72" />
          <path d="M254 36 L232 72 Q246 65 256 74 Q268 64 278 73 Z" fill="#ffffff" opacity="0.72" />

          {/* Back emerald hill */}
          <path d="M-20 124 Q95 72 205 112 Q315 68 420 116 L420 280 L-20 280 Z" fill="url(#sl-hill-back)" stroke="#e9ffba" strokeWidth="4" strokeOpacity="0.6" />
          {/* Warm earth cliff lip */}
          <path d="M-20 184 Q105 142 225 186 Q330 148 420 176 L420 218 L-20 218 Z" fill="#8c5128" opacity="0.48" />
          {/* Foreground sunlit meadow */}
          <path d="M-20 192 Q105 150 225 194 Q330 156 420 184 L420 280 L-20 280 Z" fill="url(#sl-hill-front)" stroke="#e9ffba" strokeWidth="4.5" strokeOpacity="0.72" />
          {/* Tiny colorful flowers */}
          <circle cx="92" cy="222" r="4" fill="#ff6b9d" />
          <circle cx="106" cy="228" r="3.5" fill="#ffd93d" />
          <circle cx="296" cy="220" r="4" fill="#ffd93d" />
          <circle cx="310" cy="226" r="3.5" fill="#ff6b9d" />
        </svg>

        {/* Hero 3D landmarks perched on the left & right hills */}
        <img
          src="./landmarks/tile-windmill.png"
          alt=""
          draggable={false}
          className="absolute left-[2%] sm:left-[12%] bottom-[16%] w-[108px] sm:w-[132px] h-auto drop-shadow-[0_10px_14px_rgba(16,32,60,0.34)]"
        />
        <img
          src="./landmarks/jade-pagoda.png"
          alt=""
          draggable={false}
          className="absolute right-[2%] sm:right-[12%] bottom-[16%] w-[108px] sm:w-[132px] h-auto drop-shadow-[0_10px_14px_rgba(16,32,60,0.34)]"
        />
      </div>

      {/* Floating 3D glossy polyomino blocks */}
      {FLOATING_PIECES.map(spec => (
        <FloatingPolyomino key={spec.id} spec={spec} />
      ))}

      {/* Twinkling star sparkles */}
      {SPARKLES.map((s, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          width={s.size}
          height={s.size}
          className="loader-sparkle absolute pointer-events-none text-[#fff7c2]"
          style={{
            top: s.top,
            bottom: s.bottom,
            left: s.left,
            right: s.right,
            ['--dur' as string]: `${s.dur}s`,
            ['--delay' as string]: `${s.delay}s`,
          }}
          aria-hidden
        >
          <path d="M12 1l2.4 8.6L23 12l-8.6 2.4L12 23l-2.4-8.6L1 12l8.6-2.4L12 1z" fill="currentColor" />
        </svg>
      ))}

      {/* Centerpiece: Emblem + Wordmark + 3D Candy Loading Bar + Gameplay Tip */}
      <div className="relative z-10 flex flex-col items-center justify-center w-full px-4 text-center -mt-8">
        <div className="relative float-slow mb-2.5 flex items-center justify-center">
          <span
            className="absolute -inset-6 rounded-full blur-2xl pointer-events-none"
            style={{ background: 'radial-gradient(circle, rgba(255,235,120,0.55), transparent 70%)' }}
            aria-hidden
          />
          <PolyboundEmblem />
        </div>

        <h1
          className="wordmark mb-6"
          style={{ fontSize: 'clamp(42px, 12.5vw, 68px)' }}
          aria-label="Polybound"
        >
          <span className="wm-shadow" aria-hidden>POLYBOUND</span>
          <span className="wm-outline" aria-hidden>POLYBOUND</span>
          <span className="wm-fill">POLYBOUND</span>
        </h1>

        {/* 3D Candy Progress Bar */}
        <div className="w-full max-w-[270px] mx-auto">
          <div
            role="progressbar"
            aria-label="Loading Polybound"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pctRounded}
            className="relative h-6 w-full rounded-full p-1 border-2 border-white/60 overflow-hidden"
            style={{
              background: 'linear-gradient(180deg, #1d155c 0%, #312491 100%)',
              boxShadow: 'inset 0 3px 6px rgba(10, 4, 42, 0.65), 0 5px 0 rgba(20, 10, 72, 0.42)',
            }}
          >
            <div
              className="relative h-full rounded-full overflow-hidden transition-[width] duration-100 ease-out"
              style={{
                width: `${Math.max(8, pctRounded)}%`,
                background: 'linear-gradient(180deg, #b8ff7a 0%, #37d64c 52%, #1ca132 100%)',
                boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.65), 0 0 12px rgba(90, 255, 120, 0.65)',
              }}
            >
              {/* Animated candy stripes */}
              <div className="loader-stripes absolute inset-0" aria-hidden />
              {/* Top specular gloss */}
              <div
                className="absolute inset-x-1 top-[2px] h-[42%] rounded-full"
                style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.6), rgba(255,255,255,0))' }}
                aria-hidden
              />
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between px-1.5 text-[12px] font-extrabold tracking-wide text-white txt-pop">
            <span>{statusLabel}</span>
            <span className="font-display text-[13px] text-[#ffe270]">{pctRounded}%</span>
          </div>
        </div>

        {/* Rotating 1-line gameplay tip pill */}
        <p
          className="mt-5 max-w-[300px] px-4 py-1.5 rounded-full text-[12px] font-extrabold text-white leading-snug"
          style={{
            background: 'rgba(24, 16, 78, 0.56)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22), 0 4px 12px rgba(15,8,55,0.25)',
          }}
        >
          💡 {tip}
        </p>
      </div>
    </div>
  );
};

export default SplashLoader;
