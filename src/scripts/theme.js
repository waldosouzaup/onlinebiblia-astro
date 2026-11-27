import { applyPrefs, readPrefs, savePref } from './reader/preferences.js';

const LABELS = {
  pt: { dark: 'Usar tema claro', light: 'Usar tema escuro' },
  en: { dark: 'Use light theme', light: 'Use dark theme' },
};

function initTheme() {
  const root = document.documentElement;
  const themeButtons = document.querySelectorAll('[data-theme-toggle]');
  const mobileButton = document.querySelector('[data-mobile-menu]');
  const nav = document.querySelector('.primary-nav');

  function sync() {
    const label = LABELS[root.lang === 'en' ? 'en' : 'pt'][root.dataset.theme];
    themeButtons.forEach((button) => {
      button.setAttribute('aria-label', label);
      button.setAttribute('title', label);
    });
  }

  applyPrefs(document, readPrefs());
  sync();

  themeButtons.forEach((button) => {
    button.onclick = () => {
      const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      savePref('theme', theme);
      applyPrefs(document, readPrefs());
      sync();
    };
  });

  if (mobileButton && nav) {
    mobileButton.onclick = () => {
      const isOpen = mobileButton.getAttribute('aria-expanded') === 'true';
      mobileButton.setAttribute('aria-expanded', String(!isOpen));
      nav.classList.toggle('is-open', !isOpen);
    };

    nav.querySelectorAll('a').forEach((link) => {
      link.onclick = () => {
        nav.classList.remove('is-open');
        mobileButton.setAttribute('aria-expanded', 'false');
      };
    });
  }
}

// Aplica as preferências no documento novo antes de ele aparecer.
document.addEventListener('astro:before-swap', (event) => applyPrefs(event.newDocument, readPrefs()));
initTheme();
document.addEventListener('astro:page-load', initTheme);
