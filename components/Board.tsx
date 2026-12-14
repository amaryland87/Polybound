import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BOARD_SIZE, PLAYER_COLORS } from '../constants';
import { Player, Point, Piece, PlacedPiece, ROCK, VOID, WATER, ICE } from '../types';
import {
  Board as BoardGrid, isInCore, coreStart, CORE_SIZE, ownedCells, clampOrigin, originAround, pivotOf, opponentOf, InvalidReason, MoveGain,
} from '../utils/gameLogic';
import { Theme, SkinId, THEMES } from '../utils/cosmetics';
import { prefersReducedMotion } from '../utils/native';
import { sfx } from '../utils/sound';

// A short-lived highlight with an optional floating label, e.g. "+2" over an enclosed piece
export interface BoardEffect {
  key: number;
  kind: 'core' | 'enclose' | 'gain' | 'booster';
  cells: Point[];
  text: string;
  color: string;
  big?: boolean; // part of a multi-piece enclosure
}

interface BoardProps {
  size: number; // outer size in CSS pixels, including the frame
  board: BoardGrid;
  placedHistory: PlacedPiece[];
  surrounded: string[];
  currentPlayer: Player;
  selectedPiece: Piece | null;
  previewOrigin: Point | null;
  staged: boolean; // piece is set down and waiting for confirmation
  isValid: boolean;
  invalid: InvalidReason | null; // why the preview doesn't fit, to point at the problem
  gain: MoveGain | null;         // what the preview would score
  opponentName?: string;         // who could fill a gap the preview leaves, e.g. the rival's name
  lastPlacement: PlacedPiece | null;
  recent?: PlacedPiece[]; // the opponent's last few placements, oldest first, outlined so they're easy to spot
  showCoreLabel?: boolean; // the CORE ×2 words inside the Core; fades out when turned off
  anchors: Point[] | null;
  threats: { gap: Point; owner: Player }[] | null;
  effects: BoardEffect[];
  shakeKey: number;
  invalidShake?: number;
  theme?: Theme;
  skin?: SkinId;
  interactive: boolean;
  svgRef: React.RefObject<SVGSVGElement | null>;
  onHover: (cell: Point | null) => void;
  onStage: (pivot: Point) => void;
  onRotate: () => void;
  smashMode?: boolean;           // Shockwave aiming: taps anywhere go to onSmashRock
  blastAim?: Point[] | null;     // the 2×2 the next tap fires at
  onSmashRock?: (cell: Point) => void;
  removable?: PlacedPiece[] | null; // continue after a loss: pieces that can be tapped to take them off
  onRemovePiece?: (instanceId: string) => void;
  gems?: Point[];
  guide?: { cells: Point[]; label: string } | null; // lesson shadow: where a piece is meant to go
  danger?: boolean; // subtle pulsing edge glow on the final moves
}

// How far above the finger a piece rides while it's dragged by touch, in CSS pixels
export const TOUCH_LIFT = 46;

// Taper touch lift smoothly down to 0 near the bottom edge of the board so small pieces
// (like 1×1 and 1×2) can always reach the bottom rows without dragging off the board.
export function applyTouchLift(svg: SVGSVGElement | null, clientY: number, lift: number): number {
  if (!lift || !svg) return clientY - lift;
  const rect = svg.getBoundingClientRect();
  const effectiveLift = Math.max(0, Math.min(lift, rect.bottom - clientY));
  return clientY - effectiveLift;
}

export const C = 40;     // cell size in SVG units
const G = 2.5;    // inset from each cell edge
const R = 6;      // corner radius

const cellKey = (x: number, y: number) => y * BOARD_SIZE + x;

// Squares carry a mark as well as a colour so the players can be told apart without colour vision:
// a dot for Crimson, a ring for Cobalt.
export const PlayerMark: React.FC<{ player: Player; cx: number; cy: number; r: number; color?: string; opacity?: number }> = ({
  player, cx, cy, r, color = 'white', opacity = 0.55,
}) =>
  player === 1
    ? <circle cx={cx} cy={cy} r={r * 0.75} fill={color} opacity={opacity} pointerEvents="none" />
    : <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={r * 0.55} opacity={opacity} pointerEvents="none" />;

// Board square under a screen point. With clamp, points off the board snap to the nearest edge square.
// The board's size in squares is read from the svg, since the daily mini game uses a smaller board.
export function cellFromPoint(svg: SVGSVGElement | null, clientX: number, clientY: number, clamp = false): Point | null {
  const rect = svg?.getBoundingClientRect();
  if (!svg || !rect) return null;
  const n = Number(svg.dataset.size) || BOARD_SIZE;
  const x = Math.floor(((clientX - rect.left) / rect.width) * n);
  const y = Math.floor(((clientY - rect.top) / rect.height) * n);
  if (clamp) return { x: Math.max(0, Math.min(n - 1, x)), y: Math.max(0, Math.min(n - 1, y)) };
  return x >= 0 && x < n && y >= 0 && y < n ? { x, y } : null;
}

function rawCellFromPoint(svg: SVGSVGElement | null, clientX: number, clientY: number): Point | null {
  const rect = svg?.getBoundingClientRect();
  if (!svg || !rect) return null;
  const n = Number(svg.dataset.size) || BOARD_SIZE;
  return {
    x: Math.floor(((clientX - rect.left) / rect.width) * n),
    y: Math.floor(((clientY - rect.top) / rect.height) * n),
  };
}

// Gradients for the glossy candy block: a rim that runs light to dark, and a face that runs bright to base
export const CandyDefs: React.FC<{ player: Player; prefix?: string }> = ({ player, prefix = '' }) => {
  const c = PLAYER_COLORS[player];
  return (
    <>
      <linearGradient id={`${prefix}rim-${player}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={c.light} />
        <stop offset="0.45" stopColor={c.primary} />
        <stop offset="1" stopColor={c.dark} />
      </linearGradient>
      <linearGradient id={`${prefix}face-${player}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={c.primary} />
        <stop offset="1" stopColor={c.primary} stopOpacity={0.82} />
      </linearGradient>
    </>
  );
};

// One glossy square: bevelled rim, inset face, and a highlight in the top-left corner
export const CandyBlock: React.FC<{ x: number; y: number; s: number; player: Player; prefix?: string; mark?: boolean }> = ({
  x, y, s, player, prefix = '', mark = true,
}) => {
  const b = s * 0.13;  // bevel width
  const r = s * 0.2;   // corner radius
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={s} height={s} rx={r} fill={`url(#${prefix}rim-${player})`} />
      <rect x={x + b} y={y + b} width={s - 2 * b} height={s - 2 * b - b * 0.4} rx={r * 0.6} fill={`url(#${prefix}face-${player})`} />
      <rect x={x + b * 1.5} y={y + b * 1.3} width={s * 0.42} height={s * 0.12} rx={s * 0.06} fill="white" opacity={0.6} />
      <rect x={x + b * 1.5} y={y + b * 1.3 + s * 0.16} width={s * 0.12} height={s * 0.12} rx={s * 0.06} fill="white" opacity={0.45} />
      {mark && (
        <PlayerMark player={player} cx={x + s / 2} cy={y + s / 2 + s * 0.04} r={s * 0.13} color={PLAYER_COLORS[player].dark} opacity={0.45} />
      )}
    </g>
  );
};

