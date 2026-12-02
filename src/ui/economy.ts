import { sfx } from '../audio/sound';
import { DAILY_RUNS, DUNGEONS, dungeonReward, dungeonStage, isBonusDay, runsLeft, TIERS } from '../game/dungeons';
import { startArena, startDungeon } from '../game/runner';
import { ARENA_FIGHTS, ARENA_LOSS, ensureArenaWeek, fightsLeft, rankOf, RANKS, RIVAL_LEVELS, rivals, teamPower } from '../game/arena';
import { CHAR_BY_ID } from '../data/characters';
import { portrait } from './portrait';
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

/** Arène : rang de la semaine, trois rivaux à défier */
export function openArena(go: (tab: Tab) => void) {
  const reward = ensureArenaWeek(store.s);
  if (reward) {
    store.commit();
    toast(`Récompense de la semaine (${reward.name}) : +${reward.crystals} cristaux, +${reward.shards} éclats`);
  }
  const { dialog, content } = openDialog('Arène', [], 'arena-dlg');

  function render() {
    const s = store.s;
    const rank = rankOf(s.arena.points);
    const next = RANKS.find((r) => r.min > s.arena.points);
    const left = fightsLeft(s);
    content.replaceChildren(
      h(
        'div',
        { class: 'arena-rank', style: `--rc:${rank.color}` },
        h('strong', {}, rank.name),
        h('span', {}, `${s.arena.points} points`),
        h('div', { class: 'bar' }, h('i', { style: `width:${next ? ((s.arena.points - rank.min) / (next.min - rank.min)) * 100 : 100}%` })),
        h('small', { class: 'muted' }, next ? `${next.name} à ${next.min} points` : 'Rang maximum'),
      ),
      h(
        'p',
        { class: 'muted' },
        `${left}/${ARENA_FIGHTS} combats aujourd’hui. Chaque lundi : ${rank.crystals} cristaux et ${rank.shards} éclats au rang ${rank.name}. Une défaite coûte ${ARENA_LOSS} points.`,
      ),
      ...rivals(s).map((r) =>
        h(
          'section',
          { class: `rival rival-${r.difficulty}` },
          h('div', { class: 'rival-head' }, h('strong', {}, r.name), h('span', { class: 'muted' }, `${RIVAL_LEVELS[r.difficulty].name} · Nv ${r.level} · ${fmt(r.power)}`)),
          h('div', { class: 'rival-team' }, ...r.ids.map((id) => portrait(CHAR_BY_ID[id], 'sm'))),
          h(
            'button',
            {
              class: 'btn small primary',
              type: 'button',
              disabled: left <= 0,
              onclick: () => {
                if (!startArena(r)) return;
                dialog.close();
                go('combat');
              },
            },
            `Défier · +${RIVAL_LEVELS[r.difficulty].points} pts`,
          ),
        ),
      ),
      h('p', { class: 'muted small' }, `Ta puissance d’équipe : ${fmt(teamPower(s))}. Les rivaux changent après chaque combat.`),
    );
  }

  render();
  const unsub = store.subscribe(render);
  dialog.addEventListener('close', () => unsub());
}
