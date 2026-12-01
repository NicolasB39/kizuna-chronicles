import { store } from '../game/store';

/**
 * Animations : par défaut on les joue toutes, même si le téléphone demande d'en réduire
 * (option « Supprimer les animations » d'Android, ou échelle d'animation à 0 dans les
 * options pour les développeurs). Le réglage « Toutes les animations » permet de revenir
 * au choix du téléphone.
 */
const system = matchMedia('(prefers-reduced-motion: reduce)');

export function systemReducesMotion() {
  return system.matches;
}

export function reducedMotion() {
  return system.matches && !store.s.settings.fullMotion;
}

/** Classe sur <html> qui coupe les animations CSS quand il faut les réduire */
export function applyMotion() {
  document.documentElement.classList.toggle('reduce-motion', reducedMotion());
}

system.addEventListener('change', applyMotion);
