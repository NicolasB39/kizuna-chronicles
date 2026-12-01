import { CHAR_BY_ID } from '../data/characters';
import { Battle, freshStatus, type BattleEvent, type Unit } from './battle';
import { bankIdle } from './idle';
import { track } from './quests';
import { makeWaves, stageReward } from './stages';
import { heroStats } from './stats';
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
}

let battle: Battle | null = null;
let nextTimer = 0;
let last = 0;
let pausedUntil = 0;
const listeners = new Set<Listener>();
export let lastOutcome: Outcome | null = null;

function makeAllies(): Unit[] {
  const s = store.s;
  return s.team.flatMap((id, i) => {
    if (!id || !s.heroes[id]) return [];
    const h = s.heroes[id];
    const def = CHAR_BY_ID[id];
    const st = heroStats(def, h.level, h.stars);
    return [{
      uid: `a${i}`,
      side: 'ally' as const,
      name: def.name,
      cls: def.cls,
      heroId: id,
      maxHp: st.hp,
      hp: st.hp,
      atk: st.atk,
      def: st.def,
      spd: st.spd,
      gauge: (i * 137) % 500,
      energy: 0,
      skill: def.skill,
      ...freshStatus(),
    }];
  });
}

export function getBattle() {
  return battle;
}

/** Applique les nouvelles stats d'un héros (niveau gagné) au combat en cours, sans le relancer */
export function refreshHero(id: string) {
  const h = store.s.heroes[id];
  if (!battle || battle.result || !h) return;
  const st = heroStats(CHAR_BY_ID[id], h.level, h.stars);
  for (const u of battle.units) {
    if (u.heroId !== id || u.hp <= 0) continue;
    u.hp = Math.round((u.hp / u.maxHp) * st.hp);
    u.maxHp = st.hp;
    u.atk = st.atk;
    u.def = st.def;
    u.spd = st.spd;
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
  const allies = makeAllies();
  battle = allies.length ? new Battle(allies, makeWaves(store.s.stage)) : null;
  emit([]);
}

function emit(events: BattleEvent[]) {
  listeners.forEach((f) => f(battle, events));
}

export function onBattle(fn: Listener) {
  listeners.add(fn);
  fn(battle, []);
  return () => listeners.delete(fn);
}

function mvpOf(b: Battle): string | null {
  let best: Unit | null = null;
  for (const u of b.units) {
    if (u.side === 'ally' && (b.dmgBy[u.uid] ?? 0) > (best ? b.dmgBy[best.uid] ?? 0 : 0)) best = u;
  }
  return best ? best.name.split(' ')[0] : null;
}

function finish(b: Battle) {
  const s = store.s;
  if (b.result === 'win') {
    const r = stageReward(s.stage);
    s.gold += r.gold;
    s.crystals += r.crystals;
    bankIdle(s); // le nouveau taux du coffre ne compte qu'à partir de maintenant
    s.stage++;
    track(s, 'wins');
    lastOutcome = { result: 'win', ...r, mvp: mvpOf(b) };
  } else {
    lastOutcome = { result: 'lose', gold: 0, crystals: 0, mvp: null };
  }
  store.commit();
  nextTimer = window.setTimeout(restartBattle, b.result === 'win' ? 1800 : 2500);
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
