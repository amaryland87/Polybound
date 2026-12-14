import React, { useState } from 'react';
import { TargetIcon } from './AwardIcons';
import Modal from './Modal';
import { Level, WORLDS, goalText, levelModifiers, levelCostsLife, FREE_WORLDS } from '../utils/levels';
import { LESSONS } from '../utils/lessons';
import { BOOSTERS, BoosterInventory, boosterName, boosterUnlocked } from '../utils/boosters';
import { levelHelp } from '../utils/levelHelp';
import { PRE_LEVEL, PreLevelPick, isTempoPick, pickAllowed, preLevelCost, togglePick as nextPicks } from '../utils/preLevel';
import { LivesSnapshot } from '../utils/lives';
import { LiveLifeTimer } from './TopBar';
import { CoinIcon, InlineHeart } from './UiIcons';

// World 1 is free to lose in; the first level after it says that's over
export const LivesNote: React.FC<{ index: number; lives?: LivesSnapshot }> = ({ index, lives }) => {
  const free = !levelCostsLife(index);
  const firstPaid = index === FREE_WORLDS * 10;
  if (lives?.unlimited && !free) {
    return (
      <p className="mb-2.5 px-3 py-1.5 rounded-2xl bg-[#ff3d68]/25 border border-[#ff7a98]/50 text-center text-[12px] font-extrabold text-white">
        <InlineHeart className="w-3.5 h-3.5 mr-1" />Unlimited lives for <LiveLifeTimer lives={lives} mode="unlimited" />: losing won&apos;t cost a life
      </p>
    );
  }
  if (!free && !firstPaid) return null;
  return (
    <p className={`mb-2 px-3 py-1 rounded-2xl text-center text-[11.5px] font-extrabold text-balance ${free ? 'bg-[#2fbf3a]/30 border border-[#7dff8a]/50 text-white' : 'bg-[#ff3d68]/25 border border-[#ff7a98]/50 text-white'}`}>
      {free
        ? <><InlineHeart className="w-3.5 h-3.5 mr-1" />World 1 is free: losing never costs a life</>
        : <><InlineHeart className="w-3.5 h-3.5 mr-1" />From World 2 on, losing a level costs a life</>}
    </p>
  );
};

const Star: React.FC<{ on: boolean; size?: number }> = ({ on, size = 18 }) => (
  <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden>
    <path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8L10 1.8z"
      fill={on ? '#ffd23f' : 'rgba(255,255,255,0.25)'} stroke={on ? '#c27a00' : 'rgba(0,0,0,0.15)'} strokeWidth={1.4} strokeLinejoin="round" />
  </svg>
);

export const Stars: React.FC<{ n: number; size?: number; className?: string }> = ({ n, size, className = '' }) => (
  <span className={`inline-flex items-end gap-0.5 ${className}`} aria-label={`${n} of 3 stars`}>
    {[0, 1, 2].map(i => <span key={i} className={i === 1 ? '-translate-y-1' : ''}><Star on={i < n} size={size} /></span>)}
  </span>
);

