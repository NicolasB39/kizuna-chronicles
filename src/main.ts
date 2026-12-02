// Police Plus Jakarta Sans, sous-ensemble latin (embarquée pour le hors-ligne)
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/plus-jakarta-sans/latin-800.css';
import './style.css';
import { CHAR_BY_ID } from './data/characters';
import { chapterScene } from './data/lines';
import { initAudio, setMusicChapter, sfx } from './audio/sound';
import { claimableAchievements } from './game/achievements';
import { doneCount, ensureExpeditions, expeditionDone } from './game/expeditions';
import { accountLevel, isUnlocked, levelReward, UNLOCKS } from './game/account';
import { fightsLeft } from './game/arena';
import { DUNGEONS, runsLeft } from './game/dungeons';
import { offers } from './game/shop';
import { claimIdle, IDLE_CAP_MS, idlePending } from './game/idle';
import { claimableCount, track } from './game/quests';
import { startRunner } from './game/runner';
import { stageInfo } from './game/stages';
import { store } from './game/store';
import { startAutoSync } from './save/github';
import { openDialog, toast } from './ui/dialog';
import { fmt, fmtDuration, h } from './ui/dom';
import { crystalIcon, goldIcon, icon, type IconName } from './ui/icons';
import { applyMotion, reducedMotion } from './ui/motion';
import { playScene } from './ui/scene';
import { openSettings } from './ui/settings';
import type { Ctx, Tab, View } from './ui/view';
import { combatView } from './ui/views/combat';
import { heroesView } from './ui/views/heroes';
import { homeHeroId, homeView } from './ui/views/home';
import { questsView } from './ui/views/quests';
import { summonView } from './ui/views/summon';
import { teamView } from './ui/views/team';

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Accueil', icon: 'home' },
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
  const make = { home: () => homeView(ctx), combat: () => combatView(ctx), summon: summonView, heroes: heroesView, team: teamView, quests: questsView }[tab];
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
  if (first || !document.startViewTransition || reducedMotion()) {
    mount(tab);
    if (!first) focusHeading();
    return;
  }
  const vt = document.startViewTransition(() => mount(tab));
  // Transition interrompue (fenêtre redimensionnée, appli en arrière-plan) : l'écran change quand même
  vt.ready.catch(() => {});
  vt.finished.then(focusHeading, focusHeading);
}

let prevGold = store.s.gold;
let prevCrystals = store.s.crystals;

/** Petite impulsion sur une monnaie qui augmente */
function bump(el: HTMLElement) {
  if (reducedMotion()) return;
  el.parentElement?.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
}

let shownLevel = accountLevel(store.s.account.xp).level;

/** Niveau de compte gagné : cristaux et fonctions débloquées */
function announceLevel() {
  const lv = accountLevel(store.s.account.xp).level;
  if (lv <= shownLevel) return;
  const unlocked = Object.values(UNLOCKS).filter((u) => u.level > shownLevel && u.level <= lv).map((u) => u.name);
  // Plusieurs niveaux d'un coup : on annonce le total des cristaux reçus
  let crystals = 0;
  for (let l = shownLevel + 1; l <= lv; l++) crystals += levelReward(l);
  shownLevel = lv;
  sfx('levelup');
  toast(`Niveau de compte ${lv} ! +${crystals} cristaux${unlocked.length ? ` · Débloqué : ${unlocked.join(', ')}` : ''}`);
}

function renderHeader() {
  const s = store.s;
  announceLevel();
  goldEl.textContent = fmt(s.gold);
  crystalEl.textContent = fmt(s.crystals);
  if (s.gold > prevGold) bump(goldEl);
  if (s.crystals > prevCrystals) bump(crystalEl);
  prevGold = s.gold;
  prevCrystals = s.crystals;
  const n = pendingCount();
  questBadge.hidden = n === 0;
  questBadge.textContent = String(n);
  updateAppBadge(n);
  setMusicChapter(stageInfo(s.stage).chapter);
  maybeStory();
}

/** Récompenses en attente : quêtes, succès, expéditions terminées */
function pendingCount() {
  const s = store.s;
  ensureExpeditions(s);
  return claimableCount(s) + claimableAchievements(s) + doneCount(s);
}

/** Pastille sur l'icône de l'appli installée (Android, ordinateur) */
function updateAppBadge(n: number) {
  const full = idlePending(store.s).full ? 1 : 0;
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  if (!nav.setAppBadge) return;
  void (n + full > 0 ? nav.setAppBadge(n + full) : nav.clearAppBadge?.())?.catch(() => {});
}

/** Scène d'histoire au début de chaque nouveau chapitre (une seule fois) */
let storyOpen = false;
function maybeStory() {
  const s = store.s;
  const { chapter } = stageInfo(s.stage);
  const key = `ch-${chapter}`;
  if (storyOpen || s.seen.includes(key) || (currentTab !== 'home' && currentTab !== 'combat')) return;
  if (document.querySelector('dialog[open]')) return;
  storyOpen = true;
  playScene(`Chapitre ${chapter}`, CHAR_BY_ID[homeHeroId()], chapterScene(chapter), () => {
    storyOpen = false;
    if (!store.s.seen.includes(key)) store.s.seen.push(key);
    store.commit();
  });
}