// Every gradient and pattern the piece skins use. `prefix` keeps ids apart from the board's when a
// small glyph draws its own copy; `unit` is the square size, so patterns scale with it.
export const SkinDefs: React.FC<{ prefix?: string; unit: number }> = ({ prefix = '', unit }) => (
  <>
    {([1, 2] as Player[]).map(p => {
      const c = PLAYER_COLORS[p];
      return (
        <React.Fragment key={p}>
          <CandyDefs player={p} prefix={prefix} />
          {/* Glass: a jelly cube you can see the board through */}
          <linearGradient id={`${prefix}glass-rim-${p}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={c.light} stopOpacity={0.95} />
            <stop offset="1" stopColor={c.primary} stopOpacity={0.75} />
          </linearGradient>
          <linearGradient id={`${prefix}glass-face-${p}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={c.light} stopOpacity={0.55} />
            <stop offset="1" stopColor={c.primary} stopOpacity={0.4} />
          </linearGradient>
          {/* Gem: the flat table at the top of a cut stone */}
          <radialGradient id={`${prefix}gem-${p}`} cx="0.35" cy="0.3" r="0.9">
            <stop offset="0" stopColor="white" stopOpacity={0.95} />
            <stop offset="0.3" stopColor={c.light} />
            <stop offset="0.75" stopColor={c.primary} />
            <stop offset="1" stopColor={c.dark} />
          </radialGradient>
        </React.Fragment>
      );
    })}
    {/* Carbon: a gunmetal rim around a woven face */}
    <linearGradient id={`${prefix}carbon-rim`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#8b86a8" />
      <stop offset="0.45" stopColor="#3a3552" />
      <stop offset="1" stopColor="#141122" />
    </linearGradient>
    <pattern id={`${prefix}carbon`} width={unit * 0.16} height={unit * 0.16} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width={unit * 0.16} height={unit * 0.16} fill="#16131f" />
      <rect width={unit * 0.08} height={unit * 0.08} fill="#2e2a3d" />
      <rect x={unit * 0.08} y={unit * 0.08} width={unit * 0.08} height={unit * 0.08} fill="#2e2a3d" />
    </pattern>
  </>
);

// One square of a piece in the given skin. All skins share the chunky shape (rim, inset face, gloss)
// and differ in material: candy, jelly glass, neon tube, carbon plate, cut gem.
export const SkinBlock: React.FC<{ x: number; y: number; s: number; player: Player; skin: SkinId; prefix?: string; mark?: boolean }> = ({
  x, y, s, player, skin, prefix = '', mark = true,
}) => {
  if (skin === 'classic') return <CandyBlock x={x} y={y} s={s} player={player} prefix={prefix} mark={mark} />;
  const c = PLAYER_COLORS[player];
  const b = s * 0.13;
  const r = s * 0.2;
  const markAt = (color: string, opacity: number, dy = 0) => mark && (
    <PlayerMark player={player} cx={x + s / 2} cy={y + s / 2 + dy} r={s * 0.13} color={color} opacity={opacity} />
  );

  if (skin === 'glass') {
    return (
      <g pointerEvents="none">
        <rect x={x} y={y} width={s} height={s} rx={r} fill={`url(#${prefix}glass-rim-${player})`} fillOpacity={0.72} />
        <rect x={x + b} y={y + b} width={s - 2 * b} height={s - 2 * b - b * 0.4} rx={r * 0.6} fill={`url(#${prefix}glass-face-${player})`}
          stroke="white" strokeOpacity={0.45} strokeWidth={s * 0.03} />
        <path d={`M ${x + b * 1.5} ${y + s * 0.4} Q ${x + b * 1.5} ${y + b * 1.5} ${x + s * 0.4} ${y + b * 1.5}`}
          fill="none" stroke="white" strokeWidth={s * 0.08} strokeLinecap="round" opacity={0.85} />
        <circle cx={x + s * 0.72} cy={y + s * 0.27} r={s * 0.05} fill="white" opacity={0.9} />
        <path d={`M ${x + s * 0.4} ${y + s - b * 1.7} L ${x + s - b * 1.8} ${y + s - b * 1.7}`}
          stroke={c.light} strokeWidth={s * 0.05} strokeLinecap="round" opacity={0.8} />
        {markAt('white', 0.75)}
      </g>
    );
  }

  if (skin === 'neon') {
    const i = b * 0.95;
    const tube = { x: x + i, y: y + i, width: s - 2 * i, height: s - 2 * i, rx: r * 0.7, fill: 'none' };
    return (
      <g pointerEvents="none">
        <rect x={x} y={y} width={s} height={s} rx={r} fill="#120b38" stroke="#2a2170" strokeWidth={s * 0.03} />
        <rect {...tube} stroke={c.primary} strokeWidth={s * 0.22} opacity={0.35} />
        <rect {...tube} stroke={c.primary} strokeWidth={s * 0.09} />
        <rect {...tube} stroke="white" strokeWidth={s * 0.028} opacity={0.9} />
        <rect x={x + s * 0.25} y={y + s * 0.05} width={s * 0.3} height={s * 0.05} rx={s * 0.025} fill="white" opacity={0.25} />
        {markAt(c.light, 0.95)}
      </g>
    );
  }

  if (skin === 'carbon') {
    const bolt = s * 0.04;
    const o = b * 0.5;
    return (
      <g pointerEvents="none">
        <rect x={x} y={y} width={s} height={s} rx={r * 0.8} fill={`url(#${prefix}carbon-rim)`} />
        <rect x={x + b} y={y + b} width={s - 2 * b} height={s - 2 * b - b * 0.3} rx={r * 0.4} fill={`url(#${prefix}carbon)`}
          stroke={c.primary} strokeWidth={s * 0.075} />
        <rect x={x + b + s * 0.05} y={y + b + s * 0.05} width={s - 2 * b - s * 0.1} height={(s - 2 * b) * 0.32} rx={r * 0.3} fill="white" opacity={0.13} />
        {[[o, o], [s - o, o], [o, s - o], [s - o, s - o]].map(([dx, dy], k) => (
          <circle key={k} cx={x + dx} cy={y + dy} r={bolt} fill="#d9d5ee" stroke="#141122" strokeWidth={s * 0.012} />
        ))}
        {markAt(c.light, 0.95)}
      </g>
    );
  }

  // gem
  const t = s * 0.24; // depth of the bevelled facets
  const poly = (pts: number[][]) => pts.map(([px, py]) => `${x + px},${y + py}`).join(' ');
  const star = (cx: number, cy: number, k: number) =>
    `M ${cx} ${cy - k} Q ${cx} ${cy} ${cx + k} ${cy} Q ${cx} ${cy} ${cx} ${cy + k} Q ${cx} ${cy} ${cx - k} ${cy} Q ${cx} ${cy} ${cx} ${cy - k} Z`;
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={s} height={s} rx={s * 0.1} fill={c.primary} />
      <polygon points={poly([[0, 0], [s, 0], [s - t, t], [t, t]])} fill={c.light} opacity={0.95} />
      <polygon points={poly([[0, 0], [t, t], [t, s - t], [0, s]])} fill="white" opacity={0.18} />
      <polygon points={poly([[s, 0], [s, s], [s - t, s - t], [s - t, t]])} fill="black" opacity={0.2} />
      <polygon points={poly([[0, s], [t, s - t], [s - t, s - t], [s, s]])} fill="black" opacity={0.38} />
      <rect x={x + t} y={y + t} width={s - 2 * t} height={s - 2 * t} fill={`url(#${prefix}gem-${player})`} />
      <rect x={x} y={y} width={s} height={s} rx={s * 0.1} fill="none" stroke={c.dark} strokeWidth={s * 0.04} />
      <path d={star(x + s * 0.34, y + s * 0.33, s * 0.11)} fill="white" opacity={0.95} />
      {markAt('white', 0.6, 0)}
    </g>
  );
};

// Gradients, patterns and filters shared by the board and the skin previews
export const BoardDefs: React.FC = () => (
  <defs>
    <SkinDefs unit={C} />
    <radialGradient id="core-ambient" cx="0.5" cy="0.5" r="0.55">
      <stop offset="0" stopColor="#ffd23f" stopOpacity={0.28} />
      <stop offset="0.65" stopColor="#ff9d00" stopOpacity={0.1} />
      <stop offset="1" stopColor="#ff9d00" stopOpacity={0} />
    </radialGradient>
    <radialGradient id="core-fill" cx="0.5" cy="0.45" r="0.72">
      <stop offset="0" stopColor="#ffe77a" stopOpacity={0.44} />
      <stop offset="0.6" stopColor="#ffd23f" stopOpacity={0.24} />
      <stop offset="1" stopColor="#ff9d00" stopOpacity={0.12} />
    </radialGradient>
    <linearGradient id="home-1" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stopColor={PLAYER_COLORS[1].primary} stopOpacity={0.6} />
      <stop offset="1" stopColor={PLAYER_COLORS[1].primary} stopOpacity={0} />
    </linearGradient>
    <linearGradient id="home-2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={PLAYER_COLORS[2].primary} stopOpacity={0.6} />
      <stop offset="1" stopColor={PLAYER_COLORS[2].primary} stopOpacity={0} />
    </linearGradient>
    <linearGradient id="rock" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#b9b3d6" />
      <stop offset="1" stopColor="#6d6790" />
    </linearGradient>
    <linearGradient id="core-rim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#fff3a0" />
      <stop offset="0.5" stopColor="#ffc928" />
      <stop offset="1" stopColor="#f08c00" />
    </linearGradient>
    <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" fill="rgba(2,6,23,0.45)" />
      <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
    </pattern>
  </defs>
);

export const PieceShape = React.memo<{
  piece: PlacedPiece;
  board: BoardGrid;
  isLast: boolean;
  isSurrounded: boolean;
  skin?: SkinId;
}>(({ piece, board, isLast, isSurrounded, skin = 'classic' }) => {
  const p = piece.playerId;
  const colors = PLAYER_COLORS[p];
  const cells = ownedCells(piece, board);
  const owned = new Set(cells.map(c => cellKey(c.x, c.y)));
  const has = (x: number, y: number) => owned.has(cellKey(x, y));
  const bridgeCells = piece.shape.filter(c => c.bridge).map(c => ({ x: c.x + piece.origin.x, y: c.y + piece.origin.y }));
  const hopped = bridgeCells.filter(c => !has(c.x, c.y));
  const ownedBridges = bridgeCells.filter(c => has(c.x, c.y));

  const body = {
    classic: { fill: colors.dark, opacity: 1 },
    glass: { fill: colors.primary, opacity: 0.35 },
    neon: { fill: '#0b0628', opacity: 1 },
    carbon: { fill: '#141122', opacity: 1 },
    gem: { fill: colors.dark, opacity: 1 },
  }[skin];

  return (
    <g className="piece-drop" style={{ ['--glow' as string]: colors.glow }}>
      {/* Last move: a white halo behind the piece that fades in and out (opacity only, no animated filter) */}
      {isLast && (
        <g className="last-glow" fill="none" stroke="white" strokeOpacity={0.6} strokeWidth={7} strokeLinejoin="round" pointerEvents="none">
          {cells.map(({ x, y }) => (
            <rect key={`lg-${x}-${y}`} x={x * C + G} y={y * C + G} width={C - 2 * G} height={C - 2 * G} rx={R} />
          ))}
        </g>
      )}
      {/* Seated contact shadow so locked pieces feel physically pressed into the board */}
      <g fill="#0c072c" fillOpacity={0.42} transform="translate(0 2.6)" pointerEvents="none">
        {cells.map(({ x, y }) => (
          <React.Fragment key={`sh-${x}-${y}`}>
            <rect x={x * C + G} y={y * C + G} width={C - 2 * G} height={C - 2 * G} rx={R} />
            {has(x + 1, y) && <rect x={(x + 1) * C - G - R} y={y * C + G} width={2 * (G + R)} height={C - 2 * G} />}
            {has(x, y + 1) && <rect x={x * C + G} y={(y + 1) * C - G - R} width={C - 2 * G} height={2 * (G + R)} />}
          </React.Fragment>
        ))}
      </g>
      <g fill={body.fill} fillOpacity={body.opacity}>
        {cells.map(({ x, y }) => (
          <React.Fragment key={`${x}-${y}`}>
            <rect x={x * C + G} y={y * C + G} width={C - 2 * G} height={C - 2 * G} rx={R} />
            {/* Bridge the gaps between squares of the same piece so it reads as one solid shape */}
            {has(x + 1, y) && <rect x={(x + 1) * C - G - R} y={y * C + G} width={2 * (G + R)} height={C - 2 * G} />}
            {has(x, y + 1) && <rect x={x * C + G} y={(y + 1) * C - G - R} width={C - 2 * G} height={2 * (G + R)} />}
            {has(x + 1, y) && has(x, y + 1) && has(x + 1, y + 1) && (
              <rect x={(x + 1) * C - G - R} y={(y + 1) * C - G - R} width={2 * (G + R)} height={2 * (G + R)} />
            )}
          </React.Fragment>
        ))}
      </g>
      {/* Subtle molded seam connectors matching the piece colour so adjacent blocks fuse smoothly */}
      {skin === 'classic' && (
        <g fill={colors.primary} fillOpacity={0.78} pointerEvents="none">
          {cells.map(({ x, y }) => (
            <React.Fragment key={`seam-${x}-${y}`}>
              {has(x + 1, y) && <rect x={(x + 1) * C - G - 2} y={y * C + G + 5} width={2 * G + 4} height={C - 2 * G - 10} rx={2} />}
              {has(x, y + 1) && <rect x={x * C + G + 5} y={(y + 1) * C - G - 2} width={C - 2 * G - 10} height={2 * G + 4} rx={2} />}
            </React.Fragment>
          ))}
        </g>
      )}
      {/* Per-square detail so individual squares stay readable */}
      {cells.map(({ x, y }) => (
        <g key={`b-${x}-${y}`} pointerEvents="none">
          <SkinBlock x={x * C + G + 1} y={y * C + G + 1} s={C - 2 * G - 2} player={p} skin={skin} mark={skin !== 'classic'} />
          {skin === 'classic' && <PlayerMark player={p} cx={x * C + C / 2} cy={y * C + C / 2 + 1.5} r={5} color={colors.dark} opacity={0.4} />}
        </g>
      ))}
      {ownedBridges.map(({ x, y }) => (
        <rect key={`ob-${x}-${y}`} x={x * C + 11} y={y * C + 11} width={C - 22} height={C - 22} rx={3}
          fill="none" stroke="white" strokeWidth={2} strokeDasharray="3 2.5" opacity={0.8} />
      ))}
      {hopped.map(({ x, y }) => (
        <g key={`h-${x}-${y}`}>
          <rect x={x * C + G + 1} y={y * C + G + 1} width={C - 2 * G - 2} height={C - 2 * G - 2} rx={R}
            fill={colors.primary} fillOpacity={0.3} stroke={colors.light} strokeWidth={2} strokeDasharray="5 3" />
          <path d={`M ${x * C + 8} ${y * C + C - 12} Q ${x * C + C / 2} ${y * C + 6} ${x * C + C - 8} ${y * C + C - 12}`}
            fill="none" stroke={colors.light} strokeWidth={2.5} strokeLinecap="round" />
        </g>
      ))}
      {isSurrounded && cells.map(({ x, y }) => (
        <rect key={`s-${x}-${y}`} className="fade-in" x={x * C + G} y={y * C + G} width={C - 2 * G} height={C - 2 * G} rx={R}
          fill="url(#hatch)" pointerEvents="none" />
      ))}
    </g>
  );
});

const StaticGrid = React.memo<{ n: number; cell: string; cellStroke: string; voidMask: string }>(({ n, cell, cellStroke, voidMask }) => {
  const voids = useMemo(() => new Set(voidMask ? voidMask.split('|') : []), [voidMask]);
  return (
    <g>
      {Array.from({ length: n }, (_, y) =>
        Array.from({ length: n }, (_, x) => {
          if (voids.has(`${x},${y}`)) return null;
          return (
            <g key={`c-${x}-${y}`}>
              <rect x={x * C + G} y={y * C + G} width={C - 2 * G} height={C - 2 * G} rx={R}
                fill={cell} stroke={cellStroke} strokeWidth={1} />
              {/* Concave well top inner shadow */}
              <rect x={x * C + G + 1.5} y={y * C + G + 1} width={C - 2 * G - 3} height={4} rx={2.5} fill="#0a0626" opacity={0.22} />
              {/* Soft bottom rim catchlight */}
              <rect x={x * C + G + 3.5} y={(y + 1) * C - G - 3.5} width={C - 2 * G - 7} height={2} rx={1} fill="white" opacity={0.11} />
            </g>
          );
        })
      )}
    </g>
  );
});

const Rock: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g pointerEvents="none">
    <rect x={x * C + G} y={y * C + G + 2} width={C - 2 * G} height={C - 2 * G - 2} rx={R + 4} fill="#3f3960" />
    <rect x={x * C + G} y={y * C + G} width={C - 2 * G} height={C - 2 * G - 3} rx={R + 4} fill="url(#rock)" />
    <rect x={x * C + 9} y={y * C + 7} width={12} height={4} rx={2} fill="white" opacity={0.45} />
    <path d={`M ${x * C + 12} ${y * C + 22} L ${x * C + 19} ${y * C + 17} L ${x * C + 22} ${y * C + 24} L ${x * C + 29} ${y * C + 20}`}
      fill="none" stroke="#4a4470" strokeOpacity={0.6} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </g>
);

