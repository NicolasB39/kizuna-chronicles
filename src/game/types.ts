export type Rarity = 'R' | 'SR' | 'SSR' | 'UR';
export type HeroClass = 'atk' | 'tank' | 'heal' | 'sup';
export type SkillKind = 'strike' | 'storm' | 'guard' | 'heal' | 'anthem';

export interface Stats {
  hp: number;
  atk: number;
  def: number;
  spd: number;
}

export interface SkillDef {
  kind: SkillKind;
  name: string;
  /** Multiplicateur lié à la rareté */
  power: number;
}

export interface CharacterDef {
  id: string;
  name: string;
  title: string;
  cls: HeroClass;
  rarity: Rarity;
  base: Stats;
  skill: SkillDef;
}

export interface OwnedHero {
  id: string;
  level: number;
  /** Niveau d'éveil, 0 à 5 */
  stars: number;
}

export interface GameState {
  v: 1;
  savedAt: number;
  gold: number;
  crystals: number;
  heroes: Record<string, OwnedHero>;
  team: (string | null)[];
  /** Étape en cours de combat (la plus haute étape battue = stage - 1) */
  stage: number;
  pity: { sinceSR: number; sinceUR: number; total: number };
  /** Dernière ouverture du coffre (point de départ du plafond de 12 h) */
  idleClaimedAt: number;
  /** Gains déjà comptés au taux des étapes précédentes, jusqu'à `idleBankedAt` */
  idleBank: { gold: number; crystals: number };
  idleBankedAt: number;
  daily: { date: string; counters: Record<string, number>; claimed: string[] };
  speed: 1 | 2 | 3;
  /** Mode AUTO : les ultimes partent seuls. Sinon le joueur les lance. */
  auto: boolean;
}

export const RARITIES: Rarity[] = ['R', 'SR', 'SSR', 'UR'];
export const CLASSES: HeroClass[] = ['atk', 'tank', 'heal', 'sup'];

export const CLASS_LABEL: Record<HeroClass, string> = {
  atk: 'Attaquant',
  tank: 'Tank',
  heal: 'Soigneur',
  sup: 'Soutien',
};
