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
    viewBox="80 80 864 864"
    className="w-28 h-28 sm:w-32 sm:h-32 drop-shadow-[0_14px_24px_rgba(20,8,75,0.45)]"
    aria-hidden
  >
    <defs>
      <linearGradient id="sl-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fff3a0" />
        <stop offset="50%" stopColor="#ffc928" />
        <stop offset="100%" stopColor="#f08c00" />
      </linearGradient>
      <radialGradient id="sl-core" cx="0.5" cy="0.5" r="0.7">
        <stop offset="0%" stopColor="#4332b0" />
        <stop offset="100%" stopColor="#241a78" />
      </radialGradient>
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
    </defs>

    {/* Golden 2x2 Core */}
    <rect x="314" y="318" width="396" height="396" rx="44" fill="#1b1250" opacity="0.4" />
    <rect x="318" y="314" width="388" height="388" rx="40" fill="url(#sl-core)" stroke="url(#sl-gold)" strokeWidth="20" />
    <rect x="336" y="332" width="158" height="158" rx="24" fill="#ffd23f" opacity="0.16" />
    <rect x="336" y="526" width="158" height="158" rx="24" fill="#ffd23f" opacity="0.16" />
    <rect x="530" y="332" width="158" height="158" rx="24" fill="#ffd23f" opacity="0.16" />
    <rect x="530" y="526" width="158" height="158" rx="24" fill="#ffd23f" opacity="0.16" />
    <text
      x="512"
      y="550"
      textAnchor="middle"
      fontFamily="'Lilita One', 'Nunito', sans-serif"
      fontSize="156"
      fill="#ffd23f"
      stroke="#1b1250"
      strokeWidth="22"
      paintOrder="stroke"
    >
      ×2
    </text>

    {/* Crimson L-piece */}
    {[
      [128, 516],
      [128, 712],
      [324, 712],
    ].map(([x, y], i) => (
      <g key={`r-${i}`}>
        <rect x={x} y={y + 12} width="180" height="180" rx="36" fill="#1b1250" opacity="0.35" />
        <rect x={x} y={y} width="180" height="180" rx="36" fill="url(#sl-rimr)" />
        <rect x={x + 23} y={y + 23} width="134" height="124" rx="22" fill="#ff3d5a" />
        <rect x={x + 35} y={y + 30} width="76" height="22" rx="11" fill="#ffffff" opacity="0.62" />
        <rect x={x + 35} y={y + 59} width="22" height="22" rx="11" fill="#ffffff" opacity="0.45" />
      </g>
    ))}

    {/* Cobalt L-piece */}
    {[
      [520, 124],
      [716, 124],
      [716, 320],
    ].map(([x, y], i) => (
      <g key={`b-${i}`}>
        <rect x={x} y={y + 12} width="180" height="180" rx="36" fill="#1b1250" opacity="0.35" />
        <rect x={x} y={y} width="180" height="180" rx="36" fill="url(#sl-rimb)" />
        <rect x={x + 23} y={y + 23} width="134" height="124" rx="22" fill="#1f9bff" />
        <rect x={x + 35} y={y + 30} width="76" height="22" rx="11" fill="#ffffff" opacity="0.62" />
        <rect x={x + 35} y={y + 59} width="22" height="22" rx="11" fill="#ffffff" opacity="0.45" />
      </g>
    ))}
  </svg>
);

const SplashLoader: React.FC<SplashLoaderProps> = ({ onDone }) => {
  const [progress, setProgress] = useState(12);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const reduced = prefersReducedMotion();
    const durationMs = reduced ? 160 : 1050;
    const start = performance.now();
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
      const t = Math.min(1, (now - start) / durationMs);
      // Smooth ease-out curve, capped at 92% until fonts finish loading
      const eased = 1 - Math.pow(1 - t, 2.4);
      const rawPct = 12 + eased * 88;
      const pct = fontsReady ? rawPct : Math.min(92, rawPct);
      setProgress(pct);

      if (t >= 1 && fontsReady) {
        setProgress(100);
        setExiting(true);
        exitTimer = window.setTimeout(() => {
          if (!cancelled) onDone();
        }, reduced ? 80 : 280);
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
          'radial-gradient(110% 55% at 50% 6%, rgba(122, 214, 255, 0.58), transparent 58%), radial-gradient(85% 50% at 50% 100%, rgba(255, 76, 178, 0.45), transparent 62%), linear-gradient(180deg, #4b6bff 0%, #6344ee 44%, #361999 100%)',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
      role="status"
      aria-live="polite"
      aria-label="Loading Polybound"
    >
      {/* Subtle tiled block backdrop */}
      <div className="absolute inset-0 bg-pattern opacity-80 pointer-events-none" aria-hidden />

      {/* Rotating sunburst rays behind the emblem */}
      <div
        className="rays pointer-events-none"
        style={{
          width: 780,
          height: 780,
          margin: '-390px 0 0 -390px',
          top: '44%',
          opacity: 0.9,
        }}
        aria-hidden
      />

      {/* Glowing perspective Polybound arena floor grid at bottom */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] overflow-hidden"
        style={{
          maskImage: 'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.85) 55%, black 100%)',
          WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.85) 55%, black 100%)',
        }}
        aria-hidden
      >
        <div
          className="w-[150%] h-[150%] -ml-[25%]"
          style={{
            transform: 'perspective(360px) rotateX(58deg)',
            transformOrigin: '50% 15%',
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.16) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(255,255,255,0.16) 1.5px, transparent 1.5px)',
            backgroundSize: '42px 42px',
          }}
        />
        <div
          className="absolute left-1/2 bottom-10 -translate-x-1/2 w-56 h-24 rounded-full blur-2xl"
          style={{ background: 'rgba(255, 210, 63, 0.28)' }}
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

      {/* Centerpiece: Emblem + Wordmark + 3D Candy Loading Bar */}
      <div className="relative z-10 flex flex-col items-center px-6 w-full max-w-xs">
        <div className="relative float-slow mb-2">
          <span
            className="absolute -inset-6 rounded-full blur-2xl pointer-events-none"
            style={{ background: 'radial-gradient(circle, rgba(255,220,90,0.42), transparent 70%)' }}
            aria-hidden
          />
          <PolyboundEmblem />
        </div>

        <h1 className="wordmark mb-7" aria-label="Polybound">
          <span className="wm-shadow" aria-hidden>POLYBOUND</span>
          <span className="wm-outline" aria-hidden>POLYBOUND</span>
          <span className="wm-fill">POLYBOUND</span>
        </h1>

        {/* 3D Candy Progress Bar */}
        <div className="w-full max-w-[260px]">
          <div
            role="progressbar"
            aria-label="Loading Polybound"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pctRounded}
            className="relative h-6 w-full rounded-full p-1 border-2 border-white/30 overflow-hidden"
            style={{
              background: 'linear-gradient(180deg, #1a1154 0%, #2b1e82 100%)',
              boxShadow: 'inset 0 3px 6px rgba(10, 4, 42, 0.65), 0 5px 0 rgba(20, 10, 72, 0.45)',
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

          <div className="mt-2.5 flex items-center justify-between px-1.5 text-[12px] font-extrabold tracking-wide text-white/90 txt-soft">
            <span>{statusLabel}</span>
            <span className="font-display text-[13px] text-[#ffe270]">{pctRounded}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SplashLoader;
