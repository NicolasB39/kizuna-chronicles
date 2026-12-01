import { CHARS_BY_RARITY } from '../data/characters';
import type { CharacterDef } from './types';

const WEEK = 7 * 24 * 3_600_000;
/** Lundi 5 janvier 2026, 00:00 (heure locale) : point de départ des semaines */
const EPOCH = new Date(2026, 0, 5).getTime();

/** Chance qu'un UR (ou SSR) tiré soit le héros à la une */
export const FEATURED_SHARE = 0.5;

export function weekIndex(now = Date.now()) {
  return Math.floor((now - EPOCH) / WEEK);
}

/** Héros mis en avant cette semaine : un UR et un SSR */
export function featured(now = Date.now()): { ur: CharacterDef; ssr: CharacterDef; endsAt: number } {
  const w = weekIndex(now);
  const ur = CHARS_BY_RARITY.UR[((w % CHARS_BY_RARITY.UR.length) + CHARS_BY_RARITY.UR.length) % CHARS_BY_RARITY.UR.length];
  const ssr = CHARS_BY_RARITY.SSR[((w * 5) % CHARS_BY_RARITY.SSR.length + CHARS_BY_RARITY.SSR.length) % CHARS_BY_RARITY.SSR.length];
  return { ur, ssr, endsAt: EPOCH + (w + 1) * WEEK };
}
