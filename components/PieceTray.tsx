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

// Tappable edge arrow over a soft fade, so it's obvious the single-row tray scrolls sideways
const ScrollArrow: React.FC<{ dir: 1 | -1; onClick: () => void }> = ({ dir, onClick }) => {
  const right = dir === 1;
  return (
    <div
      className={`pointer-events-none absolute top-0 bottom-0 ${right ? 'right-0 justify-end rounded-r-xl' : 'left-0 justify-start rounded-l-xl'} w-10 flex items-center z-20`}
      style={{ background: `linear-gradient(${right ? '90deg' : '270deg'}, rgba(226,230,255,0), rgba(226,230,255,0.95) 65%)` }}
    >
      <button
        type="button"
        aria-label={right ? 'Scroll pieces right' : 'Scroll pieces left'}
        onClick={onClick}
        className="pointer-events-auto w-7 h-7 mx-0.5 rounded-full flex items-center justify-center bg-white text-[#4a3fd0] ring-1 ring-[#4a3fd0]/25 shadow-[0_2px_0_rgba(42,31,143,0.35)] active:translate-y-px active:shadow-none"
      >
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden>
          <path d={right ? 'M4.5 2.5 8 6l-3.5 3.5' : 'M7.5 2.5 4 6l3.5 3.5'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
};

const PieceTray: React.FC<PieceTrayProps> = ({ player, pieces, playable, selectedPieceId, onSelectPiece, onPiecePointerDown, disabled, label, statusText, skin }) => {
  const colors = PLAYER_COLORS[player];
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollCue = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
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
        <span className="text-[11px] font-extrabold text-[#7369c6] shrink-0">
          <span className="text-[#3b2fae]">{pieces.length}</span> left
        </span>
      </div>

      <div className="relative">
        <div
          ref={scrollRef}
          data-tray-scroll
          onScroll={updateScrollCue}
          className="flex overflow-x-auto gap-2 py-2.5 px-2.5 custom-scrollbar snap-x scroll-px-8"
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
                style={{ touchAction: 'none' }}
                title={fits ? `${isBridge ? 'Bridge piece: dashed squares can hop over enemy squares' : `${piece.size}-square piece`}. Drag onto the board, tap again to rotate` : 'No legal placement right now'}
                className={`piece-btn slot select-none flex-shrink-0 w-[52px] h-[52px] shorter:w-11 shorter:h-11 relative flex items-center justify-center rounded-2xl snap-start
                  ${isSelected ? 'selected z-10' : ''}
                  ${fits ? '' : 'opacity-35 grayscale'}`}
              >
                <PieceGlyph piece={piece} player={player} highlight={isSelected} size={42} skin={skin} />
                <span className="absolute -bottom-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full font-display text-[10px] leading-[17px] text-white bg-[#4a3fd0] shadow-[0_2px_0_#2a1f8f,inset_0_1px_0_rgba(255,255,255,0.35)]">{piece.size}</span>
                {isBridge && (
                  <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 font-display text-[8.5px] tracking-wide px-1.5 leading-[12px] rounded-full text-white bg-gradient-to-b from-[#a77bff] to-[#6938eb] ring-1 ring-white/80 shadow-[0_1.5px_0_#3f18a8]">BRIDGE</span>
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
        {canScrollLeft && (
          <ScrollArrow dir={-1} onClick={() => scrollByPage(-1)} />
        )}
        {canScrollRight && (
          <ScrollArrow dir={1} onClick={() => scrollByPage(1)} />
        )}
      </div>
    </div>
  );
};

export default React.memo(PieceTray);