// Bridge-only shimmering water tile
const WaterTile: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g pointerEvents="none">
    <rect x={x * C + G} y={y * C + G} width={C - 2 * G} height={C - 2 * G} rx={R + 2} fill="#0369a1" />
    <rect x={x * C + G + 1} y={y * C + G + 1} width={C - 2 * G - 2} height={C - 2 * G - 3} rx={R + 1} fill="#0ea5e9" />
    <rect x={x * C + G + 2} y={y * C + G + 2} width={C - 2 * G - 4} height={(C - 2 * G) * 0.45} rx={R} fill="#38bdf8" opacity={0.65} />
    {/* Sparkling wave ripples */}
    <path
      d={`M ${x * C + 8} ${y * C + 16} Q ${x * C + 14} ${y * C + 12} ${x * C + 20} ${y * C + 16} T ${x * C + 32} ${y * C + 16}`}
      fill="none" stroke="#e0f2fe" strokeWidth={2.2} strokeLinecap="round" opacity={0.85}
    />
    <path
      d={`M ${x * C + 11} ${y * C + 25} Q ${x * C + 17} ${y * C + 22} ${x * C + 23} ${y * C + 25} T ${x * C + 30} ${y * C + 25}`}
      fill="none" stroke="#bae6fd" strokeWidth={1.8} strokeLinecap="round" opacity={0.75}
    />
  </g>
);

