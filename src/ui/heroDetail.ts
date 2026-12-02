import { CHAR_BY_ID, skillDescription } from '../data/characters';
import { track } from '../game/quests';
import { refreshHero } from '../game/runner';
import { awaken, awakenCost, canAwaken, heroStats, levelCost, MAX_ASCENSION, MAX_STARS, maxLevel, power } from '../game/stats';
import { store } from '../game/store';
import { CLASS_LABEL } from '../game/types';
import { sfx } from '../audio/sound';
import { classLines, LINE_UNLOCKS, ROLE_BIO } from '../data/lines';
import { heroBond } from '../game/bond';
import { factionOf } from '../game/factions';
import { heroTalents, TALENT_STARS } from '../game/talents';
import { bondSection } from './bonds';
import { shareHeroCard } from './shareCard';
import { openDialog } from './dialog';
import { fmt, h } from './dom';
import { goldIcon, shardIcon } from './icons';
import { portrait, rarityTag, starsEl } from './portrait';

/** Combien de niveaux peut-on acheter, au plus `max`, avec l'or actuel */
function affordable(id: string, max: number) {
  const def = CHAR_BY_ID[id];
  const hero = store.s.heroes[id];
  let gold = store.s.gold;
  let n = 0;
  let cost = 0;
  const cap = maxLevel(hero.stars);
  while (n < max && hero.level + n < cap) {
    const c = levelCost(def, hero.level + n);
    if (c > gold) break;
    gold -= c;
    cost += c;
    n++;
  }
  return { n, cost };
}

function levelUp(id: string, levels: number) {
  const { n, cost } = affordable(id, levels);
  if (!n) return;
  store.s.gold -= cost;
  store.s.heroes[id].level += n;
  track(store.s, 'levelups', n);
  store.commit();
  sfx('levelup');
  refreshHero(id);
}

