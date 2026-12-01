import { ALL_DONE_REWARD, allDone, canClaim, claim, claimAllDone, progress, QUESTS } from '../../game/quests';
import { store } from '../../game/store';
import { fmt, fmtDuration, h } from '../dom';
import { crystalIcon, goldIcon } from '../icons';
import type { View } from '../view';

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

export function questsView(): View {
  const list = h('ul', { class: 'quests' });
  const reset = h('span', { class: 'muted' });
  const el = h('section', { class: 'view quests-view' }, h('header', { class: 'view-head' }, h('h1', { tabindex: -1 }, 'Quêtes du jour'), reset), list);

  function render() {
    const s = store.s;
    reset.textContent = `Nouvelles dans ${fmtDuration(untilMidnight())}`;
    const items = QUESTS.map((q) => {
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
              store.commit();
            },
          },
          bonusDone ? 'Fait' : 'Récupérer',
        ),
      ),
    );
    list.replaceChildren(...items);
  }

  render();
  const unsub = store.subscribe(render);
  const t = setInterval(render, 60_000);
  return {
    el,
    destroy() {
      unsub();
      clearInterval(t);
    },
  };
}
