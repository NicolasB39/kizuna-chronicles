import { CHAR_BY_ID, skillDescription } from '../data/characters';
import { track } from '../game/quests';
import { refreshHero } from '../game/runner';
import { heroStats, levelCost, MAX_STARS, maxLevel, power } from '../game/stats';
import { store } from '../game/store';
import { CLASS_LABEL } from '../game/types';
import { sfx } from '../audio/sound';
import { bondSection } from './bonds';
import { openDialog } from './dialog';
import { fmt, h } from './dom';
import { goldIcon } from './icons';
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
          starsEl(stars, MAX_STARS),
          owned ? h('p', {}, `Niveau ${level} / ${cap}`) : h('p', { class: 'muted' }, 'Pas encore obtenu'),
          h('p', {}, h('span', { class: 'muted' }, 'Puissance '), h('strong', {}, fmt(power(st)))),
        ),
      ),
      h('div', { class: 'stats' }, stat('PV', st.hp), stat('ATQ', st.atk), stat('DÉF', st.def), stat('VIT', st.spd)),
      h('div', { class: 'skill' }, h('strong', {}, `Ultime · ${def.skill.name}`), h('p', {}, skillDescription(def))),
      owned ? bondSection(id) : null,
    ];

    if (owned) {
      if (level >= cap) {
        parts.push(
          h('p', { class: 'muted center' }, stars < MAX_STARS ? 'Niveau maximum. Obtiens un doublon pour l’éveiller (+10 niveaux).' : 'Niveau maximum atteint.'),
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
    content.replaceChildren(...parts.filter((p): p is Node => !!p));
  }

  render();
  const unsub = store.subscribe(render);
  dialog.addEventListener('close', () => unsub());
}
