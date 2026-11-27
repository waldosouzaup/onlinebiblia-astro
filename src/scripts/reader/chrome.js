export function nextChrome(state, y, { floor = 96, threshold = 8 } = {}) {
  if (y <= floor) return { hidden: false, anchor: y };
  const delta = y - state.anchor;
  if (delta > threshold) return { hidden: true, anchor: y };
  if (delta < -threshold) return { hidden: false, anchor: y };
  return state;
}

export function initChrome({ root, signal }) {
  let state = { hidden: false, anchor: window.scrollY };
  let atEnd = false;
  let pointerAtTop = false;
  let frame = 0;

  const apply = () => root.toggleAttribute('data-chrome-hidden', state.hidden && !atEnd && !pointerAtTop);

  window.addEventListener(
    'scroll',
    () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        state = nextChrome(state, window.scrollY);
        apply();
      });
    },
    { passive: true, signal },
  );

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      const near = event.clientY <= 80;
      if (near === pointerAtTop) return;
      pointerAtTop = near;
      if (near) state = { hidden: false, anchor: window.scrollY };
      apply();
    },
    { passive: true, signal },
  );

  const observer = new IntersectionObserver(([entry]) => {
    atEnd = entry.isIntersecting || entry.boundingClientRect.top < 0;
    apply();
  });
  observer.observe(root.querySelector('[data-chapter-end]'));
  signal.addEventListener('abort', () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  });
}
