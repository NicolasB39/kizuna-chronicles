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

function initials(name: string) {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2);
}

export function portrait(def: CharacterDef, size: 'sm' | 'md' | 'lg' = 'md', owned = true) {
  const img = IMAGES[def.id];
  return h(
    'div',
    { class: `portrait ${size} rar-${def.rarity} cls-${def.cls}${owned ? '' : ' locked'}` },
    img ? h('img', { src: img, alt: '', loading: 'lazy', decoding: 'async' }) : h('span', { class: 'initials' }, initials(def.name)),
    h('span', { class: 'cls-badge' }, classIcon(def.cls)),
  );
}

export function rarityTag(r: string) {
  return h('span', { class: `rar-tag rar-${r}` }, r);
}

export function starsEl(stars: number, max = 5) {
  return h('span', { class: 'stars', 'aria-label': `Éveil ${stars} sur ${max}` }, '★'.repeat(stars) + '☆'.repeat(max - stars));
}
