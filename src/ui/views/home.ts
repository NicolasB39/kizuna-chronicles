import { CHAR_BY_ID, CHARACTERS } from '../../data/characters';
import { BOND_MAX, heroLine } from '../../data/lines';
import { sfx, vibrate } from '../../audio/sound';
import { heroBond } from '../../game/bond';
import { DUNGEONS, isBonusDay, runsLeft } from '../../game/dungeons';
import { doneCount, ensureExpeditions } from '../../game/expeditions';
import { featured } from '../../game/featured';
import { offers } from '../../game/shop';
import { idlePending } from '../../game/idle';
import { ownedPower } from '../../game/stats';
import { store } from '../../game/store';
import { ambientLabel, ambientLayer, makeAlive, refreshAmbient } from '../ambient';
import { openDialog } from '../dialog';
import { openDungeons, openShop } from '../economy';
import { fmt, fmtDuration, h, svg } from '../dom';
import { openHeroDetail } from '../heroDetail';
import { playBondScene, unseenBondScene } from '../bonds';
import { heroImage, portrait, rarityTag } from '../portrait';
import type { Ctx, View } from '../view';
import { heroCard } from './heroes';

/** Héros affiché : le favori s'il est obtenu, sinon le plus puissant */
export function homeHeroId(): string {
  const s = store.s;
  if (s.favorite && s.heroes[s.favorite]) return s.favorite;
  const best = Object.values(s.heroes).sort((a, b) => ownedPower(b) - ownedPower(a))[0];
  return best?.id ?? CHARACTERS[0].id;
}

function openFavoritePicker() {
  const owned = Object.values(store.s.heroes).sort((a, b) => ownedPower(b) - ownedPower(a));
  const { dialog } = openDialog('Héros de l’accueil', [
    h('p', { class: 'muted' }, 'Choisis le héros qui t’accueille à chaque retour.'),
    h(
      'div',
      { class: 'hero-grid' },
      ...owned.map((o) => {
        const card = heroCard(o.id, () => {
          store.s.favorite = o.id;
          store.commit();
          dialog.close();
        });
        if (o.id === homeHeroId()) card.classList.add('in-team');
        return card;
      }),
    ),
  ]);
}

