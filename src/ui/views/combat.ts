import { CHAR_BY_ID } from '../../data/characters';
import { BOSS_QUOTES, heroLine, type LineKind } from '../../data/lines';
import { sfx, vibrate } from '../../audio/sound';
import { BOSS_PHASES, CHARGE_MS, TIME_LIMIT, type Battle, type BattleEvent, type EnemyRole, type Unit } from '../../game/battle';
import { claimIdle, IDLE_CAP_MS, idlePending, idleRates } from '../../game/idle';
import { track } from '../../game/quests';
import { battleStage, castUlt, getBattle, lastOutcome, modeLabel, onBattle, pauseBattle, replayStage, type Outcome } from '../../game/runner';
import { countStars, starCrystals, starRules, starsText, starTimeMs, totalStars } from '../../game/stars';
import { ambientLayer, refreshAmbient } from '../ambient';
import { stageInfo } from '../../game/stages';
import { store } from '../../game/store';
import { openDialog, toast } from '../dialog';
import { fmt, fmtDuration, h, svg } from '../dom';
import { crystalIcon, goldIcon, icon, shardIcon } from '../icons';
import { reducedMotion } from '../motion';
import { portrait } from '../portrait';
import type { Ctx, View } from '../view';
import type { Row } from '../../game/formations';


/** Un décor par chapitre, en boucle (couleurs et reliefs définis dans style.css) */
const SCENES = ['Forêt de bambous', 'Temple au crépuscule', 'Cols enneigés', 'Cratère ardent', 'Cité nocturne'];

/** Ligne de front en diagonale : héros en bas à gauche, ennemis en haut à droite (gauche en %, haut en px) */
type Pos = [number, number];
/** Positions par rang et par nombre d'unités : l'avant de chaque camp fait face à l'autre */
const ALLY_SLOTS: Record<Row, Pos[][]> = {
  front: [[], [[30, 214]], [[18, 200], [42, 230]], [[6, 186], [28, 214], [50, 242]]],
  back: [[], [[16, 314]], [[8, 306], [30, 334]], [[2, 294], [22, 318], [42, 342]], [[0, 282], [17, 302], [34, 322], [51, 342]]],
};
const ENEMY_SLOTS: Record<Row, Pos[][]> = {
  front: [[], [[56, 140]], [[48, 124], [70, 156]], [[40, 112], [60, 140], [80, 168]]],
  back: [[], [[70, 40]], [[60, 28], [80, 60]], [[50, 20], [65, 44], [80, 68]]],
};

/** Place chaque unité d'un camp selon son rang */
function placeUnits(units: Unit[], slots: Record<Row, Pos[][]>): Map<Unit, Pos> {
  const out = new Map<Unit, Pos>();
  for (const row of ['front', 'back'] as const) {
    const list = units.filter((u) => u.row === row);
    const table = slots[row];
    const pos = table[Math.min(list.length, table.length - 1)];
    list.forEach((u, i) => out.set(u, pos[i % pos.length]));
  }
  return out;
}
const CUTIN_MS = 950;

const STATUS_ICONS = {
  shield: '<path d="M12 3l7 3v5c0 5-3.5 8.2-7 10-3.5-1.8-7-5-7-10V6z"/>',
  atk: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  stun: '<path d="M12 3l1.8 4.6L18.5 8l-3.6 3 1.1 4.7L12 13.2 8 15.7l1.1-4.7L5.5 8l4.7-.4z"/>',
  rage: '<path d="M12 3c2 4 6 6 6 11a6 6 0 01-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3 0-5 1-8z"/>',
};

/** Rôles des ennemis : icône, nom, et conseil affiché la première fois qu'on en croise un */
const ROLES: Record<EnemyRole, { label: string; icon: string; tip: string }> = {
  healer: {
    label: 'Guérisseur',
    icon: '<path d="M12 5v14M5 12h14"/>',
    tip: 'Guérisseur ennemi : il soigne ses alliés depuis l’arrière. Les ultimes de frappe peuvent l’atteindre.',
  },
  guardian: {
    label: 'Gardien',
    icon: '<path d="M12 3l7 3v5c0 5-3.5 8.2-7 10-3.5-1.8-7-5-7-10V6z"/>',
    tip: 'Gardien ennemi : il provoque, tes héros doivent le frapper avant les autres.',
  },
  archer: {
    label: 'Archer',
    icon: '<path d="M5 19L19 5M19 5h-6M19 5v6M5 19l3-1M5 19l1-3"/>',
    tip: 'Archer ennemi : il vise souvent ton arrière. Un tank qui provoque protège tes héros fragiles.',
  },
};
const CHARGE_TIP = 'Attaque chargée : remplis la jauge de Rupture avant la fin du compte à rebours pour l’interrompre. En mode manuel, garde tes ultimes pour ce moment.';

function enemyHue(name: string) {
  let x = 0;
  for (const ch of name) x = (x * 31 + ch.charCodeAt(0)) % 360;
  return x;
}

function chipColor(u: Unit) {
  if (u.side === 'enemy') return `hsl(${enemyHue(u.name)} 70% 55%)`;
  return `var(--c-${u.cls})`;
}

