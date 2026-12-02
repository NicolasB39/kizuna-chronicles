import { CHARS_BY_RARITY } from '../data/characters';
import { gainXp, XP } from './account';
import { featured, FEATURED_SHARE } from './featured';
import { MAX_STARS } from './stats';
import type { CharacterDef, GameState, Rarity } from './types';

export const PULL_COST = 150;
export const RATES: Record<Rarity, number> = { UR: 0.01, SSR: 0.04, SR: 0.2, R: 0.75 };
/** SR ou mieux garanti tous les 10 tirages */
export const PITY_SR = 10;
/** UR garanti au 90e tirage */
export const PITY_UR = 90;
/** À partir du 75e tirage, la chance d'UR augmente de 6 points par tirage */
export const SOFT_PITY_UR = 75;
const SOFT_STEP = 0.06;

/** Cristaux rendus quand un doublon arrive sur un héros déjà éveillé au maximum */
export const OVERFLOW_REFUND: Record<Rarity, number> = { R: 15, SR: 50, SSR: 200, UR: 500 };

export interface PullResult {
  def: CharacterDef;
  isNew: boolean;
  /** Nouvel éveil obtenu (0 si nouveau héros) */
  stars: number;
  refund: number;
}

export function urChance(nextPullSinceUR: number): number {
  if (nextPullSinceUR >= PITY_UR) return 1;
  return RATES.UR + Math.max(0, nextPullSinceUR - (SOFT_PITY_UR - 1)) * SOFT_STEP;
}

function rollRarity(p: GameState['pity'], rand: () => number): Rarity {
  const n = p.sinceUR + 1;
  const ur = urChance(n);
  const r = rand();
  let rarity: Rarity;
  if (r < ur) rarity = 'UR';
  else if (r < ur + RATES.SSR) rarity = 'SSR';
  else if (r < ur + RATES.SSR + RATES.SR) rarity = 'SR';
  else rarity = 'R';
  if (rarity === 'R' && p.sinceSR + 1 >= PITY_SR) rarity = 'SR';
  return rarity;
}

/** Effectue `count` tirages et applique les résultats à l'état. Ne vérifie pas le coût. */
export function pull(state: GameState, count: number, rand: () => number = Math.random): PullResult[] {
  const results: PullResult[] = [];
  gainXp(state, XP.pull * count);
  for (let i = 0; i < count; i++) {
    const rarity = rollRarity(state.pity, rand);
    state.pity.total++;
    state.pity.sinceUR = rarity === 'UR' ? 0 : state.pity.sinceUR + 1;
    state.pity.sinceSR = rarity === 'R' ? state.pity.sinceSR + 1 : 0;

    const pool = CHARS_BY_RARITY[rarity];
    // Héros à la une : une chance sur deux quand un UR ou un SSR tombe
    const fe = featured();
    const def =
      rarity === 'UR' && rand() < FEATURED_SHARE
        ? fe.ur
        : rarity === 'SSR' && rand() < FEATURED_SHARE
          ? fe.ssr
          : pool[Math.floor(rand() * pool.length)];
    if (rarity === 'UR') state.stats.urPulls++;
    if (rarity === 'SSR') state.stats.ssrPulls++;
    const owned = state.heroes[def.id];
    if (!owned) {
      state.heroes[def.id] = { id: def.id, level: 1, stars: 0 };
      results.push({ def, isNew: true, stars: 0, refund: 0 });
    } else if (owned.stars < MAX_STARS) {
      owned.stars++;
      results.push({ def, isNew: false, stars: owned.stars, refund: 0 });
    } else {
      const refund = OVERFLOW_REFUND[rarity];
      state.crystals += refund;
      results.push({ def, isNew: false, stars: owned.stars, refund });
    }
  }
  return results;
}
