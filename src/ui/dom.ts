type Child = Node | string | number | null | undefined | false;
type Props = Record<string, unknown>;

/** Petit utilitaire de création d'éléments : h('div', { class: 'x', onclick }, enfants...) */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k in el && typeof v !== 'string') (el as unknown as Record<string, unknown>)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, children);
  return el;
}

export function append(el: Element, children: Child[]) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
}

/** Crée un élément SVG à partir d'une chaîne (icônes) */
export function svg(markup: string, cls = 'icon'): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${markup}</svg>`;
  return t.content.firstElementChild as SVGSVGElement;
}

const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 });
const full = new Intl.NumberFormat('fr-FR');

/** 1 234 ou 12,3 k au-delà de 100 000 */
export function fmt(n: number): string {
  return Math.abs(n) >= 100_000 ? compact.format(n) : full.format(Math.floor(n));
}

export function fmtDuration(ms: number): string {
  const m = Math.floor(ms / 60_000);
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  if (hh === 0) return `${mm} min`;
  if (hh >= 48) return `${Math.floor(hh / 24)} j ${hh % 24} h`;
  return mm ? `${hh} h ${String(mm).padStart(2, '0')}` : `${hh} h`;
}