export function homeView(ctx: Ctx): View {
  const ambient = ambientLayer(16);
  const bubble = h('p', { class: 'bubble', 'aria-live': 'polite' });
  const artWrap = h('button', { class: 'home-art', type: 'button', 'aria-label': 'Toucher le héros' });
  const heroName = h('h1', { tabindex: -1 });
  const heroTitle = h('p', { class: 'muted home-title' });
  const hearts = h('span', { class: 'hearts', 'aria-hidden': 'true' });
  const bondText = h('span', { class: 'bond-text' });
  const bondBar = h('div', { class: 'bar bond-bar' }, h('i'));
  const sceneBtn = h('button', { class: 'btn small gold', type: 'button', hidden: true }, 'Nouvelle scène de lien');
  const timeTag = h('span', { class: 'time-tag' });

  const hero = h(
    'section',
    { class: 'home-hero' },
    ambient,
    timeTag,
    bubble,
    artWrap,
    h(
      'div',
      { class: 'home-id' },
      heroName,
      heroTitle,
      h('div', { class: 'bond-line' }, hearts, bondText),
      bondBar,
      h(
        'div',
        { class: 'home-actions' },
        sceneBtn,
        h('button', { class: 'btn small', type: 'button', onclick: () => openHeroDetail(homeHeroId()) }, 'Fiche'),
        h('button', { class: 'btn small', type: 'button', onclick: openFavoritePicker }, 'Changer'),
      ),
    ),
  );

  const featuredBox = h('button', { class: 'card featured', type: 'button', onclick: () => ctx.go('summon') });
  const shortcuts = h('div', { class: 'shortcuts' });
  const profile = h('section', { class: 'card profile', 'aria-label': 'Profil' });

  const el = h('section', { class: 'view home' }, hero, featuredBox, shortcuts, profile);

  let stopAlive = () => {};
  let shownId = '';

  function say(text: string) {
    bubble.textContent = text;
    bubble.getAnimations().forEach((a) => a.cancel());
    bubble.animate([{ opacity: 0, transform: 'translateY(6px) scale(0.96)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  }

  artWrap.addEventListener('click', () => {
    const def = CHAR_BY_ID[homeHeroId()];
    say(heroLine(def, 'tap', store.s.playerName));
    sfx('tap');
    vibrate(15);
    artWrap.firstElementChild?.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.96) translateY(4px)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  });

  function renderHero() {
    const id = homeHeroId();
    const def = CHAR_BY_ID[id];
    if (id !== shownId) {
      shownId = id;
      stopAlive();
      // Avec une illustration : elle occupe tout le haut de l'écran. Sinon : le portrait provisoire.
      const img = heroImage(id);
      hero.classList.toggle('has-art', !!img);
      const art = img ? h('img', { class: 'home-bg', src: img, alt: def.name }) : portrait(def, 'lg');
      if (!img) art.classList.add('xl');
      artWrap.replaceChildren(art);
      stopAlive = makeAlive(art);
      say(heroLine(def, 'greet', store.s.playerName));
    }
    heroName.textContent = def.name;
    heroTitle.replaceChildren(rarityTag(def.rarity), ` ${def.title}`);
    const b = heroBond(store.s, id);
    hearts.textContent = '♥'.repeat(b.level) + '♡'.repeat(BOND_MAX - b.level);
    bondText.textContent = b.next === null ? `Lien maximum` : `Lien ${b.level} · ${b.points}/${b.next}`;
    (bondBar.firstChild as HTMLElement).style.width = `${b.progress * 100}%`;
    const unseen = unseenBondScene(id);
    sceneBtn.hidden = unseen === null;
    sceneBtn.onclick = () => unseen !== null && playBondScene(id, unseen);
    timeTag.textContent = ambientLabel();
  }

  function renderFeatured() {
    const f = featured();
    featuredBox.replaceChildren(
      h('div', { class: 'featured-faces' }, portrait(f.ur, 'sm'), portrait(f.ssr, 'sm')),
      h(
        'div',
        { class: 'featured-text' },
        h('span', { class: 'featured-tag' }, 'À LA UNE CETTE SEMAINE'),
        h('strong', {}, `${f.ur.name.split(' ')[0]} (UR) et ${f.ssr.name.split(' ')[0]} (SSR)`),
        h('span', { class: 'muted' }, `Taux augmenté · fin dans ${fmtDuration(f.endsAt - Date.now())}`),
      ),
    );
  }

  function renderShortcuts() {
    const s = store.s;
    ensureExpeditions(s);
    const items: HTMLElement[] = [];
    const exp = doneCount(s);
    const idle = idlePending(s);
    items.push(
      h(
        'button',
        { class: `shortcut${exp ? ' hot' : ''}`, type: 'button', onclick: () => ctx.go('quests') },
        h('span', { class: 'tile-icon' }, svg('<path d="M3 20l6-14 4 8 3-5 5 11z"/>')),
        h('strong', {}, exp ? `${exp} expédition${exp > 1 ? 's' : ''} terminée${exp > 1 ? 's' : ''}` : 'Expéditions'),
        h('span', { class: 'muted' }, exp ? 'Récupère les récompenses' : 'Envoie tes héros en mission'),
      ),
      h(
        'button',
        { class: `shortcut${idle.full ? ' hot' : ''}`, type: 'button', onclick: () => ctx.go('combat') },
        h('span', { class: 'tile-icon' }, svg('<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3 13h18M5 9V7a3 3 0 013-3h8a3 3 0 013 3v2"/>')),
        h('strong', {}, idle.full ? 'Coffre plein !' : 'Coffre de patrouille'),
        h('span', { class: 'muted' }, `+${fmt(idle.gold)} or · +${idle.crystals} cristaux`),
      ),
    );
    const runs = DUNGEONS.reduce((t, d) => t + runsLeft(s, d.id), 0);
    const bonus = DUNGEONS.filter((d) => isBonusDay(d.id)).map((d) => (d.id === 'gold' ? 'or' : 'éclats'));
    const deal = offers(s).find((o) => o.deal);
    items.push(
      h(
        'button',
        { class: `shortcut tile-dungeon${runs ? ' hot' : ''}`, type: 'button', onclick: () => openDungeons(ctx.go) },
        h('span', { class: 'tile-icon' }, svg('<path d="M4 21V10l8-6 8 6v11"/><path d="M9 21v-6h6v6"/>')),
        h('strong', {}, 'Donjons'),
        h('span', { class: 'muted' }, runs ? `${runs} victoire${runs > 1 ? 's' : ''} possible${runs > 1 ? 's' : ''}${bonus.length ? ` · bonus ${bonus.join(', ')}` : ''}` : 'Reviens demain'),
      ),
      h(
        'button',
        { class: 'shortcut tile-shop', type: 'button', onclick: openShop },
        h('span', { class: 'tile-icon' }, svg('<path d="M4 8h16l-1.5 12h-13z"/><path d="M9 8V6a3 3 0 016 0v2"/>')),
        h('strong', {}, 'Boutique'),
        h('span', { class: 'muted' }, deal ? `Promo : ${deal.name}` : 'Offres du jour'),
      ),
    );
    shortcuts.replaceChildren(...items);
  }

  function renderProfile() {
    const s = store.s;
    const stat = (label: string, v: string) => h('div', { class: 'stat' }, h('span', { class: 'muted' }, label), h('strong', {}, v));
    profile.replaceChildren(
      h('div', { class: 'profile-head' }, h('strong', {}, s.playerName), h('span', { class: 'muted' }, 'Invocateur·rice')),
      h(
        'div',
        { class: 'stats' },
        stat('Étape', String(s.stage - 1)),
        stat('Héros', `${Object.keys(s.heroes).length}/${CHARACTERS.length}`),
        stat('Boss', String(s.stats.bossWins)),
        stat('Tirages', String(s.pity.total)),
      ),
    );
  }

  function render() {
    renderHero();
    renderFeatured();
    renderShortcuts();
    renderProfile();
  }

  render();
  const unsub = store.subscribe(render);
  const t = setInterval(() => {
    refreshAmbient(ambient);
    renderShortcuts();
    renderFeatured();
  }, 30_000);
  return {
    el,
    destroy() {
      unsub();
      clearInterval(t);
      stopAlive();
    },
  };
}
