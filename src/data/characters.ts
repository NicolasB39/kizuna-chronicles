import type { CharacterDef, HeroClass, Rarity, SkillKind, Stats } from '../game/types';

/** [nom, titre, classe, ultime de zone (attaquants uniquement)] */
type Row = [string, string, HeroClass, boolean?];

const ROSTER: Record<Rarity, Row[]> = {
  UR: [
    ['Amaterasu Hikari', 'Impératrice du Soleil', 'atk', true],
    ['Kuroha Yami', 'Lame du Néant', 'atk'],
    ['Kagura Mai', 'Danseuse des Étoiles', 'atk', true],
    ['Raijin Takeru', 'Bouclier du Tonnerre', 'tank'],
    ['Seraphine Aoi', 'Sainte des Marées', 'heal'],
    ['Tsukuyomi Rei', 'Oracle Lunaire', 'sup'],
  ],
  SSR: [
    ['Akane Homura', 'Flamme Écarlate', 'atk', true],
    ['Shiro Fubuki', 'Princesse du Givre', 'atk'],
    ['Kaito Arashi', 'Chevalier de la Tempête', 'atk', true],
    ['Sora Amane', 'Archère du Ciel', 'atk'],
    ['Ayame Kirishima', 'Ninja des Brumes', 'atk'],
    ['Ren Kurogane', "Mur d'Acier", 'tank'],
    ['Mikoto Shirogane', 'Gardienne du Sanctuaire', 'tank'],
    ['Hana Sakuraba', 'Prêtresse des Pétales', 'heal'],
    ['Rin Tachibana', 'Médecin de Guerre', 'heal'],
    ['Yuki Mizore', "Chanteuse d'Hiver", 'sup'],
    ['Nanami Kotone', 'Idol Céleste', 'sup'],
    ['Haruto Kagami', 'Maître des Miroirs', 'sup'],
  ],
  SR: [
    ['Natsu Hinata', 'Épéiste Solaire', 'atk'],
    ['Momo Kasugai', 'Apprentie Mage', 'atk', true],
    ['Riku Saotome', 'Lancier du Vent', 'atk'],
    ['Genji Okami', 'Samouraï Errant', 'atk'],
    ['Aiko Murasaki', 'Sorcière Violette', 'atk', true],
    ['Shun Kazama', 'Éclaireur', 'atk'],
    ['Ichika Ryugasaki', 'Dompteuse de Dragons', 'atk', true],
    ['Daichi Iwamoto', 'Garde de Pierre', 'tank'],
    ['Tomoe Shimizu', 'Gardienne du Temple', 'tank'],
    ['Kenta Mori', 'Forgeron', 'tank'],
    ['Chiyo Fujimiya', 'Infirmière Dévouée', 'heal'],
    ['Yui Haneda', 'Fleuriste Guérisseuse', 'heal'],
    ['Haru Nishimura', 'Moine Paisible', 'heal'],
    ['Kotori Asahi', 'Barde du Matin', 'sup'],
    ['Emi Hoshizora', 'Astrologue', 'sup'],
    ['Misaki Tanabe', 'Chanteuse de Rue', 'sup'],
  ],
  R: [
    ['Taro Yamada', 'Recrue', 'atk'],
    ['Yuto Sasaki', 'Archer', 'atk'],
    ['Nao Fujita', 'Bagarreuse', 'atk'],
    ['Rina Hayashi', 'Escrimeuse', 'atk'],
    ['Saki Ueda', 'Lanceuse de Couteaux', 'atk', true],
    ['Asuka Nakano', 'Kendoka', 'atk'],
    ['Kenji Ishida', 'Gardien Novice', 'tank'],
    ['Hiro Matsuda', 'Garde de la Ville', 'tank'],
    ['Daisuke Shimada', 'Porteur de Bouclier', 'tank'],
    ['Goro Takeda', 'Lutteur', 'tank'],
    ['Takumi Fukuda', 'Pêcheur Robuste', 'tank'],
    ['Sakura Ono', 'Élève Guérisseuse', 'heal'],
    ['Kana Inoue', 'Herboriste', 'heal'],
    ['Mio Aoki', 'Apprentie Prêtresse', 'heal'],
    ['Hina Ogawa', 'Acolyte', 'heal'],
    ['Mei Kobayashi', 'Étudiante Studieuse', 'sup'],
    ['Sota Kimura', 'Messager', 'sup'],
    ['Yota Endo', 'Tambour de Guerre', 'sup'],
    ['Jun Maeda', 'Cuisinier', 'sup'],
    ['Nene Shibata', 'Guide de Montagne', 'sup'],
  ],
};

