import React, { useState } from 'react';
import Modal from './Modal';

// Compact toggle row for PauseModal so all controls fit cleanly on iPhone SE (667pt)
const CompactToggle: React.FC<{ label: string; on: boolean; onChange: (on: boolean) => void }> = ({ label, on, onChange }) => (
  <button
    role="switch"
    aria-checked={on}
    onClick={() => onChange(!on)}
    className="well w-full flex items-center justify-between gap-3 px-3 py-2 min-h-[44px] rounded-2xl text-left transition-all hover:brightness-110"
  >
    <span className="font-display text-[16px] text-white leading-tight">{label}</span>
    <span className={`relative w-12 h-7 shrink-0 rounded-full transition-colors shadow-[inset_0_2px_0_rgba(0,0,0,0.2)] ${on ? 'bg-[#2fbf3a]' : 'bg-[#1c1552]'}`} aria-hidden>
      <span className={`absolute top-0.5 w-6 h-6 rounded-full bg-gradient-to-b from-white to-[#dfe4ff] shadow-[0_2px_0_#a3aae6] transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </span>
  </button>
);

// In-game menu behind the pause button. Offline games stop the clock while it's open.
const PauseModal: React.FC<{
  online: boolean;
  sound: boolean;
  onSound: (on: boolean) => void;
  hapticsOn?: boolean;
  onToggleHaptics?: () => void;
  music: boolean;
  onMusic: (on: boolean) => void;
  hints: boolean;
  onHints: (on: boolean) => void;
  onRules: () => void;
  onResign?: () => void;
  onMenu: () => void;
  onClose: () => void;
  leaveCostsLife?: boolean;
}> = ({ online, sound, onSound, hapticsOn, onToggleHaptics, music, onMusic, hints, onHints, onRules, onResign, onMenu, onClose, leaveCostsLife }) => {
  const [confirmResign, setConfirmResign] = useState(false);
  return (
    <Modal title={online ? 'Menu' : 'Paused'} onClose={onClose}>
      <div className="space-y-2">
        <button onClick={onClose} className="btn3d btn-green shine w-full py-2.5 rounded-2xl font-display text-2xl">RESUME</button>

        <div className="space-y-1.5">
          {onToggleHaptics ? (
            <div className="grid grid-cols-2 gap-1.5">
              <CompactToggle label="Sound" on={sound} onChange={onSound} />
              <CompactToggle label="Haptics" on={hapticsOn ?? true} onChange={() => onToggleHaptics()} />
            </div>
          ) : (
            <CompactToggle label="Sound & vibration" on={sound} onChange={onSound} />
          )}
          <CompactToggle label="Calming music" on={music} onChange={onMusic} />
          <CompactToggle label="Move hints" on={hints} onChange={onHints} />
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button onClick={onRules} className="btn3d btn-white py-2.5 rounded-2xl font-display text-base">How to play</button>
          <button onClick={onMenu} className="btn3d btn-indigo py-2.5 rounded-2xl font-display text-base">
            {online ? 'Leave game' : 'Main menu'}
          </button>
        </div>

        {!online && (
          <p className="text-center text-[11px] text-slate-200 leading-snug">
            {leaveCostsLife
              ? 'Your game is saved. Starting a different game later will forfeit this level and cost 1 life.'
              : 'Your game is saved. Pick it up from the main menu.'}
          </p>
        )}

        {onResign && (
          <div className="pt-2 mt-1 border-t border-white/15">
            <button
              onClick={() => (confirmResign ? onResign() : setConfirmResign(true))}
              className={`w-full py-2 min-h-[44px] rounded-2xl font-display text-sm transition-colors ${
                confirmResign
                  ? 'btn3d btn-red text-base'
                  : 'bg-[#ff3d5a]/15 hover:bg-[#ff3d5a]/25 text-[#ffb3be] border border-[#ff5e78]/35'
              }`}
            >
              {confirmResign ? 'Tap again to resign' : 'Resign game'}
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default PauseModal;
