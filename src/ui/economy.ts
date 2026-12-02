import { sfx } from '../audio/sound';
import { DAILY_RUNS, DUNGEONS, dungeonReward, dungeonStage, isBonusDay, runsLeft, TIERS } from '../game/dungeons';
import { startDungeon } from '../game/runner';
import { buy, bought, canBuy, offers } from '../game/shop';
import { stageInfo } from '../game/stages';
import { store } from '../game/store';
import { openDialog, toast } from './dialog';
import { fmt, h } from './dom';
import { crystalIcon, goldIcon, shardIcon } from './icons';
import type { Tab } from './view';

/** Solde affiché en haut des fenêtres Donjons et Boutique */
function balance() {
  const s = store.s;
  return h(
    'p',
    { class: 'cur-line balance' },
    goldIcon(), fmt(s.gold),
    crystalIcon(), fmt(s.crystals),
    shardIcon(), fmt(s.shards),
  );
}

function stageLabel(stage: number) {
  const { chapter, index } = stageInfo(stage);
  return `${chapter}-${index}`;
}

/** Donjons : trois victoires par jour et par donjon, trois difficultés */
export function openDungeons(go: (tab: Tab) => void) {
  const { dialog, content } = openDialog('Donjons', [], 'dungeons');

  function render() {
    const s = store.s;
    content.replaceChildren(
      balance(),
      h('p', { class: 'muted' }, `${DAILY_RUNS} victoires par donjon et par jour ; les défaites ne comptent pas. La difficulté suit ta progression.`),
      ...DUNGEONS.map((d) => {
        const left = runsLeft(s, d.id);
        const bonus = isBonusDay(d.id);
        return h(
          'section',
          { class: `dungeon dungeon-${d.id}` },
          h(
            'div',
            { class: 'dungeon-head' },
            h('strong', {}, d.name),
            bonus ? h('span', { class: 'bonus-tag' }, 'Bonus du jour ×1,5') : null,
            h('span', { class: 'muted runs' }, `${left}/${DAILY_RUNS}`),
          ),
          h('span', { class: 'muted' }, d.reward),
          h(
            'div',
            { class: 'tier-row' },
            ...TIERS.map((t, tier) => {
              const r = dungeonReward(s, { id: d.id, tier });
              return h(
                'button',
                {
                  class: `tier tier-${tier}`,
                  type: 'button',
                  disabled: left <= 0,
                  onclick: () => {
                    if (!startDungeon({ id: d.id, tier })) return;
                    dialog.close();
                    go('combat');
                  },
                },
                h('strong', {}, t.name),
                h('span', { class: 'muted' }, `Étape ${stageLabel(dungeonStage(s, tier))}`),
                h('span', { class: 'cur-line' }, r.gold ? goldIcon() : shardIcon(), fmt(r.gold || r.shards)),
              );
            }),
          ),
        );
      }),
    );
  }

  render();
  const unsub = store.subscribe(render);
  dialog.addEventListener('close', () => unsub());
}

/** Boutique : offres du jour, stock limité, une promotion qui change chaque jour */
export function openShop() {
  const { dialog, content } = openDialog('Boutique', [], 'shop');

  function render() {
    const s = store.s;
    content.replaceChildren(
      balance(),
      h('p', { class: 'muted' }, 'Les offres et la promotion changent chaque jour. Les éclats d’âme servent à éveiller tes héros, puis à les faire monter en ascension.'),
      h(
        'div',
        { class: 'shop-grid' },
        ...offers(s).map((o) => {
          const left = o.stock - bought(s, o.id);
          return h(
            'button',
            {
              class: `offer${o.deal ? ' deal' : ''}`,
              type: 'button',
              disabled: !canBuy(s, o),
              onclick: () => {
                if (!buy(s, o)) return;
                store.commit();
                sfx('coin');
                toast(o.shards ? `+${o.shards} éclats d’âme` : `+${o.crystals} cristaux`);
              },
            },
            o.deal ? h('span', { class: 'deal-tag' }, '−30 %') : null,
            h('span', { class: 'offer-icon' }, o.shards ? shardIcon() : crystalIcon()),
            h('strong', {}, o.name),
            h('span', {}, o.shards ? `${o.shards} éclats` : `${o.crystals} cristaux`),
            h('span', { class: 'cur-line price' }, o.currency === 'gold' ? goldIcon() : crystalIcon(), fmt(o.price)),
            h('span', { class: 'muted stock' }, left > 0 ? `Reste ${left}` : 'Épuisé'),
          );
        }),
      ),
    );
  }

  render();
  const unsub = store.subscribe(render);
  dialog.addEventListener('close', () => unsub());
}
