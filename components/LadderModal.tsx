import React from 'react';
import { LADDER } from '../utils/ladder';
import Modal from './Modal';

// The ladder of named rivals. Beaten rivals can be replayed; the next one is open; the rest are locked.
const LadderModal: React.FC<{ beaten: number; onPlay: (rung: number) => void; onClose: () => void }> = ({ beaten, onPlay, onClose }) => (
  <Modal title="The Ladder" onClose={onClose}>
    <p className="text-xs text-slate-400 mb-4">Beat each rival to unlock the next. Every one plays differently.</p>
    <ol className="space-y-2">
      {LADDER.map((r, i) => {
        const done = i < beaten;
        const next = i === beaten;
        const locked = i > beaten;
        return (
          <li key={r.name}>
            <button disabled={locked} onClick={() => onPlay(i)}
              className={`w-full flex items-center gap-3 p-3 rounded-2xl border text-left transition-all ${
                next ? 'border-white/40 bg-white/10 hover:bg-white/15 ladder-next' : done ? 'border-white/10 bg-white/[0.04] hover:bg-white/10' : 'border-white/5 bg-white/[0.02] opacity-50'
              }`}
              style={{ ['--rival' as string]: r.color }}>
              <span className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center font-orbitron font-bold text-sm"
                style={{ background: locked ? 'rgba(148,163,184,0.15)' : `${r.color}33`, color: locked ? '#64748b' : r.color, border: `1px solid ${locked ? 'transparent' : r.color}` }}>
                {locked ? (
                  <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden><path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" /></svg>
                ) : done ? '✓' : i + 1}
              </span>
              <span className="flex-1 min-w-0">
                <span className="flex items-baseline gap-2">
                  <span className="font-orbitron text-sm text-white">{r.name}</span>
                  <span className="text-[10px] uppercase tracking-widest" style={{ color: locked ? '#64748b' : r.color }}>{r.title}</span>
                </span>
                <span className="block text-[11px] text-slate-400 mt-0.5">{locked ? `Beat ${LADDER[i - 1].name} to unlock` : r.taunt}</span>
              </span>
              {next && <span className="text-[10px] font-orbitron text-white shrink-0">PLAY ▸</span>}
              {done && <span className="text-[10px] font-orbitron text-slate-500 shrink-0">REPLAY</span>}
            </button>
          </li>
        );
      })}
    </ol>
    {beaten >= LADDER.length && (
      <p className="mt-4 text-center text-xs text-amber-300 font-orbitron">LADDER COMPLETE. YOU ARE THE CHAMPION.</p>
    )}
  </Modal>
);

export default LadderModal;
