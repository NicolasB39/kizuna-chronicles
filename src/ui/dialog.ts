import { append, h } from './dom';
import { icon } from './icons';

let uid = 0;

/**
 * Ouvre une fenêtre modale native (<dialog>). Elle se ferme avec le bouton ×,
 * le geste retour d'Android ou un appui en dehors, puis se retire du DOM.
 */
export function openDialog(title: string, body: (Node | string | null | false)[], className = '') {
  const id = `dlg-title-${++uid}`;
  const content = h('div', { class: 'dlg-body' });
  append(content, body);
  const dialog = h(
    'dialog',
    { class: `dlg ${className}`, 'aria-labelledby': id, closedby: 'any' },
    h(
      'header',
      { class: 'dlg-head' },
      h('h1', { id }, title),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Fermer', onclick: () => dialog.close() }, icon('close')),
    ),
    content,
  );
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return { dialog, content };
}

export function confirmDialog(title: string, text: string, okLabel: string, danger = false): Promise<boolean> {
  return new Promise((resolve) => {
    let ok = false;
    const { dialog } = openDialog(title, [
      h('p', {}, text),
      h(
        'div',
        { class: 'dlg-actions' },
        h('button', { class: 'btn ghost', type: 'button', autofocus: true, onclick: () => dialog.close() }, 'Annuler'),
        h(
          'button',
          {
            class: `btn ${danger ? 'danger' : 'primary'}`,
            type: 'button',
            onclick: () => {
              ok = true;
              dialog.close();
            },
          },
          okLabel,
        ),
      ),
    ]);
    dialog.addEventListener('close', () => resolve(ok));
  });
}

let toastEl: HTMLElement | null = null;
let toastTimer = 0;

/** Message bref, affiché au-dessus de tout (y compris des fenêtres modales) */
export function toast(message: string, kind: 'info' | 'error' = 'info') {
  if (!toastEl) {
    toastEl = h('div', { class: 'toast', popover: 'manual', role: 'status' });
    document.body.append(toastEl);
  }
  toastEl.textContent = message;
  toastEl.dataset.kind = kind;
  if (toastEl.matches(':popover-open')) toastEl.hidePopover();
  toastEl.showPopover();
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl?.hidePopover(), kind === 'error' ? 5000 : 2500);
}
