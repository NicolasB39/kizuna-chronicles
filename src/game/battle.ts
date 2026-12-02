import type { Row } from './formations';
import type { HeroClass, SkillDef } from './types';

export interface Unit {
  uid: string;
  side: 'ally' | 'enemy';
  /** Rang : l'avant prend les coups tant qu'il tient */
  row: Row;
  /** Réduction de dégâts permanente (bonus de formation), 0 à 1 */
  armor: number;
  name: string;
  cls: HeroClass | 'enemy';
  heroId?: string;
  boss?: boolean;
  maxHp: number;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  /** Jauge d'action : agit à 1000 */
  gauge: number;
  /** Énergie : ultime à 100 */
  energy: number;
  skill?: SkillDef;
  tauntUntil: number;
  drUntil: number;
  dr: number;
  buffUntil: number;
  buff: number;
  /** Étourdi (boss en rupture) : passe ses actions */
  stunUntil: number;
  /** Boss : jauge de rupture 0..100, phase 1..3, enragé jusqu'à */
  breakVal: number;
  phase: number;
  enrageUntil: number;
  /** Nombre d'actions effectuées (rythme des rôles et des charges du boss) */
  acts: number;
  /** Ennemi : rôle particulier */
  role?: EnemyRole;
  /** Boss : nom de son attaque chargée, et fin de la charge en cours (0 = pas de charge) */
  charge?: string;
  chargeUntil: number;
  /** Talents et bonus passifs (critique, vol de vie, épines…) */
  mods?: Mods;
}

/** Effets passifs d'une unité (talents, factions, familier) */
export interface Mods {
  /** Chance de critique en plus (base 10 %) et dégâts critiques en plus (base ×1,5) */
  crit: number;
  critDmg: number;
  /** Dégâts en plus sur une cible sous 30 % de PV */
  execute: number;
  /** Part des dégâts infligés récupérée en PV */
  lifesteal: number;
  /** Part des dégâts reçus renvoyée à l'attaquant */
  thorns: number;
  /** Soins en plus */
  heal: number;
}

/** Guérisseur : soigne les siens ; gardien : provoque ; archer : vise souvent l'arrière */
export type EnemyRole = 'healer' | 'guardian' | 'archer';

export type BattleEvent =
  | { t: 'act'; src: string; target: string }
  | { t: 'hit'; src: string; target: string; amount: number; crit: boolean; broken: boolean }
  | { t: 'heal'; target: string; amount: number }
  | { t: 'ult'; src: string; name: string }
  | { t: 'status'; target: string; text: string }
  | { t: 'death'; target: string }
  | { t: 'phase'; target: string; phase: number }
  | { t: 'break'; target: string }
  | { t: 'wave'; wave: number }
  /** Le boss prépare son attaque chargée (annoncée à l'avance) */
  | { t: 'charge'; src: string; name: string }
  /** L'attaque chargée part : elle frappe tous les héros */
  | { t: 'release'; src: string; name: string }
  /** La rupture a interrompu l'attaque chargée */
  | { t: 'interrupt'; target: string };

const STEP = 50;
export const TIME_LIMIT = 150_000;
export const BOSS_PHASES = 3;
const STUN_MS = 4000;
const ENRAGE_MS = 8000;
/** Chance de viser l'arrière : ennemi placé à l'arrière, boss en phase 2 ou plus */
const FLANK_BACK = 0.3;
const FLANK_BOSS = 0.3;
const FLANK_ARCHER = 0.5;
/** Attaque chargée du boss : durée d'annonce, rythme, puissance, rupture accélérée pendant la charge */
export const CHARGE_MS = 3000;
const CHARGE_EVERY = 4;
const CHARGE_MULT = 2.0;
const CHARGE_BREAK = 1.5;
/** Soin du guérisseur ennemi, en part des PV max de la cible */
const HEALER_POWER = 0.07;
/** Fureur de l'arène : dégâts ×2 à 20 s, ×4 à 60 s */
const FURY_MS = 20_000;

/** Champs communs à toutes les unités au début d'un combat */
export function freshStatus() {
  return { tauntUntil: 0, drUntil: 0, dr: 0, buffUntil: 0, buff: 0, stunUntil: 0, breakVal: 0, phase: 1, enrageUntil: 0, acts: 0, chargeUntil: 0 };
}

