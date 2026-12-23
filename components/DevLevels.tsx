import React, { useState } from 'react';
import Modal from './Modal';
import { getLevel, WORLDS } from '../utils/levels';

// Development builds only: a floating button on the menu that opens any level, cleared or not
const DevLevels: React.FC<{ stars: Record<number, number>; onPick: (index: number) => void }> = ({ stars, onPick }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}
        className="btn3d btn-yellow fixed left-3 z-50 px-4 py-2 rounded-xl font-display text-sm"
        style={{ top: 'calc(env(safe-area-inset-top, 0px) + 108px)' }}>
        DEV: LEVELS
      </button>
      {open && (
        <Modal title="Pick a level" onClose={() => setOpen(false)}>
          <p className="text-[13px] text-slate-200 mb-3">Dev build: every level is open and lives are unlimited. Bosses are in gold.</p>
          {WORLDS.map((world, w) => (
            <section key={world.name} className="mb-4">
              <h3 className="rule-h">{w + 1}. {world.name}</h3>
              <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: 10 }, (_, i) => {
                  const index = w * 10 + i;
                  const level = getLevel(index);
                  const name = index === 0 ? 'Tutorial' : level.rival.name;
                  return (
                    <button key={index} onClick={() => { setOpen(false); onPick(index); }}
                      aria-label={`Level ${level.number}, ${name}${level.boss ? ', boss' : ''}`}
                      className={`btn3d ${level.boss ? 'btn-yellow' : 'btn-blue'} rounded-xl py-1.5 min-w-0 flex flex-col items-center font-display`}>
                      <span className="text-lg leading-tight">{level.number}</span>
                      <span className="text-[11px] leading-tight">{stars[index] ? '★'.repeat(stars[index]) : name}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </Modal>
      )}
    </>
  );
};

export default DevLevels;
