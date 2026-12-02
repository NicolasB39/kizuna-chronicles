import type { GameState } from './types';

/** Tutoriel des débuts : cinq étapes cochées automatiquement en jouant */
export const TUTORIAL_STEPS = [
  { id: 'win', label: 'Gagner un combat', hint: 'Onglet Combat : ton équipe se bat toute seule.' },
  { id: 'pull', label: 'Invoquer un héros', hint: 'Onglet Invoquer : tu as des cristaux pour commencer.' },
  { id: 'levelup', label: 'Monter un héros de niveau', hint: 'Onglet Héros : touche un héros, puis « Niveau +1 ».' },
  { id: 'team', label: 'Changer ton équipe', hint: 'Onglet Équipe : touche un emplacement ou « Équipe auto ».' },
  { id: 'chest', label: 'Ouvrir le coffre de patrouille', hint: 'Onglet Combat : le coffre se remplit même appli fermée.' },
] as const;
export type TutorialStep = (typeof TUTORIAL_STEPS)[number]['id'];

export const TUTORIAL_REWARD = { crystals: 300, shards: 30 };

export function markStep(s: GameState, step: TutorialStep) {
  if (!s.tutorial.done && !s.tutorial.steps.includes(step)) s.tutorial.steps.push(step);
}

export function tutorialComplete(s: GameState) {
  return TUTORIAL_STEPS.every((t) => s.tutorial.steps.includes(t.id));
}

export function claimTutorial(s: GameState) {
  if (s.tutorial.done || !tutorialComplete(s)) return false;
  s.tutorial.done = true;
  s.crystals += TUTORIAL_REWARD.crystals;
  s.shards += TUTORIAL_REWARD.shards;
  return true;
}
