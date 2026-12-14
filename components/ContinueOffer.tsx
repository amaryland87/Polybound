import React from 'react';
import { BOOSTERS, BoosterInventory } from '../utils/boosters';
import { CONTINUE_SECONDS } from '../utils/coins';
import { Closeness } from '../utils/continues';
import { CoinBadge } from './BoosterShop';
import { CoinIcon, InlineHeart, TimerIcon } from './UiIcons';

export type ContinueKind = 'undo' | 'remove' | 'time';

// Shown when a level is about to be lost: keep playing instead of taking the loss.
// Undo takes back your last two turns; Remove takes one of the rival's pieces off the board (they keep its points);
// Time adds seconds to a clock that ran out. Each is paid with its booster if you hold one, or with coins,
// and each continue in a try costs more coins than the last.
const ContinueOffer: React.FC<{
  rivalName: string;
  behindBy: number;     // points behind (0 or less when only the goal was missed or the clock ran out)
  reachable: number;    // the most points still in reach
  closeness: Closeness;
  outOfTime: boolean;
  boosters: BoosterInventory;
  coins: number;
  price: number | null; // coins for this continue
  options: { undo: boolean; remove: boolean; time: boolean };
  taken: number;        // continues already taken this try
  max: number;
  costsLife: boolean;   // giving up here costs a life
  onPick: (kind: ContinueKind) => void;
  onDecline: () => void;
}> = ({ rivalName, behindBy, reachable, closeness, outOfTime, boosters, coins, price, options, taken, max, costsLife, onPick, onDecline }) => {
  const undoMeta = BOOSTERS.find(b => b.id === 'undo')!;
  const smashMeta = BOOSTERS.find(b => b.id === 'hammer')!;
  const rows: { kind: ContinueKind; title: string; detail: string; image?: string; held: number }[] = outOfTime
    ? [{ kind: 'time', title: `+${CONTINUE_SECONDS} seconds`, detail: 'Add time to your clock and finish the game.', held: 0 }]
    : [
      { kind: 'undo', title: 'Undo your last 2 turns', detail: 'Take back your last two moves and try a different line.', image: undoMeta.image, held: boosters.undo },
      { kind: 'remove', title: `Remove a ${rivalName} piece`, detail: `${rivalName} keeps its points, but the space opens up for your pieces.`, image: smashMeta.image, held: boosters.hammer },
    ];
  const visible = rows.filter(r => options[r.kind]);

  const title = outOfTime ? 'Out of time!' : closeness === 'goal' ? 'Almost there!' : closeness === 'close' ? 'So close!' : 'Not over yet';
  const line = closeness === 'goal'
    ? `You beat ${rivalName}, but the goal isn’t met yet`
    : behindBy > 0
      ? `${rivalName} is ahead by ${behindBy}${closeness === 'behind' ? ` · up to ${reachable} points still in reach` : ''}`
      : outOfTime ? 'Your clock ran out' : `${rivalName} wins on the goal`;
  const decline = closeness === 'goal'
    ? 'Stop here (retry for free)'
    : costsLife ? <span className="inline-flex items-center justify-center gap-1.5">No thanks (lose a <InlineHeart className="w-4 h-4" />)</span> : 'No thanks';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 bg-[#1c1552]/75 backdrop-blur-sm fade-in">
      <div className="panel w-full max-w-sm rounded-[26px] p-4 text-center pop-in" role="dialog" aria-modal="true" aria-labelledby="continue-title">
        <h2 id="continue-title" className="font-display text-4xl leading-none text-white txt-pop mb-1">{title}</h2>
        <p className="inline-block px-3 py-0.5 mb-3 rounded-full bg-[#1b1250]/45 text-[12px] font-extrabold text-white/90">{line}</p>
        <div className="flex items-center justify-center gap-2 mb-3">
          <span className="text-[13px] font-bold text-slate-200">Keep playing:</span>
          <CoinBadge coins={coins} />
        </div>
        <div className="space-y-2.5 mb-3">
          {visible.map(o => {
            const useBooster = o.held > 0;
            const affordable = useBooster || (price !== null && coins >= price);
            return (
              <button key={o.kind} onClick={() => onPick(o.kind)}
                className="btn3d btn-white w-full p-3 rounded-2xl text-left flex items-center gap-3">
                {o.image
                  ? <img src={o.image} alt="" aria-hidden draggable={false} className="w-11 h-11 shrink-0 rounded-xl" />
                  : <span aria-hidden className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center bg-gradient-to-b from-[#8fd8ff] to-[#2f9ff0] shadow-[0_3px_0_#1a5ea3]"><TimerIcon className="w-8 h-8" /></span>}
                <span className="flex-1 min-w-0">
                  <span className="block font-display text-[16.5px] text-[#3b2fae] leading-tight">{o.title}</span>
                  <span className="block text-[11.5px] font-extrabold text-[#5b4fd6]/90 leading-snug" style={{ textShadow: 'none' }}>{o.detail}</span>
                </span>
                <span className={`shrink-0 px-2.5 py-1 rounded-full font-display text-[13px] ${useBooster
                  ? 'text-white bg-gradient-to-b from-[#8ff05a] to-[#2fbf3a] shadow-[0_3px_0_#1a7f26]'
                  : affordable
                    ? 'text-[#6e3b00] bg-gradient-to-b from-[#fff071] to-[#ffbe0b] shadow-[0_3px_0_#a86a00]'
                    : 'text-white bg-gradient-to-b from-[#ffb03a] to-[#ff7416] shadow-[0_3px_0_#b5430a]'}`}>
                  {useBooster ? `Use 1 · ${o.held}` : affordable ? <span className="inline-flex items-center gap-1"><CoinIcon className="w-4 h-4" />{price}</span> : 'Get coins'}
                </span>
              </button>
            );
          })}
        </div>
        {max - taken > 1 && taken > 0 && (
          <p className="text-[11px] font-bold text-slate-300 mb-2">Continue {taken + 1} of {max} this try</p>
        )}
        <button onClick={onDecline} className="btn3d btn-indigo w-full py-2.5 rounded-2xl font-display text-lg">
          {decline}
        </button>
      </div>
    </div>
  );
};

export default ContinueOffer;
