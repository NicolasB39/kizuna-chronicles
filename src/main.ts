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

const header = h(
  'header',
  { class: 'topbar' },
  h('span', { class: 'brand' }, 'Kizuna'),
  h('div', { class: 'wallet' }, h('span', { class: 'cur-line', 'aria-label': 'Or' }, goldIcon(), goldEl), h('span', { class: 'cur-line', 'aria-label': 'Cristaux' }, crystalIcon(), crystalEl)),
  h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Réglages', onclick: openSettings }, icon('gear')),
);

const nav = h(
  'nav',
  { class: 'tabbar', 'aria-label': 'Navigation principale' },
  ...TABS.map((t) => {
    const b = h(
      'button',
      { type: 'button', onclick: () => go(t.id) },
      icon(t.icon),
      h('span', {}, t.label),
      t.id === 'quests' ? questBadge : null,
    );
    tabButtons.set(t.id, b);
    return b;
  }),
);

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

function renderHeader() {
  const s = store.s;
  goldEl.textContent = fmt(s.gold);
  crystalEl.textContent = fmt(s.crystals);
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
