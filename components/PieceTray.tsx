import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Piece, Player } from '../types';
import { PLAYER_COLORS } from '../constants';
import { SkinBlock, SkinDefs } from './Board';
import type { SkinId } from '../utils/cosmetics';

interface PieceTrayProps {
  player: Player;
  pieces: Piece[];
  playable: Set<string> | null; // ids of pieces that fit somewhere; null while unknown
  selectedPieceId: string | null;
  onSelectPiece: (piece: Piece) => void;
  onPiecePointerDown: (piece: Piece, e: React.PointerEvent) => void; // starts a drag onto the board
  disabled: boolean;
  label: string;
  statusText?: string;
  skin?: SkinId;
  grid?: boolean; // all pieces at once, in as many rows as gives the biggest tiles, no scrolling
  gridBudget?: number; // height in px the grid may take
  headerActions?: React.ReactNode; // MOCKUP: small buttons in the header line
}

export const PieceGlyph = React.memo<{ piece: Piece; player: Player; size?: number; highlight?: boolean; skin?: SkinId }>(({
  piece, player, size = 44, skin = 'classic',
}) => {
  const rawId = useId();
  const prefix = `g${rawId.replace(/[^a-zA-Z0-9]/g, '')}-`;
  const colors = PLAYER_COLORS[player];
  const w = Math.max(...piece.shape.map(p => p.x)) + 1;
  const h = Math.max(...piece.shape.map(p => p.y)) + 1;
  const span = Math.max(w, h, 3);
  const unit = 10;
  const offX = ((span - w) * unit) / 2;
  const offY = ((span - h) * unit) / 2;
  return (
    <svg viewBox={`-0.5 -0.5 ${span * unit + 1} ${span * unit + 1}`} width={size} height={size} aria-hidden className="overflow-visible">
      <defs><SkinDefs prefix={prefix} unit={unit} /></defs>
      {piece.shape.map((c, i) => (
        c.bridge ? (
          <rect key={i} x={offX + c.x * unit + 0.8} y={offY + c.y * unit + 0.8} width={unit - 1.6} height={unit - 1.6} rx={2.2}
            fill={colors.light} fillOpacity={0.35} stroke={colors.dark} strokeWidth={1.1} strokeDasharray="2 1.3" />
        ) : (
          <SkinBlock key={i} x={offX + c.x * unit + 0.3} y={offY + c.y * unit + 0.3} s={unit - 0.6} player={player} skin={skin} prefix={prefix} />
        )
      ))}
    </svg>
  );
});

