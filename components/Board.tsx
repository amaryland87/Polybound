import React, { useEffect, useMemo, useRef } from 'react';
import { BOARD_SIZE, PLAYER_COLORS } from '../constants';
import { Player, Point, Piece, PlacedPiece, ROCK } from '../types';
import {
  Board as BoardGrid, isInCore, coreStart, CORE_SIZE, ownedCells, clampOrigin, originAround, pivotOf, opponentOf, InvalidReason, MoveGain,
} from '../utils/gameLogic';
import { Theme, SkinId, THEMES } from '../utils/cosmetics';

// A short-lived highlight with an optional floating label, e.g. "+2" over an enclosed piece
export interface BoardEffect {
  key: number;
  kind: 'core' | 'enclose' | 'gain';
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
  lastPlacement: PlacedPiece | null;
  anchors: Point[] | null;
  threats: { gap: Point; owner: Player }[] | null;
  effects: BoardEffect[];
  shakeKey: number;
  theme?: Theme;
  skin?: SkinId;
  interactive: boolean;
  svgRef: React.RefObject<SVGSVGElement | null>;
  onHover: (cell: Point | null) => void;
  onStage: (pivot: Point) => void;
  onRotate: () => void;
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

// Gradients, patterns and filters shared by the board and the skin previews
export const BoardDefs: React.FC = () => (
  <defs>
    {([1, 2] as Player[]).map(p => (
      <React.Fragment key={p}>
        <linearGradient id={`bevel-${p}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={PLAYER_COLORS[p].light} stopOpacity={0.55} />
          <stop offset="0.5" stopColor={PLAYER_COLORS[p].primary} stopOpacity={0} />
          <stop offset="1" stopColor={PLAYER_COLORS[p].dark} stopOpacity={0.6} />
        </linearGradient>
        <radialGradient id={`gem-${p}`} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="white" stopOpacity={0.95} />
          <stop offset="0.25" stopColor={PLAYER_COLORS[p].light} />
          <stop offset="0.7" stopColor={PLAYER_COLORS[p].primary} />
          <stop offset="1" stopColor={PLAYER_COLORS[p].dark} />
        </radialGradient>
        <filter id={`neon-${p}`} x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor={PLAYER_COLORS[p].primary} floodOpacity={0.9} />
        </filter>
      </React.Fragment>
    ))}
    <pattern id="carbon" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" fill="#0f172a" />
      <rect width="3" height="6" fill="#1e293b" />
    </pattern>
    <radialGradient id="core-fill" cx="0.5" cy="0.5" r="0.7">
      <stop offset="0" stopColor="#fbbf24" stopOpacity={0.22} />
      <stop offset="1" stopColor="#a855f7" stopOpacity={0.06} />
    </radialGradient>
    <linearGradient id="home-1" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stopColor={PLAYER_COLORS[1].primary} stopOpacity={0.35} />
      <stop offset="1" stopColor={PLAYER_COLORS[1].primary} stopOpacity={0} />
    </linearGradient>
    <linearGradient id="home-2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={PLAYER_COLORS[2].primary} stopOpacity={0.35} />
      <stop offset="1" stopColor={PLAYER_COLORS[2].primary} stopOpacity={0} />
    </linearGradient>
    <linearGradient id="rock" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#64748b" />
      <stop offset="1" stopColor="#1e293b" />
    </linearGradient>
    <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" fill="rgba(2,6,23,0.45)" />
      <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
    </pattern>
    <filter id="soft-glow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="6" />
    </filter>
  </defs>
);

export const PieceShape: React.FC<{
  piece: PlacedPiece;
  board: BoardGrid;
  isLast: boolean;
  isSurrounded: boolean;
  skin?: SkinId;
}> = ({ piece, board, isLast, isSurrounded, skin = 'classic' }) => {
  const p = piece.playerId;
  const colors = PLAYER_COLORS[p];
  const cells = ownedCells(piece, board);
  const owned = new Set(cells.map(c => cellKey(c.x, c.y)));
  const has = (x: number, y: number) => owned.has(cellKey(x, y));
  const bridgeCells = piece.shape.filter(c => c.bridge).map(c => ({ x: c.x + piece.origin.x, y: c.y + piece.origin.y }));
  const hopped = bridgeCells.filter(c => !has(c.x, c.y));
  const ownedBridges = bridgeCells.filter(c => has(c.x, c.y));

  const body = {
    classic: { fill: colors.primary, opacity: 1 },
    glass: { fill: colors.primary, opacity: 0.42 },
    neon: { fill: colors.dark, opacity: 0.55 },
    carbon: { fill: 'url(#carbon)', opacity: 1 },
    gem: { fill: colors.dark, opacity: 1 },
  }[skin];
  const inner = (x: number, y: number, inset: number) => ({
    x: x * C + G + inset, y: y * C + G + inset, width: C - 2 * G - 2 * inset, height: C - 2 * G - 2 * inset,
  });

  return (
    <g className={`piece-drop ${isLast ? 'piece-last' : ''}`} style={{ ['--glow' as string]: colors.glow }}>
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
      {/* Per-square detail so individual squares stay readable */}
      {cells.map(({ x, y }) => (
        <g key={`b-${x}-${y}`} pointerEvents="none">
          {skin === 'classic' && (
            <>
              <rect {...inner(x, y, 3)} rx={R - 2} fill={`url(#bevel-${p})`} />
              <rect x={x * C + G + 5} y={y * C + G + 4} width={C - 2 * G - 16} height={3} rx={1.5} fill="white" opacity={0.35} />
            </>
          )}
          {skin === 'glass' && (
            <>
              <rect {...inner(x, y, 2)} rx={R - 1} fill="none" stroke={colors.light} strokeWidth={1.5} strokeOpacity={0.8} />
              <path d={`M ${x * C + 8} ${y * C + 20} Q ${x * C + 9} ${y * C + 9} ${x * C + 20} ${y * C + 8}`} fill="none" stroke="white" strokeWidth={2.5} strokeLinecap="round" opacity={0.6} />
            </>
          )}
          {skin === 'neon' && (
            <rect {...inner(x, y, 3)} rx={R - 2} fill="none" stroke={colors.primary} strokeWidth={2.5} filter={`url(#neon-${p})`} />
          )}
          {skin === 'carbon' && (
            <rect {...inner(x, y, 1.5)} rx={R - 1} fill="none" stroke={colors.primary} strokeWidth={3} />
          )}
          {skin === 'gem' && (
            <>
              <rect {...inner(x, y, 1)} rx={R - 1} fill={`url(#gem-${p})`} />
              <path d={`M ${x * C + G + 1} ${y * C + G + 1} L ${x * C + C - G - 1} ${y * C + C - G - 1} M ${x * C + C - G - 1} ${y * C + G + 1} L ${x * C + G + 1} ${y * C + C - G - 1}`}
                stroke="white" strokeWidth={0.8} opacity={0.25} />
              <rect {...inner(x, y, 9)} rx={2} fill="none" stroke="white" strokeWidth={0.8} opacity={0.35} />
            </>
          )}
          <PlayerMark player={p} cx={x * C + C / 2} cy={y * C + C / 2} r={5}
            color={skin === 'neon' || skin === 'carbon' ? colors.light : 'white'} />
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
};

const Rock: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g pointerEvents="none">
    <rect x={x * C + G} y={y * C + G} width={C - 2 * G} height={C - 2 * G} rx={R + 2} fill="url(#rock)" stroke="#94a3b8" strokeOpacity={0.35} />
    <path d={`M ${x * C + 9} ${y * C + 14} L ${x * C + 18} ${y * C + 10} L ${x * C + 28} ${y * C + 15} M ${x * C + 18} ${y * C + 10} L ${x * C + 20} ${y * C + 22} L ${x * C + 30} ${y * C + 28} M ${x * C + 20} ${y * C + 22} L ${x * C + 11} ${y * C + 29}`}
      fill="none" stroke="#0f172a" strokeOpacity={0.55} strokeWidth={1.5} strokeLinecap="round" />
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

// Padding plus border of the frame around the board
const FRAME = 18;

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
  lastPlacement,
  anchors,
  threats,
  effects,
  shakeKey,
  theme = THEMES[0].item,
  skin = 'classic',
  interactive,
  svgRef,
  onHover,
  onStage,
  onRotate,
}) => {
  // Active drag of the piece on the board. `fresh` means this press just set the piece down.
  const dragRef = useRef<{ pointerId: number; startCell: Point; startOrigin: Point; moved: boolean; fresh: boolean } | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const colors = PLAYER_COLORS[currentPlayer];
  const n = board.length;
  const SIZE = n * C;
  const surroundedSet = useMemo(() => new Set(surrounded), [surrounded]);

  // A short shake when a piece is enclosed
  useEffect(() => {
    if (!shakeKey || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    frameRef.current?.animate?.([
      { transform: 'translate(0, 0)' }, { transform: 'translate(-5px, 2px)' }, { transform: 'translate(5px, -2px)' },
      { transform: 'translate(-3px, -1px)' }, { transform: 'translate(2px, 1px)' }, { transform: 'translate(0, 0)' },
    ], { duration: 380, easing: 'ease-out' });
  }, [shakeKey]);

  const handleDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || !interactive || !selectedPiece) return;
    const cell = cellFromPoint(svgRef.current, e.clientX, e.clientY);
    if (!cell) return;
    const onPiece = staged && previewOrigin &&
      selectedPiece.shape.some(c => c.x + previewOrigin.x === cell.x && c.y + previewOrigin.y === cell.y);
    const startOrigin = onPiece ? previewOrigin : originAround(selectedPiece.shape, cell, n);
    if (!onPiece) onStage(pivotOf(selectedPiece.shape, startOrigin));
    dragRef.current = { pointerId: e.pointerId, startCell: cell, startOrigin, moved: false, fresh: !onPiece };
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const handleMove = (e: React.PointerEvent) => {
    if (!interactive || !selectedPiece) return;
    const drag = dragRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      const cell = cellFromPoint(svgRef.current, e.clientX, e.clientY, true)!;
      const dx = cell.x - drag.startCell.x, dy = cell.y - drag.startCell.y;
      if (!drag.moved && !dx && !dy) return;
      drag.moved = true;
      const origin = clampOrigin(selectedPiece.shape, { x: drag.startOrigin.x + dx, y: drag.startOrigin.y + dy }, n);
      onStage(pivotOf(selectedPiece.shape, origin));
    } else if (e.pointerType === 'mouse' && !staged) {
      const cell = cellFromPoint(svgRef.current, e.clientX, e.clientY);
      if (cell) onHover(cell);
    }
  };

  const handleUp = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    // Tapping the piece without moving it rotates it
    if (!drag.moved && !drag.fresh) onRotate();
  };

