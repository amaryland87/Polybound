import React from 'react';
import TabIcon from './TabIcons';

export type HomeTab = 'locker' | 'quick' | 'home' | 'daily' | 'awards';

// How the active tab is marked. Only the active tab gets a panel behind it; the rest sit flat on the bar.
//  light:  a frosted white panel and a bright label (one neutral highlight for every tab)
//  gold:   a gold panel for every tab
//  accent: a panel in the tab's own color
export type TabBarStyle = 'light' | 'gold' | 'accent';
export const TAB_BAR_STYLE: TabBarStyle = 'light';

// The bar's fill, shared with the top bar so the two read as one frame
export const BAR_BG = 'linear-gradient(180deg, #3a2499 0%, #2a1878 60%, #21126a 100%)';

export const TABS: { id: HomeTab; label: string; accent: [string, string, string] }[] = [
  { id: 'locker', label: 'Style', accent: ['#ff8fd0', '#ef3b98', '#a3195f'] },
  { id: 'quick', label: 'Battle', accent: ['#8fd2ff', '#2f9ff0', '#1a5ea3'] },
  { id: 'home', label: 'Map', accent: ['#93ec6a', '#2eb844', '#187528'] },
  { id: 'daily', label: 'Daily', accent: ['#ffbf66', '#ff7a1a', '#b5470a'] },
  { id: 'awards', label: 'Awards', accent: ['#ffe066', '#ffb30f', '#b87000'] },
];

const panelStyle = (style: TabBarStyle, accent: [string, string, string]): React.CSSProperties => {
  if (style === 'gold') {
    return {
      background: 'linear-gradient(180deg, #ffe680 0%, #ffbd24 100%)',
      boxShadow: '0 3px 0 #b86f00, inset 0 2px 0 rgba(255,255,255,0.6)',
    };
  }
  if (style === 'accent') {
    return {
      background: `linear-gradient(180deg, ${accent[0]} 0%, ${accent[1]} 100%)`,
      boxShadow: `0 3px 0 ${accent[2]}, inset 0 2px 0 rgba(255,255,255,0.5)`,
    };
  }
  return {
    background: 'linear-gradient(180deg, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0.14) 100%)',
    boxShadow: '0 3px 0 rgba(12,5,48,0.45), inset 0 0 0 1.5px rgba(255,255,255,0.5), inset 0 2px 0 rgba(255,255,255,0.4)',
  };
};

const labelColor = (style: TabBarStyle): string => (style === 'gold' ? 'text-[#5a2a00]' : style === 'accent' ? 'text-white' : 'text-[#fff3a6]');

export const TabBar: React.FC<{
  tab: HomeTab;
  onTab: (t: HomeTab) => void;
  badges: Partial<Record<HomeTab, string | null>>;
  barStyle?: TabBarStyle;
  // The preview page shows several bars at once, so it turns off the fixed position
  inline?: boolean;
}> = ({ tab, onTab, badges, barStyle = TAB_BAR_STYLE, inline = false }) => (
  <nav
    className={`tab-bar ${inline ? 'relative' : 'fixed left-0 right-0 bottom-0 z-40'} flex justify-center pointer-events-none`}
    aria-label="Menu"
  >
    <div
      className="pointer-events-auto w-full max-w-md flex items-stretch justify-around gap-1 px-2 pt-2 pb-2 rounded-t-[26px] border-t-2 border-white/25"
      style={{
        background: BAR_BG,
        boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.14), 0 -8px 28px rgba(25, 10, 75, 0.38)',
      }}
    >
      {TABS.map(t => {
        const on = tab === t.id;
        const badge = badges[t.id];
        return (
          <button
            key={t.id}
            onClick={() => onTab(t.id)}
            aria-current={on ? 'page' : undefined}
            aria-label={badge ? `${t.label}, new` : t.label}
            className="relative flex-1 min-w-0 flex flex-col items-center justify-center gap-1 h-[62px] rounded-[18px] transition-[background,box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd23f] active:translate-y-0.5"
            style={on ? panelStyle(barStyle, t.accent) : undefined}
          >
            <span className="relative">
              <TabIcon
                id={t.id}
                className={`block transition-all duration-200 ${on ? 'w-[40px] h-[40px]' : 'w-[35px] h-[35px] opacity-80 saturate-[0.85]'}`}
              />
              {badge && (
                <span
                  className="absolute -top-0.5 -right-1 w-[11px] h-[11px] rounded-full bg-[#ff2d55]"
                  style={{ boxShadow: '0 0 0 2px #ffffff, 0 1.5px 0 2px rgba(20,8,70,0.4)' }}
                  aria-hidden
                />
              )}
            </span>
            <span
              className={`font-display text-[12px] leading-none whitespace-nowrap ${
                on ? labelColor(barStyle) : 'text-white/75'
              }`}
              style={on && barStyle !== 'gold' ? { textShadow: '0 1.5px 0 rgba(20,8,70,0.55)' } : undefined}
            >
              {t.label}
            </span>
          </button>
        );
      })}
    </div>
  </nav>
);

export default TabBar;
