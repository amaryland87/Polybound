import React from 'react';
import { LADDER } from '../utils/ladder';
import Modal from './Modal';

// The ladder of named rivals. Beaten rivals can be replayed; the next one is open; the rest are locked.
const LadderModal: React.FC<{ beaten: number; onPlay: (rung: number) => void; onClose: () => void }> = ({ beaten, onPlay, onClose }) => (
  <Modal title="The Ladder" onClose={onClose}>
    <p className="text-[13px] text-slate-200 mb-4 text-center">Beat each rival to unlock the next. Every one plays differently.</p>
    <ol className="space-y-3">
      {LADDER.map((r, i) => {
        const done = i < beaten;
        const next = i === beaten;
        const locked = i > beaten;
        return (
          <li key={r.name}>
            <button disabled={locked} onClick={() => onPlay(i)}
              className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left ${
                next ? 'btn3d btn-white ladder-next' : done ? 'btn3d btn-indigo' : 'well opacity-60'
              }`}
              style={{ ['--rival' as string]: r.color }}>
              <span className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center font-display text-lg text-white"
                style={{
                  background: locked ? 'rgba(255,255,255,0.12)' : `linear-gradient(180deg, color-mix(in srgb, ${r.color} 60%, white), ${r.color})`,
                  boxShadow: locked ? 'none' : `inset 0 -3px 0 rgba(0,0,0,0.2), inset 0 2px 0 rgba(255,255,255,0.45)`,
                  textShadow: '0 2px 0 rgba(0,0,0,0.25)',
                }}>
                {locked ? (
                  <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden><path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" /></svg>
                ) : done ? '✓' : i + 1}
              </span>
              <span className="flex-1 min-w-0">
                <span className="flex items-baseline gap-2">
                  <span className={`font-display text-lg leading-tight ${next ? 'text-[#3b2fae]' : 'text-white'}`}>{r.name}</span>
                  <span className={`text-[11px] font-extrabold ${next ? 'text-[#7369c6]' : 'text-slate-300'}`} style={{ textShadow: 'none' }}>{r.title}</span>
                </span>
                <span className={`block text-[12px] font-bold mt-0.5 ${next ? 'text-[#5248a6]' : 'text-slate-200'}`} style={{ textShadow: 'none' }}>{locked ? `Beat ${LADDER[i - 1].name} to unlock` : r.taunt}</span>
              </span>
              {next && <span className="shrink-0 px-3 py-1 rounded-full font-display text-sm text-white bg-gradient-to-b from-[#8ff05a] to-[#2fbf3a] shadow-[0_3px_0_#1a7f26]" style={{ textShadow: '0 1px 0 rgba(0,0,0,0.25)' }}>PLAY</span>}
              {done && <span className="shrink-0 font-display text-sm text-white/70">REPLAY</span>}
            </button>
          </li>
        );
      })}
    </ol>
    {beaten >= LADDER.length && (
      <p className="mt-4 text-center text-lg text-[#ffd23f] font-display txt-pop">Ladder complete. You are the champion!</p>
    )}
  </Modal>
);

export default LadderModal;
