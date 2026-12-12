import React from 'react';
import { PlacedPiece } from '../types';
import { BOARD_SIZE } from '../constants';
import { Board as BoardGrid } from '../utils/gameLogic';
import { THEMES, SKINS, isUnlocked, Cosmetic, Unlock, SkinId, Theme } from '../utils/cosmetics';
import { Progress } from '../utils/storage';
import { BoardDefs, PieceShape, C } from './Board';
import Modal from './Modal';

// A little scene with a Crimson and a Cobalt piece, drawn in the given skin and theme
const Preview: React.FC<{ skin: SkinId; theme: Theme }> = ({ skin, theme }) => {
  const board: BoardGrid = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
  const pieces: PlacedPiece[] = [
    { id: 'a', playerId: 1, origin: { x: 0, y: 1 }, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }], instanceId: 'a' },
    { id: 'b', playerId: 2, origin: { x: 2, y: 0 }, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }], instanceId: 'b' },
  ];
  for (const p of pieces) for (const c of p.shape) board[c.y + p.origin.y][c.x + p.origin.x] = p.playerId;
  return (
    <svg viewBox={`-6 -6 ${4 * C + 12} ${3 * C + 12}`} className="w-full h-auto rounded-xl" aria-hidden
      style={{ background: `linear-gradient(180deg, ${theme.frame[0]}, ${theme.frame[1]})`, boxShadow: `0 3px 0 ${theme.lip}` }}>
      <rect x={-1} y={-1} width={4 * C + 2} height={3 * C + 2} rx={10} fill={theme.well} />
      <BoardDefs />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={(i % 4) * C + 2.5} y={Math.floor(i / 4) * C + 2.5} width={C - 5} height={C - 5} rx={6} fill={theme.cell} stroke={theme.cellStroke} />
      ))}
      {pieces.map(p => <PieceShape key={p.id} piece={p} board={board} isLast={false} isSurrounded={false} skin={skin} />)}
    </svg>
  );
};

const Requirement: React.FC<{ unlock: Unlock; progress: Progress }> = ({ unlock, progress }) => {
  const value = Math.min(unlock.value(progress), unlock.goal);
  return (
    <span className="block">
      <span className="block text-[11px] font-bold text-white/90 leading-tight mt-1">{unlock.label}</span>
      {unlock.goal > 1 && (
        <span className="mt-1 flex items-center gap-1.5">
          <span className="flex-1 h-2 rounded-full bg-[#150e42] ring-1 ring-white/15 overflow-hidden">
            <span className="block h-full rounded-full bg-gradient-to-b from-[#fff071] to-[#ffbe0b]" style={{ width: `${(value / unlock.goal) * 100}%` }} />
          </span>
          <span className="text-[11px] font-display text-white">{value}/{unlock.goal}</span>
        </span>
      )}
    </span>
  );
};

function Grid<T extends { id: string; name: string }>({ items, equipped, progress, onEquip, render }: {
  items: Cosmetic<T>[];
  equipped: string;
  progress: Progress;
  onEquip: (id: string) => void;
  render: (item: T) => React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {items.map(c => {
        const open = isUnlocked(c, progress);
        const on = equipped === c.item.id;
        return (
          <button key={c.item.id} disabled={!open} onClick={() => onEquip(c.item.id)} aria-pressed={on}
            className={`p-2 rounded-2xl text-left transition-all ${on ? 'btn3d btn-yellow ring-2 ring-white' : open ? 'btn3d btn-indigo' : 'well border border-white/10'}`}>
            <span className={`block ${open ? '' : 'saturate-50 opacity-70'}`}>{render(c.item)}</span>
            <span className="flex items-center justify-between mt-1.5">
              <span className={`font-display text-[15px] ${open ? '' : 'text-white/90'}`}>{c.item.name}</span>
              {on && <span className="text-[10.5px] font-display px-2 py-0.5 leading-none rounded-full bg-[#5a2b00] text-[#fff6a8]" style={{ textShadow: 'none' }}>ON</span>}
              {!open && <svg className="w-4 h-4 text-white/75" viewBox="0 0 20 20" fill="currentColor" aria-label="Locked"><path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" /></svg>}
            </span>
            {!open && c.unlock && <Requirement unlock={c.unlock} progress={progress} />}
          </button>
        );
      })}
    </div>
  );
}

const Locker: React.FC<{
  progress: Progress;
  theme: string;
  skin: string;
  onEquip: (patch: { theme?: string; skin?: string }) => void;
  onClose?: () => void;
  page?: boolean;
}> = ({ progress, theme, skin, onEquip, onClose, page }) => {
  const currentTheme = (THEMES.find(t => t.item.id === theme) ?? THEMES[0]).item;
  const unlocked = [...THEMES, ...SKINS].filter(c => isUnlocked(c, progress)).length;
  return (
    <Modal title="Style" onClose={onClose} page={page} icon="locker" subtitle={`${unlocked} of ${THEMES.length + SKINS.length} looks unlocked`}>
      <p className="text-[13px] text-slate-200 mb-4">Unlock new looks by winning games, clearing levels on the map and keeping your daily streak.</p>
      <h3 className="rule-h mb-2">Pieces</h3>
      <Grid items={SKINS} equipped={skin} progress={progress} onEquip={id => onEquip({ skin: id })}
        render={s => <Preview skin={s.id} theme={currentTheme} />} />
      <h3 className="rule-h mt-5 mb-2">Boards</h3>
      <Grid items={THEMES} equipped={theme} progress={progress} onEquip={id => onEquip({ theme: id })}
        render={t => <Preview skin={(SKINS.find(s => s.item.id === skin)?.item.id ?? 'classic') as SkinId} theme={t} />} />
    </Modal>
  );
};

export default Locker;
