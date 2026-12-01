import { BOND_MAX, bondLevel } from '../data/lines';
import type { GameState } from './types';

export interface Achievement {
  id: string;
  label: string;
  /** Progression actuelle et objectif */
  goal: (s: GameState) => [number, number];
  crystals: number;
}

const owned = (s: GameState) => Object.keys(s.heroes).length;
const maxLevel = (s: GameState) => Math.max(1, ...Object.values(s.heroes).map((h) => h.level));
const maxBond = (s: GameState) => Math.max(0, ...Object.values(s.bonds).map(bondLevel));

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'pulls-10', label: 'Faire 10 invocations', goal: (s) => [s.pity.total, 10], crystals: 100 },
  { id: 'pulls-100', label: 'Faire 100 invocations', goal: (s) => [s.pity.total, 100], crystals: 500 },
  { id: 'first-ssr', label: 'Obtenir un SSR', goal: (s) => [s.stats.ssrPulls, 1], crystals: 150 },
  { id: 'first-ur', label: 'Obtenir un UR', goal: (s) => [s.stats.urPulls, 1], crystals: 300 },
  { id: 'col-10', label: 'Réunir 10 héros', goal: (s) => [owned(s), 10], crystals: 150 },
  { id: 'col-25', label: 'Réunir 25 héros', goal: (s) => [owned(s), 25], crystals: 400 },
  { id: 'col-54', label: 'Réunir les 54 héros', goal: (s) => [owned(s), 54], crystals: 2000 },
  { id: 'ch-2', label: 'Atteindre le chapitre 2', goal: (s) => [s.stage - 1, 10], crystals: 150 },
  { id: 'ch-4', label: 'Atteindre le chapitre 4', goal: (s) => [s.stage - 1, 30], crystals: 300 },
  { id: 'ch-6', label: 'Atteindre le chapitre 6', goal: (s) => [s.stage - 1, 50], crystals: 600 },
  { id: 'boss-5', label: 'Vaincre 5 boss', goal: (s) => [s.stats.bossWins, 5], crystals: 300 },
  { id: 'combo-20', label: 'Atteindre un combo de 20', goal: (s) => [s.stats.maxCombo, 20], crystals: 150 },
  { id: 'level-30', label: 'Monter un héros au niveau 30', goal: (s) => [maxLevel(s), 30], crystals: 200 },
  { id: 'bond-max', label: 'Atteindre le lien maximum avec un héros', goal: (s) => [maxBond(s), BOND_MAX], crystals: 400 },
  { id: 'exp-10', label: 'Terminer 10 expéditions', goal: (s) => [s.stats.expeditions, 10], crystals: 200 },
];

export function achievementState(s: GameState, a: Achievement) {
  const [cur, goal] = a.goal(s);
  const claimed = s.achievements.includes(a.id);
  return { cur: Math.min(cur, goal), goal, done: cur >= goal, claimed, claimable: cur >= goal && !claimed };
}

export function claimAchievement(s: GameState, id: string) {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a || !achievementState(s, a).claimable) return false;
  s.achievements.push(id);
  s.crystals += a.crystals;
  return true;
}

export function claimableAchievements(s: GameState) {
  return ACHIEVEMENTS.filter((a) => achievementState(s, a).claimable).length;
}
