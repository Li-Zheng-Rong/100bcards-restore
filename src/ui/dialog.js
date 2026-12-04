// Shared modal dialog controller with optional back-navigation stack.

import { sfx } from '../audio/synth.js';
import { byId } from '../utils/dom.js';

export const dialog = byId('dialog');
let returnFocus = null;
let dialogBack = null;

export function openDialog(title, html, back = null) {
  dialogBack = back;
  const heading = byId('dialogTitle');
  heading.textContent = title;
  byId('dialogBody').innerHTML = html;
  if (!dialog.open) {
    returnFocus = document.activeElement;
    dialog.showModal();
    heading.focus({ preventScroll: true });
    sfx('sheet');
  }
  dialog.scrollTop = 0;
}

export function initDialog() {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    ) {
      if (dialogBack) {
        const back = dialogBack;
        dialogBack = null;
        back();
      } else {
        dialog.close();
      }
    }
  });

  dialog.addEventListener('cancel', event => {
    if (dialogBack) {
      event.preventDefault();
      const back = dialogBack;
      dialogBack = null;
      back();
    }
  });

  dialog.addEventListener('close', () => {
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  });
}
