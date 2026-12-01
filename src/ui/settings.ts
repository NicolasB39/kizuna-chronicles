import { syncMusic } from '../audio/sound';
import { restartBattle } from '../game/runner';
import { defaultState, store } from '../game/store';
import { fetchRemote, isConfigured, loadConfig, pullRemote, push, RemoteNewerError, saveConfig } from '../save/github';
import { confirmDialog, openDialog, toast } from './dialog';
import { h } from './dom';
import { applyMotion, systemReducesMotion } from './motion';

function field(label: string, input: HTMLInputElement, help?: string) {
  return h('label', { class: 'field' }, h('span', {}, label), input, help ? h('small', { class: 'muted' }, help) : null);
}

export function openSettings() {
  const c = loadConfig();
  const owner = h('input', { value: c.owner, autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', placeholder: 'ton-pseudo' });
  const repo = h('input', { value: c.repo, autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' });
  const path = h('input', { value: c.path, autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' });
  const token = h('input', { type: 'password', value: c.token, autocomplete: 'off', placeholder: 'github_pat_…' });
  const auto = h('input', { type: 'checkbox', checked: c.auto });
  const status = h('p', { class: 'muted', 'aria-live': 'polite' });

  const read = () => ({
    ...loadConfig(),
    owner: owner.value.trim(),
    repo: repo.value.trim(),
    path: path.value.trim() || 'save.json',
    token: token.value.trim(),
    auto: auto.checked,
  });

  const showStatus = () => {
    const cfg = loadConfig();
    status.textContent = cfg.lastSyncAt ? `Dernière synchro : ${new Date(cfg.lastSyncAt).toLocaleString('fr-FR')}` : 'Jamais synchronisé.';
  };

  async function run(label: string, fn: () => Promise<unknown>) {
    const cfg = read();
    saveConfig(cfg);
    if (!isConfigured(cfg)) {
      toast('Renseigne le propriétaire, le dépôt et le jeton.', 'error');
      return;
    }
    status.textContent = `${label}…`;
    try {
      await fn();
      showStatus();
    } catch (e) {
      status.textContent = (e as Error).message;
      toast((e as Error).message, 'error');
    }
  }

  const onPush = () =>
    run('Envoi', async () => {
      try {
        await push(read());
      } catch (e) {
        if (!(e instanceof RemoteNewerError)) throw e;
        const when = new Date(e.remoteSavedAt).toLocaleString('fr-FR');
        const ok = await confirmDialog(
          'Écraser la sauvegarde GitHub ?',
          `La sauvegarde GitHub date du ${when} et ne vient pas de cet appareil. Elle sera remplacée par ta partie actuelle (l’ancienne reste dans l’historique du dépôt).`,
          'Écraser',
          true,
        );
        if (!ok) return;
        await push(read(), true);
      }
      toast('Partie envoyée sur GitHub');
    });

  const onPull = () =>
    run('Récupération', async () => {
      const remote = await fetchRemote(read());
      if (!remote) throw new Error('Aucune sauvegarde trouvée sur GitHub. Envoie d’abord ta partie.');
      const when = new Date(remote.state.savedAt).toLocaleString('fr-FR');
      const ok = await confirmDialog('Remplacer la partie ?', `La sauvegarde GitHub date du ${when}. Ta partie sur cet appareil sera remplacée.`, 'Remplacer', true);
      if (!ok) return;
      await pullRemote(read());
      restartBattle();
      toast('Partie récupérée depuis GitHub');
    });

  const onReset = async () => {
    const ok = await confirmDialog(
      'Recommencer à zéro ?',
      'Toute ta progression sur cet appareil sera effacée. La sauvegarde GitHub n’est pas touchée : l’envoi automatique est désactivé pour qu’elle ne soit pas remplacée par la nouvelle partie.',
      'Tout effacer',
      true,
    );
    if (!ok) return;
    saveConfig({ ...loadConfig(), auto: false });
    auto.checked = false;
    store.replace(defaultState());
    restartBattle();
    toast('Nouvelle partie commencée');
  };

  // ---------- Jeu : nom, son, vibrations, notifications ----------
  const s = store.s;
  const nameInput = h('input', { value: s.playerName, maxlength: 20, autocomplete: 'nickname', enterkeyhint: 'done' });
  nameInput.addEventListener('change', () => {
    store.s.playerName = nameInput.value.trim().slice(0, 20) || 'Invocateur';
    store.commit();
  });
  const toggle = (key: keyof typeof s.settings, label: string, onChange?: (on: boolean) => void) => {
    const input = h('input', { type: 'checkbox', checked: s.settings[key] });
    input.addEventListener('change', () => {
      store.s.settings[key] = input.checked;
      store.commit();
      onChange?.(input.checked);
    });
    return h('label', { class: 'check' }, input, h('span', {}, label));
  };
  const notifyNote = h('small', { class: 'muted' });
  const notifyToggle = toggle('notify', 'Notifications (coffre plein, expédition terminée)', async (on) => {
    if (!on) return;
    if (!('Notification' in window)) {
      notifyNote.textContent = 'Ce navigateur ne gère pas les notifications.';
      return;
    }
    const perm = await Notification.requestPermission();
    notifyNote.textContent =
      perm === 'granted'
        ? 'Activées. Elles arrivent quand l’appli est en arrière-plan ; si elle est complètement fermée, Android peut les retarder.'
        : 'Autorisation refusée : active-la dans les réglages du navigateur.';
  });

  openDialog('Réglages', [
    h('h2', {}, 'Jeu'),
    field('Ton nom', nameInput),
    toggle('sfx', 'Effets sonores'),
    toggle('music', 'Musique d’ambiance', () => syncMusic()),
    toggle('vibrate', 'Vibrations'),
    notifyToggle,
    notifyNote,
    toggle('fullMotion', 'Toutes les animations', applyMotion),
    h(
      'small',
      { class: 'muted' },
      systemReducesMotion()
        ? 'Ton téléphone demande moins d’animations (accessibilité ou options pour les développeurs). Coché, le jeu les joue quand même.'
        : 'Ton téléphone n’impose pas de limite : les animations sont jouées.',
    ),
    h('h2', {}, 'Sauvegarde GitHub'),
    h(
      'p',
      { class: 'muted' },
      'La partie est écrite dans un fichier JSON d’un dépôt privé. Utilise un jeton « fine-grained » limité à ce dépôt, avec la permission Contents en lecture et écriture. Il reste stocké sur cet appareil uniquement.',
    ),
    field('Propriétaire', owner),
    field('Dépôt', repo),
    field('Fichier', path),
    field('Jeton GitHub', token),
    h('label', { class: 'check' }, auto, h('span', {}, 'Envoi automatique (toutes les 15 min si la partie a changé)')),
    h(
      'div',
      { class: 'dlg-actions' },
      h('button', { class: 'btn ghost', type: 'button', onclick: onPull }, 'Récupérer'),
      h('button', { class: 'btn primary', type: 'button', onclick: onPush }, 'Envoyer'),
    ),
    status,
    h('h2', {}, 'Partie'),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'btn danger', type: 'button', onclick: onReset }, 'Recommencer à zéro')),
    h('p', { class: 'muted center' }, `Kizuna Chronicles v${__APP_VERSION__}`),
  ], 'settings');

  auto.addEventListener('change', () => saveConfig(read()));
  showStatus();
}
