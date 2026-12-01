import { BOND_MAX, BOND_THRESHOLDS, bondLevel, DUOS, type Duo } from '../data/lines';
import type { GameState } from './types';

/** Bonus de stats par niveau de lien (+2 % par niveau, +10 % au maximum) */
export const BOND_STAT_BONUS = 0.02;

export function heroBond(state: GameState, id: string) {
  const points = state.bonds[id] ?? 0;
  const level = bondLevel(points);
  const next = level < BOND_MAX ? BOND_THRESHOLDS[level + 1] : null;
  const prev = BOND_THRESHOLDS[level];
  return { points, level, next, progress: next === null ? 1 : (points - prev) / (next - prev) };
}

/**
 * Ajoute des points de lien aux héros de l'équipe après une victoire.
 * Renvoie les héros qui ont gagné un niveau.
 */
export function gainBond(state: GameState, ids: string[], mvpId: string | null): { id: string; level: number }[] {
  const ups: { id: string; level: number }[] = [];
  for (const id of ids) {
    const before = bondLevel(state.bonds[id] ?? 0);
    state.bonds[id] = (state.bonds[id] ?? 0) + (id === mvpId ? 2 : 1);
    const after = bondLevel(state.bonds[id]);
    if (after > before) ups.push({ id, level: after });
  }
  return ups;
}

/** Duos actifs dans une équipe */
export function activeDuos(team: (string | null)[]): Duo[] {
  const set = new Set(team.filter(Boolean));
  return DUOS.filter((d) => set.has(d.a) && set.has(d.b));
}

export function duosOf(id: string): Duo[] {
  return DUOS.filter((d) => d.a === id || d.b === id);
}