// The card shown before a level: who you face, what's in the way, the goal and the star targets
const LevelIntro: React.FC<{
  level: Level;
  best: number;
  resume: boolean;
  boosters?: BoosterInventory;
  fails?: number; // losses in a row on this level
  coins?: number;
  lives?: LivesSnapshot;
  onLives?: () => void;
  onPlay: (picks?: PreLevelPick[]) => void;
  onClose: () => void;
}> = ({ level, best, resume, boosters, fails = 0, coins, lives, onLives, onPlay, onClose }) => {
  const help = levelHelp(fails);
  const [picks, setPicks] = useState<PreLevelPick[]>([]);
  const cost = preLevelCost(picks);
  const togglePick = (id: PreLevelPick) => setPicks(p => nextPicks(p, id, level.boss));
  const world = WORLDS[level.world];
  const r = level.rival;

  if (level.index === 0) {
    return (
      <Modal title="Level 1" onClose={onClose}>
        <div className="text-center -mt-1 mb-3">
          <span className="text-[12px] font-extrabold text-white/80 tracking-wide uppercase">{world.name} · How to Play</span>
          <div className="mt-1"><Stars n={best} size={26} /></div>
        </div>

        <div className="flex items-center gap-3 p-3 rounded-2xl well mb-3">
          <span
            className="w-12 h-12 shrink-0 rounded-full flex items-center justify-center text-white"
            style={{
              background: 'linear-gradient(180deg, #fff075, #ffba08)',
              boxShadow: '0 3px 0 #b86200, inset 0 2px 0 rgba(255,255,255,0.6), 0 0 0 3px white',
            }}
            aria-hidden
          >
            <svg viewBox="0 0 20 20" fill="#6e3b00" className="w-7 h-7">
              <path d="M10 2l9 4.5-9 4.5-9-4.5L10 2zm-5.5 7.3L10 12l5.5-2.7V13c0 1.7-2.5 3-5.5 3s-5.5-1.3-5.5-3V9.3z" />
            </svg>
          </span>
          <span className="flex-1 min-w-0 text-left">
            <span className="block font-display text-lg text-white leading-tight">Learn the rules</span>
            <span className="block text-[12px] font-bold text-slate-200">
              Complete all {LESSONS.length} quick lessons to earn 3 stars and unlock Level 2.
            </span>
          </span>
        </div>

        <ol className="grid grid-cols-2 gap-1.5 mb-4 text-left">
          {LESSONS.map((l, i) => (
            <li key={l.title} className="flex items-center gap-2 px-2 py-1.5 rounded-xl bg-[#1b1250]/45">
              <span className="w-5 h-5 shrink-0 rounded-full bg-[#ffd23f] text-[#6e3b00] font-display text-[12px] flex items-center justify-center">
                {i + 1}
              </span>
              <span className="text-[11px] font-extrabold text-white leading-tight">{l.title}</span>
            </li>
          ))}
        </ol>

        <LivesNote index={0} />
        <button onClick={() => onPlay()} className="btn3d btn-green shine w-full py-3.5 rounded-2xl font-display text-3xl">
          {best > 0 ? 'REPLAY LESSONS' : 'PLAY!'}
        </button>
      </Modal>
    );
  }

  return (
    <Modal title={`Level ${level.number}`} onClose={onClose}>
      <div className="flex items-center justify-center gap-2 -mt-2 mb-2">
        <span className="text-[12px] font-extrabold text-white/80 tracking-wide uppercase">{world.name}{level.boss ? ' · Boss level' : ''}</span>
        <Stars n={best} size={20} />
      </div>

      <div className="flex items-center gap-3 px-3 py-2.5 rounded-2xl well mb-2">
        <img
          src={r.avatar}
          alt={r.name}
          draggable={false}
          className="w-14 h-14 shrink-0 rounded-2xl ring-2 ring-white/25 shadow-[0_4px_0_rgba(0,0,0,0.3)]"
        />
        <span className="flex-1 min-w-0 text-left">
          <span className="block font-display text-xl text-white leading-tight">{level.boss ? `Boss: ${r.name}` : r.name} <span className="text-[12px] font-sans font-extrabold text-[#fff071]">{r.title}</span></span>
          <span className="block text-[12px] font-bold text-slate-200 leading-snug mt-0.5">&ldquo;{r.taunt}&rdquo;</span>
        </span>
      </div>

      {level.goal && (
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl mb-2 bg-gradient-to-b from-[#fff071] to-[#ffbe0b] text-[#6e3b00] shadow-[0_3px_0_#c27a00]">
          <TargetIcon className="w-7 h-7 shrink-0 drop-shadow-[0_2px_1px_rgba(0,0,0,0.2)]" />
          <span className="text-left text-[13px] font-extrabold leading-tight">
            <span className="font-display text-[15px]">Goal: </span>
            {level.goal.kind === 'margin' ? goalText(level.goal) : `Win and ${goalText(level.goal).toLowerCase()}`}
          </span>
        </div>
      )}

      {levelModifiers(level, help.waiveHandicap).length > 0 && <ul className="flex flex-wrap gap-1 justify-center mb-2">
        {levelModifiers(level, help.waiveHandicap).map(m => (
          <li key={m.text} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/12 text-[11.5px] font-extrabold text-white">
            <span aria-hidden>{m.icon}</span>
            <span>{m.text}</span>
          </li>
        ))}
      </ul>}

      {/* Compact single-row Star Targets bar */}
      <div className="flex items-center justify-around gap-1 px-2.5 py-1.5 rounded-2xl bg-[#1b1250]/40 mb-2">
        {[['Win', 1], [`+${level.stars[0]}`, 2], [`+${level.stars[1]}`, 3]].map(([label, n]) => (
          <span key={n} className="inline-flex items-center gap-1 text-[11.5px] font-extrabold text-slate-200">
            <Stars n={n as number} size={12} />
            <span className="font-display text-[12px] text-white">{label}</span>
          </span>
        ))}
      </div>

      {help.gifts.length > 0 && !resume && (
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl mb-2 bg-gradient-to-b from-[#8ff05a] to-[#2fbf3a] text-white shadow-[0_3px_0_#1a7f26]">
          <img src="./ui/gift.png" alt="" aria-hidden draggable={false} className="w-7 h-7 shrink-0" />
          <span className="text-left text-[12.5px] font-extrabold leading-tight">
            <span className="font-display text-[14px]">Tough one! </span>
            Free {help.gifts.map(boosterName).join(' & ')} in your hand this try
          </span>
        </div>
      )}

      {boosters && BOOSTERS.some(b => boosterUnlocked(b.id, level.index)) && (
        <div className="flex items-center justify-center gap-1.5 mb-2 px-2 py-1 rounded-2xl bg-[#1b1250]/35">
          <span className="text-[11px] font-extrabold text-slate-200">Boosters:</span>
          {BOOSTERS.filter(b => boosterUnlocked(b.id, level.index)).map(b => (
            <span
              key={b.id}
              title={`${b.name}: ${b.detail}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-white font-display text-[12px]"
            >
              <img src={b.image} alt="" aria-hidden draggable={false} className="w-[18px] h-[18px] shrink-0 rounded-[4px]" />
              <span>{boosters[b.id]}</span>
            </span>
          ))}
        </div>
      )}

      {coins !== undefined && !resume && (
        <div className="mb-2.5">
          <div className="flex items-center justify-between px-1 mb-1.5">
            <span className="text-[11px] font-extrabold text-slate-200 uppercase tracking-wide">Pre-level boosters</span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-b from-[#fff071] to-[#ffbe0b] text-[#6e3b00] font-display text-[12px] shadow-[0_2px_0_#a86a00]">
              <CoinIcon className="w-3.5 h-3.5" />
              <span>{coins - cost}</span>
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {PRE_LEVEL.map(p => {
              const on = picks.includes(p.id);
              const swapsOut = isTempoPick(p.id) ? picks.filter(isTempoPick) : [];
              const short = p.price - (coins - cost + preLevelCost(swapsOut));
              const afford = on || short <= 0;
              const allowed = pickAllowed(p.id, level.boss);
              return (
                <button
                  key={p.id}
                  onClick={() => togglePick(p.id)}
                  disabled={!afford || !allowed}
                  aria-pressed={on}
                  title={allowed ? p.detail : 'Not on boss levels'}
                  className={`relative rounded-2xl p-2 flex flex-col items-center text-center transition-transform active:scale-95 disabled:opacity-45 ${on
                    ? 'bg-gradient-to-b from-[#8ff05a] to-[#2fbf3a] text-white shadow-[0_4px_0_#1a7f26] ring-2 ring-white'
                    : 'bg-white/12 text-white shadow-[0_3px_0_rgba(0,0,0,0.28)] hover:bg-white/18'}`}
                >
                  {on && (
                    <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white text-[#1a7f26] font-display text-[12px] flex items-center justify-center shadow-[0_2px_0_rgba(0,0,0,0.2)]">
                      ✓
                    </span>
                  )}
                  <img
                    src={p.image}
                    alt=""
                    aria-hidden
                    draggable={false}
                    className="w-9 h-9 rounded-xl shadow-[0_3px_0_rgba(0,0,0,0.28)] mb-1"
                  />
                  <span className="font-display text-[12.5px] leading-tight">{p.name}</span>
                  <span className={`mt-1 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full font-display text-[11px] ${
                    on ? 'bg-black/20 text-white' : 'bg-[#1b1250]/55 text-[#fff071]'
                  }`}>
                    {on ? 'READY' : !allowed ? 'No Boss' : (
                      <>
                        <CoinIcon className="w-3 h-3" />
                        <span>{p.price}</span>
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <LivesNote index={level.index} lives={lives} />

      {lives && !resume && lives.count <= 0 && !lives.unlimited && levelCostsLife(level.index) ? (
        <div className="space-y-2">
          <div className="px-3 py-2 rounded-2xl bg-[#ff3d68]/25 border border-[#ff7a98]/50 text-center text-[12.5px] font-extrabold text-white">
            <InlineHeart className="w-4 h-4 mr-1" />Out of lives · Next life in <LiveLifeTimer lives={lives} mode="regen" />
          </div>
          <button onClick={onLives ?? onClose} className="btn3d btn-red w-full py-3.5 rounded-2xl font-display text-2xl">
            OUT OF LIVES
          </button>
        </div>
      ) : (
        <button onClick={() => onPlay(resume ? [] : picks)} className="btn3d btn-green shine w-full py-3 narrow:py-2.5 rounded-2xl font-display text-3xl narrow:text-[26px] inline-flex items-center justify-center gap-2">
          {resume ? 'RESUME' : cost ? <><span>PLAY!</span><span className="inline-flex items-center gap-1 text-xl px-2.5 py-0.5 rounded-full bg-black/20"><CoinIcon className="w-5 h-5" />{cost}</span></> : 'PLAY!'}
        </button>
      )}
    </Modal>
  );
};

export default LevelIntro;