// Side button beside (never over) the scrolling row, so it's obvious the tray scrolls sideways
const ScrollArrow: React.FC<{ dir: 1 | -1; enabled: boolean; onClick: () => void }> = ({ dir, enabled, onClick }) => {
  const right = dir === 1;
  return (
    <button
      type="button"
      aria-label={right ? 'Scroll pieces right' : 'Scroll pieces left'}
      aria-disabled={!enabled}
      tabIndex={enabled ? 0 : -1}
      onClick={() => enabled && onClick()}
      className={`shrink-0 self-center w-[26px] h-[46px] shorter:h-[40px] rounded-[13px] flex items-center justify-center text-white
        bg-gradient-to-b from-[#7d70ff] to-[#4a3fd0] ring-1 ring-white/70
        shadow-[0_3px_0_#2a1f8f,inset_0_1px_0_rgba(255,255,255,0.45)]
        transition-[opacity,transform,box-shadow] duration-150
        ${enabled ? 'active:translate-y-[2px] active:shadow-[0_1px_0_#2a1f8f,inset_0_1px_0_rgba(255,255,255,0.45)]' : 'opacity-30 saturate-50 cursor-default'}`}
    >
      <svg viewBox="0 0 12 16" width="11" height="15" aria-hidden className="drop-shadow-[0_1px_0_rgba(42,31,143,0.6)]">
        <path d={right ? 'M4 3l5 5-5 5' : 'M8 3L3 8l5 5'} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
};

const PieceTray: React.FC<PieceTrayProps> = ({ player, pieces, playable, selectedPieceId, onSelectPiece, onPiecePointerDown, disabled, label, statusText, skin, grid, gridBudget = 0, headerActions }) => {
  const colors = PLAYER_COLORS[player];
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const [gridW, setGridW] = useState(0);

  // Pick the row count giving the biggest square tiles that fit the width and the height budget (never fewer than two rows' worth)
  const GX = 4, GY = 8, PADX = 8, PADY = 14;
  const layout = (() => {
    const n = Math.max(1, pieces.length);
    const fit = (rows: number) => {
      const cols = Math.ceil(n / rows);
      const byW = (gridW - PADX - GX * (cols - 1)) / cols;
      const byH = (gridBudget - PADY - GY * (rows - 1)) / rows;
      return { rows, cols, tile: Math.floor(Math.min(byW, byH, 58)) };
    };
    const twoRow = fit(2);
    let best = { ...twoRow, tile: Math.floor(Math.min(58, (gridW - PADX - GX * (twoRow.cols - 1)) / twoRow.cols)) };
    for (const rows of [3, 4]) { const f = fit(rows); if (f.tile > best.tile) best = f; }
    return { ...best, tile: Math.max(26, best.tile) };
  })();

  const updateScrollCue = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    // Once the row overflows, the arrow columns stay put (dimmed at an end) so the row never jumps around
    setGridW(el.clientWidth);
    if (grid) { setOverflows(false); return; }
    setOverflows(el.scrollWidth - el.clientWidth > 4);
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 8);
  }, []);

  const scrollByPage = useCallback((dir: 1 | -1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(120, el.clientWidth * 0.7), behavior: 'smooth' });
  }, []);

  useEffect(() => {
    updateScrollCue();
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateScrollCue);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pieces.length, updateScrollCue]);

  return (
    <div className={`tray w-full flex flex-col gap-0 px-2 pt-1.5 pb-1 rounded-[18px] transition-all duration-300 ${disabled ? 'opacity-60 pointer-events-none saturate-[.4]' : ''}`}
      style={{ ['--accent' as string]: colors.glow }}>
      <div className="flex justify-between items-center gap-2 px-1">
        <span className="font-display text-[13px] leading-tight flex items-center gap-1.5 text-[#3b2fae] min-w-0" aria-live="polite">
          <span className="w-2.5 h-2.5 shrink-0 rounded-[3px]" style={{ background: colors.primary, boxShadow: `inset 0 -1.5px 0 ${colors.dark}, inset 0 1px 0 ${colors.light}` }} />
          <span className="truncate leading-tight">{statusText || label}</span>
        </span>
        {headerActions ?? (
        <span className="text-[11px] font-extrabold text-[#7369c6] shrink-0">
          <span className="text-[#3b2fae]">{pieces.length}</span> left
        </span>)}
      </div>

      <div className={`flex items-center ${overflows ? 'gap-2' : ''}`}>
        {overflows && <ScrollArrow dir={-1} enabled={canScrollLeft} onClick={() => scrollByPage(-1)} />}
        <div
          ref={scrollRef}
          data-tray-scroll
          onScroll={updateScrollCue}
          // Soft fade on any edge with more pieces past it, so cut-off pieces don't butt into the arrows
          style={grid ? { gridTemplateColumns: `repeat(${layout.cols}, ${layout.tile}px)` } : overflows ? (() => {
            const m = `linear-gradient(90deg, ${canScrollLeft ? 'transparent 0, #000 16px' : '#000 0'}, ${canScrollRight ? '#000 calc(100% - 16px), transparent 100%' : '#000 100%'})`;
            return { WebkitMaskImage: m, maskImage: m };
          })() : undefined}
          className={grid ? 'flex-1 min-w-0 grid justify-center gap-x-1 gap-y-2 pt-2 pb-1.5 px-1' : "flex-1 min-w-0 flex overflow-x-auto gap-2 py-2.5 px-2.5 custom-scrollbar snap-x scroll-px-2.5"}
        >
          {pieces.map((piece) => {
            const isSelected = selectedPieceId === piece.id;
            const fits = playable ? playable.has(piece.id) : true;
            const isBridge = piece.shape.some(c => c.bridge);
            return (
              <button
                key={piece.id}
                aria-label={`${piece.size}-square ${isBridge ? 'bridge ' : ''}piece${fits ? '' : ', no legal placement'}`}
                aria-pressed={isSelected}
                onClick={() => onSelectPiece(piece)}
                onPointerDown={e => onPiecePointerDown(piece, e)}
                // Touch drags are handled in script: sideways swipes scroll the tray, anything else pulls the piece out
                style={grid ? { touchAction: 'none', width: layout.tile, height: layout.tile } : { touchAction: 'none' }}
                title={fits ? `${isBridge ? 'Bridge piece: dashed squares can hop over enemy squares' : `${piece.size}-square piece`}. Drag onto the board, tap again to rotate` : 'No legal placement right now'}
                className={`piece-btn slot select-none flex-shrink-0 ${grid ? (layout.tile >= 40 ? 'rounded-2xl' : 'rounded-xl') : 'w-[52px] h-[52px] shorter:w-11 shorter:h-11 rounded-2xl'} relative flex items-center justify-center snap-start
                  ${isSelected ? 'selected z-10' : ''}
                  ${fits ? '' : 'opacity-35 grayscale'}`}
              >
                <PieceGlyph piece={piece} player={player} highlight={isSelected} size={grid ? Math.floor(layout.tile * 0.8) : 42} skin={skin} />
                <span className={`absolute ${grid && layout.tile < 42 ? "-bottom-1 -right-0.5 min-w-[14px] h-[14px] text-[8.5px] leading-[14px] px-0.5" : "-bottom-1 -right-1 min-w-[17px] h-[17px] text-[10px] leading-[17px] px-1"} rounded-full font-display text-white bg-[#4a3fd0] shadow-[0_2px_0_#2a1f8f,inset_0_1px_0_rgba(255,255,255,0.35)]`}>{piece.size}</span>
                {isBridge && (
                  <span className={`absolute ${grid ? "-top-1 text-[7.5px] px-1 leading-[10px]" : "-top-1.5 text-[8.5px] px-1.5 leading-[12px]"} left-1/2 -translate-x-1/2 font-display tracking-wide rounded-full text-white bg-gradient-to-b from-[#a77bff] to-[#6938eb] ring-1 ring-white/80 shadow-[0_1.5px_0_#3f18a8]`}>BRIDGE</span>
                )}
              </button>
            );
          })}
          {pieces.length === 0 && (
            <div className="w-full flex items-center justify-center py-3 font-display text-sm text-[#7369c6]">
              All pieces placed!
            </div>
          )}
        </div>
        {overflows && <ScrollArrow dir={1} enabled={canScrollRight} onClick={() => scrollByPage(1)} />}
      </div>
    </div>
  );
};

export default React.memo(PieceTray);
