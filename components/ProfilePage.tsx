import React from 'react';
import Locker from './Locker';
import AchievementsModal from './AchievementsModal';
import { Progress } from '../utils/storage';

export type ProfileSection = 'style' | 'awards';

// Combined Profile tab page: switches between Style (board themes & piece skins) and Awards (achievements)
const ProfilePage: React.FC<{
  section: ProfileSection;
  onSection: (section: ProfileSection) => void;
  progress: Progress;
  theme: string;
  skin: string;
  onEquip: (patch: { theme?: string; skin?: string }) => void;
}> = ({ section, onSection, progress, theme, skin, onEquip }) => (
  <div className="w-full max-w-lg mx-auto">
    <div className="well p-1 rounded-2xl grid grid-cols-2 gap-1 mb-3" role="tablist" aria-label="Profile sections">
      <button
        type="button"
        role="tab"
        aria-selected={section === 'style'}
        onClick={() => onSection('style')}
        className={`py-2 rounded-xl font-display text-[15px] transition-all ${
          section === 'style'
            ? 'btn3d btn-yellow !rounded-xl !shadow-[0_3px_0_#c27a00]'
            : 'text-white/80 hover:text-white'
        }`}
      >
        Style
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={section === 'awards'}
        onClick={() => onSection('awards')}
        className={`py-2 rounded-xl font-display text-[15px] transition-all ${
          section === 'awards'
            ? 'btn3d btn-yellow !rounded-xl !shadow-[0_3px_0_#c27a00]'
            : 'text-white/80 hover:text-white'
        }`}
      >
        Awards
      </button>
    </div>

    {section === 'style' ? (
      <Locker page progress={progress} theme={theme} skin={skin} onEquip={onEquip} />
    ) : (
      <AchievementsModal page progress={progress} />
    )}
  </div>
);

export default ProfilePage;
