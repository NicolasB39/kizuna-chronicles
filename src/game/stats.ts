import { CHAR_BY_ID } from '../data/characters';
import type { CharacterDef, OwnedHero, Rarity, Stats } from './types';

export const MAX_STARS = 5;

export function maxLevel(stars: number): number {
  return 30 + 10 * stars;
}

export function heroStats(def: CharacterDef, level: number, stars: number): Stats {
  const m = (1 + 0.09 * (level - 1)) * (1 + 0.12 * stars);
  return {
    hp: Math.round(def.base.hp * m),
    atk: Math.round(def.base.atk * m),
    def: Math.round(def.base.def * m),
    spd: def.base.spd + stars * 2,
  };
}

export function power(s: Stats): number {
  return Math.round(s.hp / 10 + s.atk * 2 + s.def * 1.5 + s.spd);
}

export function ownedPower(h: OwnedHero): number {
  return power(heroStats(CHAR_BY_ID[h.id], h.level, h.stars));
}

const COST_MULT: Record<Rarity, number> = { R: 1, SR: 1.2, SSR: 1.5, UR: 2 };

/** Coût en or pour passer du niveau `level` à `level + 1` */
export function levelCost(def: CharacterDef, level: number): number {
  return Math.round(30 * Math.pow(level, 1.6) * COST_MULT[def.rarity]);
}
