// Police arrondie, sous-ensemble latin seulement (léger, embarqué pour le hors-ligne)
import '@fontsource/m-plus-rounded-1c/latin-500.css';
import '@fontsource/m-plus-rounded-1c/latin-700.css';
import '@fontsource/m-plus-rounded-1c/latin-800.css';
import './style.css';
import { claimIdle, idlePending } from './game/idle';
import { claimableCount, track } from './game/quests';
import { startRunner } from './game/runner';
import { store } from './game/store';
import { startAutoSync } from './save/github';
import { openDialog, toast } from './ui/dialog';
import { fmt, fmtDuration, h } from './ui/dom';
import { crystalIcon, goldIcon, icon, type IconName } from './ui/icons';
import { openSettings } from './ui/settings';
import type { Ctx, Tab, View } from './ui/view';
import { combatView } from './ui/views/combat';
import { heroesView } from './ui/views/heroes';
import { questsView } from './ui/views/quests';
import { summonView } from './ui/views/summon';
import { teamView } from './ui/views/team';

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'combat', label: 'Combat', icon: 'combat' },
  { id: 'summon', label: 'Invoquer', icon: 'summon' },
  { id: 'heroes', label: 'Héros', icon: 'heroes' },
  { id: 'team', label: 'Équipe', icon: 'team' },
  { id: 'quests', label: 'Quêtes', icon: 'quests' },
];

const goldEl = h('span');
const crystalEl = h('span');
const main = h('main', { id: 'view', tabindex: -1 });
const tabButtons = new Map<Tab, HTMLButtonElement>();
const questBadge = h('span', { class: 'badge', hidden: true });

/** Ciel étoilé : trois couches d'étoiles générées une fois, qui dérivent lentement (CSS) */
function makeSky() {
  const W = 1200;
  const H = 1400;
  const layer = (n: number, size: number, alpha: number, cls: string) => {
    const stars = Array.from({ length: n }, () => {
      const x = Math.round(Math.random() * W);
      const y = Math.round(Math.random() * H);
      const tint = Math.random() < 0.2 ? '255,190,225' : Math.random() < 0.3 ? '190,215,255' : '255,255,255';
      return `${x}px ${y}px 0 ${size}px rgba(${tint},${(alpha * (0.5 + Math.random() * 0.5)).toFixed(2)})`;
    });
    return h('div', { class: `stars ${cls}`, style: `--stars:${stars.join(',')}` });
  };
  return h('div', { class: 'sky', 'aria-hidden': 'true' }, h('div', { class: 'nebula' }), layer(140, 0, 0.7, 's1'), layer(60, 0.6, 0.85, 's2'), layer(22, 1, 1, 's3'));
}

const header = h(
  'header',
  { class: 'topbar' },
  h('span', { class: 'brand' }, h('img', { src: `${import.meta.env.BASE_URL}logo.svg`, alt: '', width: 28, height: 28 }), h('span', {}, 'Kizuna')),
  h(
    'div',
    { class: 'wallet' },
    h('span', { class: 'pill-cur', 'aria-label': 'Or' }, goldIcon(), goldEl),
    h('span', { class: 'pill-cur', 'aria-label': 'Cristaux' }, crystalIcon(), crystalEl),
  ),
  h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Réglages', onclick: openSettings }, icon('gear')),
);

const nav = h(
  'nav',
  { class: 'tabbar', 'aria-label': 'Navigation principale' },
  ...TABS.map((t) => {
    const b = h(
      'button',
      { type: 'button', onclick: () => go(t.id) },
      h('span', { class: 'tab-icon' }, icon(t.icon)),
      h('span', {}, t.label),
      t.id === 'quests' ? questBadge : null,
    );
    tabButtons.set(t.id, b);
    return b;
  }),
);

document.body.prepend(makeSky());
document.getElementById('app')!.append(header, main, nav);

const ctx: Ctx = { go };
let currentTab: Tab | null = null;
let currentView: View | null = null;

function mount(tab: Tab) {
  currentView?.destroy?.();
  const make = { combat: () => combatView(ctx), summon: summonView, heroes: heroesView, team: teamView, quests: questsView }[tab];
  currentView = make();
  main.replaceChildren(currentView.el);
  main.scrollTop = 0;
  tabButtons.forEach((b, id) => (id === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
}

function go(tab: Tab) {
  if (tab === currentTab) return;
  const first = currentTab === null;
  currentTab = tab;
  const focusHeading = () => (main.querySelector('h1') as HTMLElement | null)?.focus({ preventScroll: true });
  if (first || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    mount(tab);
    if (!first) focusHeading();
    return;
  }
  document.startViewTransition(() => mount(tab)).finished.finally(focusHeading);
}

let prevGold = store.s.gold;
let prevCrystals = store.s.crystals;

/** Petite impulsion sur une monnaie qui augmente */
function bump(el: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.parentElement?.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
}

function renderHeader() {
  const s = store.s;
  goldEl.textContent = fmt(s.gold);
  crystalEl.textContent = fmt(s.crystals);
  if (s.gold > prevGold) bump(goldEl);
  if (s.crystals > prevCrystals) bump(crystalEl);
  prevGold = s.gold;
  prevCrystals = s.crystals;
  const n = claimableCount(s);
  questBadge.hidden = n === 0;
  questBadge.textContent = String(n);
}

store.subscribe(renderHeader);
renderHeader();
go('combat');
startRunner();
startAutoSync((e) => toast(`Synchro GitHub : ${e.message}`, 'error'));

// Gains pendant l'absence
const away = idlePending(store.s);
if (away.elapsed > 5 * 60_000 && (away.gold || away.crystals)) {
  const { dialog } = openDialog('Bon retour !', [
    h('p', {}, `Ton équipe a patrouillé pendant ${fmtDuration(away.elapsed)}${away.full ? ' (coffre plein)' : ''}.`),
    h('p', { class: 'cur-line big' }, goldIcon(), fmt(away.gold), crystalIcon(), fmt(away.crystals)),
    h(
      'div',
      { class: 'dlg-actions' },
      h(
        'button',
        {
          class: 'btn primary',
          type: 'button',
          autofocus: true,
          onclick: () => {
            claimIdle(store.s);
            track(store.s, 'chest');
            store.commit();
            dialog.close();
          },
        },
        'Récupérer',
      ),
    ),
  ]);
}
