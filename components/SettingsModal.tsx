import React from 'react';
import Modal from './Modal';

const Toggle: React.FC<{ label: string; detail: string; on: boolean; onChange: (on: boolean) => void }> = ({ label, detail, on, onChange }) => (
  <button role="switch" aria-checked={on} onClick={() => onChange(!on)}
    className="w-full flex items-center justify-between gap-4 p-3 rounded-2xl border border-white/10 bg-white/[0.04] hover:bg-white/10 text-left transition-all">
    <span>
      <span className="block font-orbitron text-xs text-white">{label}</span>
      <span className="block text-[11px] text-slate-400 mt-0.5">{detail}</span>
    </span>
    <span className={`relative w-11 h-6 shrink-0 rounded-full transition-colors ${on ? 'bg-emerald-500' : 'bg-slate-600'}`} aria-hidden>
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </span>
  </button>
);

const linkBtn = 'w-full p-3 rounded-2xl border border-white/10 bg-white/[0.04] hover:bg-white/10 text-left font-orbitron text-xs text-white transition-all';

const SettingsModal: React.FC<{
  sound: boolean;
  onSound: (on: boolean) => void;
  hints: boolean;
  onHints: (on: boolean) => void;
  onTutorial: () => void;
  onRules: () => void;
  onLocker: () => void;
  onClose: () => void;
}> = ({ sound, onSound, hints, onHints, onTutorial, onRules, onLocker, onClose }) => (
  <Modal title="Settings" onClose={onClose}>
    <div className="space-y-2">
      <Toggle label="Sound & vibration" detail="Effects, chimes and phone buzzes" on={sound} onChange={onSound} />
      <Toggle label="Move hints" detail="Diamonds where you can connect, and +2 on a piece's last open side" on={hints} onChange={onHints} />
      <button onClick={onLocker} className={linkBtn}>Locker <span className="text-slate-400 font-sans text-[11px]">· board themes and piece skins</span></button>
      <button onClick={onTutorial} className={linkBtn}>Replay the tutorial</button>
      <button onClick={onRules} className={linkBtn}>How to play</button>
    </div>
  </Modal>
);

export default SettingsModal;
