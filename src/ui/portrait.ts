import type { CharacterDef } from '../game/types';
import { h } from './dom';
import { classIcon } from './icons';

/**
 * Illustrations : dépose un fichier src/assets/characters/<id>.webp (ou .png/.jpg)
 * et il remplace automatiquement le visuel provisoire au prochain build.
 */
const files = import.meta.glob('../assets/characters/*.{webp,png,jpg,jpeg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const IMAGES: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) {
  const name = path.split('/').pop()!.replace(/\.\w+$/, '');
  IMAGES[name] = url;
}

export function hasImage(id: string) {
  return id in IMAGES;
}

/** URL de l'illustration d'un héros, ou null s'il n'en a pas encore */
export function heroImage(id: string): string | null {
  return IMAGES[id] ?? null;
}

function initials(name: string) {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2);
}

/** Silhouette de buste style anime, utilisée tant qu'aucune illustration n'est fournie */
const SILHOUETTE =
  '<svg class="silhouette" viewBox="0 0 60 80" aria-hidden="true"><path d="M30 10c-11 0-17 8-17 18 0 6 2 10 2 15-3 3-4 7-3 10 3-2 5-3 7-3 2 4 6 7 11 7s9-3 11-7c2 0 4 1 7 3 1-3 0-7-3-10 0-5 2-9 2-15 0-10-6-18-17-18z"/><path d="M8 80c1-12 9-17 16-19l6 6 6-6c7 2 15 7 16 19z"/></svg>';

export function portrait(def: CharacterDef, size: 'sm' | 'md' | 'lg' = 'md', owned = true) {
  const img = IMAGES[def.id];
  const el = h(
    'div',
    { class: `portrait ${size} rar-${def.rarity} cls-${def.cls}${owned ? '' : ' locked'}${img ? ' has-img' : ''}` },
  );
  if (img) {
    el.append(h('img', { src: img, alt: '', loading: 'lazy', decoding: 'async' }));
  } else {
    const t = document.createElement('template');
    t.innerHTML = SILHOUETTE;
    el.append(t.content.firstElementChild!, h('span', { class: 'initials' }, initials(def.name)));
  }
  if (size !== 'sm') el.append(h('span', { class: 'rar-corner' }, def.rarity));
  el.append(h('span', { class: 'cls-badge' }, classIcon(def.cls)), h('span', { class: 'sheen', 'aria-hidden': 'true' }));
  return el;
}

export function rarityTag(r: string) {
  return h('span', { class: `rar-tag rar-${r}` }, r);
}

/** Éveil (★, 5 au plus) puis ascension (◆, 5 de plus) */
export function starsEl(stars: number) {
  const awake = Math.min(stars, 5);
  const asc = Math.max(0, stars - 5);
  return h(
    'span',
    { class: 'awaken', 'aria-label': asc ? `Éveil 5 sur 5, ascension ${asc} sur 5` : `Éveil ${awake} sur 5` },
    '★'.repeat(awake) + '☆'.repeat(5 - awake),
    awake === 5 ? h('span', { class: 'ascension' }, ' ' + '◆'.repeat(asc) + '◇'.repeat(5 - asc)) : null,
  );
}
