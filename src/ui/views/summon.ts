import { CHARS_BY_RARITY } from '../../data/characters';
import { PITY_SR, PITY_UR, pull, PULL_COST, RATES, SOFT_PITY_UR, urChance, type PullResult } from '../../game/gacha';
import { track } from '../../game/quests';
import { store } from '../../game/store';
import { RARITIES, type Rarity } from '../../game/types';
import { openDialog } from '../dialog';
import { fmt, h } from '../dom';
import { crystalIcon } from '../icons';
import { portrait, rarityTag } from '../portrait';
import type { View } from '../view';

const pct = (x: number, d = 1) => `${(x * 100).toLocaleString('fr-FR', { maximumFractionDigits: d })} %`;

function showRates() {
  const rows = RARITIES.slice()
    .reverse()
    .map((r) =>
      h(
        'tr',
        {},
        h('td', {}, rarityTag(r)),
        h('td', {}, pct(RATES[r])),
        h('td', {}, String(CHARS_BY_RARITY[r].length)),
        h('td', {}, pct(RATES[r] / CHARS_BY_RARITY[r].length, 3)),
      ),
    );
  openDialog('Taux d’invocation', [
    h(
      'table',
      { class: 'rates' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Rareté'), h('th', {}, 'Taux'), h('th', {}, 'Héros'), h('th', {}, 'Par héros'))),
      h('tbody', {}, ...rows),
    ),
    h(
      'ul',
      { class: 'rules' },
      h('li', {}, `Un SR ou mieux est garanti au moins une fois tous les ${PITY_SR} tirages.`),
      h('li', {}, `À partir du ${SOFT_PITY_UR}e tirage sans UR, la chance d’UR augmente de 6 points à chaque tirage.`),
      h('li', {}, `Un UR est garanti au plus tard au ${PITY_UR}e tirage.`),
      h('li', {}, 'Doublon : le héros gagne un niveau d’éveil (★), jusqu’à 5. Au-delà, il est converti en cristaux.'),
    ),
  ]);
}

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function showResults(results: PullResult[], again: () => void) {
  const best = RARITIES[results.reduce((a, r) => Math.max(a, RARITIES.indexOf(r.def.rarity)), 0)];
  const cards = results.map((r, i) =>
    h(
      'li',
      { class: `pull-card rar-${r.def.rarity}`, style: `--i:${i}` },
      h(
        'div',
        { class: 'flip' },
        h('div', { class: 'face back', 'aria-hidden': 'true' }, h('span', { class: 'back-star' }, '✦')),
        h(
          'div',
          { class: 'face front' },
          portrait(r.def, 'md'),
          h('span', { class: 'pull-name' }, r.def.name.split(' ')[0]),
          r.isNew
            ? h('span', { class: 'pill new' }, 'NOUVEAU')
            : r.refund
              ? h('span', { class: 'pill' }, `+${r.refund} cristaux`)
              : h('span', { class: 'pill awaken' }, `Éveil ★${r.stars}`),
        ),
      ),
    ),
  );

  // Portail : il se charge à la couleur de la meilleure rareté, puis s'ouvre sur les cartes
  let revealed = false;
  let timer = 0;
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    clearTimeout(timer);
    dialog.classList.replace('phase-portal', 'phase-reveal');
  };
  const portal = h(
    'button',
    { class: 'portal', type: 'button', 'aria-label': 'Passer l’animation', onclick: reveal },
    h('span', { class: 'ring r1' }),
    h('span', { class: 'ring r2' }),
    h('span', { class: 'orb' }),
    h('span', { class: 'portal-hint' }, 'Touchez pour révéler'),
  );

  const canAgain = store.s.crystals >= PULL_COST * results.length;
  const { dialog } = openDialog(
    results.length > 1 ? 'Invocation ×10' : 'Invocation',
    [
      portal,
      h('ul', { class: `pull-grid n${results.length}` }, ...cards),
      h(
        'div',
        { class: 'dlg-actions' },
        h('button', { class: 'btn ghost', type: 'button', onclick: () => dialog.close() }, 'OK'),
        h(
          'button',
          {
            class: 'btn primary',
            type: 'button',
            disabled: !canAgain,
            onclick: () => {
              dialog.close();
              again();
            },
          },
          `Encore ×${results.length}`,
        ),
      ),
    ],
    `summon-result best-${best} ${reduceMotion.matches ? 'phase-reveal' : 'phase-portal'}`,
  );
  if (!reduceMotion.matches) timer = window.setTimeout(reveal, best === 'UR' || best === 'SSR' ? 1700 : 1200);
  dialog.addEventListener('close', () => clearTimeout(timer));
}

export function summonView(): View {
  const info = h('div', { class: 'pity' });
  const btn1 = h('button', { class: 'btn primary big', type: 'button', onclick: () => doPull(1) });
  const btn10 = h('button', { class: 'btn gold big', type: 'button', onclick: () => doPull(10) });

  function doPull(n: number) {
    const s = store.s;
    if (s.crystals < PULL_COST * n) return;
    s.crystals -= PULL_COST * n;
    const results = pull(s, n);
    track(s, 'pulls', n);
    store.commit();
    showResults(results, () => doPull(n));
  }

  const featured = (['UR'] as Rarity[]).flatMap((r) => CHARS_BY_RARITY[r]).slice(0, 3);

  const el = h(
    'section',
    { class: 'view summon' },
    h('header', { class: 'view-head' }, h('h1', { tabindex: -1 }, 'Invocation')),
    h(
      'div',
      { class: 'banner' },
      h('div', { class: 'banner-faces' }, ...featured.map((d) => portrait(d, 'lg'))),
      h('div', { class: 'banner-text' }, h('h2', {}, 'Étoiles de Kizuna'), h('p', {}, 'Bannière permanente · tous les héros disponibles')),
    ),
    info,
    h('div', { class: 'pull-buttons' }, btn1, btn10),
    h('button', { class: 'btn ghost', type: 'button', onclick: showRates }, 'Voir les taux et les règles'),
  );

  function render() {
    const s = store.s;
    const toSR = PITY_SR - s.pity.sinceSR;
    const toUR = PITY_UR - s.pity.sinceUR;
    info.replaceChildren(
      h('div', {}, h('span', { class: 'muted' }, 'SR+ garanti dans '), h('strong', {}, `${toSR} tirage${toSR > 1 ? 's' : ''}`)),
      h('div', {}, h('span', { class: 'muted' }, 'UR garanti dans '), h('strong', {}, `${toUR} tirage${toUR > 1 ? 's' : ''}`)),
      h('div', {}, h('span', { class: 'muted' }, 'Chance d’UR au prochain tirage : '), h('strong', {}, pct(urChance(s.pity.sinceUR + 1)))),
    );
    btn1.replaceChildren('Invoquer ×1', h('span', { class: 'cost' }, crystalIcon(), fmt(PULL_COST)));
    btn10.replaceChildren('Invoquer ×10', h('span', { class: 'cost' }, crystalIcon(), fmt(PULL_COST * 10)));
    btn1.disabled = s.crystals < PULL_COST;
    btn10.disabled = s.crystals < PULL_COST * 10;
  }

  render();
  const unsub = store.subscribe(render);
  return { el, destroy: unsub };
}
