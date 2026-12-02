import { gainXp, isUnlocked, XP } from './account';
import { markStep, type TutorialStep } from './tutorial';
import type { GameState } from './types';

export type QuestKey = 'login' | 'pulls' | 'wins' | 'levelups' | 'chest' | 'dungeons';

export interface Quest {
  key: QuestKey;
  label: string;
  target: number;
  reward: { gold?: number; crystals?: number };
}

export const QUESTS: Quest[] = [
  { key: 'login', label: 'Se connecter', target: 1, reward: { crystals: 100 } },
  { key: 'pulls', label: 'Faire 5 invocations', target: 5, reward: { crystals: 150 } },
  { key: 'wins', label: 'Gagner 5 combats', target: 5, reward: { crystals: 100 } },
  { key: 'levelups', label: 'Monter 10 niveaux de héros', target: 10, reward: { gold: 3000 } },
  { key: 'chest', label: 'Ouvrir le coffre de patrouille', target: 1, reward: { crystals: 50 } },
  { key: 'dungeons', label: 'Terminer 2 donjons', target: 2, reward: { crystals: 100 } },
];
export const ALL_DONE_REWARD = { crystals: 200 };

export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Réinitialise les quêtes si on a changé de jour */
export function ensureDaily(state: GameState) {
  const today = todayKey();
  if (state.daily.date !== today) state.daily = { date: today, counters: { login: 1 }, claimed: [] };
}

const TUTORIAL_OF: Partial<Record<QuestKey, TutorialStep>> = { wins: 'win', pulls: 'pull', levelups: 'levelup', chest: 'chest' };

export function track(state: GameState, key: QuestKey, n = 1) {
  ensureDaily(state);
  const step = TUTORIAL_OF[key];
  if (step) markStep(state, step);
  state.daily.counters[key] = (state.daily.counters[key] ?? 0) + n;
}

export function progress(state: GameState, q: Quest) {
  return Math.min(q.target, state.daily.counters[q.key] ?? 0);
}

export function canClaim(state: GameState, q: Quest) {
  return progress(state, q) >= q.target && !state.daily.claimed.includes(q.key);
}

export function claim(state: GameState, q: Quest) {
  if (!canClaim(state, q)) return;
  state.daily.claimed.push(q.key);
  gainXp(state, XP.quest);
  state.gold += q.reward.gold ?? 0;
  state.crystals += q.reward.crystals ?? 0;
}

export function allDone(state: GameState) {
  return activeQuests(state).every((q) => state.daily.claimed.includes(q.key));
}

export function claimAllDone(state: GameState) {
  if (!allDone(state) || state.daily.claimed.includes('all')) return;
  state.daily.claimed.push('all');
  state.crystals += ALL_DONE_REWARD.crystals;
}

/** Nombre de récompenses à récupérer (pour la pastille de l'onglet) */
export function claimableCount(state: GameState) {
  ensureDaily(state);
  const n = activeQuests(state).filter((q) => canClaim(state, q)).length;
  return n + (allDone(state) && !state.daily.claimed.includes('all') ? 1 : 0);
}

/** Quêtes du jour réellement faisables : celle des donjons attend leur déblocage */
export function activeQuests(state: GameState): Quest[] {
  return QUESTS.filter((q) => q.key !== 'dungeons' || isUnlocked(state, 'dungeons'));
}
