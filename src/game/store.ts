import { CHAR_BY_ID, STARTERS } from '../data/characters';
import { ensureDaily, todayKey } from './quests';
import { FORMATION_BY_ID, sortByRow } from './formations';
export { sortByRow };
import { accountLevel, XP } from './account';
import type { GameState } from './types';

const KEY = 'kizuna-save-v1';

export function defaultState(now = Date.now()): GameState {
  return {
    v: 1,
    savedAt: now,
    gold: 500,
    crystals: 1500,
    shards: 0,
    heroes: Object.fromEntries(STARTERS.map((id) => [id, { id, level: 1, stars: 0 }])),
    team: [...sortByRow(STARTERS), null, null],
    formation: 'wall',
    stageStars: {},
    replay: null,
    stage: 1,
    pity: { sinceSR: 0, sinceUR: 0, total: 0 },
    idleClaimedAt: now,
    idleBank: { gold: 0, crystals: 0 },
    idleBankedAt: now,
    daily: { date: todayKey(), counters: { login: 1 }, claimed: [] },
    speed: 1,
    auto: true,
    playerName: 'Invocateur',
    favorite: null,
    bonds: {},
    seen: [],
    expeditions: { date: '', list: [] },
    achievements: [],
    stats: { urPulls: 0, ssrPulls: 0, wins: 0, bossWins: 0, maxCombo: 0, expeditions: 0 },
    settings: { sfx: true, music: false, vibrate: true, notify: false, fullMotion: true },
    pets: {},
    pet: null,
    account: { xp: 0, rewarded: 1 },
    title: null,
    frame: null,
    arena: { points: 0, week: '', rewardedWeek: '' },
    tutorial: { steps: [], done: false },
  };
}

/** Complète une sauvegarde (ancienne ou importée) avec les champs manquants */
export function normalize(raw: unknown): GameState {
  if (!raw || typeof raw !== 'object' || (raw as GameState).v !== 1) throw new Error('Sauvegarde invalide');
  const r = raw as Partial<GameState>;
  const def = defaultState();
  const s: GameState = { ...def, ...r };
  s.stats = { ...def.stats, ...r.stats };
  s.settings = { ...def.settings, ...r.settings };
  if (s.favorite && !(s.favorite in CHAR_BY_ID)) s.favorite = null;
  // Anciennes sauvegardes sans réserve de coffre : tout le temps écoulé reste à compter
  if (r.idleBankedAt === undefined) s.idleBankedAt = s.idleClaimedAt;
  // Héros disparus du roster (personnage renommé ou supprimé) : on les retire
  s.heroes = Object.fromEntries(Object.entries(s.heroes ?? {}).filter(([id]) => id in CHAR_BY_ID));
  s.team = Array.from({ length: 5 }, (_, i) => s.team?.[i] ?? null).map((id) => (id && s.heroes[id] ? id : null));
  if (!Object.hasOwn(FORMATION_BY_ID, s.formation)) s.formation = 'wall';
  s.stageStars = { ...s.stageStars };
  s.pets = { ...s.pets };
  s.arena = { ...def.arena, ...r.arena };
  s.tutorial = { ...def.tutorial, ...r.tutorial };
  // Sauvegardes d'avant le niveau de compte : expérience reconstituée, sans rattrapage de récompenses
  if (r.account === undefined) {
    const xp = s.stats.wins * XP.win + s.stats.bossWins * XP.boss + s.pity.total * XP.pull + s.stats.expeditions * XP.expedition;
    s.account = { xp, rewarded: accountLevel(xp).level };
  }
  // Joueur déjà avancé : pas de tutoriel des débuts
  if (r.tutorial === undefined && s.stage > 5) s.tutorial = { steps: [], done: true };
  // Un rejeu ne survit pas à la fermeture de l'appli : on reprend la progression
  s.replay = null;
  // Sauvegardes d'avant les formations : tanks devant, soigneurs derrière
  if (r.formation === undefined) s.team = [...sortByRow(s.team.filter((id): id is string => !!id)), ...s.team.filter((id) => !id)];
  return s;
}

function load(): GameState {
  try {
    const txt = localStorage.getItem(KEY);
    if (txt) return normalize(JSON.parse(txt));
  } catch (e) {
    console.warn('Chargement de la sauvegarde impossible', e);
  }
  return defaultState();
}

let state = load();
ensureDaily(state);
const subs = new Set<() => void>();
let saveTimer = 0;

function persist() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Sauvegarde locale impossible', e);
  }
}

export const store = {
  get s(): GameState {
    return state;
  },
  /** À appeler après chaque modification de l'état */
  commit() {
    state.savedAt = Date.now();
    ensureDaily(state);
    if (!saveTimer) saveTimer = window.setTimeout(persist, 1000);
    subs.forEach((f) => f());
  },
  replace(next: GameState) {
    state = normalize(next);
    ensureDaily(state);
    persist();
    subs.forEach((f) => f());
  },
  subscribe(fn: () => void) {
    subs.add(fn);
    return () => subs.delete(fn);
  },
  flush: persist,
};

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') persist();
});
