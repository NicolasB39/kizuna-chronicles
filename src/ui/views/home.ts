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
import { openDialog, toast } from '../dialog';
import { openArena, openDungeons, openShop } from '../economy';
import { accountLevel, FRAMES, isUnlocked, levelReward, UNLOCKS, type Feature } from '../../game/account';
import { fightsLeft, rankOf, weekKey } from '../../game/arena';
import { currentFrame, currentTitle, DEFAULT_TITLE, TITLE_COUNT, unlockedFrames, unlockedTitles } from '../../game/profile';
import { fmt, fmtDuration, h, svg } from '../dom';
import { openHeroDetail } from '../heroDetail';
import { playBondScene, unseenBondScene } from '../bonds';
import { heroImage, portrait, rarityTag } from '../portrait';
import type { Ctx, View } from '../view';
import { heroCard } from './heroes';
import { claimTutorial, TUTORIAL_REWARD, TUTORIAL_STEPS, tutorialComplete } from '../../game/tutorial';

/** Cadenas des fonctions pas encore débloquées */
const LOCK_ICON = '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>';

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

  const tutorialCard = h('section', { class: 'card tuto', 'aria-label': 'Premiers pas', hidden: true });
  const el = h('section', { class: 'view home' }, hero, tutorialCard, featuredBox, shortcuts, profile);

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
    const fights = fightsLeft(s);
    // Tuile d'une fonction verrouillée par le niveau de compte
    const tile = (feature: Feature, cls: string, icon: string, title: string, sub: string, hot: boolean, open: () => void) =>
      isUnlocked(s, feature)
        ? h('button', { class: `shortcut ${cls}${hot ? ' hot' : ''}`, type: 'button', onclick: open }, h('span', { class: 'tile-icon' }, svg(icon)), h('strong', {}, title), h('span', { class: 'muted' }, sub))
        : h('div', { class: `shortcut ${cls} locked`, 'aria-disabled': 'true' }, h('span', { class: 'tile-icon' }, svg(LOCK_ICON)), h('strong', {}, title), h('span', { class: 'muted' }, `Niveau de compte ${UNLOCKS[feature].level}`));
    items.push(
      tile(
        'dungeons',
        'tile-dungeon',
        '<path d="M4 21V10l8-6 8 6v11"/><path d="M9 21v-6h6v6"/>',
        'Donjons',
        runs ? `${runs} victoire${runs > 1 ? 's' : ''} possible${runs > 1 ? 's' : ''}${bonus.length ? ` · bonus ${bonus.join(', ')}` : ''}` : 'Reviens demain',
        runs > 0,
        () => openDungeons(ctx.go),
      ),
      tile('shop', 'tile-shop', '<path d="M4 8h16l-1.5 12h-13z"/><path d="M9 8V6a3 3 0 016 0v2"/>', 'Boutique', deal ? `Promo : ${deal.name}` : 'Offres du jour', false, openShop),
      tile(
        'arena',
        'tile-arena',
        '<path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/>',
        'Arène',
        `${rankOf(s.arena.week === weekKey() ? s.arena.points : 0).name} · ${fights} combat${fights > 1 ? 's' : ''}`,
        fights > 0,
        () => openArena(ctx.go),
      ),
    );
    shortcuts.replaceChildren(...items);
  }

  function renderProfile() {
    const s = store.s;
    const stat = (label: string, v: string) => h('div', { class: 'stat' }, h('span', { class: 'muted' }, label), h('strong', {}, v));
    const acc = accountLevel(s.account.xp);
    const frame = currentFrame(s);
    profile.className = `card profile${frame ? ` frame-${frame}` : ''}`;
    hero.classList.toggle('framed', !!frame);
    FRAMES.forEach((f) => hero.classList.toggle(`frame-${f.id}`, f.id === frame));
    profile.replaceChildren(
      h(
        'div',
        { class: 'profile-head' },
        h('span', { class: 'acc-level', 'aria-label': `Niveau de compte ${acc.level}` }, String(acc.level)),
        h('div', { class: 'profile-id' }, h('strong', {}, s.playerName), h('span', { class: 'profile-title' }, currentTitle(s))),
        h('button', { class: 'btn small', type: 'button', onclick: openProfileEditor }, 'Personnaliser'),
      ),
      h('div', { class: 'bar acc-bar', title: `${acc.into} / ${acc.need} XP` }, h('i', { style: `width:${(acc.into / acc.need) * 100}%` })),
      h('small', { class: 'muted' }, `${acc.into} / ${acc.need} XP · prochain niveau : +${levelReward(acc.level + 1)} cristaux`),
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

  /** Choix du titre (succès) et du cadre (niveau de compte) */
  function openProfileEditor() {
    const s = store.s;
    const titles = [DEFAULT_TITLE, ...unlockedTitles(s)];
    const frames = unlockedFrames(s);
    const choice = (label: string, active: boolean, onclick: () => void) =>
      h('button', { class: 'chip', type: 'button', 'aria-pressed': String(active), onclick }, label);
    const { dialog } = openDialog('Personnaliser le profil', [
      h('h2', {}, `Titre · ${titles.length - 1}/${TITLE_COUNT} débloqués`),
      h('p', { class: 'muted' }, 'Chaque succès accompli débloque un titre.'),
      h(
        'div',
        { class: 'chip-wrap' },
        ...titles.map((t) =>
          choice(t, currentTitle(s) === t, () => {
            store.s.title = t === DEFAULT_TITLE ? null : t;
            store.commit();
            dialog.close();
          }),
        ),
      ),
      h('h2', {}, 'Cadre'),
      h('p', { class: 'muted' }, `Débloqués aux niveaux de compte ${FRAMES.map((f) => f.level).join(', ')}.`),
      h(
        'div',
        { class: 'chip-wrap' },
        choice('Aucun', !currentFrame(s), () => {
          store.s.frame = null;
          store.commit();
          dialog.close();
        }),
        ...FRAMES.map((f) => {
          const ok = frames.some((x) => x.id === f.id);
          const b = choice(ok ? f.name : `${f.name} · Nv ${f.level}`, currentFrame(s) === f.id, () => {
            store.s.frame = f.id;
            store.commit();
            dialog.close();
          });
          b.disabled = !ok;
          return b;
        }),
      ),
    ]);
  }

  /** Tutoriel des débuts : liste à cocher, récompense à la fin */
  function renderTutorial() {
    const s = store.s;
    tutorialCard.hidden = s.tutorial.done;
    if (s.tutorial.done) return;
    const complete = tutorialComplete(s);
    tutorialCard.replaceChildren(
      h('div', { class: 'tuto-head' }, h('strong', {}, 'Premiers pas'), h('span', { class: 'muted' }, `${s.tutorial.steps.length}/${TUTORIAL_STEPS.length}`)),
      h(
        'ol',
        { class: 'tuto-list' },
        ...TUTORIAL_STEPS.map((t) => {
          const done = s.tutorial.steps.includes(t.id);
          return h('li', { class: done ? 'done' : '' }, h('span', { class: 'tuto-check', 'aria-hidden': 'true' }, done ? '✓' : ''), h('div', {}, h('strong', {}, t.label), done ? null : h('small', { class: 'muted' }, t.hint)));
        }),
      ),
      h(
        'button',
        {
          class: 'btn gold',
          type: 'button',
          disabled: !complete,
          onclick: () => {
            if (!claimTutorial(store.s)) return;
            store.commit();
            toast(`Bravo ! +${TUTORIAL_REWARD.crystals} cristaux, +${TUTORIAL_REWARD.shards} éclats d’âme`);
          },
        },
        complete ? 'Récupérer la récompense' : `Récompense : ${TUTORIAL_REWARD.crystals} cristaux et ${TUTORIAL_REWARD.shards} éclats`,
      ),
    );
  }

  function render() {
    renderHero();
    renderFeatured();
    renderShortcuts();
    renderProfile();
    renderTutorial();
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
