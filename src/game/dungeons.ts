import type { Unit } from './battle';
import { ensureDaily } from './quests';
import { goldGrowth, makeEnemy } from './stages';
import type { GameState } from './types';

export type DungeonId = 'gold' | 'soul';

export interface Dungeon {
  id: DungeonId;
  name: string;
  reward: string;
  /** Jours de la semaine où les gains sont augmentés (0 = dimanche) */
  bonusDays: number[];
}

export const DUNGEONS: Dungeon[] = [
  { id: 'gold', name: 'Mine d’or', reward: 'Beaucoup d’or', bonusDays: [0, 1, 3, 5] },
  { id: 'soul', name: 'Sanctuaire des âmes', reward: 'Éclats d’âme (éveil et ascension)', bonusDays: [0, 2, 4, 6] },
];
export const DUNGEON_BY_ID = Object.fromEntries(DUNGEONS.map((d) => [d.id, d])) as Record<DungeonId, Dungeon>;

/** Difficultés : écart avec l'étape en cours et multiplicateur de gains */
export const TIERS = [
  { name: 'Normal', offset: -8, mult: 1 },
  { name: 'Difficile', offset: -2, mult: 1.6 },
  { name: 'Extrême', offset: 4, mult: 2.4 },
] as const;

/** Victoires par donjon et par jour (les défaites ne comptent pas) */
export const DAILY_RUNS = 3;
export const BONUS_MULT = 1.5;

export interface DungeonRun {
  id: DungeonId;
  tier: number;
}

const runsKey = (id: DungeonId) => `dungeon-${id}`;

export function runsLeft(s: GameState, id: DungeonId) {
  ensureDaily(s);
  return Math.max(0, DAILY_RUNS - (s.daily.counters[runsKey(id)] ?? 0));
}

export function isBonusDay(id: DungeonId, d = new Date()) {
  return DUNGEON_BY_ID[id].bonusDays.includes(d.getDay());
}

/** Étape de référence d'un donjon : suit ta progression */
export function dungeonStage(s: GameState, tier: number) {
  return Math.max(1, s.stage - 1 + TIERS[tier].offset);
}

export function dungeonReward(s: GameState, run: DungeonRun) {
  const stage = dungeonStage(s, run.tier);
  const m = TIERS[run.tier].mult * (isBonusDay(run.id) ? BONUS_MULT : 1);
  return run.id === 'gold' ? { gold: Math.round(40 * goldGrowth(stage) * 6 * m), shards: 0 } : { gold: 0, shards: Math.round(30 * m) };
}

/** Enregistre une victoire et verse les gains */
export function completeDungeon(s: GameState, run: DungeonRun) {
  const r = dungeonReward(s, run);
  ensureDaily(s);
  s.daily.counters[runsKey(run.id)] = (s.daily.counters[runsKey(run.id)] ?? 0) + 1;
  s.gold += r.gold;
  s.shards += r.shards;
  return r;
}

/**
 * Vagues d'un donjon. Mine d'or : golems robustes puis le Roi des golems.
 * Sanctuaire : esprits avec un guérisseur et un archer, puis le Gardien des âmes.
 */
export function makeDungeonWaves(s: GameState, run: DungeonRun): Unit[][] {
  const stage = dungeonStage(s, run.tier);
  if (run.id === 'gold') {
    const names = ['Golem d’or', 'Golem d’or', 'Golem de cuivre', 'Golem de cuivre'];
    return [
      names.map((name, i) => makeEnemy({ stage, wave: 0, i, n: names.length, name, mult: 0.85, hpMult: 1.1, atkMult: 0.8, role: i === 0 ? 'guardian' : undefined })),
      [makeEnemy({ stage, wave: 1, i: 0, n: 1, name: 'Roi des golems', boss: true, mult: 0.7, charge: 'Avalanche d’or' })],
    ];
  }
  const names = ['Esprit errant', 'Esprit errant', 'Feu follet', 'Âme gardienne'];
  const roles = [undefined, undefined, 'archer', 'healer'] as const;
  return [
    names.map((name, i) => makeEnemy({ stage, wave: 0, i, n: names.length, name, mult: 0.85, role: roles[i] })),
    [makeEnemy({ stage, wave: 1, i: 0, n: 1, name: 'Gardien des âmes', boss: true, mult: 0.8, charge: 'Requiem' })],
  ];
}
