import { CHAR_BY_ID } from '../data/characters';
import { freshStatus, type Unit } from './battle';
import { BOND_STAT_BONUS } from './bond';
import { factionBonus } from './factions';
import type { Row } from './formations';
import { heroStats } from './stats';
import { activeTalents, type TalentEffect } from './talents';

const NO_PET = { atk: 0, gold: 0, hp: 0, spd: 0, crit: 0, energy: 0 };

export interface HeroUnitOpts {
  uid: string;
  side: 'ally' | 'enemy';
  row: Row;
  /** Réduction de dégâts de formation */
  armor: number;
  level: number;
  stars: number;
  /** Niveau de lien (bonus de stats) */
  bond?: number;
  /** Multiplicateur d'ATQ propre (duo, formation) */
  atkMult?: number;
  /** Équipe complète, pour les bonus de faction */
  team: (string | null)[];
  /** Bonus du familier */
  pet?: typeof NO_PET;
  gauge: number;
}

/**
 * Unité de combat d'un héros : niveau et éveil, lien, duo et formation,
 * bonus de faction, talents passifs et familier.
 */
export function buildHeroUnit(id: string, o: HeroUnitOpts): Unit {
  const def = CHAR_BY_ID[id];
  const st = heroStats(def, o.level, o.stars);
  const talents = activeTalents(def, o.stars);
  const t = (e: TalentEffect) => talents.filter((x) => x.effect === e).reduce((a, x) => a + x.value, 0);
  const fb = factionBonus(o.team);
  const pet = o.pet ?? NO_PET;
  const bond = 1 + (o.bond ?? 0) * BOND_STAT_BONUS;
  const hp = Math.round(st.hp * bond * (1 + fb.hp + pet.hp + t('hpPct')));
  return {
    uid: o.uid,
    side: o.side,
    row: o.row,
    armor: o.armor,
    name: def.name,
    cls: def.cls,
    heroId: id,
    maxHp: hp,
    hp,
    atk: Math.round(st.atk * bond * (o.atkMult ?? 1) * (1 + fb.atk + pet.atk + t('atkPct'))),
    def: Math.round(st.def * bond * (1 + fb.def + t('defPct'))),
    spd: Math.round(st.spd + fb.spd + pet.spd + t('spd')),
    gauge: o.gauge,
    energy: Math.min(99, t('startEnergy') + pet.energy),
    skill: { ...def.skill, power: def.skill.power * (1 + t('ultPower')) },
    ...freshStatus(),
    mods: {
      crit: fb.crit + pet.crit + t('crit'),
      critDmg: t('critDmg'),
      execute: t('execute'),
      lifesteal: t('lifesteal'),
      thorns: t('thorns'),
      heal: t('heal'),
    },
  };
}