function statusChips(u: Unit, time: number) {
  const list: [keyof typeof STATUS_ICONS, string, string][] = [];
  if (u.tauntUntil > time) list.push(['shield', 'Provoc.', 'var(--c-tank)']);
  if (u.buffUntil > time) list.push(['atk', 'ATQ', 'var(--accent-2)']);
  if (u.enrageUntil > time) list.push(['rage', 'Rage', '#ff7a45']);
  if (u.stunUntil > time) list.push(['stun', 'Étourdi', 'var(--gold)']);
  return list;
}

export function combatView(ctx: Ctx): View {
  // ---------- En-tête et contrôles ----------
  const title = h('h1', { tabindex: -1 });
  const subtitle = h('p', { class: 'scene-name' });
  const bossBadge = h('span', { class: 'boss-badge', hidden: true }, 'BOSS');
  const replayBadge = h('span', { class: 'replay-badge', hidden: true }, 'REJEU');
  const stageStarsEl = h('span', { class: 'stage-stars' });
  const starTotal = h('span');
  const stagesBtn = h('button', { class: 'btn small stages-btn', type: 'button', onclick: () => openStages(), 'aria-label': 'Étapes et étoiles' }, h('span', { class: 'star-icon', 'aria-hidden': 'true' }, '★'), starTotal);
  const autoBtn = h('button', {
    class: 'btn small auto-btn',
    type: 'button',
    onclick: () => {
      store.s.auto = !store.s.auto;
      store.commit();
      toast(store.s.auto ? 'Mode AUTO : les ultimes partent seuls' : 'Mode manuel : touche un héros PRÊT pour lancer son ultime');
    },
  }, 'AUTO');
  const speedBtns = ([1, 2, 3] as const).map((v) =>
    h('button', {
      type: 'button',
      onclick: () => {
        store.s.speed = v;
        store.commit();
      },
    }, `×${v}`),
  );
  const turnStrip = h('div', { class: 'turn-strip', 'aria-label': 'Prochaines actions' });

  // ---------- Arène ----------
  const field = h('div', { class: 'field' });
  const banner = h('div', { class: 'arena-banner', 'aria-live': 'polite' });
  const timer = h('div', { class: 'battle-timer' }, h('i'));
  const ultBanner = h('div', { class: 'ult-banner', 'aria-hidden': 'true' });
  const comboNum = h('span', { class: 'combo-num' });
  const combo = h('div', { class: 'combo', hidden: true, 'aria-hidden': 'true' }, comboNum, h('span', { class: 'combo-label' }, 'COMBO'));

  const bossName = h('strong');
  const bossPhase = h('span', { class: 'boss-phase' });
  const bossSegs = Array.from({ length: BOSS_PHASES }, () => h('div', { class: 'bar boss-seg' }, h('i')));
  const breakBar = h('div', { class: 'bar break-bar' }, h('i'));
  const breakLabel = h('span', { class: 'break-label' }, 'Rupture');
  // Compte à rebours de l'attaque chargée : une fine barre sous la rupture (le nom remplace la phase)
  const chargeBar = h('div', { class: 'bar charge-bar', hidden: true }, h('i'));
  const bossPanel = h(
    'div',
    { class: 'boss-panel', hidden: true },
    h('div', { class: 'boss-line' }, bossName, bossPhase),
    h('div', { class: 'boss-segs' }, ...bossSegs),
    h('div', { class: 'boss-line' }, breakLabel, breakBar),
    chargeBar,
  );

  const cutHero = h('div', { class: 'cutin-hero' });
  const cutSkill = h('strong', { class: 'cutin-skill' });
  const cutName = h('span', { class: 'cutin-name' });
  const cutDim = h('div', { class: 'cutin-dim' });
  const cutBand = h(
    'div',
    { class: 'cutin-band' },
    h('div', { class: 'cutin-lines' }),
    cutHero,
    h('div', { class: 'cutin-text' }, h('span', { class: 'cutin-tag' }, 'ULTIME'), cutSkill, cutName),
  );
  const cutin = h('div', { class: 'cutin', hidden: true, 'aria-hidden': 'true' }, cutDim, cutBand);

  const ambient = ambientLayer(12);
  const arena = h('div', { class: 'arena' }, ambient, field, bossPanel, combo, banner, timer, ultBanner, cutin);

  // ---------- Héros (dock) ----------
  const dock = h('div', { class: 'dock', 'aria-label': 'Héros' });
  const modeHint = h('p', { class: 'mode-hint muted' });
  const tipText = h('p');
  const tipQueue: string[] = [];
  const tipCard = h(
    'div',
    { class: 'tip-card', hidden: true, role: 'status' },
    h('span', { class: 'tip-tag' }, 'Conseil'),
    tipText,
    h('button', { class: 'btn small', type: 'button', onclick: () => nextTip() }, 'OK'),
  );

  // ---------- Coffre ----------
  const chestInfo = h('div', { class: 'chest-info' });
  const chestBar = h('div', { class: 'bar chest-bar' }, h('i'));
  const chestBtn = h(
    'button',
    {
      class: 'btn primary',
      type: 'button',
      onclick: () => {
        const p = claimIdle(store.s);
        if (!p.gold && !p.crystals) return;
        track(store.s, 'chest');
        store.commit();
        toast(`+${fmt(p.gold)} or, +${fmt(p.crystals)} cristaux`);
      },
    },
    'Récupérer',
  );
  const chest = h(
    'section',
    { class: 'card chest', 'aria-label': 'Coffre de patrouille' },
    h('div', { class: 'chest-head' }, icon('chest'), h('strong', {}, 'Coffre de patrouille'), chestBtn),
    chestInfo,
    chestBar,
  );

  const empty = h(
    'div',
    { class: 'empty', hidden: true },
    h('p', {}, 'Ton équipe est vide.'),
    h('button', { class: 'btn primary', type: 'button', onclick: () => ctx.go('team') }, 'Former une équipe'),
  );

  const battleBox = h(
    'div',
    { class: 'battle-box' },
    h('div', { class: 'battle-controls' }, turnStrip, h('div', { class: 'seg', role: 'group', 'aria-label': 'Vitesse du combat' }, ...speedBtns), autoBtn),
    arena,
    tipCard,
    dock,
    modeHint,
  );

  const el = h(
    'section',
    { class: 'view combat' },
    h('header', { class: 'view-head' }, h('div', {}, h('div', { class: 'stage-title' }, title, bossBadge, replayBadge), h('div', { class: 'stage-sub' }, subtitle, stageStarsEl)), stagesBtn),
    battleBox,
    empty,
    chest,
  );

  // ---------- État d'affichage ----------
  // `undefined` = rien encore affiché : force le premier build, même sans combat (équipe vide)
  let current: Battle | null | undefined = undefined;
  const nodes = new Map<string, HTMLElement>();
  const dockNodes = new Map<string, HTMLButtonElement>();
  let queue: BattleEvent[] = [];
  let holdUntil = 0;
  let flushTimer = 0;
  let pendingCut: string | null = null;
  let lastTurnKey = '';
  let lastCombo = 0;
  let lastWave = -1;

  function unitEl(u: Unit, slot: [number, number]) {
    const face =
      u.heroId
        ? portrait(CHAR_BY_ID[u.heroId], 'sm')
        : h('div', { class: `enemy-face${u.boss ? ' boss' : ''}`, style: `--hue:${enemyHue(u.name)}` }, u.name[0]);
    const reticle = u.side === 'enemy' ? svg('<circle cx="12" cy="12" r="10.5" stroke-dasharray="4 3"/><path d="M12 0v3.5M12 20.5V24M0 12h3.5M20.5 12H24"/>', 'reticle') : null;
    const role = u.role ? h('span', { class: `role-badge role-${u.role}`, title: ROLES[u.role].label }, svg(ROLES[u.role].icon, 'icon')) : null;
    const pos = u.boss ? 'left:calc(50% - 50px);top:96px' : `left:${slot[0]}%;top:${slot[1]}px`;
    return h(
      'div',
      { class: `unit ${u.side}${u.boss ? ' boss' : ''}`, 'data-uid': u.uid, style: pos, title: u.role ? `${u.name} · ${ROLES[u.role].label}` : undefined },
      h('div', { class: 'unit-body' }, face, reticle, role),
      h('div', { class: 'bar hp' }, h('i')),
      h('span', { class: 'unit-name' }, u.boss ? u.name : u.name.split(' ')[0]),
      h('div', { class: 'st-row' }),
    );
  }

  function buildEnemies(b: Battle) {
    for (const [uid, n] of nodes) {
      if (uid.startsWith('e')) {
        n.remove();
        nodes.delete(uid);
      }
    }
    const enemies = b.units.filter((u) => u.side === 'enemy');
    const where = placeUnits(enemies, ENEMY_SLOTS);
    enemies.forEach((u) => {
      const n = unitEl(u, where.get(u)!);
      nodes.set(u.uid, n);
      field.append(n);
    });
    for (const role of new Set(enemies.map((u) => u.role).filter((r) => r !== undefined))) tip(`tip-${role}`, ROLES[role].tip);
  }

  /** Conseil affiché une seule fois (mémorisé dans la sauvegarde), dans une carte sous l'arène */
  function tip(key: string, text: string) {
    const s = store.s;
    if (s.seen.includes(key)) return;
    s.seen.push(key);
    store.commit();
    tipQueue.push(text);
    if (tipCard.hidden) nextTip();
  }

  function nextTip() {
    const text = tipQueue.shift();
    tipCard.hidden = !text;
    if (text) tipText.textContent = text;
  }

  function build(b: Battle | null) {
    current = b;
    nodes.clear();
    dockNodes.clear();
    field.replaceChildren();
    dock.replaceChildren();
    queue = [];
    holdUntil = 0;
    pendingCut = null;
    lastTurnKey = '';
    lastCombo = 0;
    lastWave = -1;
    clearTimeout(flushTimer);
    cutin.hidden = true;
    banner.textContent = '';
    banner.className = 'arena-banner';
    arena.querySelector('.recap')?.remove();
    battleBox.hidden = !b;
    empty.hidden = !!b;
    if (!b) return;
    const allies = b.units.filter((u) => u.side === 'ally');
    const where = placeUnits(allies, ALLY_SLOTS);
    allies.forEach((u) => {
      const n = unitEl(u, where.get(u)!);
      nodes.set(u.uid, n);
      field.append(n);
      const def = CHAR_BY_ID[u.heroId!];
      const btn = h(
        'button',
        { class: 'dock-hero', type: 'button', 'data-uid': u.uid, onclick: () => tapHero(u.uid) },
        h('span', { class: 'ready-pill' }, 'PRÊT'),
        portrait(def, 'sm'),
        h('span', { class: 'hc-name' }, def.name.split(' ')[0]),
        h('div', { class: 'bar hp' }, h('i')),
        h('div', { class: 'bar en' }, h('i')),
      );
      dockNodes.set(u.uid, btn);
      dock.append(btn);
    });
    buildEnemies(b);
    if (modeLabel()?.startsWith('Arène')) tip('tip-arena', 'Arène : la fureur augmente les dégâts au fil du combat (×2 à 20 s, ×4 à 60 s). Une victoire rapporte des points, une défaite en coûte 10.');
  }

  function tapHero(uid: string) {
    if (store.s.auto) {
      toast('Passe en mode manuel (bouton AUTO) pour lancer les ultimes toi-même');
      return;
    }
    pendingCut = uid;
    if (!castUlt(uid)) pendingCut = null;
  }

  // ---------- Effets ----------
  function float(uid: string, text: string, cls: string) {
    const n = nodes.get(uid);
    if (!n) return;
    const f = h('span', { class: `float ${cls}` }, text);
    f.style.setProperty('--dx', `${Math.round(Math.random() * 30 - 15)}px`);
    f.addEventListener('animationend', () => f.remove());
    n.append(f);
  }

  function center(n: Element) {
    const r = n.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  /** Ruée de l'attaquant vers sa cible, puis arc de coupe sur la cible */
  function dash(src: string, target: string) {
    const s = nodes.get(src);
    const t = nodes.get(target);
    if (!s || !t || reducedMotion()) return;
    const a = center(s);
    const c = center(t);
    const k = src.startsWith('a') ? 0.62 : 0.3;
    const dur = 380 / Math.sqrt(store.s.speed);
    s.animate(
      [{ transform: 'none' }, { transform: `translate(${(c.x - a.x) * k}px, ${(c.y - a.y) * k}px) scale(1.06)`, offset: 0.4 }, { transform: 'none' }],
      { duration: dur, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    );
    if (src.startsWith('a')) {
      const slash = svg('<path d="M2 22C8 11 14 6 22 2"/>', 'slash');
      t.querySelector('.unit-body')?.append(slash);
      slash
        .animate(
          [
            { opacity: 0, transform: 'rotate(-25deg) scale(0.6)' },
            { opacity: 1, transform: 'rotate(0deg) scale(1)', offset: 0.3 },
            { opacity: 0, transform: 'rotate(15deg) scale(1.15)' },
          ],
          { duration: dur, delay: dur * 0.3, easing: 'ease-out', fill: 'backwards' },
        )
        .finished.finally(() => slash.remove());
    }
  }

  function flash(uid: string, crit: boolean) {
    const body = nodes.get(uid)?.querySelector('.unit-body');
    if (!body) return;
    const kx = uid.startsWith('e') ? 6 : -6;
    body.animate(
      reducedMotion()
        ? [{ filter: 'brightness(2.2)' }, { filter: 'none' }]
        : [{ filter: 'brightness(2.4)', transform: `translate(${kx}px, -2px)` }, { filter: 'none', transform: 'none' }],
      { duration: crit ? 260 : 180, easing: 'ease-out' },
    );
  }

  function shake(strength = 3) {
    if (reducedMotion()) return;
    const s = strength;
    arena.animate(
      [{ transform: 'none' }, { transform: `translate(${-s}px, 1px)` }, { transform: `translate(${s}px, -1px)` }, { transform: `translate(${-s / 2}px, 0)` }, { transform: 'none' }],
      { duration: 240, easing: 'ease-out' },
    );
  }

  /** Bandeau court qui traverse l'arène (ultimes en AUTO, ennemis, annonces) */
  function showBanner(text: string, side: 'ally' | 'enemy' | 'info') {
    ultBanner.textContent = text;
    ultBanner.dataset.side = side;
    ultBanner.getAnimations().forEach((a) => a.cancel());
    const move = reducedMotion() ? ['0', '0', '0'] : ['-24px', '0', '12px'];
    ultBanner.animate(
      [
        { opacity: 0, transform: `translate(${move[0]}, -50%)` },
        { opacity: 1, transform: `translate(${move[1]}, -50%)`, offset: 0.18 },
        { opacity: 1, transform: `translate(${move[1]}, -50%)`, offset: 0.75 },
        { opacity: 0, transform: `translate(${move[2]}, -50%)` },
      ],
      { duration: 1100, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    );
  }

  /** Cinématique d'ultime lancé par le joueur : l'arène s'assombrit, un bandeau traverse l'écran */
  function playCutIn(u: Unit, skill: string) {
    const def = CHAR_BY_ID[u.heroId!];
    cutHero.replaceChildren(portrait(def, 'lg'));
    cutSkill.textContent = skill;
    cutName.textContent = `${def.name} · ${def.rarity}`;
    cutin.hidden = false;
    const ease = 'cubic-bezier(0.23, 1, 0.32, 1)';
    cutDim.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: CUTIN_MS });
    cutBand.animate(
      [
        { transform: 'translateX(-120%) rotate(-10deg)' },
        { transform: 'translateX(0) rotate(-10deg)', offset: 0.22 },
        { transform: 'translateX(0) rotate(-10deg)', offset: 0.78 },
        { transform: 'translateX(130%) rotate(-10deg)' },
      ],
      { duration: CUTIN_MS, easing: ease },
    ).finished.finally(() => (cutin.hidden = true));
  }

  /** Or et cristaux qui jaillissent d'un ennemi vaincu et volent vers le compteur */
  function loot(uid: string) {
    const n = nodes.get(uid);
    const wallet = document.querySelector('.wallet');
    if (!n || !wallet || reducedMotion()) return;
    const from = center(n);
    const to = center(wallet);
    [goldIcon(), goldIcon(), crystalIcon()].forEach((ic, i) => {
      const fly = h('span', { class: 'loot', 'aria-hidden': 'true' }, ic);
      fly.style.left = `${from.x - 9}px`;
      fly.style.top = `${from.y - 9}px`;
      document.body.append(fly);
      const px = (i - 1) * 22;
      fly
        .animate(
          [
            { transform: 'translate(0, 0) scale(0.6)', opacity: 0 },
            { transform: `translate(${px}px, -34px) scale(1.1)`, opacity: 1, offset: 0.25 },
            { transform: `translate(${px * 0.8}px, -14px) scale(1)`, opacity: 1, offset: 0.4 },
            { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(0.6)`, opacity: 0.9 },
          ],
          { duration: 950, delay: i * 90, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', fill: 'backwards' },
        )
        .finished.finally(() => fly.remove());
    });
  }

  function handle(b: Battle, e: BattleEvent) {
    switch (e.t) {
      case 'act':
        dash(e.src, e.target);
        break;
      case 'hit':
        float(e.target, fmt(e.amount), e.broken ? 'dmg crit broken' : e.crit ? 'dmg crit' : 'dmg');
        if (e.crit) float(e.target, 'CRITIQUE', 'tag');
        flash(e.target, e.crit);
        if (e.crit || e.broken) shake(e.broken ? 4 : 3);
        sfx(e.crit ? 'crit' : 'hit');
        break;
      case 'heal':
        if (e.amount > 0) float(e.target, `+${fmt(e.amount)}`, 'heal');
        break;
      case 'ult': {
        const u = b.units.find((x) => x.uid === e.src);
        if (u?.side === 'ally') {
          showBanner(`${u.name.split(' ')[0]} · ${e.name}`, 'ally');
          say(u, 'ult');
        } else showBanner(e.name, 'enemy');
        sfx('ult');
        break;
      }
      case 'status':
        float(e.target, e.text, 'status');
        break;
      case 'death': {
        const u = b.units.find((x) => x.uid === e.target);
        if (e.target.startsWith('e')) {
          loot(e.target);
          sfx('coin');
        } else if (u) say(u, 'ko');
        break;
      }
      case 'phase':
        showBanner(`Le boss s'enrage ! Phase ${e.phase}/${BOSS_PHASES}`, 'enemy');
        shake(5);
        vibrate([30, 40, 30]);
        break;
      case 'break':
        float(e.target, 'RUPTURE !', 'break');
        shake(6);
        sfx('break');
        vibrate(60);
        break;
      case 'charge':
        showBanner(`${e.name} en préparation !`, 'enemy');
        vibrate([20, 40, 20]);
        tip('tip-charge', CHARGE_TIP);
        break;
      case 'release':
        showBanner(e.name, 'enemy');
        shake(9);
        sfx('crit');
        vibrate([40, 30, 80]);
        break;
      case 'interrupt':
        float(e.target, 'INTERROMPU !', 'break');
        showBanner('Attaque interrompue !', 'ally');
        break;
      case 'wave': {
        buildEnemies(b);
        const boss = b.boss;
        const quote = boss ? BOSS_QUOTES[boss.name] : null;
        showBanner(boss ? (quote ? `${boss.name} : « ${quote} »` : 'Le boss apparaît !') : `Vague ${e.wave + 1}/${b.waveCount}`, boss ? 'enemy' : 'info');
        if (boss) vibrate(40);
        break;
      }
    }
  }

  /** Traite les événements en attente ; s'arrête sur une cinématique d'ultime */
  function drain(b: Battle): boolean {
    while (queue.length) {
      const e = queue.shift()!;
      if (e.t === 'ult' && e.src === pendingCut && !reducedMotion()) {
        pendingCut = null;
        const u = b.units.find((x) => x.uid === e.src);
        if (u) {
          playCutIn(u, e.name);
          holdUntil = performance.now() + CUTIN_MS;
          pauseBattle(CUTIN_MS);
          clearTimeout(flushTimer);
          flushTimer = window.setTimeout(() => {
            if (current === b) update(b, []);
          }, CUTIN_MS + 20);
          return true;
        }
      }
      handle(b, e);
    }
    return false;
  }

  function renderUnits(b: Battle) {
    const enemies = b.alive('enemy');
    const target = enemies.length ? enemies.reduce((a, x) => (x.hp / x.maxHp < a.hp / a.maxHp ? x : a)) : null;
    for (const u of b.units) {
      const n = nodes.get(u.uid);
      if (!n) continue;
      (n.querySelector('.hp i') as HTMLElement).style.width = `${(u.hp / u.maxHp) * 100}%`;
      n.classList.toggle('dead', u.hp <= 0);
      n.classList.toggle('targeted', u === target);
      n.classList.toggle('stunned', u.stunUntil > b.time);
      const chips = statusChips(u, b.time);
      const key = chips.map((c) => c[0]).join(',');
      const row = n.querySelector('.st-row') as HTMLElement;
      if (row.dataset.key !== key) {
        row.dataset.key = key;
        row.replaceChildren(
          ...chips.map(([ic, label, color]) => h('span', { class: 'st', style: `--c:${color}`, title: label }, svg(STATUS_ICONS[ic], 'icon'), label)),
        );
      }
    }

    // Héros du dock : vie, énergie, ultime prêt
    for (const u of b.units) {
      const d = dockNodes.get(u.uid);
      if (!d) continue;
      (d.querySelector('.hp i') as HTMLElement).style.width = `${(u.hp / u.maxHp) * 100}%`;
      (d.querySelector('.en i') as HTMLElement).style.width = `${u.energy}%`;
      const ready = !store.s.auto && u.hp > 0 && u.energy >= 100 && !b.result;
      d.classList.toggle('ready', ready);
      d.classList.toggle('dead', u.hp <= 0);
      d.setAttribute('aria-label', ready ? `${u.name}, ultime prêt : toucher pour le lancer` : u.name);
    }

    (timer.firstChild as HTMLElement).style.width = `${100 - (b.time / TIME_LIMIT) * 100}%`;

    // Compteur de combo
    combo.hidden = b.combo < 3;
    if (b.combo !== lastCombo) {
      comboNum.textContent = String(b.combo);
      if (b.combo > lastCombo && b.combo >= 3 && !reducedMotion()) {
        combo.animate([{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
      }
      lastCombo = b.combo;
    }

    // Boss : phases et jauge de rupture
    const boss = b.boss;
    bossPanel.hidden = !boss;
    combo.classList.toggle('low', !!boss);
    if (boss) {
      bossName.textContent = boss.name;
      const charging = boss.chargeUntil > 0;
      const left = Math.max(0, boss.chargeUntil - b.time);
      bossPhase.textContent = charging
        ? `${boss.charge} · ${(left / 1000).toFixed(1).replace('.', ',')} s`
        : boss.enrageUntil > b.time
          ? `Enragé · Phase ${boss.phase}/${BOSS_PHASES}`
          : `Phase ${boss.phase}/${BOSS_PHASES}`;
      bossPhase.classList.toggle('rage', charging || boss.enrageUntil > b.time);
      const ratio = boss.hp / boss.maxHp;
      // La barre se vide de droite à gauche : le segment de droite part en premier (phase 1)
      bossSegs.forEach((seg, i) => {
        const fill = Math.max(0, Math.min(1, (ratio - i / BOSS_PHASES) * BOSS_PHASES));
        (seg.firstChild as HTMLElement).style.width = `${fill * 100}%`;
      });
      const broken = boss.stunUntil > b.time;
      (breakBar.firstChild as HTMLElement).style.width = `${boss.breakVal}%`;
      breakBar.classList.toggle('broken', broken);
      // Attaque chargée : compte à rebours, rupture accélérée mise en évidence
      chargeBar.hidden = !charging;
      breakBar.classList.toggle('charging', charging);
      nodes.get(boss.uid)?.classList.toggle('charging', charging);
      breakLabel.textContent = broken ? 'Étourdi ×2' : charging ? 'Rupture ×1,5' : 'Rupture';
      if (charging) (chargeBar.firstChild as HTMLElement).style.width = `${(left / CHARGE_MS) * 100}%`;
    }

    // Ordre des prochaines actions
    const next = b.result ? [] : b.upcoming(6);
    const turnKey = next.join(',');
    if (turnKey !== lastTurnKey) {
      lastTurnKey = turnKey;
      turnStrip.replaceChildren(
        ...next.map((uid, i) => {
          const u = b.units.find((x) => x.uid === uid)!;
          return h('span', { class: `turn-chip${i === 0 ? ' now' : ''}${u.side === 'enemy' ? ' foe' : ''}`, style: `--c:${chipColor(u)}`, title: u.name }, u.name[0]);
        }),
      );
    }

    if (b.wave !== lastWave) {
      lastWave = b.wave;
      renderStatic();
    }

    if (b.result && lastOutcome && !banner.textContent) {
      const o = lastOutcome;
      banner.className = `arena-banner show ${o.result}`;
      if (o.result === 'win' && o.dungeon) banner.textContent = `${o.arenaDelta !== null ? 'Victoire !' : 'Donjon terminé !'} ${dungeonGains(o)}`;
      else if (o.result === 'win') {
        banner.replaceChildren(
          `Victoire ! +${fmt(o.gold)} or · +${o.crystals} cristaux${o.mvp ? ` · MVP ${o.mvp}` : ''}`,
          h('span', { class: 'banner-stars' }, starsText(o.stars), o.newStars ? ` +${o.newStars} étoile${o.newStars > 1 ? 's' : ''}` : ''),
        );
      } else
        banner.textContent = o.arenaDelta !== null
          ? `Défaite… ${dungeonGains(o)}`
          : o.dungeon
          ? 'Défaite… Le donjon reste disponible, choisis une difficulté plus basse'
          : o.replay
            ? 'Défaite… Retour à l’étape en cours'
            : 'Défaite… Monte tes héros de niveau, nouvel essai';
      sfx(o.result === 'win' ? 'win' : 'lose');
      if (o.result === 'win') {
        const mvpUnit = b.units.find((u) => u.heroId === o.mvpId);
        if (mvpUnit) say(mvpUnit, 'win', true);
        for (const up of o.bondUps) toast(`Lien avec ${CHAR_BY_ID[up.id].name.split(' ')[0]} : niveau ${up.level} ! Nouvelle scène dans sa fiche.`);
        if (o.boss || o.dungeon) showRecap(o);
      }
    }
  }

  function dungeonGains(o: Outcome) {
    if (o.arenaDelta !== null) return `${o.arenaDelta >= 0 ? '+' : ''}${o.arenaDelta} points d’arène`;
    return o.shards ? `+${fmt(o.shards)} éclats d’âme` : `+${fmt(o.gold)} or`;
  }

  /** Récapitulatif après la victoire contre un boss, avec confettis */
  function showRecap(o: Outcome) {
    banner.className = 'arena-banner';
    const def = o.mvpId ? CHAR_BY_ID[o.mvpId] : null;
    const confetti = h('div', { class: 'confetti', 'aria-hidden': 'true' });
    if (!reducedMotion()) {
      const colors = ['#ff5fa2', '#ffcf5a', '#74c8ff', '#b98bff', '#66e6a8'];
      for (let i = 0; i < 36; i++) {
        const c = h('i');
        c.style.setProperty('--x', `${Math.random() * 100}%`);
        c.style.setProperty('--c', colors[i % colors.length]);
        c.style.setProperty('--d', `${(1.6 + Math.random() * 1.4).toFixed(2)}s`);
        c.style.setProperty('--delay', `${(Math.random() * 0.5).toFixed(2)}s`);
        c.style.setProperty('--r', `${Math.round(Math.random() * 720 - 360)}deg`);
        confetti.append(c);
      }
    }
    const stat = (label: string, v: string) => h('div', { class: 'stat' }, h('span', { class: 'muted' }, label), h('strong', {}, v));
    const recap = h(
      'div',
      { class: 'recap', role: 'status' },
      confetti,
      h('strong', { class: 'recap-title' }, o.arenaDelta !== null ? 'Rival vaincu !' : o.dungeon ? 'Donjon terminé !' : 'Boss vaincu !'),
      o.dungeon
        ? h('span', { class: 'recap-gain' }, o.arenaDelta !== null ? null : o.shards ? shardIcon() : goldIcon(), dungeonGains(o))
        : h('span', { class: 'recap-stars', 'aria-label': `${countStars(o.stars)} étoiles sur 3` }, starsText(o.stars)),
      def ? portrait(def, 'md') : null,
      def ? h('span', { class: 'recap-mvp' }, `MVP · ${def.name}`) : null,
      h(
        'div',
        { class: 'stats' },
        stat('Dégâts', fmt(o.totalDamage)),
        stat('MVP', fmt(o.mvpDamage)),
        stat('Combo max', String(o.maxCombo)),
        o.dungeon ? stat(o.arenaDelta !== null ? 'Rival' : 'Difficulté', o.dungeon.split(' · ')[1] ?? '') : stat('Cristaux', `+${o.crystals}`),
      ),
    );
    arena.append(recap);
    vibrate([30, 50, 30, 50, 80]);
  }

  /** Bulle de réplique au-dessus d'un héros (une à la fois, pour ne pas surcharger) */
  let lastSay = 0;
  function say(u: Unit, kind: LineKind, force = false) {
    const now = performance.now();
    if (!u.heroId || (!force && now - lastSay < 1500)) return;
    lastSay = now;
    const n = nodes.get(u.uid);
    if (!n) return;
    n.querySelector('.say')?.remove();
    const bubbleEl = h('span', { class: 'say' }, heroLine(CHAR_BY_ID[u.heroId], kind, store.s.playerName));
    n.append(bubbleEl);
    window.setTimeout(() => bubbleEl.remove(), 1900);
  }

  function update(b: Battle | null, events: BattleEvent[]) {
    if (b !== current) build(b);
    if (!b) return;
    queue.push(...events);
    if (performance.now() < holdUntil) return;
    if (drain(b)) return;
    renderUnits(b);
  }

  function renderStatic() {
    const s = store.s;
    const stage = battleStage();
    const info = stageInfo(stage);
    const scene = (info.chapter - 1) % SCENES.length;
    arena.dataset.scene = String(scene);
    const b = current;
    const wave = b && b.waveCount > 1 ? ` · Vague ${b.wave + 1}/${b.waveCount}` : '';
    // Donjon ou arène en cours (ou qui vient de se terminer, le temps du récapitulatif)
    const dungeon = modeLabel() ?? (b?.result && lastOutcome?.dungeon ? lastOutcome.dungeon : null);
    const [dName, dTier] = dungeon ? dungeon.split(' · ') : [];
    subtitle.textContent = (dungeon ? dTier : SCENES[scene]) + wave;
    title.textContent = dungeon ? dName : `Chapitre ${info.chapter} · Étape ${info.index}/10`;
    bossBadge.hidden = !!dungeon || !info.boss;
    replayBadge.hidden = !dungeon && s.replay === null;
    replayBadge.textContent = dungeon ? (dName === 'Arène' ? 'ARÈNE' : 'DONJON') : 'REJEU';
    const mask = s.stageStars[stage] ?? 0;
    stageStarsEl.textContent = !dungeon && stage < s.stage ? starsText(mask) : '';
    stageStarsEl.setAttribute('aria-label', `${countStars(mask)} étoiles sur 3`);
    starTotal.textContent = String(totalStars(s));
    autoBtn.setAttribute('aria-pressed', String(s.auto));
    speedBtns.forEach((btn, i) => btn.setAttribute('aria-pressed', String(s.speed === i + 1)));
    modeHint.textContent = s.auto
      ? 'AUTO : les ultimes partent dès que la jauge bleue est pleine.'
      : 'Manuel : touche un héros PRÊT pour lancer son ultime au bon moment.';
    renderChest();
  }

  /** Liste des étapes par chapitre, avec leurs étoiles ; une étape franchie peut être rejouée */
  function openStages() {
    const s = store.s;
    const current = stageInfo(s.stage).chapter;
    const rules = h('ul', { class: 'star-rules' }, ...starRules(false).map((r) => h('li', {}, h('span', { class: 'star-icon' }, '★'), r)));
    const chapters = Array.from({ length: current }, (_, i) => current - i).map((ch) => {
      const first = (ch - 1) * 10 + 1;
      const stages = Array.from({ length: 10 }, (_, i) => first + i);
      const got = stages.reduce((t, st) => t + countStars(s.stageStars[st] ?? 0), 0);
      return h(
        'section',
        { class: 'chapter-stars' },
        h('div', { class: 'chapter-head' }, h('strong', {}, `Chapitre ${ch}`), h('span', { class: 'muted' }, `★ ${got}/30`)),
        h(
          'div',
          { class: 'stage-grid' },
          ...stages.map((st) => {
            const { index, boss } = stageInfo(st);
            const cleared = st < s.stage;
            const playing = st === battleStage();
            return h(
              'button',
              {
                class: `stage-cell${boss ? ' boss' : ''}${playing ? ' playing' : ''}`,
                type: 'button',
                disabled: !cleared && st !== s.stage,
                'aria-label': `Étape ${index}${boss ? ' (boss)' : ''}${cleared ? `, ${countStars(s.stageStars[st] ?? 0)} étoiles` : st === s.stage ? ', en cours' : ', verrouillée'}`,
                onclick: () => {
                  // Étape en cours sans rejeu : rien à changer, on garde le combat actuel
                  if (cleared || s.replay !== null) replayStage(cleared ? st : null);
                  dialog.close();
                  if (cleared) toast(`Rejeu de l’étape ${index} : vise les étoiles manquantes`);
                },
              },
              h('strong', {}, boss ? 'BOSS' : String(index)),
              h('span', { class: 'cell-stars' }, cleared ? starsText(s.stageStars[st] ?? 0) : st === s.stage ? 'en cours' : '·'),
            );
          }),
        ),
      );
    });
    const { dialog } = openDialog('Étapes et étoiles', [
      h('p', { class: 'muted' }, `Chaque étape a trois étoiles. Une nouvelle étoile rapporte ${starCrystals(false)} cristaux (${starCrystals(true)} sur un boss). Touche une étape franchie pour la rejouer.`),
      rules,
      h('p', { class: 'muted small' }, `Boss : victoire en moins de ${starTimeMs(true) / 1000} s.`),
      ...chapters,
    ]);
  }

  function renderChest() {
    const s = store.s;
    const p = idlePending(s);
    const r = idleRates(s);
    chestInfo.replaceChildren(
      h('span', { class: 'cur-line' }, goldIcon(), fmt(p.gold), crystalIcon(), fmt(p.crystals)),
      h('span', { class: 'muted' }, `${fmtDuration(p.elapsed)} / 12 h · ${fmt(r.goldPerMin)} or/min · ${r.crystalsPerHour} cristaux/h`),
    );
    (chestBar.firstChild as HTMLElement).style.width = `${(p.elapsed / IDLE_CAP_MS) * 100}%`;
    chestBar.classList.toggle('full', p.full);
    chestBtn.disabled = !p.gold && !p.crystals;
  }

  update(getBattle(), []);
  renderStatic();
  const unsubStore = store.subscribe(renderStatic);
  const unsubBattle = onBattle(update);
  let tick = 0;
  const t = setInterval(() => {
    renderChest();
    if (++tick % 60 === 0) refreshAmbient(ambient);
  }, 1000);

  return {
    el,
    destroy() {
      unsubStore();
      unsubBattle();
      clearInterval(t);
      clearTimeout(flushTimer);
    },
  };
}
