import type { Battle } from './battle';
import type { GameState } from './types';

/** Trois étoiles par étape, chacune liée à un défi ; stockées en masque de bits (1, 2, 4) */
export const STAR_COMBO = 8;
export function starTimeMs(boss: boolean) {
  return boss ? 120_000 : 60_000;
}

export function starRules(boss: boolean) {
  return ['Aucun héros K.O.', `Victoire en moins de ${starTimeMs(boss) / 1000} s`, `Combo de ${STAR_COMBO} ou plus`];
}

/** Cristaux par nouvelle étoile */
export function starCrystals(boss: boolean) {
  return boss ? 20 : 10;
}

/** Étoiles gagnées par une victoire */
export function earnedStars(b: Battle, boss: boolean): number {
  let mask = 0;
  if (b.units.filter((u) => u.side === 'ally').every((u) => u.hp > 0)) mask |= 1;
  if (b.time <= starTimeMs(boss)) mask |= 2;
  if (b.maxCombo >= STAR_COMBO) mask |= 4;
  return mask;
}

export function countStars(mask: number) {
  return (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
}

export function starsText(mask: number) {
  return [1, 2, 4].map((bit) => (mask & bit ? '★' : '☆')).join('');
}

export function totalStars(s: GameState) {
  return Object.values(s.stageStars).reduce((t, m) => t + countStars(m), 0);
}
