import { ensureDaily, todayKey } from './quests';
import { goldGrowth } from './stages';
import type { GameState } from './types';

export type ShopId = 'shards-s' | 'shards-l' | 'crystals' | 'shards-c';

export interface Offer {
  id: ShopId;
  name: string;
  /** Ce qu'on reçoit */
  shards: number;
  crystals: number;
  /** Prix, en or ou en cristaux */
  price: number;
  currency: 'gold' | 'crystals';
  /** Achats possibles par jour */
  stock: number;
  /** Promotion du jour (−30 %) */
  deal: boolean;
}

export const DEAL_OFF = 0.3;

/** Petit hachage de la date : la promotion change chaque jour */
function daySeed(key: string) {
  let x = 0;
  for (const ch of key) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return x;
}

/** Offres du jour ; les prix en or suivent la progression (comme les gains) */
export function offers(s: GameState): Offer[] {
  const g = goldGrowth(s.stage);
  const list: Omit<Offer, 'deal'>[] = [
    { id: 'shards-s', name: 'Poignée d’éclats', shards: 20, crystals: 0, price: Math.round(150 * g), currency: 'gold', stock: 3 },
    { id: 'shards-l', name: 'Sac d’éclats', shards: 80, crystals: 0, price: Math.round(520 * g), currency: 'gold', stock: 1 },
    { id: 'crystals', name: 'Bourse de cristaux', shards: 0, crystals: 60, price: Math.round(300 * g), currency: 'gold', stock: 1 },
    { id: 'shards-c', name: 'Éclats bénis', shards: 40, crystals: 0, price: 150, currency: 'crystals', stock: 1 },
  ];
  // Une des trois offres en or est en promotion, différente chaque jour
  const dealIdx = daySeed(todayKey()) % 3;
  return list.map((o, i) => (i === dealIdx ? { ...o, price: Math.round(o.price * (1 - DEAL_OFF)), deal: true } : { ...o, deal: false }));
}

const boughtKey = (id: ShopId) => `shop-${id}`;

export function bought(s: GameState, id: ShopId) {
  ensureDaily(s);
  return s.daily.counters[boughtKey(id)] ?? 0;
}

export function canBuy(s: GameState, o: Offer) {
  return bought(s, o.id) < o.stock && (o.currency === 'gold' ? s.gold : s.crystals) >= o.price;
}

export function buy(s: GameState, o: Offer): boolean {
  if (!canBuy(s, o)) return false;
  if (o.currency === 'gold') s.gold -= o.price;
  else s.crystals -= o.price;
  s.shards += o.shards;
  s.crystals += o.crystals;
  s.daily.counters[boughtKey(o.id)] = bought(s, o.id) + 1;
  return true;
}
