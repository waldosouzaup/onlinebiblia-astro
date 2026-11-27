import { navigate } from 'astro:transitions/client';
import { isKeyboard } from './input-mode.js';

// O modo da transição é gravado no documento novo, onde o CSS o lê.
document.addEventListener('astro:before-swap', (event) => {
  const fromLink = event.sourceElement?.closest?.('[data-nav]')?.dataset.nav;
  const mode = event.info?.rdNav ?? (fromLink && (isKeyboard() ? 'instant' : fromLink));
  event.newDocument.documentElement.dataset.rdNav = mode || 'jump';
});

export function initNavigation(ctx) {
  const go = (url, mode = 'jump') => {
    const target = new URL(url, location.href);
    if (target.pathname === location.pathname) {
      const verse = Number(/^#verse-(\d+)$/.exec(target.hash)?.[1]) || null;
      ctx.root.dispatchEvent(new CustomEvent('rd:reveal', { detail: verse }));
      return;
    }
    navigate(target.pathname + target.hash, { info: { rdNav: isKeyboard() ? 'instant' : mode } });
  };

  return {
    go,
    step(direction, mode = direction) {
      const target = ctx.data[direction];
      if (!target) return false;
      go(target.url, mode);
      return true;
    },
  };
}
