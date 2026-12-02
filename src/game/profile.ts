import { accountLevel, FRAMES } from './account';
import { ACHIEVEMENTS, achievementState } from './achievements';
import type { GameState } from './types';

/** Titres de profil : chacun est débloqué par un succès accompli */
const TITLE_OF: Record<string, string> = {
  'pulls-10': 'Invocateur·rice en herbe',
  'pulls-100': 'Maître des portails',
  'first-ssr': 'Main chanceuse',
  'first-ur': 'Élu·e des étoiles',
  'col-10': 'Rassembleur·se',
  'col-25': 'Collectionneur·se',
  'col-54': 'Gardien·ne de tous les liens',
  'ch-2': 'Voyageur·se',
  'ch-4': 'Marcheur·se des cimes',
  'ch-6': 'Héros de la cité nocturne',
  'boss-5': 'Briseur·se de boss',
  'combo-20': 'Virtuose du combo',
  'level-30': 'Mentor',
  'bond-max': 'Âme sœur',
  'exp-10': 'Explorateur·rice',
};

export const DEFAULT_TITLE = 'Invocateur·rice';

export function unlockedTitles(s: GameState): string[] {
  return ACHIEVEMENTS.filter((a) => TITLE_OF[a.id] && achievementState(s, a).done).map((a) => TITLE_OF[a.id]);
}

/** Titre affiché : celui choisi s'il est toujours débloqué */
export function currentTitle(s: GameState) {
  return s.title && unlockedTitles(s).includes(s.title) ? s.title : DEFAULT_TITLE;
}

export function unlockedFrames(s: GameState) {
  const lv = accountLevel(s.account.xp).level;
  return FRAMES.filter((f) => lv >= f.level);
}

export function currentFrame(s: GameState) {
  return s.frame && unlockedFrames(s).some((f) => f.id === s.frame) ? s.frame : null;
}

/** Nombre de titres existants (pour l'affichage « 3/15 ») */
export const TITLE_COUNT = Object.keys(TITLE_OF).length;