export class Battle {
  time = 0;
  private acc = 0;
  result: 'win' | 'lose' | null = null;
  events: BattleEvent[] = [];
  units: Unit[];
  wave = 0;
  /** Arène : « fureur », les dégâts augmentent avec le temps pour que chaque duel se termine */
  fury = false;
  /** Mode manuel : les ultimes des héros attendent que le joueur les lance */
  manual = false;
  /** Coups consécutifs des héros sans qu'un héros soit touché */
  combo = 0;
  maxCombo = 0;
  /** Dégâts infligés par chaque unité */
  dmgBy: Record<string, number> = {};

  constructor(
    private allies: Unit[],
    private waves: Unit[][],
    private rand: () => number = Math.random,
  ) {
    this.units = [...allies, ...waves[0]];
  }

  get waveCount() {
    return this.waves.length;
  }

  /** Fait avancer le combat de `ms` millisecondes de temps de jeu */
  advance(ms: number) {
    this.acc += ms;
    while (this.acc >= STEP && !this.result) {
      this.acc -= STEP;
      this.tick();
    }
  }

  alive(side: Unit['side']) {
    return this.units.filter((u) => u.side === side && u.hp > 0);
  }

  get boss(): Unit | undefined {
    return this.units.find((u) => u.boss && u.hp > 0);
  }

  /** Les `n` prochaines unités à agir (estimation à partir des jauges et vitesses) */
  upcoming(n: number): string[] {
    const sim = this.units.filter((u) => u.hp > 0).map((u) => ({ uid: u.uid, g: u.gauge, spd: u.spd }));
    const out: string[] = [];
    if (!sim.length) return out;
    while (out.length < n) {
      let best = sim[0];
      let bt = Infinity;
      for (const s of sim) {
        const t = (1000 - s.g) / s.spd;
        if (t < bt) {
          bt = t;
          best = s;
        }
      }
      for (const s of sim) s.g += bt * s.spd;
      best.g -= 1000;
      out.push(best.uid);
    }
    return out;
  }

  /** Le joueur lance l'ultime d'un héros (mode manuel). Renvoie false s'il n'est pas prêt. */
  castUlt(uid: string): boolean {
    const u = this.units.find((x) => x.uid === uid);
    if (!u || this.result || u.side !== 'ally' || u.hp <= 0 || !u.skill || u.energy < 100) return false;
    const foes = this.alive('enemy');
    if (!foes.length) return false;
    u.energy = 0;
    this.ult(u, foes);
    this.checkEnd();
    return true;
  }

  private tick() {
    this.time += STEP;
    for (const u of this.units) {
      if (u.hp <= 0) continue;
      // Fin de rupture : la jauge repart de zéro
      if (u.boss && u.breakVal >= 100 && u.stunUntil <= this.time) u.breakVal = 0;
      // Fin de l'annonce : l'attaque chargée part
      if (u.chargeUntil && this.time >= u.chargeUntil) {
        this.release(u);
        if (this.checkEnd()) return;
      }
      u.gauge += (u.spd * STEP) / 100;
      if (u.gauge >= 1000) {
        u.gauge -= 1000;
        if (u.stunUntil > this.time) continue;
        this.act(u);
        if (this.checkEnd()) return;
      }
    }
    if (this.time >= TIME_LIMIT) this.result = 'lose';
  }

  private checkEnd() {
    if (!this.alive('enemy').length) {
      if (this.wave < this.waves.length - 1) {
        this.wave++;
        this.units = [...this.allies, ...this.waves[this.wave]];
        this.events.push({ t: 'wave', wave: this.wave });
      } else this.result = 'win';
    } else if (!this.alive('ally').length) this.result = 'lose';
    return this.result !== null;
  }

