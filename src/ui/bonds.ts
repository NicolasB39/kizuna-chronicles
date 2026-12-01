import { CHAR_BY_ID } from '../data/characters';
import { BOND_MAX, bondScene } from '../data/lines';
import { duosOf, heroBond } from '../game/bond';
import { store } from '../game/store';
import { h } from './dom';
import { playScene } from './scene';

/** Premier niveau de lien dont la scène n'a pas encore été vue */
export function unseenBondScene(id: string): number | null {
  const s = store.s;
  const lvl = heroBond(s, id).level;
  for (let l = 1; l <= lvl; l++) if (!s.seen.includes(`bond-${id}-${l}`)) return l;
  return null;
}

export function playBondScene(id: string, level: number) {
  const def = CHAR_BY_ID[id];
  playScene(`Lien avec ${def.name.split(' ')[0]} · ${level}`, def, bondScene(def, level, store.s.playerName), () => {
    const key = `bond-${id}-${level}`;
    if (!store.s.seen.includes(key)) {
      store.s.seen.push(key);
      store.commit();
    }
  });
}

/** Bloc « Lien » de la fiche héros : cœurs, progression, scènes débloquées et duos */
export function bondSection(id: string): HTMLElement {
  const s = store.s;
  const b = heroBond(s, id);
  const scenes = Array.from({ length: BOND_MAX }, (_, i) => {
    const lvl = i + 1;
    const unlocked = lvl <= b.level;
    const isNew = unlocked && !s.seen.includes(`bond-${id}-${lvl}`);
    return h(
      'button',
      {
        class: `chip scene-chip${isNew ? ' new' : ''}`,
        type: 'button',
        disabled: !unlocked,
        'aria-label': unlocked ? `Revoir la scène de lien ${lvl}` : `Scène ${lvl} verrouillée`,
        onclick: () => playBondScene(id, lvl),
      },
      unlocked ? `♥ Scène ${lvl}` : `Scène ${lvl}`,
    );
  });
  const duos = duosOf(id).map((d) => {
    const other = CHAR_BY_ID[d.a === id ? d.b : d.a];
    return h('p', { class: 'duo-line' }, h('strong', {}, `Duo « ${d.name} »`), ` avec ${other.name.split(' ')[0]} · ATQ +8 % ensemble. `, h('span', { class: 'muted' }, d.line));
  });
  return h(
    'div',
    { class: 'bond-box' },
    h(
      'div',
      { class: 'bond-line' },
      h('span', { class: 'hearts', 'aria-hidden': 'true' }, '♥'.repeat(b.level) + '♡'.repeat(BOND_MAX - b.level)),
      h('span', { class: 'bond-text' }, b.next === null ? 'Lien maximum · stats +10 %' : `Lien ${b.level} · ${b.points}/${b.next} · stats +${b.level * 2} %`),
    ),
    h('div', { class: 'bar bond-bar' }, h('i', { style: `width:${b.progress * 100}%` })),
    h('div', { class: 'scene-chips', role: 'group', 'aria-label': 'Scènes de lien' }, ...scenes),
    ...duos,
    h('p', { class: 'muted small-note' }, 'Le lien grandit à chaque victoire dans l’équipe (MVP : double) et à chaque expédition.'),
  );
}
