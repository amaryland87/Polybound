// The ladder: named AI opponents, each with its own way of playing. Beat one to unlock the next.
import { AIProfile, AI_PROFILES } from './aiLogic';

export interface Rival {
  name: string;
  title: string;   // one-line play style
  taunt: string;   // shown before the game
  color: string;   // accent for its card
  profile: AIProfile;
}

const base = AI_PROFILES.Medium;

export const LADDER: Rival[] = [
  {
    name: 'Pip', title: 'The Rookie', color: '#a3e635',
    taunt: 'Plays wherever a piece fits. A good warm-up.',
    profile: AI_PROFILES.Easy,
  },
  {
    name: 'Bastion', title: 'Core Hoarder', color: '#fbbf24',
    taunt: 'Rushes the Core and packs it full. Get there first.',
    profile: { ...base, core: 25, center: 4 },
  },
  {
    name: 'Vex', title: 'The Hunter', color: '#f472b6',
    taunt: 'Charges at your pieces and tries to box them in.',
    profile: { ...base, enclose: 30, advance: 4, center: 1 },
  },
  {
    name: 'Sprawl', title: 'The Expander', color: '#34d399',
    taunt: 'Spreads wide and keeps every option open.',
    profile: { ...base, mobility: 6, bigFirst: 2, center: 1.5 },
  },
  {
    name: 'Warden', title: 'The Blocker', color: '#60a5fa',
    taunt: 'Shuts down your corners until you have nowhere to go.',
    profile: { ...base, block: 14, mobility: 2, center: 1.5, bigFirst: 1 },
  },
  {
    name: 'Oracle', title: 'Sees Ahead', color: '#a78bfa',
    taunt: 'Checks your best reply before every move.',
    profile: AI_PROFILES.Hard,
  },
  {
    name: 'Apex', title: 'The Champion', color: '#f87171',
    taunt: 'Does everything well. Beat Apex to finish the ladder.',
    profile: { ...AI_PROFILES.Hard, core: 8, enclose: 10, lookahead: 10, noise: 2 },
  },
];