  private act(u: Unit) {
    const foes = this.alive(u.side === 'ally' ? 'enemy' : 'ally');
    if (!foes.length || u.chargeUntil) return; // en pleine charge : le boss ne fait rien d'autre
    u.acts++;
    if (u.charge && u.acts % CHARGE_EVERY === CHARGE_EVERY - 1) {
      u.chargeUntil = this.time + CHARGE_MS;
      this.events.push({ t: 'charge', src: u.uid, name: u.charge });
      return;
    }
    if (u.role && this.roleAction(u)) return;
    const autoUlt = u.side === 'enemy' || !this.manual;
    if (u.skill && u.energy >= 100 && autoUlt) {
      u.energy = 0;
      this.ult(u, foes);
      return;
    }
    const target = this.pickTarget(u, foes);
    this.events.push({ t: 'act', src: u.uid, target: target.uid });
    this.hit(u, target, 1);
    u.energy = Math.min(100, u.energy + 25);
  }

  /** Action propre au rôle d'un ennemi ; renvoie true si elle remplace l'attaque */
  private roleAction(u: Unit): boolean {
    if (u.role === 'healer' && u.acts % 3 === 0) {
      const hurt = lowestHp(this.alive(u.side));
      if (hurt.hp / hurt.maxHp < 0.8) {
        this.events.push({ t: 'status', target: u.uid, text: 'Soin' });
        this.heal(hurt, hurt.maxHp * HEALER_POWER);
        return true;
      }
    }
    if (u.role === 'guardian' && u.acts % 4 === 1) {
      u.tauntUntil = this.time + 3000;
      u.dr = 0.2;
      u.drUntil = this.time + 3000;
      this.events.push({ t: 'status', target: u.uid, text: 'Provocation' });
      return true;
    }
    return false;
  }

  /** L'attaque chargée du boss frappe tous les héros */
  private release(u: Unit) {
    u.chargeUntil = 0;
    this.events.push({ t: 'release', src: u.uid, name: u.charge ?? '' });
    for (const a of this.alive(u.side === 'ally' ? 'enemy' : 'ally')) this.hit(u, a, CHARGE_MULT);
  }

  /**
   * Attaque normale : on frappe l'avant adverse tant qu'il reste quelqu'un debout.
   * La provocation prime ; les ennemis de l'arrière et le boss enragé (phase 2+)
   * contournent parfois l'avant pour viser l'arrière.
   */
  private pickTarget(u: Unit, foes: Unit[]): Unit {
    const taunting = foes.find((f) => f.tauntUntil > this.time);
    if (taunting) return taunting;
    const front = foes.filter((f) => f.row === 'front');
    const back = foes.filter((f) => f.row === 'back');
    if (u.side === 'ally') return lowestHp(front.length ? front : foes);
    const flank = u.boss ? (u.phase >= 2 ? FLANK_BOSS : 0) : u.role === 'archer' ? FLANK_ARCHER : u.row === 'back' ? FLANK_BACK : 0;
    const pool = back.length && (!front.length || this.rand() < flank) ? back : front;
    return pool[Math.floor(this.rand() * pool.length)];
  }

