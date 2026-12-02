import { CHAR_BY_ID } from '../../data/characters';
import { sfx } from '../../audio/sound';
import { ACHIEVEMENTS, achievementState, claimAchievement, claimableAchievements } from '../../game/achievements';
import {
  busyHeroes,
  claimExpedition,
  doneCount,
  ensureExpeditions,
  EXPEDITION_SIZE,
  expeditionDone,
  startExpedition,
} from '../../game/expeditions';
import { activeQuests, ALL_DONE_REWARD, allDone, canClaim, claim, claimableCount, claimAllDone, progress } from '../../game/quests';
import { ownedPower } from '../../game/stats';
import { store } from '../../game/store';
import type { Expedition } from '../../game/types';
import { openDialog, toast } from '../dialog';
import { fmt, fmtDuration, h } from '../dom';
import { crystalIcon, goldIcon } from '../icons';
import { portrait } from '../portrait';
import type { View } from '../view';
import { heroCard } from './heroes';

type SubTab = 'daily' | 'exp' | 'ach';
let lastSub: SubTab = 'daily';

function rewardEl(r: { gold?: number; crystals?: number }) {
  return h(
    'span',
    { class: 'cur-line' },
    ...(r.gold ? [goldIcon(), fmt(r.gold)] : []),
    ...(r.crystals ? [crystalIcon(), fmt(r.crystals)] : []),
  );
}

function untilMidnight() {
  const n = new Date();
  const m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
  return m.getTime() - n.getTime();
}

/** Choix des héros à envoyer en expédition */
function openExpeditionPicker(e: Expedition) {
  const busy = busyHeroes(store.s);
  const owned = Object.values(store.s.heroes).filter((o) => !busy.has(o.id)).sort((a, b) => ownedPower(b) - ownedPower(a));
  const picked = new Set<string>();
  const sendBtn = h('button', { class: 'btn primary', type: 'button', disabled: true }, `Envoyer (0/${EXPEDITION_SIZE})`);
  const grid = h('div', { class: 'hero-grid' });
  const draw = () => {
    grid.replaceChildren(
      ...owned.map((o) => {
        const card = heroCard(o.id, () => {
          if (picked.has(o.id)) picked.delete(o.id);
          else if (picked.size < EXPEDITION_SIZE) picked.add(o.id);
          draw();
        });
        if (picked.has(o.id)) card.classList.add('in-team');
        card.setAttribute('aria-pressed', String(picked.has(o.id)));
        return card;
      }),
    );
    sendBtn.textContent = `Envoyer (${picked.size}/${EXPEDITION_SIZE})`;
    sendBtn.disabled = picked.size !== EXPEDITION_SIZE;
  };
  const { dialog } = openDialog(e.name, [
    h('p', { class: 'muted' }, `Choisis ${EXPEDITION_SIZE} héros. Ils continuent de combattre avec l’équipe pendant la mission. Durée : ${fmtDuration(e.dur)}.`),
    grid,
    h('div', { class: 'dlg-actions' }, sendBtn),
  ]);
  sendBtn.addEventListener('click', () => {
    startExpedition(store.s, e.id, [...picked]);
    store.commit();
    sfx('tap');
    dialog.close();
  });
  draw();
}

