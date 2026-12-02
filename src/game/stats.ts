import { CHAR_BY_ID } from '../data/characters';
import type { CharacterDef, GameState, OwnedHero, Rarity, Stats } from './types';

/** Éveil par les doublons : jusqu'à 5★ */
export const MAX_STARS = 5;
/** Avec les éclats d'âme : éveil jusqu'à 5★, puis ascension jusqu'à 10 (◆) */
export const MAX_ASCENSION = 10;

const SHARD_BASE: Record<Rarity, number> = { R: 20, SR: 40, SSR: 70, UR: 100 };

/** Éclats d'âme pour passer de `stars` à `stars + 1` (l'ascension coûte 50 % de plus) */
export function awakenCost(def: CharacterDef, stars: number): number {
  const base = SHARD_BASE[def.rarity] * (stars + 1);
  return Math.round(stars >= MAX_STARS ? base * 1.5 : base);
}

export function canAwaken(s: GameState, id: string): boolean {
  const h = s.heroes[id];
  return !!h && h.stars < MAX_ASCENSION && s.shards >= awakenCost(CHAR_BY_ID[id], h.stars);
}

/** Éveille (ou fait monter en ascension) un héros avec des éclats d'âme */
export function awaken(s: GameState, id: string): boolean {
  if (!canAwaken(s, id)) return false;
  const h = s.heroes[id];
  s.shards -= awakenCost(CHAR_BY_ID[id], h.stars);
  h.stars++;
  return true;
}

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
