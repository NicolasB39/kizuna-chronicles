import { CHAR_BY_ID } from '../../data/characters';
import { DUOS } from '../../data/lines';
import { activeDuos } from '../../game/bond';
import { restartBattle } from '../../game/runner';
import { ownedPower } from '../../game/stats';
import { store } from '../../game/store';
import { CLASS_LABEL } from '../../game/types';
import { openDialog } from '../dialog';
import { fmt, h } from '../dom';
import { openHeroDetail } from '../heroDetail';
import { portrait } from '../portrait';
import type { View } from '../view';
import { heroCard } from './heroes';

function setSlot(slot: number, id: string | null) {
  const team = store.s.team;
  if (id) {
    const prev = team.indexOf(id);
    if (prev !== -1) team[prev] = team[slot]; // échange de place
  }
  team[slot] = id;
  store.commit();
  restartBattle();
}

/** Meilleur tank, meilleur soigneur, puis les plus puissants */
function autoTeam() {
  const owned = Object.values(store.s.heroes).sort((a, b) => ownedPower(b) - ownedPower(a));
  const pick: string[] = [];
  for (const cls of ['tank', 'heal'] as const) {
    const best = owned.find((h) => CHAR_BY_ID[h.id].cls === cls);
    if (best) pick.push(best.id);
  }
  for (const h of owned) if (pick.length < 5 && !pick.includes(h.id)) pick.push(h.id);
  store.s.team = Array.from({ length: 5 }, (_, i) => pick[i] ?? null);
  store.commit();
  restartBattle();
}

function openPicker(slot: number) {
  const current = store.s.team[slot];
  const owned = Object.values(store.s.heroes).sort((a, b) => ownedPower(b) - ownedPower(a));
  const { dialog } = openDialog(`Emplacement ${slot + 1}`, [
    current
      ? h(
          'div',
          { class: 'dlg-actions' },
          h('button', { class: 'btn ghost', type: 'button', onclick: () => (openHeroDetail(current)) }, 'Voir le héros'),
          h('button', { class: 'btn danger', type: 'button', onclick: () => (setSlot(slot, null), dialog.close()) }, 'Retirer'),
        )
      : null,
    h(
      'div',
      { class: 'hero-grid' },
      ...owned.map((o) => {
        const card = heroCard(o.id, () => {
          setSlot(slot, o.id);
          dialog.close();
        });
        if (store.s.team.includes(o.id)) card.classList.add('in-team');
        return card;
      }),
    ),
  ]);
}

export function teamView(): View {
  const slots = h('div', { class: 'team-slots' });
  const total = h('strong');
  const hint = h('p', { class: 'muted hint' });
  const duoBox = h('div', { class: 'duo-box' });

  const el = h(
    'section',
    { class: 'view team' },
    h('header', { class: 'view-head' }, h('h1', { tabindex: -1 }, 'Équipe'), h('button', { class: 'btn small', type: 'button', onclick: autoTeam }, 'Équipe auto')),
    h('p', {}, h('span', { class: 'muted' }, 'Puissance totale '), total),
    slots,
    duoBox,
    hint,
  );

  function render() {
    const s = store.s;
    let sum = 0;
    slots.replaceChildren(
      ...s.team.map((id, i) => {
        if (!id) return h('button', { class: 'slot empty', type: 'button', onclick: () => openPicker(i), 'aria-label': `Emplacement ${i + 1} vide` }, '+');
        const def = CHAR_BY_ID[id];
        const p = ownedPower(s.heroes[id]);
        sum += p;
        return h(
          'button',
          { class: 'slot', type: 'button', onclick: () => openPicker(i) },
          portrait(def, 'md'),
          h('span', { class: 'hc-name' }, def.name.split(' ')[0]),
          h('span', { class: 'hc-level' }, `Nv ${s.heroes[id].level} · ${fmt(p)}`),
        );
      }),
    );
    total.textContent = fmt(sum);
    // Duos actifs et duos possibles avec les héros obtenus
    const active = activeDuos(s.team);
    const possible = DUOS.filter((d) => s.heroes[d.a] && s.heroes[d.b] && !active.includes(d));
    duoBox.replaceChildren(
      ...active.map((d) => h('div', { class: 'duo active' }, h('strong', {}, `♥ Duo « ${d.name} » actif`), h('span', { class: 'muted' }, ` ${CHAR_BY_ID[d.a].name.split(' ')[0]} et ${CHAR_BY_ID[d.b].name.split(' ')[0]} · ATQ +8 %`))),
      ...possible.slice(0, 3).map((d) => h('div', { class: 'duo' }, h('strong', {}, `Duo « ${d.name} » possible`), h('span', { class: 'muted' }, ` ${CHAR_BY_ID[d.a].name.split(' ')[0]} + ${CHAR_BY_ID[d.b].name.split(' ')[0]}`))),
    );
    const classes = new Set(s.team.filter(Boolean).map((id) => CHAR_BY_ID[id!].cls));
    const missing = (['tank', 'heal'] as const).filter((c) => !classes.has(c)).map((c) => CLASS_LABEL[c]);
    hint.textContent = missing.length
      ? `Conseil : ajoute un ${missing.join(' et un ')} pour tenir plus longtemps.`
      : 'Le tank attire les coups ; le soutien renforce l’équipe ; l’ultime part quand la jauge bleue est pleine.';
  }

  render();
  const unsub = store.subscribe(render);
  return { el, destroy: unsub };
}
