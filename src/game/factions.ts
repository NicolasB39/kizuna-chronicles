/**
 * Factions : trois héros d'une même faction dans l'équipe donnent un bonus à toute l'équipe,
 * doublé avec cinq héros.
 */
export type FactionId = 'sun' | 'shadow' | 'sky' | 'tide' | 'forest';

export interface Faction {
  id: FactionId;
  name: string;
  /** Libellé court (filtres) */
  short: string;
  lore: string;
  bonus: string;
  /** Bonus à 3 membres (doublé à 5) */
  atk?: number;
  crit?: number;
  spd?: number;
  hp?: number;
  def?: number;
  color: string;
}

export const FACTIONS: Faction[] = [
  { id: 'sun', short: 'Soleil', name: 'Temple du Soleil', lore: 'Les gardiens de la flamme sacrée qui veille sur la capitale depuis mille ans.', bonus: 'ATQ +10 %', atk: 0.1, color: '#ffb547' },
  { id: 'shadow', short: 'Ombre', name: 'Clan de l’Ombre', lore: 'Des lames discrètes qui frappent là où l’ennemi ne regarde pas.', bonus: 'Critique +10 %', crit: 0.1, color: '#b18cff' },
  { id: 'sky', short: 'Ciel', name: 'Cour Céleste', lore: 'Les élus de la lune, des étoiles et des tempêtes, qui lisent l’avenir dans le ciel.', bonus: 'VIT +8', spd: 8, color: '#7fd4ff' },
  { id: 'tide', short: 'Marées', name: 'Gardiens des Marées', lore: 'Ceux qui veillent sur les côtes et les cols gelés, patients comme l’hiver.', bonus: 'PV +10 %', hp: 0.1, color: '#7ff0dc' },
  { id: 'forest', short: 'Forêt', name: 'Esprits de la Forêt', lore: 'Les gens simples des villages et des bois, soudés comme les racines d’un même arbre.', bonus: 'DÉF +15 %', def: 0.15, color: '#8fe07a' },
];

export const FACTION_BY_ID = Object.fromEntries(FACTIONS.map((f) => [f.id, f])) as Record<FactionId, Faction>;

const MEMBERS: Record<FactionId, string[]> = {
  sun: ['amaterasu-hikari', 'akane-homura', 'hana-sakuraba', 'natsu-hinata', 'tomoe-shimizu', 'haru-nishimura', 'kotori-asahi', 'asuka-nakano', 'mio-aoki', 'hina-ogawa', 'yota-endo'],
  shadow: ['kuroha-yami', 'ayame-kirishima', 'ren-kurogane', 'haruto-kagami', 'genji-okami', 'aiko-murasaki', 'shun-kazama', 'nao-fujita', 'rina-hayashi', 'saki-ueda', 'goro-takeda'],
  sky: ['kagura-mai', 'raijin-takeru', 'tsukuyomi-rei', 'kaito-arashi', 'sora-amane', 'nanami-kotone', 'riku-saotome', 'ichika-ryugasaki', 'emi-hoshizora', 'yuto-sasaki', 'sota-kimura'],
  tide: ['seraphine-aoi', 'shiro-fubuki', 'mikoto-shirogane', 'rin-tachibana', 'yuki-mizore', 'chiyo-fujimiya', 'misaki-tanabe', 'hiro-matsuda', 'takumi-fukuda', 'mei-kobayashi'],
  forest: ['momo-kasugai', 'daichi-iwamoto', 'kenta-mori', 'yui-haneda', 'taro-yamada', 'kenji-ishida', 'daisuke-shimada', 'sakura-ono', 'kana-inoue', 'jun-maeda', 'nene-shibata'],
};

export const FACTION_OF: Record<string, FactionId> = Object.fromEntries(
  (Object.entries(MEMBERS) as [FactionId, string[]][]).flatMap(([f, ids]) => ids.map((id) => [id, f])),
);

export function factionOf(id: string): Faction {
  return FACTION_BY_ID[FACTION_OF[id] ?? 'forest'];
}

/** Factions actives dans l'équipe, avec leur multiplicateur (1 à 3 membres et plus, 2 à 5) */
export function activeFactions(team: (string | null)[]): { faction: Faction; count: number; mult: number }[] {
  const counts = new Map<FactionId, number>();
  for (const id of team) if (id) counts.set(FACTION_OF[id], (counts.get(FACTION_OF[id]) ?? 0) + 1);
  return [...counts]
    .filter(([, n]) => n >= 3)
    .map(([f, n]) => ({ faction: FACTION_BY_ID[f], count: n, mult: n >= 5 ? 2 : 1 }));
}

/** Somme des bonus de faction d'une équipe */
export function factionBonus(team: (string | null)[]) {
  const b = { atk: 0, crit: 0, spd: 0, hp: 0, def: 0 };
  for (const { faction, mult } of activeFactions(team)) {
    b.atk += (faction.atk ?? 0) * mult;
    b.crit += (faction.crit ?? 0) * mult;
    b.spd += (faction.spd ?? 0) * mult;
    b.hp += (faction.hp ?? 0) * mult;
    b.def += (faction.def ?? 0) * mult;
  }
  return b;
}