  private hit(src: Unit, target: Unit, mult: number) {
    // Cible déjà K.O., ou attaquant tombé en cours d'ultime (épines) : plus de coup
    if (target.hp <= 0 || src.hp <= 0) return;
    const bonus = (src.buffUntil > this.time ? src.buff : 0) + (src.enrageUntil > this.time ? 0.3 : 0);
    // Dégâts = ATQ² / (ATQ + DÉF) : reste proportionnel quand l'attaque et la défense grandissent ensemble
    // (l'ancienne formule ATQ × 100 / (100 + DÉF) plafonnait les coups à haut niveau)
    const atk = src.atk * (1 + bonus);
    let raw = ((atk * atk) / (atk + target.def)) * mult * (0.9 + this.rand() * 0.2);
    const m = src.mods;
    const crit = this.rand() < 0.1 + (m?.crit ?? 0);
    if (crit) raw *= 1.5 + (m?.critDmg ?? 0);
    if (m?.execute && target.hp / target.maxHp < 0.3) raw *= 1 + m.execute;
    if (target.drUntil > this.time) raw *= 1 - target.dr;
    raw *= 1 - target.armor;
    if (this.fury) raw *= 1 + this.time / FURY_MS;
    const broken = target.stunUntil > this.time;
    if (broken) raw *= 2;
    const amount = Math.max(1, Math.round(raw));
    target.hp = Math.max(0, target.hp - amount);
    target.energy = Math.min(100, target.energy + 8);
    this.dmgBy[src.uid] = (this.dmgBy[src.uid] ?? 0) + amount;
    if (src.side === 'ally') this.maxCombo = Math.max(this.maxCombo, ++this.combo);
    else this.combo = 0;
    this.events.push({ t: 'hit', src: src.uid, target: target.uid, amount, crit, broken });

    if (target.boss && target.hp > 0) {
      // Jauge de rupture : les ultimes et les critiques la remplissent plus vite
      if (!broken && target.breakVal < 100) {
        // Pendant une charge, la rupture monte bien plus vite : c'est le moment de l'interrompre
        const gain = ((mult > 1 ? 6 : 2.5) + (crit ? 2 : 0)) * (target.chargeUntil ? CHARGE_BREAK : 1);
        target.breakVal = Math.min(100, target.breakVal + gain);
        if (target.breakVal >= 100) {
          target.stunUntil = this.time + STUN_MS;
          if (target.chargeUntil) {
            target.chargeUntil = 0;
            this.events.push({ t: 'interrupt', target: target.uid });
          }
          this.events.push({ t: 'break', target: target.uid });
        }
      }
      // Changement de phase : le boss s'enrage
      const ratio = target.hp / target.maxHp;
      const phase = Math.min(BOSS_PHASES, 1 + Math.floor((1 - ratio) * BOSS_PHASES));
      if (phase > target.phase) {
        target.phase = phase;
        target.enrageUntil = this.time + ENRAGE_MS;
        this.events.push({ t: 'phase', target: target.uid, phase });
      }
    }
    if (target.hp <= 0) this.events.push({ t: 'death', target: target.uid });
    // Vol de vie de l'attaquant, épines de la cible
    if (m?.lifesteal && src.hp > 0) this.heal(src, amount * m.lifesteal);
    const thorns = target.mods?.thorns ?? 0;
    if (thorns && src.hp > 0 && target.hp > 0) {
      const back = Math.max(1, Math.round(amount * thorns));
      src.hp = Math.max(0, src.hp - back);
      this.events.push({ t: 'hit', src: target.uid, target: src.uid, amount: back, crit: false, broken: false });
      if (src.hp <= 0) this.events.push({ t: 'death', target: src.uid });
    }
  }

  private heal(target: Unit, amount: number) {
    const a = Math.round(Math.min(amount, target.maxHp - target.hp));
    target.hp += a;
    this.events.push({ t: 'heal', target: target.uid, amount: a });
  }

  private ult(u: Unit, foes: Unit[]) {
    const s = u.skill!;
    this.events.push({ t: 'ult', src: u.uid, name: s.name });
    const allies = this.alive(u.side);
    switch (s.kind) {
      case 'strike':
        this.hit(u, lowestHp(foes), 3 * s.power);
        break;
      case 'storm':
        for (const f of foes) this.hit(u, f, 1.6 * s.power);
        break;
      case 'guard':
        u.tauntUntil = this.time + 6000;
        u.dr = Math.min(0.6, 0.35 * s.power);
        u.drUntil = this.time + 6000;
        this.heal(u, u.maxHp * 0.1 * (1 + (u.mods?.heal ?? 0)));
        this.events.push({ t: 'status', target: u.uid, text: 'Provocation' });
        break;
      case 'heal':
        for (const a of allies) this.heal(a, (u.atk * 2.2 * s.power + a.maxHp * 0.05) * (1 + (u.mods?.heal ?? 0)));
        break;
      case 'anthem':
        for (const a of allies) {
          a.buff = 0.25 * s.power;
          a.buffUntil = this.time + 8000;
          if (a !== u) a.energy = Math.min(100, a.energy + 15);
        }
        this.events.push({ t: 'status', target: u.uid, text: `ATQ +${Math.round(25 * s.power)} %` });
        break;
    }
  }
}

function lowestHp(units: Unit[]): Unit {
  return units.reduce((a, b) => (b.hp / b.maxHp < a.hp / a.maxHp ? b : a));
}