/**
 * Notifications (si activées) : quand l'appli passe en arrière-plan, on programme un rappel
 * pour le coffre plein et les expéditions. Sans serveur de push, le navigateur peut les
 * retarder ou les ignorer si l'appli est complètement fermée.
 */
let notifyTimers: number[] = [];
function scheduleNotifications() {
  notifyTimers.forEach(clearTimeout);
  notifyTimers = [];
  const s = store.s;
  if (!s.settings.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
  const show = (title: string, body: string) =>
    navigator.serviceWorker?.ready.then((r) => r.showNotification(title, { body, icon: `${import.meta.env.BASE_URL}pwa-192x192.png`, tag: title }));
  const chestIn = s.idleClaimedAt + IDLE_CAP_MS - Date.now();
  if (chestIn > 0) notifyTimers.push(window.setTimeout(() => show('Coffre plein', 'Ton équipe a rempli le coffre de patrouille.'), chestIn));
  for (const e of s.expeditions.list) {
    if (!e.heroes.length || e.claimed) continue;
    const left = e.start + e.dur - Date.now();
    if (left > 0 && !expeditionDone(e)) notifyTimers.push(window.setTimeout(() => show('Expédition terminée', `« ${e.name} » est de retour.`), left));
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') scheduleNotifications();
  else {
    notifyTimers.forEach(clearTimeout);
    notifyTimers = [];
  }
});

/** Onglet d'ouverture : `?tab=combat` (raccourcis de l'appli installée), sinon l'accueil */
function initialTab(): Tab {
  const t = new URLSearchParams(location.search).get('tab');
  if (t) history.replaceState(null, '', location.pathname);
  return TABS.some((x) => x.id === t) ? (t as Tab) : 'home';
}

// Messages du moteur de combat (ex. duel d'arène abandonné)
document.addEventListener('kizuna-notice', (e) => toast((e as CustomEvent<string>).detail));
store.subscribe(renderHeader);
store.subscribe(applyMotion);
applyMotion();
initAudio();
go(initialTab());
startRunner();
startAutoSync((e) => toast(`Synchro GitHub : ${e.message}`, 'error'));
setInterval(renderHeader, 60_000);

// Résumé d'absence : coffre, expéditions finies, récompenses prêtes, donjons et promo du jour
function showAwaySummary() {
  const away = idlePending(store.s);
  if (away.elapsed <= 5 * 60_000) return;
  const s = store.s;
  ensureExpeditions(s);
  const exp = doneCount(s);
  const rewards = claimableCount(s) + claimableAchievements(s);
  const runs = isUnlocked(s, 'dungeons') ? DUNGEONS.reduce((t, d) => t + runsLeft(s, d.id), 0) : 0;
  const deal = isUnlocked(s, 'shop') ? offers(s).find((o) => o.deal) : undefined;
  const fights = isUnlocked(s, 'arena') ? fightsLeft(s) : 0;
  const line = (text: string, tab: Tab) =>
    h('li', {}, h('button', { class: 'away-link', type: 'button', onclick: () => (dialog.close(), go(tab)) }, text));
  const items = [
    exp ? line(`${exp} expédition${exp > 1 ? 's' : ''} terminée${exp > 1 ? 's' : ''}`, 'quests') : null,
    rewards ? line(`${rewards} récompense${rewards > 1 ? 's' : ''} de quêtes et succès à récupérer`, 'quests') : null,
    runs ? line(`${runs} victoire${runs > 1 ? 's' : ''} de donjon possible${runs > 1 ? 's' : ''} aujourd’hui`, 'home') : null,
    fights ? line(`${fights} combat${fights > 1 ? 's' : ''} d’arène disponible${fights > 1 ? 's' : ''}`, 'home') : null,
    deal ? line(`Promo du jour : ${deal.name} −30 %`, 'home') : null,
  ].filter((x): x is HTMLLIElement => !!x);
  const hasChest = away.gold > 0 || away.crystals > 0;
  // Rien à signaler : pas de fenêtre
  if (!hasChest && !items.length) return;
  const { dialog } = openDialog('Bon retour !', [
    h('p', {}, `Ton équipe a patrouillé pendant ${fmtDuration(away.elapsed)}${away.full ? ' (coffre plein)' : ''}.`),
    hasChest ? h('p', { class: 'cur-line big' }, goldIcon(), fmt(away.gold), crystalIcon(), fmt(away.crystals)) : null,
    items.length ? h('ul', { class: 'away-list' }, ...items) : null,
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
            if (hasChest) {
              claimIdle(store.s);
              track(store.s, 'chest');
              store.commit();
            }
            dialog.close();
          },
        },
        hasChest ? 'Récupérer le coffre' : 'Continuer',
      ),
    ),
  ]);
  // La scène d'histoire éventuelle attend la fermeture de ce message
  dialog.addEventListener('close', () => setTimeout(maybeStory, 300));
}
showAwaySummary();
renderHeader();