export function openHeroDetail(id: string) {
  const def = CHAR_BY_ID[id];
  const { dialog, content } = openDialog(def.name, [], 'hero-detail');

  const faction = factionOf(id);

  /** Talents passifs : le premier à 3★, le second à 5★ */
  function talentsSection(stars: number) {
    return h(
      'div',
      { class: 'talents' },
      ...heroTalents(def).map((t, i) => {
        const on = stars >= TALENT_STARS[i];
        return h(
          'div',
          { class: `talent${on ? ' on' : ''}` },
          h('strong', {}, t.name),
          h('span', {}, t.text),
          h('span', { class: 'talent-lock' }, on ? 'Actif' : `À ${TALENT_STARS[i]}★`),
        );
      }),
    );
  }

  /** Biographie et répliques débloquées par le lien */
  function bioSection(owned: boolean) {
    const bond = owned ? heroBond(store.s, id).level : 0;
    return h(
      'details',
      { class: 'bio' },
      h('summary', {}, 'Biographie et répliques'),
      h('p', {}, `${def.name}, ${def.title.toLowerCase()}. ${ROLE_BIO[def.cls]}`),
      h('p', { class: 'muted' }, `${faction.name} : ${faction.lore}`),
      ...LINE_UNLOCKS.map((u) =>
        bond >= u.bond
          ? h('div', { class: 'bio-lines' }, h('strong', {}, u.label), ...classLines(def, u.kind, store.s.playerName).map((l) => h('q', {}, l)))
          : h('div', { class: 'bio-lines locked' }, h('strong', {}, u.label), h('span', { class: 'muted' }, `Lien ${u.bond} requis`)),
      ),
    );
  }

  /** Éveil (jusqu'à 5★) puis ascension (jusqu'à 5◆) avec les éclats d'âme */
  function awakenSection(stars: number) {
    if (stars >= MAX_ASCENSION) return h('div', { class: 'awaken-box' }, h('strong', {}, 'Ascension complète'), h('span', { class: 'muted' }, 'Ce héros a atteint sa puissance maximale.'));
    const asc = stars >= MAX_STARS;
    const cost = awakenCost(def, stars);
    const have = store.s.shards;
    return h(
      'div',
      { class: 'awaken-box' },
      h('div', { class: 'awaken-head' }, h('strong', {}, asc ? `Ascension ${stars - MAX_STARS + 1}/5` : `Éveil ${stars + 1}/5`), h('span', { class: 'muted' }, '+10 niveaux max · stats +12 %')),
      h(
        'button',
        {
          class: 'btn primary',
          type: 'button',
          disabled: !canAwaken(store.s, id),
          onclick: () => {
            if (!awaken(store.s, id)) return;
            store.commit();
            sfx('levelup');
            refreshHero(id);
          },
        },
        asc ? 'Ascension' : 'Éveiller',
        h('span', { class: 'cost' }, shardIcon(), `${fmt(have)} / ${fmt(cost)}`),
      ),
      have < cost ? h('span', { class: 'muted small' }, 'Gagne des éclats au Sanctuaire des âmes (Donjons) ou à la Boutique.') : null,
    );
  }

  function render() {
    const hero = store.s.heroes[id];
    const owned = !!hero;
    const level = hero?.level ?? 1;
    const stars = hero?.stars ?? 0;
    const st = heroStats(def, level, stars);
    const cap = maxLevel(stars);
    const stat = (label: string, v: number) => h('div', { class: 'stat' }, h('span', { class: 'muted' }, label), h('strong', {}, fmt(v)));

    const parts: (Node | null)[] = [
      h(
        'div',
        { class: 'hd-top' },
        portrait(def, 'lg', owned),
        h(
          'div',
          { class: 'hd-id' },
          h('p', { class: 'hd-title' }, def.title),
          h('p', {}, rarityTag(def.rarity), ' ', h('span', { class: `cls-name cls-${def.cls}` }, CLASS_LABEL[def.cls])),
          h('p', { class: 'hd-faction', style: `--fc:${faction.color}` }, faction.name),
          starsEl(stars),
          owned ? h('p', {}, `Niveau ${level} / ${cap}`) : h('p', { class: 'muted' }, 'Pas encore obtenu'),
          h('p', {}, h('span', { class: 'muted' }, 'Puissance '), h('strong', {}, fmt(power(st)))),
        ),
      ),
      h('div', { class: 'stats' }, stat('PV', st.hp), stat('ATQ', st.atk), stat('DÉF', st.def), stat('VIT', st.spd)),
      h('div', { class: 'skill' }, h('strong', {}, `Ultime · ${def.skill.name}`), h('p', {}, skillDescription(def))),
      talentsSection(stars),
      owned ? bondSection(id) : null,
    ];

    if (owned) parts.push(awakenSection(stars));

    if (owned) {
      if (level >= cap) {
        parts.push(
          h(
            'p',
            { class: 'muted center' },
            stars < MAX_ASCENSION ? 'Niveau maximum. Éveille ce héros (doublon ou éclats d’âme) pour gagner 10 niveaux.' : 'Niveau maximum atteint.',
          ),
        );
      } else {
        const one = affordable(id, 1);
        const ten = affordable(id, 10);
        const nextCost = levelCost(def, level);
        parts.push(
          h(
            'div',
            { class: 'dlg-actions' },
            h(
              'button',
              { class: 'btn primary', type: 'button', disabled: !one.n, onclick: () => levelUp(id, 1) },
              'Niveau +1',
              h('span', { class: 'cost' }, goldIcon(), fmt(nextCost)),
            ),
            // Bouton multi-niveaux seulement s'il reste au moins 2 niveaux avant le maximum
            cap - level >= 2
              ? h(
                  'button',
                  { class: 'btn gold', type: 'button', disabled: ten.n < 2, onclick: () => levelUp(id, 10) },
                  `Niveau +${Math.max(ten.n, 2)}`,
                  h('span', { class: 'cost' }, goldIcon(), fmt(ten.n >= 2 ? ten.cost : nextCost + levelCost(def, level + 1))),
                )
              : null,
          ),
        );
      }
    }
    parts.push(bioSection(owned));
    if (owned) parts.push(h('div', { class: 'dlg-actions' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => void shareHeroCard(id) }, 'Partager la carte')));
    content.replaceChildren(...parts.filter((p): p is Node => !!p));
  }

  render();
  const unsub = store.subscribe(render);
  dialog.addEventListener('close', () => unsub());
}
