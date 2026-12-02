import { Battle, type BattleEvent, type Unit } from './battle';
import { DUO_ATK_BONUS } from '../data/lines';
import { activeDuos, gainBond, heroBond } from './bond';
import { buildHeroUnit } from './heroUnit';
import { petBonus } from './pets';
import { FORMATION_BY_ID, rowOf } from './formations';
import { bankIdle } from './idle';
import { track } from './quests';
import { makeWaves, stageInfo, stageReward } from './stages';
import { countStars, earnedStars, starCrystals } from './stars';
import { completeDungeon, DUNGEON_BY_ID, makeDungeonWaves, runsLeft, TIERS, type DungeonRun } from './dungeons';
import { arenaResult, fightsLeft, rivalWaves, type Rival } from './arena';
import { gainXp, XP } from './account';
import { store } from './store';

/**
 * Fait tourner les combats en continu tant que l'appli est ouverte.
 * Les écrans s'abonnent pour afficher l'état et les événements.
 */
type Listener = (battle: Battle | null, events: BattleEvent[]) => void;

export interface Outcome {
  result: 'win' | 'lose';
  gold: number;
  crystals: number;
  /** Héros qui a infligé le plus de dégâts */
  mvp: string | null;
  mvpId: string | null;
  mvpDamage: number;
  totalDamage: number;
  maxCombo: number;
  boss: boolean;
  /** Héros dont le lien a monté d'un niveau */
  bondUps: { id: string; level: number }[];
  /** Étape jouée, étoiles de ce combat (masque) et nombre de nouvelles étoiles */
  stage: number;
  stars: number;
  newStars: number;
  replay: boolean;
  /** Donjon terminé (« Mine d'or · Difficile »), sinon null ; éclats gagnés */
  dungeon: string | null;
  shards: number;
  /** Arène : points gagnés ou perdus (null hors arène) */
  arenaDelta: number | null;
}

/** Étape du combat en cours : l'étape rejouée, sinon la progression */
export function battleStage() {
  return store.s.replay ?? store.s.stage;
}

/** Rejoue une étape déjà franchie pour ses étoiles (null : retour à la progression) */
export function replayStage(stage: number | null) {
  dungeonRun = null;
  arenaRun = null;
  store.s.replay = stage !== null && stage < store.s.stage ? stage : null;
  store.commit();
  restartBattle();
}

/** Donjon en cours (non sauvegardé : fermer l'appli ramène à la progression) */
let dungeonRun: DungeonRun | null = null;

export function currentDungeon() {
  return dungeonRun;
}

/** Lance un donjon s'il reste des victoires possibles aujourd'hui */
export function startDungeon(run: DungeonRun): boolean {
  if (runsLeft(store.s, run.id) <= 0) return false;
  dungeonRun = run;
  arenaRun = null;
  store.s.replay = null;
  store.commit();
  restartBattle();
  return true;
}

/** Combat d'arène en cours (rival affronté) */
let arenaRun: Rival | null = null;

/** Lance un combat d'arène s'il reste des combats aujourd'hui */
export function startArena(r: Rival): boolean {
  if (fightsLeft(store.s) <= 0) return false;
  arenaRun = r;
  dungeonRun = null;
  store.s.replay = null;
  store.commit();
  restartBattle();
  return true;
}

/** Nom du mode spécial en cours (« Mine d'or · Difficile », « Arène · Akira le Rusé »), sinon null */
export function modeLabel(): string | null {
  if (arenaRun) return `Arène · ${arenaRun.name}`;
  if (dungeonRun) return `${DUNGEON_BY_ID[dungeonRun.id].name} · ${TIERS[dungeonRun.tier].name}`;
  return null;
}

let battle: Battle | null = null;
let nextTimer = 0;
let last = 0;
let pausedUntil = 0;
const listeners = new Set<Listener>();
export let lastOutcome: Outcome | null = null;

