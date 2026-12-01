import { goldGrowth } from './stages';
import type { GameState } from './types';

export const IDLE_CAP_MS = 12 * 60 * 60 * 1000;

/** Gains par minute (or) et par heure (cristaux), selon la plus haute étape battue */
export function idleRates(state: GameState) {
  const cleared = state.stage - 1;
  return {
    goldPerMin: Math.round(20 * goldGrowth(cleared + 1)),
    crystalsPerHour: 15 + cleared,
  };
}

/** Gains (non arrondis) au taux actuel depuis la dernière mise en réserve, dans la limite du plafond */
function segment(state: GameState, now: number) {
  const end = Math.min(now, state.idleClaimedAt + IDLE_CAP_MS);
  const ms = Math.max(0, end - state.idleBankedAt);
  const r = idleRates(state);
  return { end, gold: (ms / 60_000) * r.goldPerMin, crystals: (ms / 3_600_000) * r.crystalsPerHour };
}

export function idlePending(state: GameState, now = Date.now()) {
  const elapsed = Math.max(0, Math.min(now - state.idleClaimedAt, IDLE_CAP_MS));
  const seg = segment(state, now);
  return {
    elapsed,
    full: elapsed >= IDLE_CAP_MS,
    gold: Math.floor(state.idleBank.gold + seg.gold),
    crystals: Math.floor(state.idleBank.crystals + seg.crystals),
  };
}

/**
 * Met de côté les gains accumulés au taux actuel. À appeler juste avant que le taux change
 * (nouvelle étape battue), pour que le nouveau taux ne s'applique pas au temps déjà écoulé.
 */
export function bankIdle(state: GameState, now = Date.now()) {
  const seg = segment(state, now);
  state.idleBank.gold += seg.gold;
  state.idleBank.crystals += seg.crystals;
  state.idleBankedAt = Math.max(state.idleBankedAt, seg.end);
}

export function claimIdle(state: GameState, now = Date.now()) {
  const p = idlePending(state, now);
  state.gold += p.gold;
  state.crystals += p.crystals;
  state.idleClaimedAt = now;
  state.idleBankedAt = now;
  state.idleBank = { gold: 0, crystals: 0 };
  return p;
}
