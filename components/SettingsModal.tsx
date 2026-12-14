import React from 'react';
import Modal from './Modal';
import { GameCenterPlayer, isGameCenterSupported, showGameCenterAchievements, showGameCenterLeaderboards } from '../utils/gameCenter';

export const Toggle: React.FC<{ label: string; detail: string; on: boolean; onChange: (on: boolean) => void }> = ({ label, detail, on, onChange }) => (
  <button role="switch" aria-checked={on} onClick={() => onChange(!on)}
    className="well w-full flex items-center justify-between gap-4 p-3 rounded-2xl text-left transition-all hover:brightness-110">
    <span>
      <span className="block font-display text-[17px] text-white">{label}</span>
      <span className="block text-[12.5px] text-slate-300 mt-0.5">{detail}</span>
    </span>
    <span className={`relative w-14 h-8 shrink-0 rounded-full transition-colors shadow-[inset_0_3px_0_rgba(0,0,0,0.2)] ${on ? 'bg-[#2fbf3a]' : 'bg-[#1c1552]'}`} aria-hidden>
      <span className={`absolute top-1 w-6 h-6 rounded-full bg-gradient-to-b from-white to-[#dfe4ff] shadow-[0_2px_0_#a3aae6] transition-all ${on ? 'left-7' : 'left-1'}`} />
    </span>
  </button>
);

// One row in the Settings link list
const LinkRow: React.FC<{ label: string; detail?: string; onClick: () => void }> = ({ label, detail, onClick }) => (
  <button onClick={onClick} className="w-full flex items-center gap-3 px-3 py-3 text-left hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#ffd23f]">
    <span className="flex-1 min-w-0">
      <span className="block font-display text-[17px] text-white leading-tight">{label}</span>
      {detail && <span className="block text-[12.5px] text-slate-300">{detail}</span>}
    </span>
    <svg viewBox="0 0 20 20" className="w-5 h-5 text-white/60 shrink-0" fill="currentColor" aria-hidden>
      <path fillRule="evenodd" d="M7.3 5.3a1 1 0 011.4 0l4 4a1 1 0 010 1.4l-4 4a1 1 0 01-1.4-1.4L10.6 10 7.3 6.7a1 1 0 010-1.4z" clipRule="evenodd" />
    </svg>
  </button>
);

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
  notifications?: boolean;
  notificationsDenied?: boolean;
  onNotifications?: (on: boolean) => void;
  gcPlayer: GameCenterPlayer | null;
  onOpenShop?: () => void;
  onTutorial: () => void;
  onRules: () => void;
  onLocker: () => void;
  onClose: () => void;
}> = ({
  sound, onSound, hapticsOn, onToggleHaptics, music, onMusic, hints, onHints, calm, onCalm,
  notifications, notificationsDenied, onNotifications,
  gcPlayer, onOpenShop, onTutorial, onRules, onLocker, onClose,
}) => {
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

        <h3 className="rule-h !mb-0 pt-1">Sound &amp; feel</h3>
        {onToggleHaptics ? (
          <>
            <Toggle label="Sound" detail="Effects and chimes" on={sound} onChange={onSound} />
            <Toggle label="Haptics" detail="Phone buzzes and tactile feedback" on={hapticsOn ?? true} onChange={() => onToggleHaptics()} />
          </>
        ) : (
          <Toggle label="Sound & vibration" detail="Effects, chimes and phone buzzes" on={sound} onChange={onSound} />
        )}
        <Toggle label="Calming music" detail="Soft ambient melody in the background" on={music} onChange={onMusic} />
        <Toggle label="Reduce motion" detail="No shaking, pulsing or confetti. Always on when your device asks for reduced motion" on={calm} onChange={onCalm} />

        <h3 className="rule-h !mb-0 pt-2">Gameplay</h3>
        <Toggle label="Move hints" detail="Diamonds where you can connect, and +2 on a piece's last open side" on={hints} onChange={onHints} />
        {onNotifications && (
          <Toggle
            label="Notifications"
            detail={
              notificationsDenied
                ? 'Turn on in iOS Settings → Polybound → Notifications'
                : 'Daily Booster Wheel and a gentle nudge if you have been away'
            }
            on={notifications ?? false}
            onChange={onNotifications}
          />
        )}

        <h3 className="rule-h !mb-0 pt-2">More</h3>
        <div className="well rounded-2xl overflow-hidden divide-y divide-white/10">
          {onOpenShop && <LinkRow label="Booster Shop" detail="Extra boosters and packs" onClick={onOpenShop} />}
          <LinkRow label="Style" detail="Board themes and piece skins" onClick={onLocker} />
          <LinkRow label="Replay the tutorial" onClick={onTutorial} />
          <LinkRow label="How to play" onClick={onRules} />
        </div>
      </div>
    </Modal>
  );
};

export default SettingsModal;
