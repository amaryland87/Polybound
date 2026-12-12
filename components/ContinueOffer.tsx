import React from 'react';
import { BOOSTERS, BoosterInventory } from '../utils/boosters';

export type ContinueKind = 'undo' | 'remove';

// Shown when a level is about to be lost: spend a booster to keep playing instead of taking the loss.
// Undo takes back your last two turns; Remove takes one of the rival's pieces off the board (they keep its points).
const ContinueOffer: React.FC<{
  rivalName: string;
  behindBy: number;     // points behind (0 or less when only the goal was missed)
  goalMissed: boolean;
  boosters: BoosterInventory;
  canUndo: boolean;     // you've made a move to take back
  canRemove: boolean;   // the rival has a piece that can come off
  used: ContinueKind[]; // each kind once per try
  costsLife: boolean;   // giving up here costs a life
  onPick: (kind: ContinueKind) => void;
  onDecline: () => void;
}> = ({ rivalName, behindBy, goalMissed, boosters, canUndo, canRemove, used, costsLife, onPick, onDecline }) => {
  const undoMeta = BOOSTERS.find(b => b.id === 'undo')!;
  const smashMeta = BOOSTERS.find(b => b.id === 'hammer')!;
  const options: { kind: ContinueKind; title: string; detail: string; image: string; count: number; ok: boolean; why: string }[] = [
    {
      kind: 'undo', title: 'Undo your last 2 turns',
      detail: 'Take back your last two moves and try a different line.',
      image: undoMeta.image, count: boosters.undo,
      ok: canUndo && !used.includes('undo'), why: used.includes('undo') ? 'Used this try' : 'No moves to undo',
    },
    {
      kind: 'remove', title: `Remove a ${rivalName} piece`,
      detail: `${rivalName} keeps its points, but the space opens up for your pieces.`,
      image: smashMeta.image, count: boosters.hammer,
      ok: canRemove && !used.includes('remove'), why: used.includes('remove') ? 'Used this try' : 'No piece can come off',
    },
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 bg-[#1c1552]/75 backdrop-blur-sm fade-in">
      <div className="panel w-full max-w-sm rounded-[26px] p-4 text-center pop-in" role="dialog" aria-modal="true" aria-labelledby="continue-title">
        <h2 id="continue-title" className="font-display text-4xl leading-none text-white txt-pop mb-1">So close!</h2>
        <p className="inline-block px-3 py-0.5 mb-3 rounded-full bg-[#1b1250]/45 text-[12px] font-extrabold text-white/90">
          {goalMissed && behindBy <= 0 ? 'You won, but the goal isn’t met yet' : `${rivalName} is ahead by ${behindBy}`}
        </p>
        <p className="text-[13px] font-bold text-slate-200 mb-3">Keep playing with a booster:</p>
        <div className="space-y-2.5 mb-3">
          {options.map(o => (
            <button key={o.kind} onClick={() => onPick(o.kind)} disabled={!o.ok}
              className="btn3d btn-white w-full p-3 rounded-2xl text-left flex items-center gap-3 disabled:opacity-50">
              <img src={o.image} alt="" aria-hidden draggable={false} className="w-11 h-11 shrink-0 rounded-xl" />
              <span className="flex-1 min-w-0">
                <span className="block font-display text-[16.5px] text-[#3b2fae] leading-tight">{o.title}</span>
                <span className="block text-[11.5px] font-extrabold text-[#5b4fd6]/90 leading-snug" style={{ textShadow: 'none' }}>
                  {o.ok ? o.detail : o.why}
                </span>
              </span>
              <span className={`shrink-0 px-2.5 py-1 rounded-full font-display text-[13px] text-white ${o.count > 0 ? 'bg-gradient-to-b from-[#8ff05a] to-[#2fbf3a] shadow-[0_3px_0_#1a7f26]' : 'bg-gradient-to-b from-[#ffb03a] to-[#ff7416] shadow-[0_3px_0_#b5430a]'}`}>
                {o.count > 0 ? `Use 1 · ${o.count}` : 'Get more'}
              </span>
            </button>
          ))}
        </div>
        <button onClick={onDecline} className="btn3d btn-indigo w-full py-2.5 rounded-2xl font-display text-lg">
          {costsLife ? 'No thanks (lose a ♥)' : 'No thanks'}
        </button>
      </div>
    </div>
  );
};

export default ContinueOffer;
