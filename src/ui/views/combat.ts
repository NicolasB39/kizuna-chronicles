import { CHAR_BY_ID } from '../../data/characters';
import { TIME_LIMIT, type Battle, type BattleEvent, type Unit } from '../../game/battle';
import { claimIdle, IDLE_CAP_MS, idlePending, idleRates } from '../../game/idle';
import { track } from '../../game/quests';
import { getBattle, lastOutcome, onBattle } from '../../game/runner';
import { stageInfo } from '../../game/stages';
import { store } from '../../game/store';
import { toast } from '../dialog';
import { fmt, fmtDuration, h } from '../dom';
import { crystalIcon, goldIcon, icon } from '../icons';
import { portrait } from '../portrait';
import type { Ctx, View } from '../view';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

/** Un décor par chapitre, en boucle (couleurs et reliefs définis dans style.css) */
const SCENES = ['Forêt de bambous', 'Temple au crépuscule', 'Cols enneigés', 'Cratère ardent', 'Cité nocturne'];

function enemyHue(name: string) {
  let x = 0;
  for (const ch of name) x = (x * 31 + ch.charCodeAt(0)) % 360;
  return x;
}

function unitEl(u: Unit) {
  const face =
    u.side === 'ally' && u.heroId
      ? portrait(CHAR_BY_ID[u.heroId], 'sm')
      : h('div', { class: `enemy-face${u.boss ? ' boss' : ''}`, style: `--hue:${enemyHue(u.name)}` }, u.name[0]);
  return h(
    'div',
    { class: `unit ${u.side}${u.boss ? ' boss' : ''}`, 'data-uid': u.uid },
    face,
    h('div', { class: 'bar hp' }, h('i')),
    u.side === 'ally' ? h('div', { class: 'bar en' }, h('i')) : null,
    h('span', { class: 'unit-name' }, u.boss ? u.name : u.name.split(' ')[0]),
  );
}

