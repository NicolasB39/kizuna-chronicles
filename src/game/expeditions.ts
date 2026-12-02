import { EXPEDITION_NAMES } from '../data/lines';
import { todayKey } from './quests';
import { goldGrowth } from './stages';
import { gainXp, isUnlocked, XP } from './account';
import { rollPet } from './pets';
import type { Expedition, GameState } from './types';

const H = 3_600_000;
/** Trois missions par jour : courte, moyenne, longue */
const KINDS = [
  { dur: 1 * H, crystals: 15, goldMin: 60 },
  { dur: 4 * H, crystals: 50, goldMin: 240 },
  { dur: 8 * H, crystals: 110, goldMin: 480 },
];
export const EXPEDITION_SIZE = 2;

function hash(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** Génère les missions du jour (les missions en cours sont conservées) */
export function ensureExpeditions(state: GameState) {
  const date = todayKey();
  if (state.expeditions.date === date) return;
  const running = state.expeditions.list.filter((e) => e.heroes.length && !e.claimed);
  const seed = hash(date);
  const fresh: Expedition[] = KINDS.map((k, i) => ({
    id: `${date}-${i}`,
    name: EXPEDITION_NAMES[(seed + i * 5) % EXPEDITION_NAMES.length],
    dur: k.dur,
    // Environ la moitié de ce que rapporte le coffre de patrouille sur la même durée
    gold: Math.round(10 * goldGrowth(state.stage) * k.goldMin),
    crystals: k.crystals,
    heroes: [],
    start: 0,
    claimed: false,
  }));
  state.expeditions = { date, list: [...running, ...fresh] };
}

export function busyHeroes(state: GameState): Set<string> {
  return new Set(state.expeditions.list.filter((e) => e.heroes.length && !e.claimed).flatMap((e) => e.heroes));
}

export function expeditionDone(e: Expedition, now = Date.now()) {
  return e.heroes.length > 0 && !e.claimed && now - e.start >= e.dur;
}

export function startExpedition(state: GameState, id: string, heroes: string[], now = Date.now()) {
  const e = state.expeditions.list.find((x) => x.id === id);
  if (!e || e.heroes.length || heroes.length !== EXPEDITION_SIZE) return;
  e.heroes = heroes;
  e.start = now;
}

export function claimExpedition(state: GameState, id: string) {
  const e = state.expeditions.list.find((x) => x.id === id);
  if (!e || !expeditionDone(e)) return null;
  e.claimed = true;
  state.gold += e.gold;
  state.crystals += e.crystals;
  state.stats.expeditions++;
  // Partir ensemble rapproche aussi
  for (const h of e.heroes) state.bonds[h] = (state.bonds[h] ?? 0) + 1;
  gainXp(state, XP.expedition);
  // Les expéditions peuvent ramener un familier (une fois les familiers débloqués)
  const pet = isUnlocked(state, 'pets') ? rollPet(state, e.dur / 3_600_000) : null;
  return { ...e, pet };
}

export function doneCount(state: GameState) {
  return state.expeditions.list.filter((e) => expeditionDone(e)).length;
}
