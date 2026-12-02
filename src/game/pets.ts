import { goldGrowth } from './stages';
import type { GameState } from './types';

/** Familiers : un compagnon par équipe, avec un bonus passif qui grandit avec son niveau */
export type PetId = 'kitsune' | 'tanuki' | 'koi' | 'tengu' | 'neko' | 'hotaru';

export interface Pet {
  id: PetId;
  name: string;
  emoji: string;
  /** Effet : valeur au niveau 1, puis gain par niveau */
  effect: 'atk' | 'gold' | 'hp' | 'spd' | 'crit' | 'energy';
  base: number;
  perLevel: number;
  format: (v: number) => string;
}

const pct = (v: number) => `${Math.round(v * 100)} %`;

export const PETS: Pet[] = [
  { id: 'kitsune', name: 'Renard des flammes', emoji: '🦊', effect: 'atk', base: 0.04, perLevel: 0.006, format: (v) => `ATQ de l’équipe +${pct(v)}` },
  { id: 'koi', name: 'Carpe-dragon', emoji: '🐉', effect: 'hp', base: 0.05, perLevel: 0.007, format: (v) => `PV de l’équipe +${pct(v)}` },
  { id: 'neko', name: 'Chat porte-bonheur', emoji: '🐱', effect: 'crit', base: 0.03, perLevel: 0.005, format: (v) => `Critique de l’équipe +${pct(v)}` },
  { id: 'tengu', name: 'Petit tengu', emoji: '👺', effect: 'spd', base: 3, perLevel: 0.7, format: (v) => `VIT de l’équipe +${Math.round(v)}` },
  { id: 'hotaru', name: 'Luciole sacrée', emoji: '✨', effect: 'energy', base: 10, perLevel: 3, format: (v) => `Énergie de départ +${Math.round(v)}` },
  { id: 'tanuki', name: 'Tanuki marchand', emoji: '🦝', effect: 'gold', base: 0.08, perLevel: 0.015, format: (v) => `Or des combats +${pct(v)}` },
];
export const PET_BY_ID = Object.fromEntries(PETS.map((p) => [p.id, p])) as Record<PetId, Pet>;
export const PET_MAX_LEVEL = 10;

export function petValue(p: Pet, level: number) {
  return p.base + p.perLevel * (level - 1);
}

/** Coût en or du niveau suivant : suit la progression, comme les autres prix */
export function petLevelCost(s: GameState, level: number) {
  return Math.round(400 * level * goldGrowth(s.stage));
}

/** Bonus du familier équipé */
export function petBonus(s: GameState) {
  const b = { atk: 0, gold: 0, hp: 0, spd: 0, crit: 0, energy: 0 };
  const id = s.pet;
  if (id && s.pets[id]) b[PET_BY_ID[id].effect] = petValue(PET_BY_ID[id], s.pets[id]);
  return b;
}

export function levelUpPet(s: GameState, id: PetId): boolean {
  const lv = s.pets[id];
  if (!lv || lv >= PET_MAX_LEVEL) return false;
  const cost = petLevelCost(s, lv);
  if (s.gold < cost) return false;
  s.gold -= cost;
  s.pets[id] = lv + 1;
  return true;
}

/**
 * Une expédition peut ramener un nouveau familier (plus souvent pour les longues).
 * Renvoie le familier trouvé, ou null.
 */
export function rollPet(s: GameState, durH: number, rand = Math.random): Pet | null {
  const missing = PETS.filter((p) => !s.pets[p.id]);
  // Le tout premier familier est garanti ; ensuite, plus l'expédition est longue, plus c'est probable
  const first = !Object.keys(s.pets).length;
  if (!missing.length || (!first && rand() > Math.min(0.45, 0.06 * durH))) return null;
  const pet = missing[Math.floor(rand() * missing.length)];
  s.pets[pet.id] = 1;
  if (!s.pet) s.pet = pet.id;
  return pet;
}