  const previewCells = selectedPiece && previewOrigin
    ? selectedPiece.shape.map(c => ({ x: c.x + previewOrigin.x, y: c.y + previewOrigin.y, bridge: c.bridge }))
    : [];

  const cs = coreStart(n) * C;
  const csSize = CORE_SIZE * C;

  const rocks = useMemo(() => {
    const list: Point[] = [];
    board.forEach((row, y) => row.forEach((v, x) => v === ROCK && list.push({ x, y })));
    return list;
  }, [board]);

  // Points pill above the preview
  let gainPill: React.ReactNode = null;
  if (gain && isValid && previewCells.length) {
    const minY = Math.min(...previewCells.map(c => c.y));
    const cx = (previewCells.reduce((a, c) => a + c.x, 0) / previewCells.length) * C + C / 2;
    const parts: string[] = [];
    if (gain.core) parts.push(`Core +${gain.core}`);
    if (gain.enclose) parts.push(`Enclose +${gain.enclose}`);
    const main = `+${gain.total}`;
    const sub = parts.join(' · ');
    const warn = gain.gift > 0 ? `${PLAYER_COLORS[opponentOf(currentPlayer)].name} +${gain.gift}` : '';
    const label = [main, sub, warn].filter(Boolean).join('  ');
    const width = 18 + main.length * 13 + (sub ? 8 + sub.length * 7.2 : 0) + (warn ? 8 + warn.length * 7.2 : 0);
    const below = minY < 2;
    const y = below ? (Math.max(...previewCells.map(c => c.y)) + 1) * C + 6 : minY * C - 34;
    const x = Math.max(4, Math.min(SIZE - width - 4, cx - width / 2));
    gainPill = (
      <g pointerEvents="none" className="fade-in" aria-label={`Worth ${label}`}>
        <rect x={x} y={y} width={width} height={28} rx={14} fill="#020617" fillOpacity={0.88}
          stroke={gain.core ? '#fbbf24' : colors.light} strokeOpacity={0.7} strokeWidth={1.5} />
        <text x={x + 10} y={y + 20} fontFamily="Orbitron, sans-serif" fontWeight={700} fontSize={17} fill={colors.light}>
          {main}
          {sub && <tspan dx={8} fontSize={11} fontFamily="Inter, sans-serif" fontWeight={600} fill="#fcd34d">{sub}</tspan>}
          {warn && <tspan dx={8} fontSize={11} fontFamily="Inter, sans-serif" fontWeight={600} fill="#f87171">{warn}</tspan>}
        </text>
      </g>
    );
  }

