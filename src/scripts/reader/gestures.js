export const SWIPE = { edge: 24, slop: 10, ratio: 1.5, distance: 0.3, minimum: 40, velocity: 0.4, hold: 500 };

export function classifyMove(dx, dy) {
  if (Math.hypot(dx, dy) < SWIPE.slop) return 'pending';
  return Math.abs(dx) >= Math.abs(dy) * SWIPE.ratio ? 'swipe' : 'scroll';
}

export function shouldCommit(dx, elapsed, width) {
  const distance = Math.abs(dx);
  if (distance > width * SWIPE.distance) return true;
  return distance >= SWIPE.minimum && distance / Math.max(elapsed, 1) > SWIPE.velocity;
}

export const startsAtEdge = (x, width) => x < SWIPE.edge || x > width - SWIPE.edge;

export function initGestures({ root, signal, data, nav }) {
  const surface = root.querySelector('[data-swipe-surface]');
  const page = root.querySelector('[data-reader-page]');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointers = new Set();
  const textSelected = () => window.getSelection()?.isCollapsed === false;
  let drag = null;
  let swiped = false;

  function settle() {
    drag = null;
    page.style.transition = reduced.matches
      ? ''
      : 'transform var(--dur-ui) var(--ease-out), opacity var(--dur-ui) var(--ease-out)';
    page.style.transform = '';
    page.style.opacity = '';
  }

  window.addEventListener('pointerdown', () => { swiped = false; }, { capture: true, signal });

  window.addEventListener(
    'pointerdown',
    (event) => {
      // Durante a transição entre capítulos o toque cai no <html>: o deslize continua valendo.
      const onPage = surface.contains(event.target) || event.target === document.documentElement;
      if (event.pointerType !== 'touch' || !onPage) return;
      pointers.add(event.pointerId);
      if (pointers.size > 1) return settle(); // pinça de zoom
      if (startsAtEdge(event.clientX, window.innerWidth) || textSelected()) return;
      if (root.querySelector('dialog[open]') || event.target.closest('input, summary')) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, state: 'pending' };
    },
    { signal },
  );

  window.addEventListener(
    'pointermove',
    (event) => {
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      if (drag.state === 'pending') {
        drag.state = classifyMove(dx, event.clientY - drag.y);
        // Quem segura antes de mover está marcando texto.
        const held = event.timeStamp - drag.time > SWIPE.hold;
        if (drag.state === 'scroll' || (drag.state === 'swipe' && (held || textSelected()))) drag = null;
        if (drag?.state !== 'swipe') return;
      }
      if (reduced.matches) return;
      const offset = dx * (data[dx < 0 ? 'next' : 'prev'] ? 0.9 : 0.25);
      page.style.transition = 'none';
      page.style.transform = `translateX(${offset}px)`;
      page.style.opacity = String(1 - Math.min(Math.abs(offset) / window.innerWidth, 0.5) * 0.6);
    },
    { signal },
  );

  window.addEventListener(
    'pointerup',
    (event) => {
      pointers.delete(event.pointerId);
      if (drag?.id !== event.pointerId) return;
      if (drag.state !== 'swipe') { drag = null; return; }
      swiped = true;
      const dx = event.clientX - drag.x;
      const direction = dx < 0 ? 'next' : 'prev';
      const commit = data[direction] && shouldCommit(dx, event.timeStamp - drag.time, window.innerWidth);
      drag = null;
      if (commit) nav.step(direction);
      else settle();
    },
    { signal },
  );

  window.addEventListener(
    'pointercancel',
    (event) => {
      pointers.delete(event.pointerId);
      if (drag?.id === event.pointerId) settle();
    },
    { signal },
  );

  // O clique que sobra de um deslize não pode selecionar o versículo.
  root.addEventListener(
    'click',
    (event) => {
      if (!swiped) return;
      swiped = false;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true, signal },
  );
}