// Cracked-ice tile that shatters when an adjacent piece is placed
const IceTile: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g pointerEvents="none">
    <rect x={x * C + G} y={y * C + G + 2} width={C - 2 * G} height={C - 2 * G - 2} rx={R + 3} fill="#0284c7" />
    <rect x={x * C + G} y={y * C + G} width={C - 2 * G} height={C - 2 * G - 3} rx={R + 3} fill="#7dd3fc" stroke="#e0f2fe" strokeWidth={1.6} />
    {/* Diagonal frosty specular sheen */}
    <path
      d={`M ${x * C + 8} ${y * C + 9} L ${x * C + 24} ${y * C + 9} L ${x * C + 12} ${y * C + 21} L ${x * C + 8} ${y * C + 17} Z`}
      fill="#ffffff" opacity={0.55}
    />
    {/* Crisp ice fracture lines */}
    <path
      d={`M ${x * C + 14} ${y * C + 12} L ${x * C + 20} ${y * C + 19} L ${x * C + 17} ${y * C + 28} M ${x * C + 20} ${y * C + 19} L ${x * C + 29} ${y * C + 22}`}
      fill="none" stroke="#0369a1" strokeOpacity={0.62} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"
    />
    <circle cx={x * C + 28} cy={y * C + 12} r={2.2} fill="#ffffff" opacity={0.9} />
  </g>
);

// Uncovered Bonus Gem tile (+2 points to whoever covers it first)
const GemTile: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g pointerEvents="none">
    <rect x={x * C + G + 1} y={y * C + G + 1} width={C - 2 * G - 2} height={C - 2 * G - 2} rx={R} fill="#ffd23f" opacity={0.18} />
    <polygon
      points={`${x * C + 20},${y * C + 6} ${x * C + 32},${y * C + 17} ${x * C + 20},${y * C + 33} ${x * C + 8},${y * C + 17}`}
      fill="#ff3b8d" stroke="#fff8c4" strokeWidth={2} strokeLinejoin="round"
    />
    <polygon
      points={`${x * C + 20},${y * C + 6} ${x * C + 32},${y * C + 17} ${x * C + 20},${y * C + 18} ${x * C + 8},${y * C + 17}`}
      fill="#ff99c8" opacity={0.85}
    />
    <text
      x={x * C + 20}
      y={y * C + 24}
      textAnchor="middle"
      fontFamily="'Lilita One', sans-serif"
      fontSize={12}
      fill="#ffffff"
      stroke="#7a0d3c"
      strokeWidth={2.5}
      paintOrder="stroke"
    >
      +2
    </text>
  </g>
);

// A flat, line-drawn segment along the edge two neighbouring squares share
const edgeLine = (a: Point, b: Point) => {
  if (a.x === b.x) {
    const y = Math.max(a.y, b.y) * C;
    return { x1: a.x * C + 5, y1: y, x2: (a.x + 1) * C - 5, y2: y };
  }
  const x = Math.max(a.x, b.x) * C;
  return { x1: x, y1: a.y * C + 5, x2: x, y2: (a.y + 1) * C - 5 };
};

// Padding plus border of the frame around the board (kept slim so 12×12 and 14×14 squares stay roomy)
const FRAME = 12;

const PARTICLES = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2;
  const dist = 38 + (i % 3) * 14;
  return { dx: Math.cos(angle) * dist, dy: Math.sin(angle) * dist, size: 4 + (i % 2) * 2 };
});

