import { CHAR_BY_ID } from '../../data/characters';
import { DUOS } from '../../data/lines';
import { activeDuos } from '../../game/bond';
import { FORMATION_BY_ID, FORMATIONS, rowOf, type Formation, type FormationId } from '../../game/formations';
import { restartBattle } from '../../game/runner';
import { stageInfo } from '../../game/stages';
import { ownedPower } from '../../game/stats';
import { sortByRow, store } from '../../game/store';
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

/**
 * Meilleur tank, meilleur soigneur, puis les plus puissants. Placement selon la formation :
 * tanks et attaquants à l'avant, soutiens et soigneurs à l'arrière ; un soutien ou un soigneur
 * ne passe devant que s'il n'y a plus de place derrière (ou personne d'autre pour tenir l'avant).
 */
function autoTeam() {
  const owned = Object.values(store.s.heroes).sort((a, b) => ownedPower(b) - ownedPower(a));
  const pick: string[] = [];
  for (const cls of ['tank', 'heal'] as const) {
    const best = owned.find((h) => CHAR_BY_ID[h.id].cls === cls);
    if (best) pick.push(best.id);
  }
  for (const h of owned) if (pick.length < 5 && !pick.includes(h.id)) pick.push(h.id);
  store.s.team = placeTeam(sortByRow(pick), FORMATION_BY_ID[store.s.formation]);
  store.commit();
  restartBattle();
}

function placeTeam(sorted: string[], f: Formation): (string | null)[] {
  const holdsFront = (id: string) => ['tank', 'atk'].includes(CHAR_BY_ID[id].cls);
  const front = sorted.filter(holdsFront).slice(0, f.front);
  const rest = sorted.filter((id) => !front.includes(id));
  if (!front.length && rest.length) front.push(rest.shift()!);
  const team: (string | null)[] = Array(5).fill(null);
  front.forEach((id, i) => (team[i] = id));
  const backSlots = 5 - f.front;
  rest.slice(0, backSlots).forEach((id, i) => (team[f.front + i] = id));
  // Plus de place derrière : les derniers complètent l'avant
  rest.slice(backSlots).forEach((id, i) => (team[front.length + i] = id));
  return team;
}

function openPicker(slot: number) {
  const current = store.s.team[slot];
  const owned = Object.values(store.s.heroes).sort((a, b) => ownedPower(b) - ownedPower(a));
  const row = rowOf(slot, FORMATION_BY_ID[store.s.formation]) === 'front' ? 'Avant' : 'Arrière';
  const { dialog } = openDialog(`${row} · emplacement ${slot + 1}`, [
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

function setFormation(id: FormationId) {
  if (store.s.formation === id) return;
  store.s.formation = id;
  store.commit();
  restartBattle();
}

/** Conseil de placement selon ce qui se trouve à l'avant et à l'arrière */
function placementHint(team: (string | null)[], f: Formation): string | null {
  const cls = (i: number) => (team[i] ? CHAR_BY_ID[team[i]!].cls : null);
  const front = team.map((_, i) => i).filter((i) => i < f.front);
  const back = team.map((_, i) => i).filter((i) => i >= f.front);
  if (!front.some((i) => team[i])) return 'Personne à l’avant : tes héros de l’arrière prendront tous les coups.';
  const tankBack = back.find((i) => cls(i) === 'tank');
  if (tankBack !== undefined && front.some((i) => cls(i) !== 'tank')) return `Conseil : ${CHAR_BY_ID[team[tankBack]!].name.split(' ')[0]} (Tank) protégerait mieux l’équipe à l’avant.`;
  const fragile = front.find((i) => cls(i) === 'heal' || cls(i) === 'sup');
  if (fragile !== undefined) return `Conseil : ${CHAR_BY_ID[team[fragile]!].name.split(' ')[0]} (${CLASS_LABEL[cls(fragile)!]}) serait plus à l’abri à l’arrière.`;
  return null;
}

export function teamView(): View {
  const formationSeg = h('div', { class: 'seg formation-seg', role: 'group', 'aria-label': 'Formation' });
  const formationInfo = h('p', { class: 'formation-info' });
  const frontRow = h('div', { class: 'team-slots' });
  const backRow = h('div', { class: 'team-slots' });
  const total = h('strong');
  const hint = h('p', { class: 'muted hint' });
  const duoBox = h('div', { class: 'duo-box' });

  const el = h(
    'section',
    { class: 'view team' },
    h('header', { class: 'view-head' }, h('h1', { tabindex: -1 }, 'Équipe'), h('button', { class: 'btn small', type: 'button', onclick: autoTeam }, 'Équipe auto')),
    h('p', {}, h('span', { class: 'muted' }, 'Puissance totale '), total),
    formationSeg,
    formationInfo,
    h('div', { class: 'team-row front' }, h('span', { class: 'row-label' }, 'Avant', h('small', {}, ' · prend les coups')), frontRow),
    h('div', { class: 'team-row back' }, h('span', { class: 'row-label' }, 'Arrière', h('small', {}, ' · à l’abri')), backRow),
    duoBox,
    hint,
  );

  function render() {
    const s = store.s;
    const f = FORMATION_BY_ID[s.formation];
    const chapter = stageInfo(s.stage).chapter;
    formationSeg.replaceChildren(
      ...FORMATIONS.map((x) => {
        const locked = chapter < x.chapter;
        return h(
          'button',
          {
            type: 'button',
            'aria-pressed': String(x.id === s.formation),
            disabled: locked,
            title: locked ? `Se débloque au chapitre ${x.chapter}` : undefined,
            onclick: () => setFormation(x.id),
          },
          h('strong', {}, x.name),
          h('small', {}, locked ? `Chapitre ${x.chapter}` : `${x.front} / ${5 - x.front}`),
        );
      }),
    );
    formationInfo.replaceChildren(h('strong', {}, `${f.front} devant, ${5 - f.front} derrière`), h('span', { class: 'muted' }, ` · ${f.bonus}`));
    let sum = 0;
    const slotEl = (id: string | null, i: number) => {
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
    };
    const slots = s.team.map(slotEl);
    frontRow.replaceChildren(...slots.slice(0, f.front));
    backRow.replaceChildren(...slots.slice(f.front));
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
    hint.textContent =
      placementHint(s.team, f) ??
      (missing.length
        ? `Conseil : ajoute un ${missing.join(' et un ')} pour tenir plus longtemps.`
        : 'L’avant prend les coups tant qu’il tient ; certains ennemis et les boss enragés visent parfois l’arrière.');
  }

  render();
  const unsub = store.subscribe(render);
  return { el, destroy: unsub };
}