/** Statistiques de base au niveau 1 pour une rareté R */
const CLASS_BASE: Record<HeroClass, Stats> = {
  atk: { hp: 900, atk: 110, def: 40, spd: 105 },
  tank: { hp: 1500, atk: 60, def: 90, spd: 90 },
  heal: { hp: 1000, atk: 70, def: 50, spd: 100 },
  sup: { hp: 1050, atk: 75, def: 55, spd: 110 },
};

const RARITY_MULT: Record<Rarity, number> = { R: 1, SR: 1.3, SSR: 1.7, UR: 2.2 };
const SKILL_POWER: Record<Rarity, number> = { R: 1, SR: 1.15, SSR: 1.3, UR: 1.5 };

const SKILL_NAMES: Record<SkillKind, string[]> = {
  strike: ['Frappe fatale', 'Lame éclair', 'Coup du destin', 'Éclat perçant', 'Croc de lune'],
  storm: ['Tempête de lames', 'Pluie d’étoiles', 'Brasier céleste', 'Vague tranchante'],
  guard: ['Rempart', 'Bastion inébranlable', 'Serment du gardien', 'Mur de foi'],
  heal: ['Bénédiction', 'Rosée sacrée', 'Souffle de vie', 'Lumière apaisante'],
  anthem: ['Hymne de guerre', 'Chant du lien', 'Mélodie ardente', 'Aura de courage'],
};

function slug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
}

/** Petit hash déterministe 0..1, pour varier les stats d'un personnage à l'autre */
function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

function build(): CharacterDef[] {
  const out: CharacterDef[] = [];
  let n = 0;
  for (const rarity of ['UR', 'SSR', 'SR', 'R'] as Rarity[]) {
    for (const [name, title, cls, aoe] of ROSTER[rarity]) {
      const id = slug(name);
      const b = CLASS_BASE[cls];
      const m = RARITY_MULT[rarity];
      const v = (k: string) => 0.92 + hash01(id + k) * 0.16;
      const kind: SkillKind =
        cls === 'atk' ? (aoe ? 'storm' : 'strike') : cls === 'tank' ? 'guard' : cls === 'heal' ? 'heal' : 'anthem';
      const names = SKILL_NAMES[kind];
      out.push({
        id,
        name,
        title,
        cls,
        rarity,
        base: {
          hp: Math.round(b.hp * m * v('hp')),
          atk: Math.round(b.atk * m * v('atk')),
          def: Math.round(b.def * m * v('def')),
          spd: Math.round(b.spd * v('spd') + (m - 1) * 10),
        },
        skill: { kind, name: names[n++ % names.length], power: SKILL_POWER[rarity] },
      });
    }
  }
  return out;
}

export const CHARACTERS: CharacterDef[] = build();
export const CHAR_BY_ID: Record<string, CharacterDef> = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
export const CHARS_BY_RARITY: Record<Rarity, CharacterDef[]> = {
  R: CHARACTERS.filter((c) => c.rarity === 'R'),
  SR: CHARACTERS.filter((c) => c.rarity === 'SR'),
  SSR: CHARACTERS.filter((c) => c.rarity === 'SSR'),
  UR: CHARACTERS.filter((c) => c.rarity === 'UR'),
};

/** Héros offerts au départ */
export const STARTERS = ['taro-yamada', 'kenji-ishida', 'sakura-ono'];

export function skillDescription(c: CharacterDef): string {
  const p = c.skill.power;
  const pct = (x: number) => `${Math.round(x * 100)} %`;
  switch (c.skill.kind) {
    case 'strike':
      return `Inflige ${pct(3 * p)} de l'ATQ à l'ennemi le plus affaibli.`;
    case 'storm':
      return `Inflige ${pct(1.6 * p)} de l'ATQ à tous les ennemis.`;
    case 'guard':
      return `Provoque les ennemis pendant 6 s, réduit les dégâts subis de ${pct(Math.min(0.6, 0.35 * p))} et récupère 10 % de ses PV.`;
    case 'heal':
      return `Soigne toute l'équipe de ${pct(2.2 * p)} de l'ATQ + 5 % de leurs PV max.`;
    case 'anthem':
      return `Augmente l'ATQ de l'équipe de ${pct(0.25 * p)} pendant 8 s et lui donne 15 d'énergie.`;
  }
}
