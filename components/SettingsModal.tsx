import React, { useState } from 'react';
import Modal from './Modal';
import { GameCenterPlayer, isGameCenterSupported, showGameCenterAchievements, showGameCenterLeaderboards } from '../utils/gameCenter';
import { purchasesAvailable, restorePurchases } from '../utils/store';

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
  gcPlayer: GameCenterPlayer | null;
  onOpenShop?: () => void;
  onTutorial: () => void;
  onRules: () => void;
  onLocker: () => void;
  onClose: () => void;
}> = ({
  sound, onSound, hapticsOn, onToggleHaptics, music, onMusic, hints, onHints, calm, onCalm,
  gcPlayer, onOpenShop, onTutorial, onRules, onLocker, onClose,
}) => {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const handleRestore = async () => {
    setBusy(true);
    setStatus(null);
    const res = await restorePurchases();
    setBusy(false);
    setStatus(
      res === 'restored'
        ? 'Purchases restored!'
        : res === 'none'
          ? 'No previous purchases found.'
          : 'Restore is available in the iOS app.',
    );
  };

  return (
    <Modal title="Settings" onClose={onClose}>
      <div className="space-y-3">
        {isGameCenterSupported() && (
          <div className="well p-3 rounded-2xl space-y-2.5 text-left">
            <div>
              <div className="font-display text-[17px] text-white leading-tight">Game Center</div>
              <div className="text-[12px] text-slate-300">
                {gcPlayer ? `Signed in as ${gcPlayer.alias}` : 'Sign in via iOS Settings → Game Center'}
              </div>
            </div>
            {gcPlayer && (
              <div className="flex gap-2">
                <button onClick={() => showGameCenterLeaderboards()} className="btn3d btn-blue flex-1 py-2 rounded-xl font-display text-sm">
                  Leaderboards
                </button>
                <button onClick={() => showGameCenterAchievements()} className="btn3d btn-yellow flex-1 py-2 rounded-xl font-display text-sm">
                  Achievements
                </button>
              </div>
            )}
          </div>
        )}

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

        {onOpenShop && (
          <button onClick={onOpenShop} className={linkBtn}>
            Booster Shop <span className="text-white/75 font-sans font-bold text-[12px]" style={{ textShadow: 'none' }}>· extra boosters & packs</span>
          </button>
        )}
        <button onClick={onLocker} className={linkBtn}>Locker <span className="text-white/75 font-sans font-bold text-[12px]" style={{ textShadow: 'none' }}>· board themes and piece skins</span></button>
        <button onClick={onTutorial} className={linkBtn}>Replay the tutorial</button>
        <button onClick={onRules} className={linkBtn}>How to play</button>

        {purchasesAvailable() && (
          <button onClick={handleRestore} disabled={busy} className="w-full py-1.5 font-display text-sm text-slate-300 hover:text-white disabled:opacity-50">
            {busy ? 'Restoring…' : 'Restore purchases'}
          </button>
        )}
        {status && <p className="text-center text-[12px] font-bold text-[#fff071]" role="status">{status}</p>}
      </div>
    </Modal>
  );
};

export default SettingsModal;
