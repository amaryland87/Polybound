import React from 'react';
import { PUZZLES } from '../utils/puzzles';
import Modal from './Modal';

// The puzzle list. Every puzzle is open; solved ones get a tick.
const PuzzlesModal: React.FC<{ solved: string[]; onPlay: (index: number) => void; onClose?: () => void; page?: boolean }> = ({ solved, onPlay, onClose, page }) => (
  <Modal title="Puzzles" onClose={onClose} page={page}>
    <p className="text-[13px] text-slate-200 mb-4 text-center">Reach the goal within the moves allowed. Cobalt doesn't reply.</p>
    <ol className="space-y-3">
      {PUZZLES.map((p, i) => {
        const done = solved.includes(p.id);
        return (
          <li key={p.id}>
            <button onClick={() => onPlay(i)}
              className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left btn3d ${done ? 'btn-indigo' : 'btn-white'}`}>
              <span className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center font-display text-lg text-white ${done ? 'bg-[#2fbf3a]' : 'bg-[#5b4fd6]'}`}
                style={{ boxShadow: 'inset 0 -3px 0 rgba(0,0,0,0.2), inset 0 2px 0 rgba(255,255,255,0.45)' }}>
                {done ? '✓' : i + 1}
              </span>
              <span className="flex-1 min-w-0">
                <span className={`block font-display text-lg leading-tight ${done ? 'text-white' : 'text-[#3b2fae]'}`}>{p.title}</span>
                <span className={`block text-[12px] font-bold mt-0.5 ${done ? 'text-slate-200' : 'text-[#5248a6]'}`} style={{ textShadow: 'none' }}>{p.goal}</span>
              </span>
              <span className={`shrink-0 px-2 rounded-full font-display text-[13px] leading-[20px] ${done ? 'text-white/80' : 'text-white bg-[#5b4fd6]'}`}>
                {p.moves} {p.moves === 1 ? 'move' : 'moves'}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  </Modal>
);

export default PuzzlesModal;
