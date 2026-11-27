/** Sabe se a última interação veio do teclado (ações pelo teclado não animam). */
let keyboard = false;

if (typeof document !== 'undefined') {
  document.addEventListener('keydown', () => { keyboard = true; }, true);
  document.addEventListener('pointerdown', () => { keyboard = false; }, true);
}

export const isKeyboard = () => keyboard;
