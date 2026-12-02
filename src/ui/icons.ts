import type { HeroClass } from '../game/types';
import { svg } from './dom';

const PATHS = {
  atk: '<path d="M5 19L19 5M14 5h5v5M8.5 12.5l3 3M4 20l2-2"/>',
  tank: '<path d="M12 3l7 3v5c0 5-3.5 8.2-7 10-3.5-1.8-7-5-7-10V6z"/>',
  heal: '<path d="M12 5v14M5 12h14"/>',
  sup: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  combat: '<path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M9.5 6.5L13 3h3v3l-3.5 3.5"/>',
  summon: '<path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/><path d="M19 3v3M17.5 4.5h3"/>',
  heroes: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="9" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  team: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 010 6.8M18 14.8c1.8.8 3 2.6 3.5 5.2"/>',
  quests: '<path d="M8 4h11v14a2 2 0 01-2 2H6a2 2 0 01-2-2v-3h4"/><path d="M8 4a2 2 0 00-2 2v9M11 9h5M11 13h5"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  chest: '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3 13h18M5 9V7a3 3 0 013-3h8a3 3 0 013 3v2M11 13v3h2v-3"/>',
};

export type IconName = keyof typeof PATHS;

export function icon(name: IconName, cls = 'icon') {
  return svg(PATHS[name], cls);
}

export function classIcon(cls: HeroClass) {
  return icon(cls, 'icon cls-icon');
}

export function goldIcon() {
  return svg('<circle cx="12" cy="12" r="8" fill="#ffc640" stroke="#b9861a"/><path d="M12 8v8M9.5 10.5h5" stroke="#8a5f0c"/>', 'icon cur');
}

export function crystalIcon() {
  return svg('<path d="M12 3l7 6-7 12-7-12z" fill="#7fd4ff" stroke="#3a8fd0"/><path d="M5 9h14M12 3v18" stroke="#3a8fd0" stroke-width="1"/>', 'icon cur');
}

/** Éclat d'âme : flamme violette */
export function shardIcon() {
  return svg('<path d="M12 3c3 4 6 6.5 6 10.5a6 6 0 01-12 0C6 9.5 9 7 12 3z" fill="#c9a2ff" stroke="#7d4fd6"/><path d="M12 10c1.3 1.8 2.5 3 2.5 4.6a2.5 2.5 0 01-5 0c0-1.6 1.2-2.8 2.5-4.6z" fill="#f2e6ff" stroke="none"/>', 'icon cur');
}