/** Unité de combat d'un héros de l'équipe, à son emplacement */
function allyUnit(id: string, slot: number): Unit {
  const s = store.s;
  const f = FORMATION_BY_ID[s.formation];
  const row = rowOf(slot, f);
  const duo = activeDuos(s.team).some((d) => d.a === id || d.b === id) ? 1 + DUO_ATK_BONUS : 1;
  return buildHeroUnit(id, {
    uid: `a${slot}`,
    side: 'ally',
    row,
    armor: row === 'front' ? f.frontDr : 0,
    level: s.heroes[id].level,
    stars: s.heroes[id].stars,
    bond: heroBond(s, id).level,
    atkMult: duo * (1 + (row === 'front' ? f.frontAtk : f.backAtk)),
    team: s.team,
    pet: petBonus(s),
    gauge: (slot * 137) % 500,
  });
}

function makeAllies(): Unit[] {
  const s = store.s;
  return s.team.flatMap((id, i) => (id && s.heroes[id] ? [allyUnit(id, i)] : []));
}

export function getBattle() {
  return battle;
}

/** Applique les nouvelles stats d'un héros (niveau gagné) au combat en cours, sans le relancer */
export function refreshHero(id: string) {
  const h = store.s.heroes[id];
  if (!battle || battle.result || !h) return;
  for (const u of battle.units) {
    if (u.heroId !== id || u.hp <= 0 || u.side !== 'ally') continue;
    const st = allyUnit(id, Number(u.uid.slice(1)));
    u.hp = Math.round((u.hp / u.maxHp) * st.maxHp);
    u.maxHp = st.maxHp;
    u.atk = st.atk;
    u.def = st.def;
    u.spd = st.spd;
    u.mods = st.mods;
    u.skill = st.skill;
  }
}

/** Met le combat en pause un instant (cinématique d'ultime) */
export function pauseBattle(ms: number) {
  pausedUntil = Math.max(pausedUntil, performance.now() + ms);
}

/** Le joueur lance l'ultime d'un héros (mode manuel) */
export function castUlt(uid: string): boolean {
  if (!battle) return false;
  const ok = battle.castUlt(uid);
  if (ok) flush();
  return ok;
}

/** (Re)lance le combat de l'étape en cours, par exemple après un changement d'équipe */
export function restartBattle() {
  clearTimeout(nextTimer);
  nextTimer = 0;
  lastOutcome = null;
  pausedUntil = 0;
  // Combat d'arène quitté ou relancé avant la fin (équipe changée, étape rejouée…) : il compte comme une défaite
  if (battleRival && battle && !battle.result) {
    const delta = arenaResult(store.s, battleRival, false);
    arenaRun = null;
    store.commit();
    document.dispatchEvent(new CustomEvent('kizuna-notice', { detail: `Combat d’arène abandonné : compte comme une défaite (${delta} points)` }));
  }
  const allies = makeAllies();
  const waves = arenaRun ? rivalWaves(arenaRun) : dungeonRun ? makeDungeonWaves(store.s, dungeonRun) : makeWaves(battleStage());
  battle = allies.length ? new Battle(allies, waves) : null;
  battleRival = battle ? arenaRun : null;
  if (battle) battle.fury = !!arenaRun;
  emit([]);
}

/** Rival du combat affiché (null hors arène) : sert à repérer un duel abandonné en cours */
let battleRival: Rival | null = null;

function emit(events: BattleEvent[]) {
  listeners.forEach((f) => f(battle, events));
}

export function onBattle(fn: Listener) {
  listeners.add(fn);
  fn(battle, []);
  return () => listeners.delete(fn);
}

function mvpOf(b: Battle): Unit | null {
  let best: Unit | null = null;
  for (const u of b.units) {
    if (u.side === 'ally' && (b.dmgBy[u.uid] ?? 0) > (best ? b.dmgBy[best.uid] ?? 0 : 0)) best = u;
  }
  return best;
}

