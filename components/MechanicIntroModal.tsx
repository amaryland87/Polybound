import React from 'react';
import Modal from './Modal';

export type BoosterIntroId = 'booster-undo' | 'booster-hammer' | 'booster-pocket' | 'booster-bridge' | 'booster-swap';
export type MechanicId = 'rock' | 'gem' | 'shape' | 'water' | 'ice' | BoosterIntroId;
export const isBoosterIntro = (id: MechanicId): id is BoosterIntroId => id.startsWith('booster-');

interface MechanicInfo {
  id: MechanicId;
  title: string;
  summary: string;
  tip: string;
  icon: React.ReactNode;
}

const boosterIcon = (src: string) => (
  <img src={src} alt="" aria-hidden draggable={false} className="w-11 h-11 shrink-0 rounded-xl" />
);

const MECHANICS: Record<MechanicId, MechanicInfo> = {
  'booster-undo': {
    id: 'booster-undo',
    title: 'Booster: Undo',
    summary: 'Takes back your last move, once per level.',
    tip: 'Here’s one on us! Tap the Undo button under the board, then tap again to confirm.',
    icon: boosterIcon('./boosters/undo.png'),
  },
  'booster-hammer': {
    id: 'booster-hammer',
    title: 'Booster: Shockwave',
    summary: 'Clears a 2×2 area of rocks and rival squares. Every rival square it clears moves its point to you.',
    tip: 'Here’s one on us! Tap Blast, tap a spot to aim (it shows the swing), then tap again to fire.',
    icon: boosterIcon('./boosters/hammer.png'),
  },
  'booster-pocket': {
    id: 'booster-pocket',
    title: 'Booster: Wild Square',
    summary: 'A single square you can put on ANY empty square: no corner touch, no side rules.',
    tip: 'Here’s one on us! Use it to plug the last gap around a rival piece for +2.',
    icon: boosterIcon('./boosters/pocket.png'),
  },
  'booster-bridge': {
    id: 'booster-bridge',
    title: 'Booster: Core Bridge',
    summary: 'A 3-long bridge whose middle hops over anything. Its star end scores double, anywhere on the board.',
    tip: 'Here’s one on us! Tap Bridge twice to add it to your hand.',
    icon: boosterIcon('./boosters/bridge.png'),
  },
  'booster-swap': {
    id: 'booster-swap',
    title: 'Booster: Swap',
    summary: "Trade one piece in your hand for the rival's best piece they haven't played yet.",
    tip: 'Here’s one on us! Tap Swap, then tap the piece you want to give away.',
    icon: boosterIcon('./boosters/swap.png'),
  },
  rock: {
    id: 'rock',
    title: 'Solid Rocks',
    summary: 'Stone walls block both normal pieces and Bridges.',
    tip: 'Route around them, trap rivals against them, or blast them with a Shockwave!',
    icon: (
      <svg viewBox="0 0 40 40" className="w-11 h-11 shrink-0" aria-hidden>
        <rect x="3" y="5" width="34" height="32" rx="9" fill="#3f3960" />
        <rect x="3" y="3" width="34" height="31" rx="9" fill="#7c759e" stroke="#b8b2d6" strokeWidth="1.5" />
        <rect x="9" y="7" width="12" height="4" rx="2" fill="white" opacity="0.5" />
        <path d="M12 22 L19 17 L22 24 L29 20" fill="none" stroke="#4a4470" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  gem: {
    id: 'gem',
    title: 'Bonus Gems (+2)',
    summary: 'Sparkling gem tiles sit outside the Core.',
    tip: 'Cover a gem first to claim +2 bonus points!',
    icon: (
      <svg viewBox="0 0 40 40" className="w-11 h-11 shrink-0" aria-hidden>
        <rect x="3" y="3" width="34" height="34" rx="8" fill="#ffd23f" opacity="0.22" />
        <polygon points="20,5 33,17 20,35 7,17" fill="#ff3b8d" stroke="#fff8c4" strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="20,5 33,17 20,18 7,17" fill="#ff99c8" opacity="0.85" />
        <text x="20" y="25" textAnchor="middle" fontFamily="'Lilita One', sans-serif" fontSize="13" fill="#ffffff" stroke="#7a0d3c" strokeWidth="2.5" paintOrder="stroke">+2</text>
      </svg>
    ),
  },
  shape: {
    id: 'shape',
    title: 'Shaped Boards',
    summary: 'Carved-out corners and narrow waists reshape the battlefield.',
    tip: 'Empty cutouts act as board edges — use them to box your rival in!',
    icon: (
      <svg viewBox="0 0 40 40" className="w-11 h-11 shrink-0" aria-hidden>
        <polygon points="12,4 28,4 36,12 36,28 28,36 12,36 4,28 4,12" fill="#4f46d4" stroke="#a5b4fc" strokeWidth="2.2" strokeLinejoin="round" />
        <rect x="13" y="13" width="14" height="14" rx="3" fill="#ffd23f" opacity="0.85" />
      </svg>
    ),
  },
  water: {
    id: 'water',
    title: 'Water Channels',
    summary: 'Normal squares cannot land on Water, but Bridges can hop right across!',
    tip: 'Save your Bridge pieces to leap over water and claim the far side.',
    icon: (
      <svg viewBox="0 0 40 40" className="w-11 h-11 shrink-0" aria-hidden>
        <rect x="3" y="3" width="34" height="34" rx="8" fill="#0369a1" />
        <rect x="4" y="4" width="32" height="31" rx="7" fill="#0ea5e9" />
        <rect x="5" y="5" width="30" height="14" rx="6" fill="#38bdf8" opacity="0.65" />
        <path d="M8 16 Q14 12 20 16 T32 16" fill="none" stroke="#e0f2fe" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M10 25 Q16 22 22 25 T30 25" fill="none" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  ice: {
    id: 'ice',
    title: 'Cracked Ice',
    summary: 'Frosted blocks start closed, then shatter when touched.',
    tip: 'Place any piece next to Cracked Ice to break it open into a playable square!',
    icon: (
      <svg viewBox="0 0 40 40" className="w-11 h-11 shrink-0" aria-hidden>
        <rect x="3" y="5" width="34" height="32" rx="8" fill="#0284c7" />
        <rect x="3" y="3" width="34" height="31" rx="8" fill="#7dd3fc" stroke="#e0f2fe" strokeWidth="1.8" />
        <path d="M8 9 L24 9 L12 21 L8 17 Z" fill="#ffffff" opacity="0.55" />
        <path d="M14 12 L20 19 L17 28 M20 19 L29 22" fill="none" stroke="#0369a1" strokeOpacity="0.65" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
};

const MechanicIntroModal: React.FC<{
  mechanics: MechanicId[];
  onClose: () => void;
}> = ({ mechanics, onClose }) => {
  const items = mechanics.map(id => MECHANICS[id]).filter(Boolean);
  if (!items.length) return null;
  const allBoosters = mechanics.every(isBoosterIntro);
  const title = items.length === 1 ? items[0].title : allBoosters ? 'New Boosters!' : 'New on the Board!';

  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-3">
        <p className="text-center text-[13px] font-bold text-slate-200 -mt-1">
          {allBoosters
            ? (items.length === 1 ? 'New booster unlocked:' : 'New boosters unlocked:')
            : 'New in this level:'}
        </p>

        {items.map(item => (
          <div key={item.id} className="well p-3.5 rounded-2xl flex items-start gap-3.5 text-left">
            {item.icon}
            <div className="min-w-0 flex-1">
              <div className="font-display text-[17px] text-white leading-tight">{item.title}</div>
              <p className="text-[13px] font-bold text-slate-100 mt-0.5 leading-snug">{item.summary}</p>
              <p className="text-[12px] font-extrabold text-[#ffe066] mt-1 leading-snug">{item.tip}</p>
            </div>
          </div>
        ))}

        <button onClick={onClose} className="btn3d btn-green shine w-full py-3 rounded-2xl font-display text-2xl mt-2">
          GOT IT!
        </button>
      </div>
    </Modal>
  );
};

export default MechanicIntroModal;
