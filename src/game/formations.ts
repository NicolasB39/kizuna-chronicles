import { CHAR_BY_ID } from '../data/characters';
import type { HeroClass } from './types';

export type FormationId = 'shield' | 'wall' | 'assault';
export type Row = 'front' | 'back';

export interface Formation {
  id: FormationId;
  name: string;
  /** Nombre d'emplacements à l'avant (les premiers de l'équipe) */
  front: number;
  /** Chapitre où la formation se débloque */
  chapter: number;
  /** Dégâts subis en moins par l'avant */
  frontDr: number;
  /** Bonus d'ATQ de l'avant et de l'arrière */
  frontAtk: number;
  backAtk: number;
  bonus: string;
}

export const FORMATIONS: Formation[] = [
  { id: 'wall', name: 'Mur', front: 2, chapter: 1, frontDr: 0, frontAtk: 0, backAtk: 0.1, bonus: 'Arrière : ATQ +10 %' },
  { id: 'shield', name: 'Bouclier', front: 1, chapter: 2, frontDr: 0.2, frontAtk: 0, backAtk: 0, bonus: 'Avant : dégâts subis −20 %' },
  { id: 'assault', name: 'Assaut', front: 3, chapter: 3, frontDr: 0, frontAtk: 0.15, backAtk: 0, bonus: 'Avant : ATQ +15 %' },
];

export const FORMATION_BY_ID = Object.fromEntries(FORMATIONS.map((f) => [f.id, f])) as Record<FormationId, Formation>;

export function rowOf(slot: number, f: Formation): Row {
  return slot < f.front ? 'front' : 'back';
}

/** Ordre de placement conseillé : tanks devant, puis attaquants ; soutiens et soigneurs derrière */
export const CLASS_ORDER: Record<HeroClass, number> = { tank: 0, atk: 1, sup: 2, heal: 3 };

/** Trie des héros pour le placement : tanks, attaquants, soutiens, soigneurs */
export function sortByRow(ids: string[]): string[] {
  return [...ids].sort((a, b) => CLASS_ORDER[CHAR_BY_ID[a].cls] - CLASS_ORDER[CHAR_BY_ID[b].cls]);
}
