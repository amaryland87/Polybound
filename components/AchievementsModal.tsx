import React from 'react';
import Modal from './Modal';
import { Progress } from '../utils/storage';
import { ACHIEVEMENTS, isAchieved } from '../utils/achievements';

// Every achievement with a progress bar; reached ones first
const AchievementsModal: React.FC<{ progress: Progress; onClose?: () => void; page?: boolean }> = ({ progress, onClose, page }) => {
  const list = ACHIEVEMENTS.map(a => ({ a, value: Math.min(a.value(progress), a.goal), done: isAchieved(a, progress) }))
    .sort((x, y) => Number(y.done) - Number(x.done) || y.value / y.a.goal - x.value / x.a.goal);
  const count = list.filter(x => x.done).length;
  return (
    <Modal title="Awards" onClose={onClose} page={page}>
      <p className="text-[13px] text-slate-200 mb-4 text-center">{count} of {ACHIEVEMENTS.length} reached</p>
      <ul className="space-y-2.5">
        {list.map(({ a, value, done }) => (
          <li key={a.id} className={`flex items-center gap-3 p-3 rounded-2xl ${done ? 'bg-gradient-to-b from-[#fff071] to-[#ffbe0b] text-[#6e3b00]' : 'well text-white'}`}>
            <img
              src="./ui/trophy.png"
              alt=""
              aria-hidden
              draggable={false}
              className={`w-10 h-10 shrink-0 rounded-xl ${done ? 'shadow-[0_2px_0_rgba(0,0,0,0.2)]' : 'grayscale opacity-55'}`}
            />
            <span className="flex-1 min-w-0">
              <span className="block font-display text-[16px] leading-tight">{a.title}</span>
              <span className={`block text-[12px] font-bold ${done ? 'text-[#8a4b00]' : 'text-slate-300'}`}>{a.detail}</span>
              {!done && a.goal > 1 && (
                <span className="flex items-center gap-2 mt-1.5">
                  <span className="flex-1 h-2 rounded-full bg-[#1b1250]/60 overflow-hidden" role="progressbar"
                    aria-valuemin={0} aria-valuemax={a.goal} aria-valuenow={value} aria-label={a.title}>
                    <span className="block h-full rounded-full bg-gradient-to-b from-[#fff071] to-[#ffbe0b]" style={{ width: `${(value / a.goal) * 100}%` }} />
                  </span>
                  <span className="text-[11px] font-display text-slate-200">{value}/{a.goal}</span>
                </span>
              )}
            </span>
            {done && <span className="font-display text-lg" aria-label="Reached">✓</span>}
          </li>
        ))}
      </ul>
    </Modal>
  );
};

export default AchievementsModal;
