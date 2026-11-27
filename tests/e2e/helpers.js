/** Espera o script do leitor ligar a página atual, as fontes e o fim da transição. */
export async function ready(page) {
  await page.locator('[data-reader][data-ready]').waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.waitForFunction(
    () => !document.getAnimations().some((a) => a.effect?.pseudoElement?.startsWith('::view-transition')),
  );
}

export async function openReader(page, url) {
  await page.goto(url);
  await ready(page);
}

/** Troca a área de transferência por uma lista em memória. Chamar antes de `goto`. */
export async function stubClipboard(page) {
  await page.addInitScript(() => {
    window.__copied = [];
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text) => void window.__copied.push(text) },
    });
  });
}

export function copied(page) {
  return page.evaluate(() => window.__copied.at(-1));
}

/** Deslize horizontal com eventos de ponteiro do tipo toque (funciona nos dois motores). */
export async function swipe(page, { from, to, y = 450, duration = 200 }) {
  await page.evaluate(
    async ({ from, to, y, duration }) => {
      const target = document.elementFromPoint(from, y) ?? document.body;
      const send = (type, x) =>
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerId: 7,
            pointerType: 'touch',
            isPrimary: true,
            clientX: x,
            clientY: y,
          }),
        );
      const steps = 8;
      send('pointerdown', from);
      for (let step = 1; step <= steps; step += 1) {
        await new Promise((resolve) => setTimeout(resolve, duration / steps));
        send('pointermove', from + ((to - from) * step) / steps);
      }
      send('pointerup', to);
    },
    { from, to, y, duration },
  );
}
