import React from 'react';
import Modal from './Modal';
import { Progress } from '../utils/storage';
import { ACHIEVEMENTS, Achievement, isAchieved } from '../utils/achievements';
import AwardIcon, { awardKind } from './AwardIcons';
import { INK } from './TabIcons';

type Row = { a: Achievement; value: number; done: boolean };

// A ring that fills as awards are earned
const Ring: React.FC<{ count: number; total: number }> = ({ count, total }) => {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative w-[68px] h-[68px] shrink-0" aria-hidden>
      <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(10,4,40,0.45)" strokeWidth="8" />
        <circle cx="32" cy="32" r={r} fill="none" stroke="#ffc32e" strokeWidth="8" strokeLinecap="round"
          strokeDasharray={`${count === 0 ? 0 : Math.max(4, (count / total) * c)} ${c}`} />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center font-display leading-none">
        <span className="text-[20px] text-white">{count}</span>
        <span className="text-[11px] text-white/70">of {total}</span>
      </span>
    </span>
  );
};

const Prize: React.FC<{ label: string }> = ({ label }) => (
  <span className="shrink-0 px-2 py-1 rounded-full bg-white/10 text-[11px] font-display text-[#fff3a6] leading-none whitespace-nowrap">{label}</span>
);

const Bar: React.FC<{ row: Row }> = ({ row: { a, value } }) => (
  <span className="flex items-center gap-2 mt-1.5">
    <span className="flex-1 h-2.5 rounded-full bg-[#120a3d]/60 overflow-hidden" role="progressbar"
      aria-valuemin={0} aria-valuemax={a.goal} aria-valuenow={value} aria-label={a.title}>
      <span className="block h-full rounded-full bg-gradient-to-b from-[#fff071] to-[#ffbe0b]" style={{ width: `${(value / a.goal) * 100}%` }} />
    </span>
    <span className="text-[12px] font-display text-white/85 tabular-nums">{value}/{a.goal}</span>
    {a.reward && <Prize label={a.reward.label} />}
  </span>
);

const Item: React.FC<{ row: Row }> = ({ row }) => {
  const { a, done } = row;
  return (
    <li className={`flex items-center gap-3 p-3 rounded-2xl ${done ? 'bg-gradient-to-b from-[#fff071] to-[#ffbe0b] text-[#5a2a00] shadow-[0_3px_0_#b87000]' : 'well text-white'}`}>
      <span className={`w-12 h-12 shrink-0 rounded-[14px] flex items-center justify-center ${done ? 'bg-white/55' : 'bg-white/10'}`}>
        <AwardIcon kind={awardKind(a.id)} className={`w-9 h-9 ${done || row.value > 0 ? '' : 'grayscale opacity-60'}`} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-2">
          <span className="font-display text-[17px] leading-tight">{a.title}</span>
          {done && (
            <svg viewBox="0 0 20 20" className="w-5 h-5 shrink-0" aria-label="Earned">
              <circle cx="10" cy="10" r="8.5" fill="#3ccf6e" stroke={INK} strokeWidth="1.5" />
              <path d="M6 10.3l2.6 2.6L14 7.5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </span>
        <span className={`block text-[13px] font-bold ${done ? 'text-[#7a4300]' : 'text-slate-200'}`}>{a.detail}</span>
        {!done && a.goal > 1 && <Bar row={row} />}
        {!done && a.goal <= 1 && a.reward && <span className="flex mt-1.5"><Prize label={a.reward.label} /></span>}
      </span>
    </li>
  );
};

// Awards tab: earned count up top, then the goals closest to done, then everything already earned
const AchievementsModal: React.FC<{ progress: Progress; onClose?: () => void; page?: boolean }> = ({ progress, onClose, page }) => {
  const rows: Row[] = ACHIEVEMENTS.map(a => ({ a, value: Math.min(a.value(progress), a.goal), done: isAchieved(a, progress) }));
  const next = rows.filter(r => !r.done).sort((x, y) => y.value / y.a.goal - x.value / x.a.goal || x.a.goal - y.a.goal);
  const earned = rows.filter(r => r.done);
  const top = next[0];
  return (
    <Modal title="Awards" onClose={onClose} page={page} icon="awards" subtitle="Long-term goals, each with a prize">
      <div className="flex items-center gap-4 p-3 mb-4 rounded-2xl bg-white/10">
        <Ring count={earned.length} total={rows.length} />
        <span className="min-w-0">
          <span className="block font-display text-[18px] text-white leading-tight">
            {earned.length === 0 ? 'No awards yet' : earned.length === rows.length ? 'Every award earned!' : `${earned.length} earned`}
          </span>
          {top && (
            <span className="block text-[13px] font-bold text-slate-200 leading-snug mt-0.5">
              Closest: <span className="text-[#fff3a6]">{top.a.title}</span> · {top.a.detail.toLowerCase()}
            </span>
          )}
        </span>
      </div>

      {next.length > 0 && (
        <>
          <h3 className="rule-h mb-2">Up next</h3>
          <ul className="space-y-2.5">{next.map(r => <Item key={r.a.id} row={r} />)}</ul>
        </>
      )}
      {earned.length > 0 && (
        <>
          <h3 className="rule-h mt-5 mb-2">Earned</h3>
          <ul className="space-y-2.5">{earned.map(r => <Item key={r.a.id} row={r} />)}</ul>
        </>
      )}
    </Modal>
  );
};

export default AchievementsModal;
