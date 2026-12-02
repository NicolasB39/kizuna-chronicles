import { CHAR_BY_ID, CHARACTERS } from '../data/characters';
import type { Unit } from './battle';
import { FORMATION_BY_ID, rowOf, sortByRow } from './formations';
import { buildHeroUnit } from './heroUnit';
import { ensureDaily, todayKey } from './quests';
import { heroStats, ownedPower, power } from './stats';
import type { GameState } from './types';

/**
 * Arène : des équipes rivales générées autour de ta puissance. Cinq combats par jour,
 * des points chaque victoire, une récompense chaque lundi selon ton rang de la semaine.
 */
export const ARENA_FIGHTS = 5;
export const ARENA_LOSS = 10;

export const RIVAL_LEVELS = [
  { name: 'Prudent', factor: 0.85, points: 15 },
  { name: 'Équilibré', factor: 1, points: 25 },
  { name: 'Audacieux', factor: 1.15, points: 35 },
] as const;

export const RANKS = [
  { name: 'Bronze', min: 0, crystals: 100, shards: 10, color: '#d79a6a' },
  { name: 'Argent', min: 150, crystals: 200, shards: 20, color: '#cfd8e8' },
  { name: 'Or', min: 400, crystals: 350, shards: 40, color: '#ffd36e' },
  { name: 'Platine', min: 800, crystals: 550, shards: 60, color: '#7ff0dc' },
  { name: 'Diamant', min: 1300, crystals: 800, shards: 100, color: '#b18cff' },
] as const;

const RIVAL_NAMES = ['Akira le Rusé', 'Mei la Tempête', 'Ryo des Cendres', 'Yuna l’Étoilée', 'Kaede l’Indomptable', 'Sho le Silencieux', 'Hikaru des Neiges', 'Nozomi la Brave', 'Daigo le Roc', 'Suzu la Rieuse'];

export interface Rival {
  name: string;
  level: number;
  stars: number;
  ids: string[];
  difficulty: number;
  power: number;
}

export function rankOf(points: number) {
  return [...RANKS].reverse().find((r) => points >= r.min) ?? RANKS[0];
}

/** Clé du lundi de la semaine */
export function weekKey(d = new Date()) {
  const m = new Date(d);
  m.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return todayKey(m);
}

/** Nouvelle semaine : verse la récompense du rang atteint et remet les points à zéro */
export function ensureArenaWeek(s: GameState): (typeof RANKS)[number] | null {
  const week = weekKey();
  if (s.arena.week === week) return null;
  let reward: (typeof RANKS)[number] | null = null;
  if (s.arena.week && s.arena.rewardedWeek !== s.arena.week && s.arena.points > 0) {
    reward = rankOf(s.arena.points);
    s.crystals += reward.crystals;
    s.shards += reward.shards;
    s.arena.rewardedWeek = s.arena.week;
  }
  s.arena.week = week;
  s.arena.points = 0;
  return reward;
}

export function fightsLeft(s: GameState) {
  ensureDaily(s);
  return Math.max(0, ARENA_FIGHTS - (s.daily.counters.arena ?? 0));
}

export function teamPower(s: GameState) {
  return s.team.reduce((t, id) => t + (id && s.heroes[id] ? ownedPower(s.heroes[id]) : 0), 0);
}

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Les trois rivaux proposés ; ils changent après chaque combat */
export function rivals(s: GameState): Rival[] {
  ensureDaily(s);
  const target = Math.max(1, teamPower(s));
  const size = Math.max(3, s.team.filter(Boolean).length);
  return RIVAL_LEVELS.map((lv, k) => {
    let seed = hash(`${todayKey()}-${s.daily.counters.arena ?? 0}-${k}`);
    const next = () => (seed = Math.imul(seed ^ (seed >>> 15), 2246822507) >>> 0) / 4294967296;
    const pool = [...CHARACTERS];
    const ids: string[] = [];
    while (ids.length < size) ids.push(pool.splice(Math.floor(next() * pool.length), 1)[0].id);
    const stars = Math.min(10, Math.max(0, Math.round(next() * 3) + Math.floor(target / 40000)));
    // Niveau cherché par dichotomie : la puissance de l'équipe rivale vise celle du joueur × facteur
    const teamPw = (level: number) => ids.reduce((t, id) => t + power(heroStats(CHAR_BY_ID[id], level, stars)), 0);
    let lo = 1;
    let hi = 130;
    while (lo < hi) {
      const mid = Math.floor((lo + hi + 1) / 2);
      if (teamPw(mid) <= target * lv.factor) lo = mid;
      else hi = mid - 1;
    }
    const level = lo;
    const pw = teamPw(level);
    return { name: RIVAL_NAMES[seed % RIVAL_NAMES.length], level, stars, ids: sortByRow(ids), difficulty: k, power: pw };
  });
}

/** Unités de l'équipe rivale (formation Mur, talents et factions compris) */
export function rivalWaves(r: Rival): Unit[][] {
  const f = FORMATION_BY_ID.wall;
  return [
    r.ids.map((id, i) =>
      buildHeroUnit(id, { uid: `e0-${i}`, side: 'enemy', row: rowOf(i, f), armor: 0, level: r.level, stars: r.stars, team: r.ids, gauge: (i * 173) % 600 }),
    ),
  ];
}

/** Résultat d'un combat d'arène : points gagnés ou perdus */
export function arenaResult(s: GameState, r: Rival, win: boolean) {
  ensureDaily(s);
  s.daily.counters.arena = (s.daily.counters.arena ?? 0) + 1;
  const delta = win ? RIVAL_LEVELS[r.difficulty].points : -Math.min(ARENA_LOSS, s.arena.points);
  s.arena.points += delta;
  return delta;
}
