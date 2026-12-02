import { CHAR_BY_ID, CHARACTERS } from '../../data/characters';
import { factionOf, FACTION_OF, FACTIONS, type FactionId } from '../../game/factions';
import { ownedPower } from '../../game/stats';
import { store } from '../../game/store';
import { CLASS_LABEL, CLASSES, RARITIES, type HeroClass, type Rarity } from '../../game/types';
import { h } from '../dom';
import { openHeroDetail } from '../heroDetail';
import { classIcon } from '../icons';
import { heroImage, portrait } from '../portrait';
import type { View } from '../view';

export function heroCard(id: string, onclick: () => void) {
  const def = CHARACTERS.find((c) => c.id === id)!;
  const hero = store.s.heroes[id];
  return h(
    'button',
    { class: `hero-card${hero ? '' : ' locked'}`, type: 'button', onclick, 'aria-label': hero ? `${def.name}, niveau ${hero.level}` : `${def.name}, non obtenu` },
    portrait(def, 'md', !!hero),
    h('span', { class: 'hc-name' }, def.name.split(' ')[0]),
    hero ? h('span', { class: 'hc-level' }, `Nv ${hero.level}${hero.stars ? ` · ★${hero.stars}` : ''}`) : h('span', { class: 'hc-level muted' }, '???'),
  );
}

/** Carte d'album : grande illustration pour les héros obtenus, silhouette sinon */
function albumCard(id: string) {
  const def = CHAR_BY_ID[id];
  const owned = !!store.s.heroes[id];
  const img = owned ? heroImage(id) : null;
  const f = factionOf(id);
  return h(
    'button',
    { class: 'album-card rar-' + def.rarity + (owned ? '' : ' locked'), type: 'button', style: '--fc:' + f.color, onclick: () => openHeroDetail(id), 'aria-label': owned ? def.name : def.name + ', non obtenu' },
    img ? h('img', { src: img, alt: '', loading: 'lazy', decoding: 'async' }) : portrait(def, 'lg', owned),
    h('span', { class: 'album-name' }, h('strong', {}, owned ? def.name : '???'), h('small', {}, owned ? def.title : f.name)),
  );
}

export function heroesView(): View {
  let cls: HeroClass | 'all' = 'all';
  let rarity: Rarity | 'all' = 'all';
  let ownedOnly = false;
  let faction: FactionId | 'all' = 'all';
  let album = false;

  const count = h('span', { class: 'muted' });
  const grid = h('div', { class: 'hero-grid' });

  const chip = (label: Node | string, active: () => boolean, set: () => void, aria?: string) => {
    const b = h('button', { class: 'chip', type: 'button', 'aria-label': aria, onclick: () => (set(), render()) }, label);
    return { b, sync: () => b.setAttribute('aria-pressed', String(active())) };
  };
  const clsChips = [
    chip('Toutes', () => cls === 'all', () => (cls = 'all')),
    ...CLASSES.map((c) => chip(classIcon(c), () => cls === c, () => (cls = c), CLASS_LABEL[c])),
  ];
  const rarChips = [
    chip('Toutes', () => rarity === 'all', () => (rarity = 'all')),
    ...RARITIES.slice().reverse().map((r) => chip(r, () => rarity === r, () => (rarity = r))),
  ];
  const ownedChip = chip('Obtenus', () => ownedOnly, () => (ownedOnly = !ownedOnly));
  const facChips = [
    chip('Toutes', () => faction === 'all', () => (faction = 'all')),
    ...FACTIONS.map((f) => chip(h('span', { class: 'fac-dot', style: '--fc:' + f.color }, f.short), () => faction === f.id, () => (faction = f.id), f.name)),
  ];
  const modeChips = [chip('Liste', () => !album, () => (album = false)), chip('Album', () => album, () => (album = true))];
  const chips = [...clsChips, ...rarChips, ownedChip, ...facChips, ...modeChips];

  const el = h(
    'section',
    { class: 'view heroes' },
    h('header', { class: 'view-head' }, h('h1', { tabindex: -1 }, 'Héros'), h('div', { class: 'seg', role: 'group', 'aria-label': 'Affichage' }, ...modeChips.map((c) => c.b)), count),
    h('div', { class: 'filters', role: 'group', 'aria-label': 'Classe' }, ...clsChips.map((c) => c.b)),
    h('div', { class: 'filters', role: 'group', 'aria-label': 'Rareté' }, ...rarChips.map((c) => c.b), ownedChip.b),
    h('div', { class: 'filters', role: 'group', 'aria-label': 'Faction' }, ...facChips.map((c) => c.b)),
    grid,
  );

  function render() {
    const s = store.s;
    chips.forEach((c) => c.sync());
    const ownedCount = Object.keys(s.heroes).length;
    count.textContent = `${ownedCount} / ${CHARACTERS.length}`;
    const list = CHARACTERS.filter(
      (c) => (cls === 'all' || c.cls === cls) && (rarity === 'all' || c.rarity === rarity) && (!ownedOnly || s.heroes[c.id]) && (faction === 'all' || FACTION_OF[c.id] === faction),
    ).sort((a, b) => {
      const ha = s.heroes[a.id];
      const hb = s.heroes[b.id];
      if (!!ha !== !!hb) return ha ? -1 : 1;
      if (ha && hb) return ownedPower(hb) - ownedPower(ha);
      return RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity);
    });
    grid.className = album ? 'album-grid' : 'hero-grid';
    grid.replaceChildren(...list.map((c) => (album ? albumCard(c.id) : heroCard(c.id, () => openHeroDetail(c.id)))));
  }

  render();
  const unsub = store.subscribe(render);
  return { el, destroy: unsub };
}
