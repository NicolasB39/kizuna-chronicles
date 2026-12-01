import { normalize, store } from '../game/store';
import type { GameState } from '../game/types';

/**
 * Synchronisation de la sauvegarde avec un fichier JSON dans un dépôt GitHub privé,
 * via l'API « contents ». Le jeton reste dans le localStorage de cet appareil.
 */
export interface GhConfig {
  owner: string;
  repo: string;
  path: string;
  token: string;
  auto: boolean;
  lastSyncAt: number;
  /** `savedAt` de la sauvegarde distante telle que cet appareil l'a vue à la dernière synchro */
  remoteSavedAt: number;
}

const KEY = 'kizuna-github';
const AUTO_EVERY_MS = 15 * 60 * 1000;

export function loadConfig(): GhConfig {
  const def: GhConfig = { owner: '', repo: 'kizuna-save', path: 'save.json', token: '', auto: false, lastSyncAt: 0, remoteSavedAt: 0 };
  try {
    return { ...def, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return def;
  }
}

export function saveConfig(c: GhConfig) {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* stockage indisponible */
  }
}

export function isConfigured(c = loadConfig()) {
  return Boolean(c.owner && c.repo && c.path && c.token);
}

function url(c: GhConfig) {
  const path = c.path.split('/').map(encodeURIComponent).join('/');
  return `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/contents/${path}`;
}

function headers(c: GhConfig) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${c.token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

function toBase64(text: string) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromBase64(b64: string) {
  const bin = atob(b64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0)));
}

async function explain(res: Response): Promise<Error> {
  if (res.status === 401) return new Error('Jeton refusé (401). Vérifie qu’il est valide et non expiré.');
  if (res.status === 403) return new Error('Accès refusé (403). Le jeton doit avoir la permission « Contents : lecture et écriture » sur ce dépôt.');
  if (res.status === 404) return new Error('Dépôt introuvable (404). Vérifie le propriétaire, le nom du dépôt et l’accès du jeton.');
  if (res.status === 409) return new Error('Conflit (409) : la sauvegarde distante a changé entre-temps. Réessaie.');
  let msg = '';
  try {
    msg = (await res.json()).message ?? '';
  } catch {
    /* corps vide */
  }
  return new Error(`Erreur GitHub ${res.status}${msg ? ` : ${msg}` : ''}`);
}

/** Lit la sauvegarde distante. Renvoie null si le fichier n'existe pas encore. */
export async function fetchRemote(c = loadConfig()): Promise<{ state: GameState; sha: string } | null> {
  const res = await fetch(url(c), { headers: headers(c), cache: 'no-store' });
  if (res.status === 404) {
    // Distinguer « fichier absent » de « dépôt absent »
    const repo = await fetch(`https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}`, {
      headers: headers(c),
      cache: 'no-store',
    });
    if (!repo.ok) throw await explain(repo);
    return null;
  }
  if (!res.ok) throw await explain(res);
  const body = await res.json();
  return { state: normalize(JSON.parse(fromBase64(body.content))), sha: body.sha };
}

/** La sauvegarde GitHub a été modifiée par un autre appareil depuis la dernière synchro */
export class RemoteNewerError extends Error {
  constructor(public remoteSavedAt: number) {
    super(`La sauvegarde GitHub (du ${new Date(remoteSavedAt).toLocaleString('fr-FR')}) vient d’un autre appareil ou d’une autre partie. Récupère-la d’abord, ou confirme l’envoi pour l’écraser.`);
  }
}

/**
 * Envoie la sauvegarde locale vers GitHub (crée un commit).
 * Refuse d'écraser une sauvegarde distante que cet appareil n'a jamais vue, sauf si `force`.
 */
export async function push(c = loadConfig(), force = false) {
  const remote = await fetchRemote(c);
  if (remote && !force && remote.state.savedAt !== c.remoteSavedAt) throw new RemoteNewerError(remote.state.savedAt);
  const sent = store.s.savedAt;
  const res = await fetch(url(c), {
    method: 'PUT',
    headers: { ...headers(c), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: `Sauvegarde du ${new Date().toLocaleString('fr-FR')}`,
      content: toBase64(JSON.stringify(store.s, null, 1)),
      ...(remote ? { sha: remote.sha } : {}),
    }),
  });
  if (!res.ok) throw await explain(res);
  saveConfig({ ...loadConfig(), lastSyncAt: Date.now(), remoteSavedAt: sent });
}

/** Remplace la partie locale par celle de GitHub */
export async function pullRemote(c = loadConfig()) {
  const remote = await fetchRemote(c);
  if (!remote) throw new Error('Aucune sauvegarde trouvée sur GitHub. Envoie d’abord ta partie.');
  store.replace(remote.state);
  saveConfig({ ...loadConfig(), lastSyncAt: Date.now(), remoteSavedAt: remote.state.savedAt });
  return remote.state;
}

/**
 * Envoi automatique toutes les 15 min, seulement si la partie a changé.
 * En cas d'échec, attend 15 min avant de réessayer et ne signale pas deux fois la même erreur.
 */
export function startAutoSync(onError: (e: Error) => void) {
  let nextTry = 0;
  let lastError = '';
  const tick = async () => {
    const c = loadConfig();
    if (!c.auto || !isConfigured(c) || !navigator.onLine) return;
    if (store.s.savedAt <= c.lastSyncAt) return;
    if (Date.now() - c.lastSyncAt < AUTO_EVERY_MS || Date.now() < nextTry) return;
    try {
      await push(c);
      lastError = '';
    } catch (e) {
      nextTry = Date.now() + AUTO_EVERY_MS;
      const msg = (e as Error).message;
      if (msg !== lastError) onError(e as Error);
      lastError = msg;
    }
  };
  setInterval(tick, 60_000);
  tick();
}
