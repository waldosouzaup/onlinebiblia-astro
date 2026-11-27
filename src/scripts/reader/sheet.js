import { isKeyboard } from './input-mode.js';

export const EXIT_MS = 200;

export function shouldDismiss(distance, elapsed, height) {
  if (distance <= 0) return false;
  if (distance > height * 0.4) return true;
  // O mínimo evita que um toque trêmulo conte como arraste rápido.
  return distance >= 24 && distance / Math.max(elapsed, 1) > 0.11;
}

export function initSheets({ root, signal }) {
  const compact = window.matchMedia('(max-width: 759.98px)');
  const openers = new Map();
  const timers = new Map();

  function open(dialog, opener = document.activeElement) {
    clearTimeout(timers.get(dialog));
    openers.set(dialog, opener);
    if (!dialog.open) dialog.showModal();
    dialog.getBoundingClientRect(); // fixa o estado inicial antes da transição
    dialog.dataset.state = 'open';
    dialog.focus({ preventScroll: true });
  }

  function close(dialog, { instant = false } = {}) {
    if (!dialog.open) return;
    clearTimeout(timers.get(dialog));
    dialog.dataset.state = 'closed';
    const finish = () => {
      dialog.close();
      openers.get(dialog)?.focus?.({ preventScroll: true });
    };
    if (instant || isKeyboard()) finish();
    else timers.set(dialog, setTimeout(finish, EXIT_MS));
  }

  for (const dialog of root.querySelectorAll('dialog[data-sheet]')) {
    let drag = null;

    dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(dialog); }, { signal });

    dialog.addEventListener(
      'click',
      (event) => {
        if (event.target.closest('[data-sheet-close]')) return close(dialog);
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        const outside =
          event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
        if (outside) close(dialog);
      },
      { signal },
    );

    dialog.addEventListener(
      'pointerdown',
      (event) => {
        const handle = event.target.closest('[data-sheet-drag]');
        // Um segundo dedo não assume um arraste em andamento.
        if (drag || !compact.matches || !handle || event.target.closest('button, a, input')) return;
        drag = { id: event.pointerId, y: event.clientY, time: event.timeStamp, distance: 0 };
        try { handle.setPointerCapture(event.pointerId); } catch { /* ponteiro sintético */ }
        dialog.setAttribute('data-dragging', '');
      },
      { signal },
    );

    dialog.addEventListener(
      'pointermove',
      (event) => {
        if (drag?.id !== event.pointerId) return;
        drag.distance = Math.max(0, event.clientY - drag.y);
        dialog.style.transform = `translateY(${drag.distance}px)`;
      },
      { signal },
    );

    const release = (event) => {
      if (drag?.id !== event.pointerId) return;
      const { distance, time } = drag;
      drag = null;
      dialog.removeAttribute('data-dragging');
      const dismiss = event.type === 'pointerup' && shouldDismiss(distance, event.timeStamp - time, dialog.offsetHeight);
      dialog.style.transform = '';
      if (dismiss) close(dialog);
    };
    dialog.addEventListener('pointerup', release, { signal });
    dialog.addEventListener('pointercancel', release, { signal });
  }

  signal.addEventListener('abort', () => timers.forEach(clearTimeout));

  return { open, close };
}
