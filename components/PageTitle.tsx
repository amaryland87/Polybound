import React from 'react';
import TabIcon, { TabIconId } from './TabIcons';

// The title at the top of every menu tab: the tab's icon, its name and one line about where you stand
const PageTitle: React.FC<{ id?: string; icon: TabIconId; title: string; subtitle?: React.ReactNode; className?: string }> = ({
  id, icon, title, subtitle, className = '',
}) => (
  <header className={`flex items-center gap-3 px-1 mb-3 text-left ${className}`}>
    <TabIcon id={icon} className="w-11 h-11 shrink-0 drop-shadow-[0_2px_1px_rgba(12,6,48,0.45)]" />
    <div className="min-w-0">
      <h1 id={id} className="font-display text-[26px] leading-none text-white txt-pop">{title}</h1>
      {subtitle && <p className="text-[13px] font-bold text-white/85 mt-1 leading-snug">{subtitle}</p>}
    </div>
  </header>
);

export default PageTitle;