const Board: React.FC<BoardProps> = ({
  size,
  board,
  placedHistory,
  surrounded,
  currentPlayer,
  selectedPiece,
  previewOrigin,
  staged,
  isValid,
  invalid,
  gain,
  opponentName,
  lastPlacement,
  recent = [],
  showCoreLabel = true,
  anchors,
  threats,
  effects,
  shakeKey,
  invalidShake,
  theme = THEMES[0].item,
  skin = 'classic',
  interactive,
  svgRef,
  onHover,
  onStage,
  onRotate,
  smashMode,
  blastAim,
  onSmashRock,
  removable,
  onRemovePiece,
  gems = [],
  guide = null,
  danger = false,
}) => {
  // Active drag of the piece on the board. `fresh` means this press just set the piece down.
  const dragRef = useRef<{
    pointerId: number;
    startCell: Point;
    startOrigin: Point;
    lastOrigin: Point;
    moved: boolean;
    fresh: boolean;
    onPiece: boolean;
    lift: number;
  } | null>(null);
  const lastHoverRef = useRef<Point | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [pieceShakeKey, setPieceShakeKey] = useState(0);
  const colors = PLAYER_COLORS[currentPlayer];
  const n = board.length;
  const SIZE = n * C;
  const surroundedSet = useMemo(() => new Set(surrounded), [surrounded]);

  // A short shake when a piece is enclosed
  useEffect(() => {
    if (!shakeKey || prefersReducedMotion()) return;
    frameRef.current?.animate?.([
      { transform: 'translate(0, 0)' }, { transform: 'translate(-5px, 2px)' }, { transform: 'translate(5px, -2px)' },
      { transform: 'translate(-3px, -1px)' }, { transform: 'translate(2px, 1px)' }, { transform: 'translate(0, 0)' },
    ], { duration: 380, easing: 'ease-out' });
  }, [shakeKey]);

  // A booster lands with a punch: the board zooms toward where it hit, then settles
  const lastBoosterKeyRef = useRef(0);
  useEffect(() => {
    const fx = effects.filter(e => e.kind === 'booster' && e.key > lastBoosterKeyRef.current);
    if (!fx.length) return;
    const e = fx[fx.length - 1];
    lastBoosterKeyRef.current = e.key;
    if (prefersReducedMotion()) return;
    const cx = (e.cells.reduce((a, p) => a + p.x, 0) / e.cells.length + 0.5) / n * 100;
    const cy = (e.cells.reduce((a, p) => a + p.y, 0) / e.cells.length + 0.5) / n * 100;
    frameRef.current?.animate?.([
      { transform: 'scale(1)', transformOrigin: `${cx}% ${cy}%` },
      { transform: 'scale(1.09)', transformOrigin: `${cx}% ${cy}%`, offset: 0.28 },
      { transform: 'scale(0.985)', transformOrigin: `${cx}% ${cy}%`, offset: 0.62 },
      { transform: 'scale(1)', transformOrigin: `${cx}% ${cy}%` },
    ], { duration: 620, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
  }, [effects, n]);

  // Tactile micro-settle when any new piece locks onto the board
  const lastPlacedIdRef = useRef<string | null>(lastPlacement?.instanceId ?? null);
  useEffect(() => {
    const id = lastPlacement?.instanceId ?? null;
    if (id && id !== lastPlacedIdRef.current && !prefersReducedMotion()) {
      frameRef.current?.animate?.([
        { transform: 'translateY(0) scale(1)' },
        { transform: 'translateY(2.5px) scale(0.996)' },
        { transform: 'translateY(0) scale(1)' },
      ], { duration: 220, easing: 'cubic-bezier(0.2, 1.4, 0.4, 1)' });
    }
    lastPlacedIdRef.current = id;
  }, [lastPlacement?.instanceId]);

  // Horizontal shake on the staged preview piece when an invalid confirm is attempted
  useEffect(() => {
    if (!invalidShake) return;
    setPieceShakeKey(invalidShake);
    const id = window.setTimeout(() => setPieceShakeKey(0), 360);
    return () => clearTimeout(id);
  }, [invalidShake]);

  const handleDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || !interactive || !selectedPiece) return;
    const cell = cellFromPoint(svgRef.current, e.clientX, e.clientY);
    if (!cell) return;
    const onPiece = Boolean(
      staged && previewOrigin &&
      selectedPiece.shape.some(c => c.x + previewOrigin.x === cell.x && c.y + previewOrigin.y === cell.y)
    );
    // On touch, when a piece is already staged, allow dragging anywhere on the board to pan
    // the piece by relative cell delta so the player's thumb never occludes the target cells.
    const touchPanStaged = staged && Boolean(previewOrigin) && e.pointerType !== 'mouse';
    if (onPiece || touchPanStaged) {
      const startOrigin = previewOrigin!;
      dragRef.current = {
        pointerId: e.pointerId,
        startCell: cell,
        startOrigin,
        lastOrigin: startOrigin,
        moved: false,
        fresh: false,
        onPiece,
        lift: 0,
      };
      svgRef.current?.setPointerCapture(e.pointerId);
      return;
    }
    // A fresh touch lifts the piece above the finger, tapering smoothly near the bottom rows
    const lift = e.pointerType !== 'mouse' ? TOUCH_LIFT : 0;
    const target = lift
      ? cellFromPoint(svgRef.current, e.clientX, applyTouchLift(svgRef.current, e.clientY, lift), true)!
      : cell;
    const startOrigin = originAround(selectedPiece.shape, target, n);
    onStage(pivotOf(selectedPiece.shape, startOrigin));
    dragRef.current = {
      pointerId: e.pointerId,
      startCell: cell,
      startOrigin,
      lastOrigin: startOrigin,
      moved: false,
      fresh: true,
      onPiece: false,
      lift,
    };
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const handleMove = (e: React.PointerEvent) => {
    if (!interactive || !selectedPiece) return;
    const drag = dragRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      if (drag.fresh && drag.lift > 0) {
        // Track the tapered lifted position directly so even 1×1 pieces glide smoothly down to row n-1
        const target = cellFromPoint(svgRef.current, e.clientX, applyTouchLift(svgRef.current, e.clientY, drag.lift), true)!;
        const origin = originAround(selectedPiece.shape, target, n);
        if (origin.x === drag.lastOrigin.x && origin.y === drag.lastOrigin.y) return;
        drag.moved = true;
        drag.lastOrigin = origin;
        (sfx as any).snap?.();
        onStage(pivotOf(selectedPiece.shape, origin));
      } else {
        // Use unclamped pointer deltas so dragging an already-staged piece can always reach any edge
        const cell = rawCellFromPoint(svgRef.current, e.clientX, e.clientY);
        if (!cell) return;
        const dx = cell.x - drag.startCell.x, dy = cell.y - drag.startCell.y;
        if (!drag.moved && !dx && !dy) return;
        const origin = clampOrigin(selectedPiece.shape, { x: drag.startOrigin.x + dx, y: drag.startOrigin.y + dy }, n);
        if (origin.x === drag.lastOrigin.x && origin.y === drag.lastOrigin.y) return;
        drag.moved = true;
        drag.lastOrigin = origin;
        (sfx as any).snap?.();
        onStage(pivotOf(selectedPiece.shape, origin));
      }
    } else if (e.pointerType === 'mouse' && !staged) {
      const cell = cellFromPoint(svgRef.current, e.clientX, e.clientY);
      if (cell && (lastHoverRef.current?.x !== cell.x || lastHoverRef.current?.y !== cell.y)) {
        lastHoverRef.current = cell;
        onHover(cell);
      }
    }
  };

  const handleUp = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (!drag.moved && !drag.fresh) {
      if (drag.onPiece) {
        // Tapping the staged piece without moving rotates it
        onRotate();
      } else if (selectedPiece) {
        // Tapping another square on the board without dragging jumps the staged piece there
        const origin = originAround(selectedPiece.shape, drag.startCell, n);
        onStage(pivotOf(selectedPiece.shape, origin));
      }
    }
  };

  const previewCells = selectedPiece && previewOrigin
    ? selectedPiece.shape.map(c => ({ x: c.x + previewOrigin.x, y: c.y + previewOrigin.y, bridge: c.bridge }))
    : [];

  const coreOrigin = coreStart(n);
  const cs = coreOrigin * C;
  const csSize = CORE_SIZE * C;

  const { rocks, water, ice, voidMask, homeRow1, homeRow2 } = useMemo(() => {
    const rList: Point[] = [];
    const wList: Point[] = [];
    const iList: Point[] = [];
    const vKeys: string[] = [];
    const h1: number[] = [];
    const h2: number[] = [];
    board.forEach((row, y) => row.forEach((v, x) => {
      if (v === ROCK) rList.push({ x, y });
      else if (v === WATER) wList.push({ x, y });
      else if (v === ICE) iList.push({ x, y });
      else if (v === VOID) vKeys.push(`${x},${y}`);
      if (v !== VOID) {
        if (y === n - 1) h1.push(x);
        if (y === 0) h2.push(x);
      }
    }));
    return { rocks: rList, water: wList, ice: iList, voidMask: vKeys.join('|'), homeRow1: h1, homeRow2: h2 };
  }, [board, n]);

  // Pick a rock-free spot inside the 4×4 Core for the CORE / ×2 badge so a rock never hides it
  const coreLabel = useMemo(() => {
    const rockSet = new Set(rocks.map(r => cellKey(r.x, r.y)));
    const clear = (pts: [number, number][]) =>
      pts.every(([dx, dy]) => !rockSet.has(cellKey(coreOrigin + dx, coreOrigin + dy)));
    const candidates: { cells: [number, number][]; cx: number; cy: number; compact: boolean }[] = [
      { cells: [[1, 1], [2, 1], [1, 2], [2, 2]], cx: cs + 2 * C, cy: cs + 2 * C, compact: false },
      { cells: [[1, 0], [2, 0]], cx: cs + 2 * C, cy: cs + 0.5 * C, compact: true },
      { cells: [[1, 3], [2, 3]], cx: cs + 2 * C, cy: cs + 3.5 * C, compact: true },
      { cells: [[0, 0], [1, 0]], cx: cs + 1 * C, cy: cs + 0.5 * C, compact: true },
      { cells: [[2, 0], [3, 0]], cx: cs + 3 * C, cy: cs + 0.5 * C, compact: true },
      { cells: [[0, 3], [1, 3]], cx: cs + 1 * C, cy: cs + 3.5 * C, compact: true },
      { cells: [[2, 3], [3, 3]], cx: cs + 3 * C, cy: cs + 3.5 * C, compact: true },
    ];
    for (const c of candidates) {
      if (clear(c.cells)) return { cx: c.cx, cy: c.cy, compact: c.compact, overRock: false };
    }
    return { cx: cs + 2 * C, cy: cs + 2 * C, compact: false, overRock: true };
  }, [rocks, coreOrigin, cs]);

  // Points pill above the preview
  let gainPill: React.ReactNode = null;
  if (gain && isValid && previewCells.length) {
    const minY = Math.min(...previewCells.map(c => c.y));
    const cx = (previewCells.reduce((a, c) => a + c.x, 0) / previewCells.length) * C + C / 2;
    const parts: string[] = [];
    if (gain.core) parts.push(`Core +${gain.core}`);
    if (gain.bonus) parts.push(`Gem +${gain.bonus}`);
    if (gain.double) parts.push(`Double +${gain.double}`);
    if (gain.enclose) parts.push(`Enclose +${gain.enclose}`);
    const main = `+${gain.total}`;
    const sub = parts.join(' · ');
    // A piece left with one open side: the opponent can fill that gap and box it in for +2
    const rival = opponentName ?? PLAYER_COLORS[opponentOf(currentPlayer)].name;
    const atRisk = gain.exposed.length * 2 + gain.gift;
    const warn = atRisk > 0 ? `Leaves a gap: ${rival} +${atRisk}` : '';
    const label = [main, sub, warn].filter(Boolean).join('  ');
    const width = 20 + main.length * 13 + (sub ? 8 + sub.length * 8.6 : 0) + (warn ? 8 + warn.length * 8.6 : 0);
    // Keep the pill clear of the preview and of any gap it warns about
    const marked = [...previewCells, ...gain.exposed.flatMap(e => [e.gap, ...e.cells])];
    const top = Math.min(minY, ...marked.map(c => c.y));
    const below = top < 2;
    const y = below ? (Math.max(...marked.map(c => c.y)) + 1) * C + 6 : top * C - 34;
    const maxWidth = SIZE - 8;
    const scale = width > maxWidth ? maxWidth / width : 1;
    const scaledWidth = width * scale;
    const x = Math.max(4, Math.min(SIZE - scaledWidth - 4, cx - scaledWidth / 2));
    const pillTransform = scale < 1 ? `translate(${x} ${y + 14}) scale(${scale}) translate(${-x} ${-(y + 14)})` : undefined;
    gainPill = (
      <g pointerEvents="none" className="fade-in" aria-label={`Worth ${label}`} transform={pillTransform}>
        <rect x={x} y={y + 3} width={width} height={28} rx={14} fill="#c27a00" />
        <rect x={x} y={y} width={width} height={28} rx={14} fill="url(#core-rim)" stroke="#1b1250" strokeWidth={2} />
        <rect x={x + 8} y={y + 4} width={width - 16} height={6} rx={3} fill="white" opacity={0.45} />
        <text x={x + 10} y={y + 21} fontFamily="'Lilita One', sans-serif" fontSize={19} fill="white" stroke="#1b1250" strokeWidth={4} paintOrder="stroke">
          {main}
          {sub && <tspan dx={8} fontSize={15} fontFamily="Nunito, sans-serif" fontWeight={900} fill="#6e3b00" stroke="none">{sub}</tspan>}
          {warn && <tspan dx={8} fontSize={15} fontFamily="Nunito, sans-serif" fontWeight={900} fill="#c4102e" stroke="none">{warn}</tspan>}
        </text>
      </g>
    );
  }

  // Limit the board to a single floating score label at a time (highest priority, newest wins).
  // Suppress floating effect labels while the move preview gainPill is already showing.
  const activeFloatingKey = useMemo(() => {
    if (gainPill) return null;
    const priority = { booster: 4, enclose: 3, core: 2, gain: 1 } as const;
    let best: BoardEffect | null = null;
    for (const e of effects) {
      if (!e.text) continue;
      if (!best || priority[e.kind] > priority[best.kind] || (priority[e.kind] === priority[best.kind] && e.key > best.key)) {
        best = e;
      }
    }
    return best?.key ?? null;
  }, [effects, gainPill]);

  return (
    <div ref={frameRef} className="board-frame relative p-[6px]"
      style={{
        background: `linear-gradient(180deg, ${theme.frame[0]}, ${theme.frame[1]})`,
        boxShadow: `inset 0 3px 0 rgba(255,255,255,0.58), inset 0 -3px 0 rgba(0,0,0,0.2), 0 0 0 2px rgba(255,255,255,0.22), 0 7px 0 ${theme.lip}, 0 20px 44px ${theme.glow}, 0 12px 26px rgba(10, 4, 48, 0.5)`,
      }}>
      <div className="rounded-[19px] p-[2px] relative" style={{ background: theme.well, boxShadow: 'inset 0 4px 6px rgba(0,0,0,0.4), inset 0 -2px 0 rgba(255,255,255,0.1)' }}>
      {danger && (
        <div
          aria-hidden
          className="danger-vignette pointer-events-none absolute inset-0 rounded-[19px] z-20"
          style={{ boxShadow: 'inset 0 0 0 3px #ff5a6e, inset 0 0 22px rgba(255, 61, 90, 0.55)' }}
        />
      )}
      <svg
        ref={svgRef}
        viewBox={`-4 -4 ${SIZE + 8} ${SIZE + 8}`}
        role="application"
        data-size={n}
        aria-label={`Game board, ${n} by ${n}. Pick a piece from your tray, then move it with the arrow keys, rotate with R, flip with F and place it with Enter.`}
        className="block touch-none select-none overflow-visible"
        style={{ width: Math.max(size - FRAME, 160), height: Math.max(size - FRAME, 160), cursor: selectedPiece && !staged ? 'crosshair' : 'default' }}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={() => { dragRef.current = null; }}
        onPointerLeave={e => {
          if (e.pointerType === 'mouse') {
            lastHoverRef.current = null;
            onHover(null);
          }
        }}
        onContextMenu={e => {
          e.preventDefault();
          if (interactive && selectedPiece) onRotate();
        }}
      >
        <BoardDefs />


        {/* Empty squares (VOID cells omitted for sculpted shaped boards) */}
        <StaticGrid n={n} cell={theme.cell} cellStroke={theme.cellStroke} voidMask={voidMask} />

        {/* Home rows (drawn only over playable non-VOID cells) */}
        <g pointerEvents="none">
          {homeRow1.map(x => (
            <rect key={`h1-${x}`} x={x * C + G} y={(n - 1) * C + G} width={C - 2 * G} height={C - 2 * G} fill="url(#home-1)" rx={R} />
          ))}
          {homeRow2.map(x => (
            <rect key={`h2-${x}`} x={x * C + G} y={G} width={C - 2 * G} height={C - 2 * G} fill="url(#home-2)" rx={R} />
          ))}
        </g>

        {/* The Core */}
        <g pointerEvents="none">
          {/* Warm ambient spotlight spilling softly across surrounding squares */}
          <rect x={cs - 28} y={cs - 28} width={csSize + 56} height={csSize + 56} rx={36} fill="url(#core-ambient)" />
          {/* Pulsing glow faked with stacked soft strokes: a blur filter here would re-run on every frame of the pulse */}
          <g fill="none" stroke="#ffd23f" className="core-pulse">
            <rect x={cs - 2} y={cs - 2} width={csSize + 4} height={csSize + 4} rx={14} strokeWidth={22} opacity={0.08} />
            <rect x={cs - 2} y={cs - 2} width={csSize + 4} height={csSize + 4} rx={13} strokeWidth={14} opacity={0.14} />
            <rect x={cs - 2} y={cs - 2} width={csSize + 4} height={csSize + 4} rx={12} strokeWidth={7} opacity={0.26} />
          </g>
          <rect x={cs + 1} y={cs + 1} width={csSize - 2} height={csSize - 2} rx={9} fill="url(#core-fill)" />
          <rect x={cs - 1} y={cs - 1} width={csSize + 2} height={csSize + 2} rx={10} fill="none" stroke="#1b1250" strokeWidth={6} opacity={0.5} />
          <rect x={cs - 1} y={cs - 1} width={csSize + 2} height={csSize + 2} rx={10} fill="none" stroke="url(#core-rim)" strokeWidth={3.5} />
          {/* Subtle golden corner brackets inside the Core */}
          <path d={`M ${cs + 8} ${cs + 18} V ${cs + 8} H ${cs + 18} M ${cs + csSize - 18} ${cs + 8} H ${cs + csSize - 8} V ${cs + 18} M ${cs + 8} ${cs + csSize - 18} V ${cs + csSize - 8} H ${cs + 18} M ${cs + csSize - 18} ${cs + csSize - 8} H ${cs + csSize - 8} V ${cs + csSize - 18}`}
            fill="none" stroke="#fff3a0" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" opacity={0.45} />
        </g>

        {water.map(w => <WaterTile key={`w-${w.x}-${w.y}`} x={w.x} y={w.y} />)}
        {ice.map(ic => <IceTile key={`ic-${ic.x}-${ic.y}`} x={ic.x} y={ic.y} />)}
        {gems.map(g => (board[g.y]?.[g.x] === null ? <GemTile key={`g-${g.x}-${g.y}`} x={g.x} y={g.y} /> : null))}

        {rocks.map(r => (
          <g key={`r-${r.x}-${r.y}`}>
            <Rock x={r.x} y={r.y} />

          </g>
        ))}

        {/* Core label rendered above rocks in a rock-free Core slot so rocks never occlude it */}
        <g pointerEvents="none" aria-hidden style={{ opacity: showCoreLabel ? 1 : 0, transition: 'opacity 900ms ease' }}>
          {coreLabel.compact ? (
            <text x={coreLabel.cx} y={coreLabel.cy + 5} textAnchor="middle" fontFamily="'Lilita One', sans-serif"
              fontSize={14} letterSpacing={1.5} fill="#ffe47a" opacity={0.62}
              stroke="#1b1250" strokeWidth={2.5} strokeOpacity={0.35} paintOrder="stroke">
              CORE ×2
            </text>
          ) : (
            <>
              <text x={coreLabel.cx} y={coreLabel.cy + 2} textAnchor="middle" fontFamily="'Lilita One', sans-serif"
                fontSize={22} letterSpacing={3} fill="#ffd23f" opacity={coreLabel.overRock ? 0.85 : 0.44}
                stroke={coreLabel.overRock ? '#1b1250' : undefined} strokeWidth={coreLabel.overRock ? 4 : undefined} paintOrder="stroke">
                CORE
              </text>
              <text x={coreLabel.cx} y={coreLabel.cy + 19} textAnchor="middle" fontFamily="'Lilita One', sans-serif"
                fontSize={13} letterSpacing={1.5} fill="#fff3a0" opacity={coreLabel.overRock ? 0.92 : 0.55}
                stroke={coreLabel.overRock ? '#1b1250' : undefined} strokeWidth={coreLabel.overRock ? 3 : undefined} paintOrder="stroke">
                ×2 PTS
              </text>
            </>
          )}
        </g>

        {/* Pieces */}
        {placedHistory.map(piece => (
          <PieceShape
            key={piece.instanceId}
            piece={piece}
            board={board}
            isLast={lastPlacement?.instanceId === piece.instanceId}
            isSurrounded={surroundedSet.has(piece.instanceId)}
            skin={skin}
          />
        ))}

        {/* The opponent's last few moves: outlined, newest strongest; only the latest carries a number badge */}
        {recent.length > 0 && (
          <g pointerEvents="none">
            {recent.map((piece, i) => {
              const age = recent.length - 1 - i; // 0 is the latest
              const cells = ownedCells(piece, board);
              if (!cells.length) return null;
              const owner = PLAYER_COLORS[piece.playerId];
              const first = cells.reduce((a, c) => (c.y < a.y || (c.y === a.y && c.x < a.x) ? c : a));
              const badgeX = first.x === 0 ? first.x * C + 12 : first.x * C + 10;
              const badgeY = first.y === 0 ? first.y * C + 12 : first.y * C + 10;
              return (
                <g key={`rc-${piece.instanceId}`} opacity={[1, 0.6, 0.35][age]} className="fade-in">
                  {age === 0 && cells.map(({ x, y }) => (
                    // A soft white wash over the newest piece, breathing so it catches the eye
                    <rect key={`g-${x}-${y}`} x={x * C - 1} y={y * C - 1} width={C + 2} height={C + 2} rx={R + 3}
                      fill="white" className="last-move-glow" />
                  ))}
                  {cells.map(({ x, y }) => (
                    <rect key={`${x}-${y}`} x={x * C + 1.5} y={y * C + 1.5} width={C - 3} height={C - 3} rx={R + 1}
                      fill="none" stroke="white" strokeWidth={age === 0 ? 2.2 : 1.8} strokeOpacity={age === 0 ? 0.85 : 0.7} strokeDasharray={age ? '4 3' : undefined} />
                  ))}
                  {age === 0 && (
                    <>
                      <circle cx={badgeX} cy={badgeY} r={10} fill={owner.dark} stroke="white" strokeWidth={1.8} />
                      <text x={badgeX} y={badgeY + 4.5} textAnchor="middle" fontFamily="'Lilita One', sans-serif"
                        fontSize={13} fill="white">1</text>
                    </>
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* Continue after a loss: tap one of the opponent's pieces to take it off the board */}
        {removable && onRemovePiece && (
          <g>
            {removable.map(piece => (
              <g key={`rm-${piece.instanceId}`} className="cursor-pointer"
                onPointerDown={e => { e.stopPropagation(); onRemovePiece(piece.instanceId); }}>
                {ownedCells(piece, board).map(({ x, y }) => (
                  <rect key={`${x}-${y}`} x={x * C + 1} y={y * C + 1} width={C - 2} height={C - 2} rx={R + 1}
                    fill="rgba(255, 190, 11, 0.22)" stroke="#ffd23f" strokeWidth={3} className="core-pulse" />
                ))}
              </g>
            ))}
          </g>
        )}

        {/* Last open side of a piece: if the opponent fills it, they box the piece in for +2 */}
        {threats && (
          <g pointerEvents="none">
            {threats.map(({ gap, owner }) => {
              const scorer = PLAYER_COLORS[opponentOf(owner)];
              return (
                <g key={`t-${gap.x}-${gap.y}-${owner}`} className="threat-pulse">
                  <rect x={gap.x * C + 4} y={gap.y * C + 4} width={C - 8} height={C - 8} rx={R}
                    fill="none" stroke={scorer.primary} strokeWidth={2} strokeDasharray="4 3" />
                  <text x={gap.x * C + C / 2} y={gap.y * C + C / 2 + 4} textAnchor="middle" fontFamily="'Lilita One', sans-serif"
                    fontSize={13} fill="white" stroke={scorer.dark} strokeWidth={3} paintOrder="stroke">+2</text>
                </g>
              );
            })}
          </g>
        )}

        {/* Move hints: squares where a new piece could connect */}
        {anchors && (
          <g pointerEvents="none" className="fade-in">
            {anchors.map(({ x, y }) => (
              <g key={`a-${x}-${y}`} transform={`rotate(45 ${x * C + C / 2} ${y * C + C / 2})`}>
                <rect x={x * C + C / 2 - 8} y={y * C + C / 2 - 8} width={16} height={16} rx={3.5}
                  fill={colors.primary} stroke="white" strokeWidth={2.5} className="anchor-blink" />
              </g>
            ))}
          </g>
        )}

        {/* Lesson shadow: the outline of where the piece goes */}
        {guide && (
          <g pointerEvents="none">
            <g fill="#08031f" fillOpacity={0.55}>
              {guide.cells.map(({ x, y }) => (
                <rect key={`gs-${x}-${y}`} x={x * C + G} y={y * C + G + 4} width={C - 2 * G} height={C - 2 * G} rx={R} />
              ))}
            </g>
            <g className="coach-shadow">
              {guide.cells.map(({ x, y }) => (
                <rect key={`go-${x}-${y}`} x={x * C + G + 1} y={y * C + G + 1} width={C - 2 * G - 2} height={C - 2 * G - 2} rx={R}
                  fill={colors.primary} fillOpacity={0.55} stroke="white" strokeWidth={3.5} strokeDasharray="7 4" className="preview-ants" />
              ))}
            </g>
          </g>
        )}

        {/* Placement preview */}
        {previewCells.length > 0 && (
          <g
            key={pieceShakeKey ? `shake-${pieceShakeKey}` : 'preview'}
            className={pieceShakeKey ? 'animate-piece-shake' : staged && isValid ? 'preview-float' : undefined}
            pointerEvents={staged ? 'auto' : 'none'}
            style={{ cursor: staged ? 'grab' : undefined }}
          >
            {/* Elevated drop shadow beneath staged valid pieces so they clearly float above locked tiles */}
            {staged && isValid && (
              <g fill="#08031f" fillOpacity={0.45} transform="translate(0 6)" pointerEvents="none">
                {previewCells.map(({ x, y }, i) => (
                  x >= 0 && x < n && y >= 0 && y < n
                    ? <rect key={`ps-${i}`} x={x * C + G} y={y * C + G} width={C - 2 * G} height={C - 2 * G} rx={R} />
                    : null
                ))}
              </g>
            )}
            {previewCells.map(({ x, y, bridge }, i) => {
              const inside = x >= 0 && x < n && y >= 0 && y < n;
              if (!inside) return null;
              if (isValid && !bridge) {
                return (
                  <g key={`p-${i}`} className={staged ? '' : 'preview-valid'} opacity={staged ? 1 : 0.78}>
                    <SkinBlock x={x * C + G} y={y * C + G} s={C - 2 * G} player={currentPlayer} skin={skin} />
                    {staged && (
                      <>
                        <rect x={x * C + G - 1.5} y={y * C + G - 1.5} width={C - 2 * G + 3} height={C - 2 * G + 3} rx={R + 2}
                          fill="none" stroke="#ffd23f" strokeWidth={3} strokeOpacity={0.65} />
                        <rect x={x * C + G - 1.5} y={y * C + G - 1.5} width={C - 2 * G + 3} height={C - 2 * G + 3} rx={R + 2}
                          fill="none" stroke="white" strokeWidth={2.2} strokeDasharray="7 4" className="preview-ants" />
                      </>
                    )}
                  </g>
                );
              }
              return (
                <rect key={`p-${i}`} x={x * C + G} y={y * C + G} width={C - 2 * G} height={C - 2 * G} rx={R}
                  fill={isValid ? colors.primary : '#8a84b0'}
                  fillOpacity={isValid ? 0.35 : 0.45}
                  stroke={!isValid ? '#ff5a6e' : staged ? '#fff7b8' : colors.light}
                  strokeWidth={2.5}
                  strokeDasharray={bridge ? '5 3' : undefined}
                  className={isValid && !staged ? 'preview-valid' : ''} />
              );
            })}
          </g>
        )}

        {/* What's wrong with the preview */}
        {invalid && previewCells.length > 0 && (
          <g pointerEvents="none">
            {invalid.kind === 'occupied' && invalid.cells.map(({ x, y }) => (
              <g key={`x-${x}-${y}`} stroke="#ff5a6e" strokeWidth={4} strokeLinecap="round">
                <line x1={x * C + 12} y1={y * C + 12} x2={x * C + C - 12} y2={y * C + C - 12} />
                <line x1={x * C + C - 12} y1={y * C + 12} x2={x * C + 12} y2={y * C + C - 12} />
              </g>
            ))}
            {invalid.kind === 'ownEdge' && invalid.edges.map(([a, b], i) => (
              <g key={`e-${i}`} className="edge-blink">
                <line {...edgeLine(a, b)} stroke="#1b1250" strokeWidth={10} strokeLinecap="round" />
                <line {...edgeLine(a, b)} stroke="#fb7185" strokeWidth={6} strokeLinecap="round" />
              </g>
            ))}
          </g>
        )}

        {/* Pieces the preview would leave with one open side, and the gap the opponent could fill */}
        {gain && isValid && previewCells.length > 0 && gain.exposed.length > 0 && (
          <g pointerEvents="none" className="fade-in">
            {gain.exposed.map(({ instanceId, gap, cells }) => {
              const scorer = PLAYER_COLORS[opponentOf(currentPlayer)];
              return (
                <g key={`x-${instanceId}`}>
                  {cells.map(({ x, y }) => (
                    <rect key={`${x}-${y}`} x={x * C + 2} y={y * C + 2} width={C - 4} height={C - 4} rx={R + 1}
                      fill="none" stroke="#ff4d6d" strokeWidth={2.5} strokeDasharray="5 3" />
                  ))}
                  <g className="threat-pulse">
                    <rect x={gap.x * C + 4} y={gap.y * C + 4} width={C - 8} height={C - 8} rx={R}
                      fill={scorer.primary} fillOpacity={0.25} stroke={scorer.primary} strokeWidth={2.5} strokeDasharray="4 3" />
                    <text x={gap.x * C + C / 2} y={gap.y * C + C / 2 + 4} textAnchor="middle" fontFamily="'Lilita One', sans-serif"
                      fontSize={13} fill="white" stroke={scorer.dark} strokeWidth={3} paintOrder="stroke">+2</text>
                  </g>
                </g>
              );
            })}
          </g>
        )}
        {gainPill}

        {/* Lesson arrow: a bouncing arrow and label pointing at the shadow */}
        {guide && guide.cells.length > 0 && (() => {
          const ys = guide.cells.map(c => c.y);
          const top = Math.min(...ys), bottom = Math.max(...ys);
          // Point at the middle of the shadow's top row (or its bottom row when there's no room above)
          const above = top >= 2;
          const row = above ? top : bottom;
          const rowXs = guide.cells.filter(c => c.y === row).map(c => c.x);
          const cx = ((Math.min(...rowXs) + Math.max(...rowXs)) / 2) * C + C / 2;
          const tipY = above ? top * C - 2 : (bottom + 1) * C + 2;
          const dir = above ? 1 : -1; // 1: arrow points down
          // Sized for a phone, where a 14×14 board shows each square at well under half its SVG size
          const LEN = 58, SHAFT = 11, HEAD = 25, HEAD_LEN = 26, H = 44;
          const w = 30 + guide.label.length * 16.5;
          const lx = Math.max(4, Math.min(SIZE - w - 4, cx - w / 2));
          const ly = above ? Math.max(-2, tipY - LEN - H - 4) : Math.min(SIZE - H + 2, tipY + LEN + 4);
          const base = tipY - dir * LEN, neck = tipY - dir * HEAD_LEN;
          const arrow = `M ${cx - SHAFT} ${base} H ${cx + SHAFT} V ${neck} H ${cx + HEAD} L ${cx} ${tipY} L ${cx - HEAD} ${neck} H ${cx - SHAFT} Z`;
          return (
            <g pointerEvents="none" className="coach-bob" aria-hidden>
              <path d={arrow} fill="#ffbe0b" stroke="#1b1250" strokeWidth={4} strokeLinejoin="round" />
              <path d={`M ${cx - 4} ${base + dir * 6} V ${neck - dir * 2}`} stroke="white" strokeWidth={4} strokeLinecap="round" opacity={0.65} />
              <rect x={lx} y={ly + 5} width={w} height={H} rx={H / 2} fill="#c27a00" />
              <rect x={lx} y={ly} width={w} height={H} rx={H / 2} fill="white" stroke="#1b1250" strokeWidth={3.5} />
              <text x={lx + w / 2} y={ly + H / 2 + 10} textAnchor="middle" fontFamily="'Lilita One', sans-serif" fontSize={28} letterSpacing={0.8} fill="#3b2fae">
                {guide.label}
              </text>
            </g>
          );
        })()}

        {/* Shockwave aiming: targets glow, the aimed 2×2 is outlined, and any tap aims or fires */}
        {smashMode && onSmashRock && (
          <g>
            {board.flatMap((row, y) => row.map((v, x) => (v === ROCK || (v !== null && v !== currentPlayer && v > 0)
              ? <rect key={`t-${x}-${y}`} x={x * C + 3} y={y * C + 3} width={C - 6} height={C - 6} rx={R}
                  fill="rgba(255, 190, 11, 0.18)" stroke="#ffd23f" strokeWidth={2} className="core-pulse" pointerEvents="none" />
              : null)))}
            {blastAim && blastAim.length > 0 && (() => {
              const x0 = Math.min(...blastAim.map(p => p.x)), y0 = Math.min(...blastAim.map(p => p.y));
              const w = Math.max(...blastAim.map(p => p.x)) - x0 + 1, h = Math.max(...blastAim.map(p => p.y)) - y0 + 1;
              return (
                <rect x={x0 * C - 2} y={y0 * C - 2} width={w * C + 4} height={h * C + 4} rx={R + 4}
                  fill="rgba(255, 120, 20, 0.28)" stroke="#ff7416" strokeWidth={5} strokeDasharray="10 6" pointerEvents="none" />
              );
            })()}
            <rect x={0} y={0} width={SIZE} height={SIZE} fill="transparent" className="cursor-crosshair"
              onPointerDown={e => {
                e.stopPropagation();
                const cell = cellFromPoint(svgRef.current, e.clientX, e.clientY);
                if (cell) onSmashRock(cell);
              }} />
          </g>
        )}

        {/* Score effects */}
        {effects.map(effect => {
          const cx = effect.cells.reduce((acc, p) => acc + p.x, 0) / effect.cells.length;
          const cy = effect.cells.reduce((acc, p) => acc + p.y, 0) / effect.cells.length;
          const top = Math.min(...effect.cells.map(p => p.y));
          const px = cx * C + C / 2, py = cy * C + C / 2;
          return (
            <g key={effect.key} pointerEvents="none">
              {(effect.kind === 'enclose' || effect.kind === 'core') && effect.cells.map(({ x, y }) => (
                <rect key={`${x}-${y}`} className={effect.kind === 'enclose' ? 'enclose-flash' : 'core-flash'}
                  x={x * C + 1} y={y * C + 1} width={C - 2} height={C - 2} rx={R + 1}
                  fill={effect.kind === 'enclose' ? 'white' : '#fbbf24'} fillOpacity={0.25}
                  stroke={effect.color} strokeWidth={3} />
              ))}
              {effect.kind === 'booster' && (
                <>
                  {effect.cells.map(({ x, y }) => (
                    <rect key={`b-${x}-${y}`} className="enclose-flash" x={x * C + 1} y={y * C + 1} width={C - 2} height={C - 2} rx={R + 1}
                      fill={effect.color} fillOpacity={0.45} stroke="white" strokeWidth={3} />
                  ))}
                  <circle className="shockwave" cx={px} cy={py} r={64} fill="none" stroke={effect.color} strokeWidth={6} />
                  <circle className="shockwave" cx={px} cy={py} r={96} fill="none" stroke="white" strokeWidth={3} style={{ animationDelay: '90ms' }} />
                  {PARTICLES.map((pt, i) => (
                    <rect key={i} className="particle" x={px - pt.size / 2} y={py - pt.size / 2} width={pt.size * 1.3} height={pt.size * 1.3} rx={1.5}
                      fill={i % 2 === 0 ? 'white' : effect.color}
                      style={{ ['--dx' as string]: `${pt.dx * 1.7}px`, ['--dy' as string]: `${pt.dy * 1.7}px` }} />
                  ))}
                </>
              )}
              {effect.kind === 'gain' && (
                <>
                  {PARTICLES.slice(0, 4).map((pt, i) => (
                    <rect key={`g-${i}`} className="particle" x={px - pt.size / 2} y={py - pt.size / 2} width={pt.size * 0.85} height={pt.size * 0.85} rx={1.5}
                      fill={i % 2 === 0 ? 'white' : effect.color}
                      style={{ ['--dx' as string]: `${pt.dx * 0.55}px`, ['--dy' as string]: `${pt.dy * 0.55}px` }} />
                  ))}
                </>
              )}
              {(effect.kind === 'enclose' || effect.kind === 'core') && (
                <>
                  <circle className="shockwave" cx={px} cy={py} r={effect.kind === 'core' ? 46 : effect.big ? 70 : 50}
                    fill="none" stroke={effect.kind === 'core' ? '#ffd23f' : effect.color} strokeWidth={4} />
                  {PARTICLES.slice(0, effect.kind === 'core' ? 8 : 12).map((pt, i) => (
                    <rect key={i} className="particle" x={px - pt.size / 2} y={py - pt.size / 2} width={pt.size} height={pt.size} rx={1.5}
                      fill={i % 3 === 0 ? 'white' : effect.kind === 'core' ? '#ffd23f' : effect.color}
                      style={{ ['--dx' as string]: `${pt.dx * (effect.big ? 1.4 : effect.kind === 'core' ? 0.85 : 1)}px`, ['--dy' as string]: `${pt.dy * (effect.big ? 1.4 : effect.kind === 'core' ? 0.85 : 1)}px` }} />
                  ))}
                </>
              )}
              {effect.text && effect.key === activeFloatingKey && (
                <text className="float-up" x={px} y={Math.max(top * C - 4, 22)} textAnchor="middle"
                  fontFamily="'Lilita One', sans-serif" fontSize={effect.kind === 'booster' ? 34 : effect.kind === 'enclose' ? (effect.big ? 32 : 26) : 22}
                  fill={effect.color} stroke="#1b1250" strokeWidth={5} paintOrder="stroke" strokeLinejoin="round">
                  {effect.text}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      </div>
    </div>
  );
};

export default React.memo(Board);
