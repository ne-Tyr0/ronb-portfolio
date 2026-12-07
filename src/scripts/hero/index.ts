// Starts the hero scene after first paint. The scene is one chunk for both modes and handles the switch
// itself (a morph, not a reload). Without WebGL, or with WebGL only in software, the static hero stays:
// name, labels and the print.
const hero = document.querySelector<HTMLElement>('[data-hero]');
if (hero) {
  const afterPaint = (fn: () => void) =>
    'requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 200);
  afterPaint(async () => {
    const { start, fontsReady } = await import('./scene');
    await Promise.all([document.fonts.ready, fontsReady()]);
    start(hero);
  });
}