function finish(b: Battle) {
  const s = store.s;
  const stage = battleStage();
  const replay = s.replay !== null;
  const run = dungeonRun;
  const rival = arenaRun;
  const boss = !run && !rival && stageInfo(stage).boss;
  const mvp = mvpOf(b);
  const totalDamage = b.units.filter((u) => u.side === 'ally').reduce((t, u) => t + (b.dmgBy[u.uid] ?? 0), 0);
  const common = {
    mvp: mvp ? mvp.name.split(' ')[0] : null,
    mvpId: mvp?.heroId ?? null,
    mvpDamage: mvp ? b.dmgBy[mvp.uid] ?? 0 : 0,
    totalDamage,
    maxCombo: b.maxCombo,
    boss,
    stage,
    replay,
    dungeon: modeLabel(),
    arenaDelta: null as number | null,
  };
  s.stats.maxCombo = Math.max(s.stats.maxCombo, b.maxCombo);
  if (run || rival) {
    // Donjon ou arène : leurs propres gains, pas d'étoiles ; le combat suivant reprend la progression
    dungeonRun = null;
    arenaRun = null;
    const win = b.result === 'win';
    let gold = 0;
    let shards = 0;
    if (run && win) {
      ({ gold, shards } = completeDungeon(s, run));
      track(s, 'dungeons');
      gainXp(s, XP.dungeon);
    }
    if (rival) {
      common.arenaDelta = arenaResult(s, rival, win);
      if (win) gainXp(s, XP.arena);
    }
    let bondUps: Outcome['bondUps'] = [];
    if (win) {
      s.stats.wins++;
      track(s, 'wins');
      const ids = b.units.filter((u) => u.side === 'ally' && u.heroId).map((u) => u.heroId!);
      bondUps = gainBond(s, ids, common.mvpId);
    }
    lastOutcome = { result: win ? 'win' : 'lose', gold, crystals: 0, shards, ...common, bondUps, stars: 0, newStars: 0 };
    store.commit();
    nextTimer = window.setTimeout(restartBattle, win ? 4200 : 2500);
    return;
  }
  if (b.result === 'win') {
    const r = stageReward(stage);
    // Étoiles : seules les nouvelles rapportent des cristaux
    const stars = earnedStars(b, boss);
    const prev = s.stageStars[stage] ?? 0;
    const newStars = countStars(stars & ~prev);
    s.stageStars[stage] = prev | stars;
    // En rejeu, l'étape ne rapporte que l'or et les cristaux des nouvelles étoiles
    const crystals = (replay ? 0 : r.crystals) + newStars * starCrystals(boss);
    // Le familier Tanuki marchand augmente l'or des combats
    const gold = Math.round(r.gold * (1 + petBonus(s).gold));
    s.gold += gold;
    s.crystals += crystals;
    gainXp(s, XP.win + (boss ? XP.boss : 0));
    if (!replay) {
      bankIdle(s); // le nouveau taux du coffre ne compte qu'à partir de maintenant
      s.stage++;
    }
    s.stats.wins++;
    if (boss) s.stats.bossWins++;
    track(s, 'wins');
    const ids = b.units.filter((u) => u.side === 'ally' && u.heroId).map((u) => u.heroId!);
    const bondUps = gainBond(s, ids, common.mvpId);
    lastOutcome = { result: 'win', gold, crystals, shards: 0, ...common, bondUps, stars, newStars };
  } else {
    lastOutcome = { result: 'lose', gold: 0, crystals: 0, shards: 0, ...common, bondUps: [], stars: 0, newStars: 0 };
  }
  // Fin du rejeu (victoire ou défaite) : le combat suivant reprend la progression
  s.replay = null;
  store.commit();
  // Après un boss, on laisse le temps de voir le récapitulatif
  nextTimer = window.setTimeout(restartBattle, b.result === 'win' ? (boss ? 4200 : 1800) : 2500);
}

/** Transmet les événements en attente aux écrans, et clôt le combat s'il est fini */
function flush() {
  if (!battle) return;
  const events = battle.events;
  battle.events = [];
  if (battle.result && !lastOutcome) finish(battle);
  emit(events);
}

function frame(now: number) {
  // Plafonne le delta : quand l'appli est en arrière-plan, le combat se met en pause
  const dt = Math.min(250, now - (last || now));
  last = now;
  if (battle && !battle.result && now >= pausedUntil) {
    battle.manual = !store.s.auto;
    battle.advance(dt * store.s.speed);
    flush();
  }
  requestAnimationFrame(frame);
}

export function startRunner() {
  restartBattle();
  requestAnimationFrame(frame);
}