  return (
    <div ref={frameRef} className="board-frame relative p-2 rounded-3xl"
      style={{
        background: `linear-gradient(145deg, ${theme.frame[0]}, ${theme.frame[1]})`,
        boxShadow: `0 30px 80px ${theme.glow}, inset 0 1px 0 rgba(255,255,255,0.06)`,
      }}>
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
        onPointerLeave={e => e.pointerType === 'mouse' && onHover(null)}
        onContextMenu={e => {
          e.preventDefault();
          if (interactive && selectedPiece) onRotate();
        }}
      >
        <BoardDefs />

        {/* Home rows */}
        <rect x={0} y={(n - 1) * C} width={SIZE} height={C} fill="url(#home-1)" rx={8} />
        <rect x={0} y={0} width={SIZE} height={C} fill="url(#home-2)" rx={8} />

        {/* Empty squares */}
        {board.map((row, y) =>
          row.map((_, x) => (
            <rect key={`c-${x}-${y}`} x={x * C + G} y={y * C + G} width={C - 2 * G} height={C - 2 * G} rx={R}
              fill={isInCore(x, y, n) ? 'rgba(251,191,36,0.07)' : theme.cell}
              stroke={theme.cellStroke} />
          ))
        )}

        {/* The Core */}
        <g pointerEvents="none">
          <rect x={cs - 2} y={cs - 2} width={csSize + 4} height={csSize + 4} rx={12} fill="none"
            stroke="#fbbf24" strokeWidth={6} opacity={0.35} filter="url(#soft-glow)" className="core-pulse" />
          <rect x={cs} y={cs} width={csSize} height={csSize} rx={10} fill="url(#core-fill)"
            stroke="#fbbf24" strokeOpacity={0.55} strokeWidth={1.5} strokeDasharray="6 4" />
          <text x={cs + csSize / 2} y={cs + csSize / 2 + 5} textAnchor="middle" fontFamily="Orbitron, sans-serif"
            fontWeight={700} fontSize={15} letterSpacing={5} fill="#fbbf24" opacity={0.22}>CORE</text>
        </g>

        {rocks.map(r => <Rock key={`r-${r.x}-${r.y}`} x={r.x} y={r.y} />)}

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

        {/* Last open side of a piece: whoever fills it scores the enclosure */}
        {threats && (
          <g pointerEvents="none">
            {threats.map(({ gap, owner }) => {
              const scorer = PLAYER_COLORS[opponentOf(owner)];
              return (
                <g key={`t-${gap.x}-${gap.y}-${owner}`} className="threat-pulse">
                  <rect x={gap.x * C + 4} y={gap.y * C + 4} width={C - 8} height={C - 8} rx={R}
                    fill="none" stroke={scorer.primary} strokeWidth={2} strokeDasharray="4 3" />
                  <text x={gap.x * C + C / 2} y={gap.y * C + C / 2 + 4} textAnchor="middle" fontFamily="Orbitron, sans-serif"
                    fontWeight={700} fontSize={11} fill={scorer.light}>+2</text>
                </g>
              );
            })}
          </g>
        )}

        {/* Move hints: squares where a new piece could connect */}
        {anchors && (
          <g pointerEvents="none" className="fade-in">
            {anchors.map(({ x, y }) => (
              <rect key={`a-${x}-${y}`} x={x * C + C / 2 - 4} y={y * C + C / 2 - 4} width={8} height={8}
                transform={`rotate(45 ${x * C + C / 2} ${y * C + C / 2})`}
                fill={colors.primary} opacity={0.55} className="anchor-blink" />
            ))}
          </g>
        )}

        {/* Placement preview */}
        {previewCells.length > 0 && (
          <g pointerEvents={staged ? 'auto' : 'none'} style={{ cursor: staged ? 'grab' : undefined }}>
            {previewCells.map(({ x, y, bridge }, i) => {
              const inside = x >= 0 && x < n && y >= 0 && y < n;
              if (!inside) return null;
              return (
                <rect key={`p-${i}`} x={x * C + G} y={y * C + G} width={C - 2 * G} height={C - 2 * G} rx={R}
                  fill={isValid ? colors.primary : '#64748b'}
                  fillOpacity={isValid ? (bridge ? 0.35 : staged ? 0.85 : 0.6) : 0.35}
                  stroke={!isValid ? '#f87171' : staged ? 'white' : colors.light}
                  strokeWidth={staged ? 2.5 : 2}
                  strokeDasharray={bridge ? '5 3' : undefined}
                  className={isValid && !staged ? 'preview-valid' : ''} />
              );
            })}
          </g>
        )}

        {/* What's wrong with the preview */}
        {invalid && previewCells.length > 0 && (
          <g pointerEvents="none">
            {(invalid.kind === 'occupied' || invalid.kind === 'bridgeOwn') && invalid.cells.map(({ x, y }) => (
              <g key={`x-${x}-${y}`} stroke="#f87171" strokeWidth={3} strokeLinecap="round">
                <line x1={x * C + 12} y1={y * C + 12} x2={x * C + C - 12} y2={y * C + C - 12} />
                <line x1={x * C + C - 12} y1={y * C + 12} x2={x * C + 12} y2={y * C + C - 12} />
              </g>
            ))}
            {invalid.kind === 'ownEdge' && invalid.edges.map(([a, b], i) => (
              <g key={`e-${i}`} className="edge-blink">
                <line {...edgeLine(a, b)} stroke="#020617" strokeWidth={10} strokeLinecap="round" />
                <line {...edgeLine(a, b)} stroke="#fb7185" strokeWidth={6} strokeLinecap="round" />
              </g>
            ))}
          </g>
        )}

        {gainPill}

        {/* Score effects */}
        {effects.map(effect => {
          const cx = effect.cells.reduce((acc, p) => acc + p.x, 0) / effect.cells.length;
          const cy = effect.cells.reduce((acc, p) => acc + p.y, 0) / effect.cells.length;
          const top = Math.min(...effect.cells.map(p => p.y));
          const px = cx * C + C / 2, py = cy * C + C / 2;
          return (
            <g key={effect.key} pointerEvents="none">
              {effect.kind !== 'gain' && effect.cells.map(({ x, y }) => (
                <rect key={`${x}-${y}`} className={effect.kind === 'enclose' ? 'enclose-flash' : 'core-flash'}
                  x={x * C + 1} y={y * C + 1} width={C - 2} height={C - 2} rx={R + 1}
                  fill={effect.kind === 'enclose' ? 'white' : '#fbbf24'} fillOpacity={0.25}
                  stroke={effect.color} strokeWidth={3} />
              ))}
              {effect.kind === 'enclose' && (
                <>
                  <circle className="shockwave" cx={px} cy={py} r={effect.big ? 70 : 50} fill="none" stroke={effect.color} strokeWidth={4} />
                  {PARTICLES.map((pt, i) => (
                    <rect key={i} className="particle" x={px - pt.size / 2} y={py - pt.size / 2} width={pt.size} height={pt.size} rx={1}
                      fill={i % 3 === 0 ? 'white' : effect.color}
                      style={{ ['--dx' as string]: `${pt.dx * (effect.big ? 1.4 : 1)}px`, ['--dy' as string]: `${pt.dy * (effect.big ? 1.4 : 1)}px` }} />
                  ))}
                </>
              )}
              {effect.text && (
                <text className="float-up" x={px} y={Math.max(top * C - 4, 22)} textAnchor="middle"
                  fontFamily="Orbitron, sans-serif" fontWeight={700} fontSize={effect.kind === 'enclose' ? (effect.big ? 28 : 22) : 18}
                  fill={effect.color} stroke="#020617" strokeWidth={4} paintOrder="stroke">
                  {effect.text}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export default Board;
