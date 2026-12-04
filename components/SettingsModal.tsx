import React from 'react';
import Modal from './Modal';

export const Toggle: React.FC<{ label: string; detail: string; on: boolean; onChange: (on: boolean) => void }> = ({ label, detail, on, onChange }) => (
  <button role="switch" aria-checked={on} onClick={() => onChange(!on)}
    className="well w-full flex items-center justify-between gap-4 p-3 rounded-2xl text-left transition-all hover:brightness-110">
    <span>
      <span className="block font-display text-[17px] text-white">{label}</span>
      <span className="block text-[12px] text-slate-300 mt-0.5">{detail}</span>
    </span>
    <span className={`relative w-14 h-8 shrink-0 rounded-full transition-colors shadow-[inset_0_3px_0_rgba(0,0,0,0.2)] ${on ? 'bg-[#2fbf3a]' : 'bg-[#1c1552]'}`} aria-hidden>
      <span className={`absolute top-1 w-6 h-6 rounded-full bg-gradient-to-b from-white to-[#dfe4ff] shadow-[0_2px_0_#a3aae6] transition-all ${on ? 'left-7' : 'left-1'}`} />
    </span>
  </button>
);

const linkBtn = 'btn3d btn-indigo w-full p-3 rounded-2xl text-left font-display text-[17px]';

const SettingsModal: React.FC<{
  sound: boolean;
  onSound: (on: boolean) => void;
  hapticsOn?: boolean;
  onToggleHaptics?: () => void;
  music: boolean;
  onMusic: (on: boolean) => void;
  hints: boolean;
  onHints: (on: boolean) => void;
  calm: boolean;
  onCalm: (on: boolean) => void;
  onTutorial: () => void;
  onRules: () => void;
  onLocker: () => void;
  onClose: () => void;
}> = ({ sound, onSound, hapticsOn, onToggleHaptics, music, onMusic, hints, onHints, calm, onCalm, onTutorial, onRules, onLocker, onClose }) => (
  <Modal title="Settings" onClose={onClose}>
    <div className="space-y-3">
      {onToggleHaptics ? (
        <>
          <Toggle label="Sound" detail="Effects and chimes" on={sound} onChange={onSound} />
          <Toggle label="Haptics" detail="Phone buzzes and tactile feedback" on={hapticsOn ?? true} onChange={() => onToggleHaptics()} />
        </>
      ) : (
        <Toggle label="Sound & vibration" detail="Effects, chimes and phone buzzes" on={sound} onChange={onSound} />
      )}
      <Toggle label="Calming music" detail="Soft ambient melody in the background" on={music} onChange={onMusic} />
      <Toggle label="Move hints" detail="Diamonds where you can connect, and +2 on a piece's last open side" on={hints} onChange={onHints} />
      <Toggle label="Reduce motion" detail="No shaking, pulsing or confetti. Always on when your device asks for reduced motion" on={calm} onChange={onCalm} />
      <button onClick={onLocker} className={linkBtn}>Locker <span className="text-white/75 font-sans font-bold text-[12px]" style={{ textShadow: 'none' }}>· board themes and piece skins</span></button>
      <button onClick={onTutorial} className={linkBtn}>Replay the tutorial</button>
      <button onClick={onRules} className={linkBtn}>How to play</button>
    </div>
  </Modal>
);

export default SettingsModal;
