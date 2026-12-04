import React, { useState } from 'react';
import Modal from './Modal';
import { Toggle } from './SettingsModal';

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
}> = ({ online, sound, onSound, hapticsOn, onToggleHaptics, music, onMusic, hints, onHints, onRules, onResign, onMenu, onClose }) => {
  const [confirmResign, setConfirmResign] = useState(false);
  return (
    <Modal title={online ? 'Menu' : 'Paused'} onClose={onClose}>
      <div className="space-y-3">
        <button onClick={onClose} className="btn3d btn-green shine w-full py-3 rounded-2xl font-display text-2xl">RESUME</button>
        {onToggleHaptics ? (
          <>
            <Toggle label="Sound" detail="Effects and chimes" on={sound} onChange={onSound} />
            <Toggle label="Haptics" detail="Phone buzzes and tactile feedback" on={hapticsOn ?? true} onChange={() => onToggleHaptics()} />
          </>
        ) : (
          <Toggle label="Sound & vibration" detail="Effects, chimes and phone buzzes" on={sound} onChange={onSound} />
        )}
        <Toggle label="Calming music" detail="Soft ambient melody in the background" on={music} onChange={onMusic} />
        <Toggle label="Move hints" detail="Show where your pieces can connect" on={hints} onChange={onHints} />
        <button onClick={onRules} className="btn3d btn-white w-full py-3 rounded-2xl font-display text-lg">How to play</button>
        {onResign && (
          <button
            onClick={() => (confirmResign ? onResign() : setConfirmResign(true))}
            className="btn3d btn-red w-full py-3 rounded-2xl font-display text-lg"
          >
            {confirmResign ? 'Tap again to resign' : 'Resign game'}
          </button>
        )}
        <button onClick={onMenu} className="btn3d btn-indigo w-full py-3 rounded-2xl font-display text-lg">
          {online ? 'Leave game' : 'Main menu'}
        </button>
        {!online && <p className="text-center text-[12px] text-slate-200">Your game is saved. Pick it up from the main menu.</p>}
      </div>
    </Modal>
  );
};

export default PauseModal;
