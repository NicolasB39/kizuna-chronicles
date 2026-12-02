import type { CharacterDef, HeroClass } from './types';

/**
 * Talents passifs : chaque héros en débloque un à 3★ et un second à 5★.
 * Ils sont tirés d'une réserve propre à sa classe (toujours les mêmes pour un héros donné).
 */
export type TalentEffect = 'crit' | 'critDmg' | 'execute' | 'lifesteal' | 'thorns' | 'heal' | 'startEnergy' | 'ultPower' | 'atkPct' | 'hpPct' | 'defPct' | 'spd';

export interface Talent {
  name: string;
  effect: TalentEffect;
  value: number;
  text: string;
}

const POOL: Record<HeroClass, Talent[]> = {
  atk: [
    { name: 'Œil du faucon', effect: 'crit', value: 0.12, text: 'Chance de critique +12 %.' },
    { name: 'Coup de grâce', effect: 'execute', value: 0.3, text: '+30 % de dégâts sur une cible sous 30 % de PV.' },
    { name: 'Lame vampirique', effect: 'lifesteal', value: 0.1, text: 'Récupère 10 % des dégâts infligés en PV.' },
    { name: 'Frappe dévastatrice', effect: 'critDmg', value: 0.4, text: 'Dégâts critiques +40 %.' },
    { name: 'Maîtrise de l’ultime', effect: 'ultPower', value: 0.15, text: 'Puissance de l’ultime +15 %.' },
  ],
  tank: [
    { name: 'Épines', effect: 'thorns', value: 0.15, text: 'Renvoie 15 % des dégâts reçus à l’attaquant.' },
    { name: 'Constitution', effect: 'hpPct', value: 0.12, text: 'PV +12 %.' },
    { name: 'Peau de fer', effect: 'defPct', value: 0.15, text: 'DÉF +15 %.' },
    { name: 'Réveil rapide', effect: 'startEnergy', value: 40, text: 'Commence le combat avec 40 d’énergie.' },
  ],
  heal: [
    { name: 'Grâce', effect: 'heal', value: 0.2, text: 'Soins +20 %.' },
    { name: 'Réveil rapide', effect: 'startEnergy', value: 40, text: 'Commence le combat avec 40 d’énergie.' },
    { name: 'Constitution', effect: 'hpPct', value: 0.1, text: 'PV +10 %.' },
    { name: 'Peau de fer', effect: 'defPct', value: 0.12, text: 'DÉF +12 %.' },
  ],
  sup: [
    { name: 'Réveil rapide', effect: 'startEnergy', value: 40, text: 'Commence le combat avec 40 d’énergie.' },
    { name: 'Maîtrise de l’ultime', effect: 'ultPower', value: 0.15, text: 'Puissance de l’ultime +15 %.' },
    { name: 'Pas léger', effect: 'spd', value: 10, text: 'VIT +10.' },
    { name: 'Inspiration', effect: 'atkPct', value: 0.1, text: 'ATQ +10 %.' },
  ],
};

export const TALENT_STARS = [3, 5] as const;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Les deux talents d'un héros (deux talents différents de sa classe) */
export function heroTalents(def: CharacterDef): [Talent, Talent] {
  const pool = POOL[def.cls];
  const a = hash(def.id) % pool.length;
  const b = (a + 1 + (hash(def.id + 'b') % (pool.length - 1))) % pool.length;
  return [pool[a], pool[b]];
}

/** Talents débloqués selon l'éveil */
export function activeTalents(def: CharacterDef, stars: number): Talent[] {
  return heroTalents(def).filter((_, i) => stars >= TALENT_STARS[i]);
}