export function questsView(): View {
  let sub: SubTab = lastSub;
  const subBtns = {
    daily: h('button', { type: 'button', onclick: () => setSub('daily') }, 'Quotidiennes'),
    exp: h('button', { type: 'button', onclick: () => setSub('exp') }, 'Expéditions'),
    ach: h('button', { type: 'button', onclick: () => setSub('ach') }, 'Succès'),
  };
  const subtitle = h('span', { class: 'muted' });
  const title = h('h1', { tabindex: -1 });
  const list = h('ul', { class: 'quests' });
  const el = h(
    'section',
    { class: 'view quests-view' },
    h('header', { class: 'view-head' }, title, subtitle),
    h('div', { class: 'seg wide', role: 'group', 'aria-label': 'Catégorie' }, subBtns.daily, subBtns.exp, subBtns.ach),
    list,
  );

  function setSub(t: SubTab) {
    sub = lastSub = t;
    render();
  }

  function badge(btn: HTMLElement, label: string, n: number) {
    btn.replaceChildren(label, ...(n ? [h('span', { class: 'mini-badge' }, String(n))] : []));
  }

  function renderDaily() {
    const s = store.s;
    title.textContent = 'Quêtes du jour';
    subtitle.textContent = `Nouvelles dans ${fmtDuration(untilMidnight())}`;
    const items = activeQuests(s).map((q) => {
      const p = progress(s, q);
      const done = s.daily.claimed.includes(q.key);
      return h(
        'li',
        { class: `quest card${done ? ' done' : ''}` },
        h('div', { class: 'q-main' }, h('strong', {}, q.label), rewardEl(q.reward)),
        h('div', { class: 'bar q-bar' }, h('i', { style: `width:${(p / q.target) * 100}%` })),
        h('span', { class: 'q-count muted' }, `${p} / ${q.target}`),
        h(
          'button',
          {
            class: 'btn primary small',
            type: 'button',
            disabled: !canClaim(s, q),
            onclick: () => {
              claim(s, q);
              sfx('coin');
              store.commit();
            },
          },
          done ? 'Fait' : 'Récupérer',
        ),
      );
    });
    const bonusDone = s.daily.claimed.includes('all');
    items.push(
      h(
        'li',
        { class: `quest card bonus${bonusDone ? ' done' : ''}` },
        h('div', { class: 'q-main' }, h('strong', {}, 'Bonus : toutes les quêtes'), rewardEl(ALL_DONE_REWARD)),
        h(
          'button',
          {
            class: 'btn gold small',
            type: 'button',
            disabled: !allDone(s) || bonusDone,
            onclick: () => {
              claimAllDone(s);
              sfx('coin');
              store.commit();
            },
          },
          bonusDone ? 'Fait' : 'Récupérer',
        ),
      ),
    );
    list.replaceChildren(...items);
  }

  function renderExpeditions() {
    const s = store.s;
    ensureExpeditions(s);
    title.textContent = 'Expéditions';
    subtitle.textContent = 'Nouvelles missions chaque jour';
    const now = Date.now();
    const items = s.expeditions.list
      .filter((e) => !e.claimed)
      .map((e) => {
        const running = e.heroes.length > 0;
        const done = expeditionDone(e, now);
        const left = Math.max(0, e.start + e.dur - now);
        const faces = running ? h('div', { class: 'exp-faces' }, ...e.heroes.map((id) => portrait(CHAR_BY_ID[id], 'sm'))) : null;
        const action = done
          ? h(
              'button',
              {
                class: 'btn gold small',
                type: 'button',
                onclick: () => {
                  const r = claimExpedition(s, e.id);
                  if (r) {
                    sfx('coin');
                    toast(r.pet ? `${r.name} : un familier vous a suivis ! ${r.pet.emoji} ${r.pet.name} (onglet Équipe)` : `${r.name} : +${fmt(r.gold)} or, +${r.crystals} cristaux, lien +1`);
                  }
                  store.commit();
                },
              },
              'Récupérer',
            )
          : running
            ? h('span', { class: 'muted exp-left' }, fmtDuration(left) === '0 min' ? '< 1 min' : fmtDuration(left))
            : h('button', { class: 'btn primary small', type: 'button', onclick: () => openExpeditionPicker(e) }, 'Envoyer');
        return h(
          'li',
          { class: `quest card exp${done ? ' bonus' : ''}` },
          h('div', { class: 'q-main' }, h('strong', {}, e.name), h('span', { class: 'muted' }, `${fmtDuration(e.dur)} · `, rewardEl({ gold: e.gold, crystals: e.crystals }))),
          running ? h('div', { class: 'bar q-bar' }, h('i', { style: `width:${Math.min(100, ((now - e.start) / e.dur) * 100)}%` })) : h('span', { class: 'q-count muted' }, `${EXPEDITION_SIZE} héros`),
          faces,
          action,
        );
      });
    list.replaceChildren(...(items.length ? items : [h('li', { class: 'muted center' }, 'Toutes les missions du jour sont terminées. Reviens demain !')]));
  }

  function renderAchievements() {
    const s = store.s;
    title.textContent = 'Succès';
    subtitle.textContent = `${s.achievements.length} / ${ACHIEVEMENTS.length}`;
    const rows = ACHIEVEMENTS.map((a) => ({ a, st: achievementState(s, a) })).sort((x, y) => Number(y.st.claimable) - Number(x.st.claimable) || Number(x.st.claimed) - Number(y.st.claimed));
    list.replaceChildren(
      ...rows.map(({ a, st }) =>
        h(
          'li',
          { class: `quest card${st.claimed ? ' done' : ''}${st.claimable ? ' bonus' : ''}` },
          h('div', { class: 'q-main' }, h('strong', {}, a.label), rewardEl({ crystals: a.crystals })),
          h('div', { class: 'bar q-bar' }, h('i', { style: `width:${(st.cur / st.goal) * 100}%` })),
          h('span', { class: 'q-count muted' }, `${fmt(st.cur)} / ${fmt(st.goal)}`),
          h(
            'button',
            {
              class: 'btn primary small',
              type: 'button',
              disabled: !st.claimable,
              onclick: () => {
                if (claimAchievement(s, a.id)) {
                  sfx('levelup');
                  toast(`Succès « ${a.label} » : +${a.crystals} cristaux`);
                }
                store.commit();
              },
            },
            st.claimed ? 'Obtenu' : 'Récupérer',
          ),
        ),
      ),
    );
  }

  function render() {
    const s = store.s;
    ensureExpeditions(s);
    badge(subBtns.daily, 'Quotidiennes', claimableCount(s));
    badge(subBtns.exp, 'Expéditions', doneCount(s));
    badge(subBtns.ach, 'Succès', claimableAchievements(s));
    (Object.keys(subBtns) as SubTab[]).forEach((k) => subBtns[k].setAttribute('aria-pressed', String(k === sub)));
    if (sub === 'daily') renderDaily();
    else if (sub === 'exp') renderExpeditions();
    else renderAchievements();
  }

  render();
  const unsub = store.subscribe(render);
  const t = setInterval(render, 30_000);
  return {
    el,
    destroy() {
      unsub();
      clearInterval(t);
    },
  };
}
