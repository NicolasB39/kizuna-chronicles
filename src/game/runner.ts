import { CHAR_BY_ID } from '../data/characters';
import { Battle, type BattleEvent, type Unit } from './battle';
import { bankIdle } from './idle';
import { track } from './quests';
import { makeEnemies, stageReward } from './stages';
import { heroStats } from './stats';
import { store } from './store';

/**
 * Fait tourner les combats en continu tant que l'appli est ouverte.
 * Les écrans s'abonnent pour afficher l'état et les événements.
 */
type Listener = (battle: Battle | null, events: BattleEvent[]) => void;

let battle: Battle | null = null;
let nextTimer = 0;
let last = 0;
const listeners = new Set<Listener>();
export let lastOutcome: { result: 'win' | 'lose'; gold: number; crystals: number } | null = null;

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
      tauntUntil: 0,
      drUntil: 0,
      dr: 0,
      buffUntil: 0,
      buff: 0,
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

/** (Re)lance le combat de l'étape en cours, par exemple après un changement d'équipe */
export function restartBattle() {
  clearTimeout(nextTimer);
  nextTimer = 0;
  lastOutcome = null;
  const allies = makeAllies();
  battle = allies.length ? new Battle([...allies, ...makeEnemies(store.s.stage)]) : null;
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

function finish(b: Battle) {
  const s = store.s;
  if (b.result === 'win') {
    const r = stageReward(s.stage);
    s.gold += r.gold;
    s.crystals += r.crystals;
    bankIdle(s); // le nouveau taux du coffre ne compte qu'à partir de maintenant
    s.stage++;
    track(s, 'wins');
    lastOutcome = { result: 'win', ...r };
  } else {
    lastOutcome = { result: 'lose', gold: 0, crystals: 0 };
  }
  store.commit();
  nextTimer = window.setTimeout(restartBattle, b.result === 'win' ? 1500 : 2500);
}

function frame(now: number) {
  // Plafonne le delta : quand l'appli est en arrière-plan, le combat se met en pause
  const dt = Math.min(250, now - (last || now));
  last = now;
  if (battle && !battle.result) {
    battle.advance(dt * store.s.speed);
    const events = battle.events;
    battle.events = [];
    if (battle.result) finish(battle);
    emit(events);
  }
  requestAnimationFrame(frame);
}

export function startRunner() {
  restartBattle();
  requestAnimationFrame(frame);
}
