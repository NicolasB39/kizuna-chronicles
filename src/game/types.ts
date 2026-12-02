import type { FormationId } from './formations';
import type { PetId } from './pets';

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
  /** Éclats d'âme : éveil et ascension des héros */
  shards: number;
  heroes: Record<string, OwnedHero>;
  team: (string | null)[];
  /** Formation : les premiers emplacements de l'équipe forment l'avant */
  formation: FormationId;
  /** Étoiles obtenues par étape (masque : 1 sans K.O., 2 rapide, 4 combo) */
  stageStars: Record<number, number>;
  /** Étape rejouée pour les étoiles (null = progression normale) */
  replay: number | null;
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
  playerName: string;
  /** Héros affiché sur l'accueil */
  favorite: string | null;
  /** Points de lien (affinité) par héros */
  bonds: Record<string, number>;
  /** Scènes déjà vues (histoire, liens) */
  seen: string[];
  expeditions: { date: string; list: Expedition[] };
  /** Succès dont la récompense a été récupérée */
  achievements: string[];
  stats: { urPulls: number; ssrPulls: number; wins: number; bossWins: number; maxCombo: number; expeditions: number };
  settings: { sfx: boolean; music: boolean; vibrate: boolean; notify: boolean; fullMotion: boolean };
  /** Familiers obtenus (niveau) et familier équipé */
  pets: Partial<Record<PetId, number>>;
  pet: PetId | null;
  /** Expérience du compte et dernier niveau récompensé */
  account: { xp: number; rewarded: number };
  /** Titre et cadre choisis pour le profil */
  title: string | null;
  frame: string | null;
  /** Arène : points de la semaine en cours, semaine (clé du lundi), dernière récompense touchée */
  arena: { points: number; week: string; rewardedWeek: string };
  /** Tutoriel des débuts : étapes faites, et terminé (récompense touchée) */
  tutorial: { steps: string[]; done: boolean };
}

export interface Expedition {
  id: string;
  name: string;
  /** Durée en millisecondes */
  dur: number;
  gold: number;
  crystals: number;
  /** Héros envoyés (vide = pas encore partie) */
  heroes: string[];
  start: number;
  claimed: boolean;
}

export const RARITIES: Rarity[] = ['R', 'SR', 'SSR', 'UR'];
export const CLASSES: HeroClass[] = ['atk', 'tank', 'heal', 'sup'];

export const CLASS_LABEL: Record<HeroClass, string> = {
  atk: 'Attaquant',
  tank: 'Tank',
  heal: 'Soigneur',
  sup: 'Soutien',
};