export function combatView(ctx: Ctx): View {
  const title = h('h1', { tabindex: -1 });
  const sceneName = h('p', { class: 'scene-name' });
  const bossBadge = h('span', { class: 'boss-badge', hidden: true }, 'BOSS');
  const speedBtn = h('button', {
    class: 'btn small speed-btn',
    type: 'button',
    'aria-label': 'Vitesse du combat',
    onclick: () => {
      store.s.speed = store.s.speed === 1 ? 2 : 1;
      store.commit();
    },
  });
  const enemiesRow = h('div', { class: 'row enemies' });
  const alliesRow = h('div', { class: 'row allies' });
  const banner = h('div', { class: 'arena-banner', 'aria-live': 'polite' });
  const timer = h('div', { class: 'battle-timer' }, h('i'));
  const ultBanner = h('div', { class: 'ult-banner', 'aria-hidden': 'true' });
  const arena = h('div', { class: 'arena' }, enemiesRow, banner, alliesRow, timer, ultBanner);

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

  const el = h(
    'section',
    { class: 'view combat' },
    h('header', { class: 'view-head' }, h('div', {}, h('div', { class: 'stage-title' }, title, bossBadge), sceneName), speedBtn),
    arena,
    empty,
    chest,
  );

  // `undefined` = rien encore affiché : force le premier build, même sans combat (équipe vide)
  let current: Battle | null | undefined = undefined;
  const nodes = new Map<string, HTMLElement>();

  function build(b: Battle | null) {
    current = b;
    nodes.clear();
    enemiesRow.replaceChildren();
    alliesRow.replaceChildren();
    banner.textContent = '';
    banner.className = 'arena-banner';
    arena.hidden = !b;
    empty.hidden = !!b;
    if (!b) return;
    for (const u of b.units) {
      const n = unitEl(u);
      nodes.set(u.uid, n);
      (u.side === 'ally' ? alliesRow : enemiesRow).append(n);
    }
  }

  function float(uid: string, text: string, cls: string) {
    const n = nodes.get(uid);
    if (!n) return;
    const f = h('span', { class: `float ${cls}` }, text);
    f.style.setProperty('--dx', `${Math.round(Math.random() * 30 - 15)}px`);
    f.addEventListener('animationend', () => f.remove());
    n.append(f);
  }

  function update(b: Battle | null, events: BattleEvent[]) {
    if (b !== current) build(b);
    if (!b) return;
    for (const u of b.units) {
      const n = nodes.get(u.uid)!;
      (n.querySelector('.hp i') as HTMLElement).style.width = `${(u.hp / u.maxHp) * 100}%`;
      const en = n.querySelector('.en i') as HTMLElement | null;
      if (en) en.style.width = `${u.energy}%`;
      n.classList.toggle('dead', u.hp <= 0);
      n.classList.toggle('ready', u.energy >= 100 && !!u.skill && u.side === 'ally');
      n.classList.toggle('taunt', u.tauntUntil > b.time);
      n.classList.toggle('buffed', u.buffUntil > b.time);
    }
    (timer.firstChild as HTMLElement).style.width = `${100 - (b.time / TIME_LIMIT) * 100}%`;
    let shake = false;
    for (const e of events) {
      if (e.t === 'hit') {
        float(e.target, fmt(e.amount), e.crit ? 'dmg crit' : 'dmg');
        nodes.get(e.target)?.querySelector('.portrait, .enemy-face')?.animate([{ filter: 'brightness(2.4)' }, { filter: 'none' }], { duration: 180, easing: 'ease-out' });
        if (e.crit) shake = true;
      } else if (e.t === 'heal' && e.amount > 0) float(e.target, `+${fmt(e.amount)}`, 'heal');
      else if (e.t === 'ult') {
        const u = b.units.find((x) => x.uid === e.src);
        showUlt(u?.side === 'ally' ? `${u.name.split(' ')[0]} · ${e.name}` : e.name, u?.side ?? 'ally');
      } else if (e.t === 'status') float(e.target, e.text, 'status');
      else if (e.t === 'act' && !reduceMotion.matches) {
        const n = nodes.get(e.src);
        const dy = e.src.startsWith('a') ? -8 : 8;
        n?.animate([{ transform: 'none' }, { transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
      }
    }
    if (shake && !reduceMotion.matches) {
      arena.animate(
        [{ transform: 'none' }, { transform: 'translate(-3px, 1px)' }, { transform: 'translate(3px, -1px)' }, { transform: 'translate(-2px, 0)' }, { transform: 'none' }],
        { duration: 220, easing: 'ease-out' },
      );
    }
    if (b.result && lastOutcome && !banner.textContent) {
      banner.className = `arena-banner show ${lastOutcome.result}`;
      banner.textContent =
        lastOutcome.result === 'win'
          ? `Victoire ! +${fmt(lastOutcome.gold)} or · +${lastOutcome.crystals} cristaux`
          : 'Défaite… Monte tes héros de niveau, nouvel essai';
    }
  }

  /** Bandeau qui traverse l'arène quand un ultime part */
  function showUlt(text: string, side: 'ally' | 'enemy') {
    ultBanner.textContent = text;
    ultBanner.dataset.side = side;
    ultBanner.getAnimations().forEach((a) => a.cancel());
    const move = reduceMotion.matches ? ['0', '0', '0'] : ['-24px', '0', '12px'];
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

  function renderStatic() {
    const s = store.s;
    const info = stageInfo(s.stage);
    const scene = (info.chapter - 1) % SCENES.length;
    arena.dataset.scene = String(scene);
    sceneName.textContent = SCENES[scene];
    title.textContent = `Chapitre ${info.chapter} · Étape ${info.index}/10`;
    bossBadge.hidden = !info.boss;
    speedBtn.textContent = `▶ ×${s.speed}`;
    speedBtn.setAttribute('aria-pressed', String(s.speed === 2));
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

  renderStatic();
  update(getBattle(), []);
  const unsubStore = store.subscribe(renderStatic);
  const unsubBattle = onBattle(update);
  const t = setInterval(renderChest, 1000);

  return {
    el,
    destroy() {
      unsubStore();
      unsubBattle();
      clearInterval(t);
    },
  };
}
