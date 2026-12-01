import { season, timeOfDay } from '../data/lines';
import { h } from './dom';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

const SEASON_LABEL = { spring: 'Printemps', summer: 'Été', autumn: 'Automne', winter: 'Hiver' } as const;
const TIME_LABEL = { dawn: 'Aube', day: 'Jour', dusk: 'Crépuscule', night: 'Nuit' } as const;

export function ambientLabel() {
  return `${TIME_LABEL[timeOfDay()]} · ${SEASON_LABEL[season()]}`;
}

/**
 * Calque d'ambiance : teinte selon l'heure réelle et particules de saison
 * (pétales au printemps, lucioles en été, feuilles en automne, neige en hiver).
 */
export function ambientLayer(count = 14) {
  const s = season();
  const layer = h('div', { class: `ambient time-${timeOfDay()} season-${s}`, 'aria-hidden': 'true' });
  if (!reduceMotion.matches) {
    for (let i = 0; i < count; i++) {
      const p = h('span', { class: 'particle' });
      p.style.setProperty('--x', `${Math.round(Math.random() * 100)}%`);
      p.style.setProperty('--d', `${(6 + Math.random() * 8).toFixed(1)}s`);
      p.style.setProperty('--delay', `${(-Math.random() * 14).toFixed(1)}s`);
      p.style.setProperty('--s', (0.6 + Math.random() * 0.8).toFixed(2));
      p.style.setProperty('--sway', `${Math.round(Math.random() * 60 - 30)}px`);
      layer.append(p);
    }
  }
  return layer;
}

/** Met à jour la teinte quand l'heure change (appelé toutes les minutes) */
export function refreshAmbient(layer: HTMLElement) {
  layer.className = layer.className.replace(/time-\w+/, `time-${timeOfDay()}`);
}

/**
 * Portrait « vivant » : respiration douce, et parallaxe qui suit l'inclinaison
 * du téléphone (ou la souris). Renvoie une fonction de nettoyage.
 */
export function makeAlive(el: HTMLElement): () => void {
  el.classList.add('alive');
  if (reduceMotion.matches) return () => {};
  const set = (x: number, y: number) => {
    el.style.setProperty('--tx', `${(x * 8).toFixed(1)}px`);
    el.style.setProperty('--ty', `${(y * 6).toFixed(1)}px`);
  };
  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.gamma === null || e.beta === null) return;
    set(Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - 45) / 30)));
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    set(((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2);
  };
  window.addEventListener('deviceorientation', onTilt);
  window.addEventListener('pointermove', onMove);
  return () => {
    window.removeEventListener('deviceorientation', onTilt);
    window.removeEventListener('pointermove', onMove);
  };
}
