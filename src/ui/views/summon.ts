import { CHARS_BY_RARITY } from '../../data/characters';
import { sfx, vibrate, type Sfx } from '../../audio/sound';
import { featured, FEATURED_SHARE } from '../../game/featured';
import { PITY_SR, PITY_UR, pull, PULL_COST, RATES, SOFT_PITY_UR, urChance, type PullResult } from '../../game/gacha';
import { track } from '../../game/quests';
import { store } from '../../game/store';
import { RARITIES } from '../../game/types';
import { openDialog } from '../dialog';
import { fmt, fmtDuration, h } from '../dom';
import { crystalIcon } from '../icons';
import { portrait, rarityTag } from '../portrait';
import { presentHeroes } from '../scene';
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
      h('li', {}, `Héros à la une : quand un UR ou un SSR tombe, il a ${Math.round(FEATURED_SHARE * 100)} % de chances d’être le héros à la une de cette rareté. La bannière change chaque lundi.`),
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

  // Présage : pour un UR, le portail fait parfois croire à un SSR (doré) avant de virer à l'arc-en-ciel
  const fakeOut = best === 'UR' && Math.random() < 0.5;
  const shownFirst = fakeOut ? 'SSR' : best;

  // Portail : il se charge à la couleur de la meilleure rareté, puis s'ouvre sur les cartes
  let revealed = false;
  let timer = 0;
  let teaseTimer = 0;
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    clearTimeout(timer);
    clearTimeout(teaseTimer);
    dialog.classList.remove(`best-${shownFirst}`);
    dialog.classList.add(`best-${best}`);
    dialog.classList.replace('phase-portal', 'phase-reveal');
    sfx(`reveal-${best}` as Sfx);
    if (best === 'UR') vibrate([40, 60, 140]);
    else if (best === 'SSR') vibrate(80);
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
              // Présente quand même les nouveaux héros avant de relancer
              if (intros.length) {
                skipIntros = true;
                dialog.close();
                presentHeroes(intros, again);
              } else {
                dialog.close();
                again();
              }
            },
          },
          `Encore ×${results.length}`,
        ),
      ),
    ],
    `summon-result best-${shownFirst} ${reduceMotion.matches ? 'phase-reveal' : 'phase-portal'}`,
  );
  if (reduceMotion.matches) reveal();
  else {
    sfx('summon');
    if (fakeOut) {
      // Le doré se fissure et passe à l'arc-en-ciel
      teaseTimer = window.setTimeout(() => {
        dialog.classList.replace('best-SSR', 'best-UR');
        dialog.querySelector('.orb')?.animate([{ transform: 'scale(1.35)', filter: 'brightness(2)' }, { transform: 'none', filter: 'none' }], { duration: 450, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
        sfx('ult');
        vibrate(30);
      }, 1500);
    }
    timer = window.setTimeout(reveal, fakeOut ? 2400 : best === 'UR' || best === 'SSR' ? 1700 : 1200);
  }
  // Après les résultats : présentation des nouveaux SSR et UR
  const intros = results.filter((r) => r.isNew && (r.def.rarity === 'SSR' || r.def.rarity === 'UR')).map((r) => r.def.id);
  dialog.addEventListener('close', () => {
    clearTimeout(timer);
    clearTimeout(teaseTimer);
    if (intros.length && !skipIntros) presentHeroes(intros);
    skipIntros = false;
  });
}

/** « Encore ×10 » enchaîne directement : les présentations attendent la prochaine fermeture */
let skipIntros = false;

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

  // Bannière de la semaine : l'UR à la une au centre, le SSR à la une et un autre UR autour
  const fe = featured();
  const otherUr = CHARS_BY_RARITY.UR.find((c) => c.id !== fe.ur.id)!;
  const endsIn = h('span', { class: 'banner-timer' });

  const el = h(
    'section',
    { class: 'view summon' },
    h('header', { class: 'view-head' }, h('h1', { tabindex: -1 }, 'Invocation')),
    h(
      'div',
      { class: 'banner' },
      h('span', { class: 'banner-tag' }, 'À LA UNE'),
      h('div', { class: 'banner-faces' }, portrait(fe.ssr, 'lg'), portrait(fe.ur, 'lg'), portrait(otherUr, 'lg')),
      h(
        'div',
        { class: 'banner-text' },
        h('h2', {}, `${fe.ur.name.split(' ')[0]} & ${fe.ssr.name.split(' ')[0]}`),
        h('p', {}, `Taux augmenté : ${fe.ur.name} (UR) et ${fe.ssr.name} (SSR)`),
        endsIn,
      ),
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
    endsIn.textContent = `Change dans ${fmtDuration(fe.endsAt - Date.now())}`;
  }

  render();
  const unsub = store.subscribe(render);
  return { el, destroy: unsub };
}
