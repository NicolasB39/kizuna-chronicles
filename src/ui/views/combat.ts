import { CHAR_BY_ID } from '../../data/characters';
import { BOSS_QUOTES, heroLine, type LineKind } from '../../data/lines';
import { sfx, vibrate } from '../../audio/sound';
import { BOSS_PHASES, TIME_LIMIT, type Battle, type BattleEvent, type Unit } from '../../game/battle';
import { claimIdle, IDLE_CAP_MS, idlePending, idleRates } from '../../game/idle';
import { track } from '../../game/quests';
import { castUlt, getBattle, lastOutcome, onBattle, pauseBattle, type Outcome } from '../../game/runner';
import { ambientLayer, refreshAmbient } from '../ambient';
import { stageInfo } from '../../game/stages';
import { store } from '../../game/store';
import { toast } from '../dialog';
import { fmt, fmtDuration, h, svg } from '../dom';
import { crystalIcon, goldIcon, icon } from '../icons';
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
  const bossPanel = h(
    'div',
    { class: 'boss-panel', hidden: true },
    h('div', { class: 'boss-line' }, bossName, bossPhase),
    h('div', { class: 'boss-segs' }, ...bossSegs),
    h('div', { class: 'boss-line' }, breakLabel, breakBar),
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
    dock,
    modeHint,
  );

  const el = h(
    'section',
    { class: 'view combat' },
    h('header', { class: 'view-head' }, h('div', {}, h('div', { class: 'stage-title' }, title, bossBadge), subtitle)),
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
      u.side === 'ally' && u.heroId
        ? portrait(CHAR_BY_ID[u.heroId], 'sm')
        : h('div', { class: `enemy-face${u.boss ? ' boss' : ''}`, style: `--hue:${enemyHue(u.name)}` }, u.name[0]);
    const reticle = u.side === 'enemy' ? svg('<circle cx="12" cy="12" r="10.5" stroke-dasharray="4 3"/><path d="M12 0v3.5M12 20.5V24M0 12h3.5M20.5 12H24"/>', 'reticle') : null;
    const pos = u.boss ? 'left:calc(50% - 50px);top:96px' : `left:${slot[0]}%;top:${slot[1]}px`;
    return h(
      'div',
      { class: `unit ${u.side}${u.boss ? ' boss' : ''}`, 'data-uid': u.uid, style: pos },
      h('div', { class: 'unit-body' }, face, reticle),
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
      bossPhase.textContent = boss.enrageUntil > b.time ? `Enragé · Phase ${boss.phase}/${BOSS_PHASES}` : `Phase ${boss.phase}/${BOSS_PHASES}`;
      bossPhase.classList.toggle('rage', boss.enrageUntil > b.time);
      const ratio = boss.hp / boss.maxHp;
      // La barre se vide de droite à gauche : le segment de droite part en premier (phase 1)
      bossSegs.forEach((seg, i) => {
        const fill = Math.max(0, Math.min(1, (ratio - i / BOSS_PHASES) * BOSS_PHASES));
        (seg.firstChild as HTMLElement).style.width = `${fill * 100}%`;
      });
      const broken = boss.stunUntil > b.time;
      (breakBar.firstChild as HTMLElement).style.width = `${boss.breakVal}%`;
      breakBar.classList.toggle('broken', broken);
      breakLabel.textContent = broken ? 'Étourdi ×2' : 'Rupture';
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
      banner.textContent =
        o.result === 'win'
          ? `Victoire ! +${fmt(o.gold)} or · +${o.crystals} cristaux${o.mvp ? ` · MVP ${o.mvp}` : ''}`
          : 'Défaite… Monte tes héros de niveau, nouvel essai';
      sfx(o.result === 'win' ? 'win' : 'lose');
      if (o.result === 'win') {
        const mvpUnit = b.units.find((u) => u.heroId === o.mvpId);
        if (mvpUnit) say(mvpUnit, 'win', true);
        for (const up of o.bondUps) toast(`Lien avec ${CHAR_BY_ID[up.id].name.split(' ')[0]} : niveau ${up.level} ! Nouvelle scène dans sa fiche.`);
        if (o.boss) showRecap(o);
      }
    }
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
      h('strong', { class: 'recap-title' }, 'Boss vaincu !'),
      def ? portrait(def, 'md') : null,
      def ? h('span', { class: 'recap-mvp' }, `MVP · ${def.name}`) : null,
      h(
        'div',
        { class: 'stats' },
        stat('Dégâts', fmt(o.totalDamage)),
        stat('MVP', fmt(o.mvpDamage)),
        stat('Combo max', String(o.maxCombo)),
        stat('Cristaux', `+${o.crystals}`),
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
    const info = stageInfo(s.stage);
    const scene = (info.chapter - 1) % SCENES.length;
    arena.dataset.scene = String(scene);
    const b = current;
    const wave = b && b.waveCount > 1 ? ` · Vague ${b.wave + 1}/${b.waveCount}` : '';
    subtitle.textContent = SCENES[scene] + wave;
    title.textContent = `Chapitre ${info.chapter} · Étape ${info.index}/10`;
    bossBadge.hidden = !info.boss;
    autoBtn.setAttribute('aria-pressed', String(s.auto));
    speedBtns.forEach((btn, i) => btn.setAttribute('aria-pressed', String(s.speed === i + 1)));
    modeHint.textContent = s.auto
      ? 'AUTO : les ultimes partent dès que la jauge bleue est pleine.'
      : 'Manuel : touche un héros PRÊT pour lancer son ultime au bon moment.';
    renderChest();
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
