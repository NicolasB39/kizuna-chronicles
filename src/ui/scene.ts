import { CHAR_BY_ID } from '../data/characters';
import { heroLine, type StoryLine } from '../data/lines';
import { sfx, vibrate } from '../audio/sound';
import { store } from '../game/store';
import type { CharacterDef } from '../game/types';
import { makeAlive } from './ambient';
import { h } from './dom';
import { portrait } from './portrait';

let uid = 0;

/**
 * Petite scène façon visual novel : portrait du héros et texte, toucher pour avancer.
 * Se ferme à la fin (ou avec le geste retour) et appelle `onDone`.
 */
export function playScene(title: string, hero: CharacterDef, lines: StoryLine[], onDone?: () => void) {
  const id = `scene-${++uid}`;
  const speaker = h('strong', { class: 'scene-speaker' });
  const text = h('p', { class: 'scene-text', 'aria-live': 'polite' });
  const hint = h('span', { class: 'scene-hint' }, 'Toucher pour continuer');
  const art = portrait(hero, 'lg');
  art.classList.add('xl');
  const stopAlive = makeAlive(art);
  const stage = h('div', { class: 'scene-stage' }, art);
  const box = h('div', { class: 'scene-box' }, speaker, text, hint);
  const next = h('button', { class: 'scene-next', type: 'button', 'aria-label': 'Continuer' }, stage, box);
  const dialog = h(
    'dialog',
    { class: 'scene', 'aria-labelledby': id },
    h('h1', { id, class: 'scene-title' }, title),
    next,
    h('button', { class: 'btn ghost small scene-skip', type: 'button', onclick: () => dialog.close() }, 'Passer'),
  );
  let i = 0;
  const show = () => {
    const l = lines[i];
    const isHero = l.who === 'hero';
    stage.classList.toggle('dim', !isHero);
    speaker.textContent = isHero ? hero.name : '';
    speaker.hidden = !isHero;
    text.textContent = l.text.replaceAll('{player}', store.s.playerName);
    text.classList.toggle('narr', !isHero);
    text.getAnimations().forEach((a) => a.cancel());
    text.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
  };
  next.addEventListener('click', () => {
    sfx('tap');
    i++;
    if (i >= lines.length) dialog.close();
    else show();
  });
  dialog.addEventListener('close', () => {
    stopAlive();
    dialog.remove();
    onDone?.();
  });
  document.body.append(dialog);
  dialog.showModal();
  show();
}

/** Présentation plein écran d'un nouveau héros SSR ou UR */
export function presentHero(def: CharacterDef, onDone?: () => void) {
  const id = `intro-${++uid}`;
  const art = portrait(def, 'lg');
  art.classList.add('xl');
  const stopAlive = makeAlive(art);
  const dialog = h(
    'dialog',
    { class: `hero-intro rar-${def.rarity}`, 'aria-labelledby': id, closedby: 'any' },
    h(
      'button',
      { class: 'intro-body', type: 'button', 'aria-label': 'Continuer', onclick: () => dialog.close() },
      h('span', { class: 'intro-rays', 'aria-hidden': 'true' }),
      h('span', { class: 'intro-tag' }, `Nouveau héros · ${def.rarity}`),
      art,
      h('h1', { id, class: 'intro-name' }, def.name),
      h('p', { class: 'intro-title' }, def.title),
      h('p', { class: 'intro-line' }, `« ${heroLine(def, 'greet', store.s.playerName)} »`),
      h('span', { class: 'scene-hint' }, 'Toucher pour continuer'),
    ),
  );
  dialog.addEventListener('close', () => {
    stopAlive();
    dialog.remove();
    onDone?.();
  });
  document.body.append(dialog);
  dialog.showModal();
  sfx(def.rarity === 'UR' ? 'reveal-UR' : 'reveal-SSR');
  vibrate(def.rarity === 'UR' ? [40, 60, 120] : 60);
}

/** Enchaîne les présentations d'une liste de héros */
export function presentHeroes(ids: string[], onDone?: () => void) {
  const [first, ...rest] = ids;
  if (!first) return onDone?.();
  presentHero(CHAR_BY_ID[first], () => presentHeroes(rest, onDone));
}
