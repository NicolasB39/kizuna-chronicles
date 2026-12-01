import type { HeroClass, SkillDef } from './types';

export interface Unit {
  uid: string;
  side: 'ally' | 'enemy';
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
}

export type BattleEvent =
  | { t: 'act'; src: string }
  | { t: 'hit'; target: string; amount: number; crit: boolean }
  | { t: 'heal'; target: string; amount: number }
  | { t: 'ult'; src: string; name: string }
  | { t: 'status'; target: string; text: string };

const STEP = 50;
export const TIME_LIMIT = 120_000;

export class Battle {
  time = 0;
  private acc = 0;
  result: 'win' | 'lose' | null = null;
  events: BattleEvent[] = [];

  constructor(public units: Unit[], private rand: () => number = Math.random) {}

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

  private tick() {
    this.time += STEP;
    for (const u of this.units) {
      if (u.hp <= 0) continue;
      u.gauge += (u.spd * STEP) / 100;
      if (u.gauge >= 1000) {
        u.gauge -= 1000;
        this.act(u);
        if (this.checkEnd()) return;
      }
    }
    if (this.time >= TIME_LIMIT) this.result = 'lose';
  }

  private checkEnd() {
    if (!this.alive('enemy').length) this.result = 'win';
    else if (!this.alive('ally').length) this.result = 'lose';
    return this.result !== null;
  }

  private act(u: Unit) {
    const foes = this.alive(u.side === 'ally' ? 'enemy' : 'ally');
    if (!foes.length) return;
    this.events.push({ t: 'act', src: u.uid });
    if (u.skill && u.energy >= 100) {
      u.energy = 0;
      this.ult(u, foes);
      return;
    }
    this.hit(u, this.pickTarget(u, foes), 1);
    u.energy = Math.min(100, u.energy + 25);
  }

  private pickTarget(u: Unit, foes: Unit[]): Unit {
    const taunting = foes.find((f) => f.tauntUntil > this.time);
    if (taunting) return taunting;
    if (u.side === 'ally') return lowestHp(foes);
    // Les ennemis visent plus souvent les tanks
    const weights = foes.map((f) => (f.cls === 'tank' ? 3 : 1));
    let r = this.rand() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < foes.length; i++) {
      r -= weights[i];
      if (r <= 0) return foes[i];
    }
    return foes[foes.length - 1];
  }

  private hit(src: Unit, target: Unit, mult: number) {
    const atk = src.atk * (1 + (src.buffUntil > this.time ? src.buff : 0));
    let raw = ((atk * mult * 100) / (100 + target.def)) * (0.9 + this.rand() * 0.2);
    const crit = this.rand() < 0.1;
    if (crit) raw *= 1.5;
    if (target.drUntil > this.time) raw *= 1 - target.dr;
    const amount = Math.max(1, Math.round(raw));
    target.hp = Math.max(0, target.hp - amount);
    target.energy = Math.min(100, target.energy + 8);
    this.events.push({ t: 'hit', target: target.uid, amount, crit });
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
        this.heal(u, u.maxHp * 0.1);
        this.events.push({ t: 'status', target: u.uid, text: 'Provocation' });
        break;
      case 'heal':
        for (const a of allies) this.heal(a, u.atk * 2.2 * s.power + a.maxHp * 0.05);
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
