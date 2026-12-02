import type { GameState } from './types';

/** Expérience du compte par action */
export const XP = { win: 10, boss: 30, pull: 5, expedition: 20, quest: 20, dungeon: 25, arena: 15 } as const;

/** Expérience pour passer du niveau `level` au suivant */
export function xpToNext(level: number) {
  return 50 + 25 * level;
}

export function accountLevel(xp: number) {
  let level = 1;
  let rest = xp;
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level++;
  }
  return { level, into: rest, need: xpToNext(level) };
}

/** Récompense en cristaux en atteignant un niveau */
export function levelReward(level: number) {
  return 50 + 10 * level;
}

/** Fonctions débloquées par le niveau de compte */
export const UNLOCKS = {
  shop: { level: 3, name: 'Boutique' },
  dungeons: { level: 5, name: 'Donjons' },
  pets: { level: 6, name: 'Familiers' },
  arena: { level: 8, name: 'Arène' },
} as const;
export type Feature = keyof typeof UNLOCKS;

export function isUnlocked(s: GameState, f: Feature) {
  return accountLevel(s.account.xp).level >= UNLOCKS[f].level;
}

/** Cadres de profil : débloqués par le niveau de compte */
export const FRAMES = [
  { id: 'petals', name: 'Pétales', level: 5 },
  { id: 'gold', name: 'Or impérial', level: 10 },
  { id: 'moon', name: 'Clair de lune', level: 20 },
  { id: 'aurora', name: 'Aurore', level: 30 },
] as const;

/**
 * Ajoute de l'expérience ; verse les cristaux des niveaux atteints.
 * Renvoie les niveaux gagnés (pour les annoncer).
 */
export function gainXp(s: GameState, amount: number): number[] {
  s.account.xp += amount;
  const { level } = accountLevel(s.account.xp);
  const ups: number[] = [];
  while (s.account.rewarded < level) {
    s.account.rewarded++;
    s.crystals += levelReward(s.account.rewarded);
    ups.push(s.account.rewarded);
  }
  return ups;
}
