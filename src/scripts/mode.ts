// The display mode lives on <html data-mode>. The inline script in Base.astro sets it before first paint;
// this module changes it later, saves the choice and tells listeners.
export type Mode = 'night' | 'day';
export const MODES: readonly Mode[] = ['night', 'day'];
const THEME: Record<Mode, string> = { night: '#07080c', day: '#13335f' }; // mirrors Base.astro

const root = document.documentElement;
const isMode = (v: unknown): v is Mode => typeof v === 'string' && (MODES as readonly string[]).includes(v);

export function getMode(): Mode {
  return isMode(root.dataset.mode) ? root.dataset.mode : 'night';
}

export function setMode(mode: Mode): void {
  if (mode === getMode()) return;
  root.dataset.mode = mode;
  try {
    localStorage.setItem('mode', mode);
  } catch {
    // Private browsing can refuse storage; the mode still applies for this visit.
  }
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = THEME[mode];
  root.dispatchEvent(new CustomEvent<Mode>('modechange', { detail: mode }));
  // Night sets the sections as a console, so a switch relays out the whole page: 70 to 90 ms on a slowed phone.
  // The sections follow the mode (data-layout) after the frame that paints the switch, so the tap answers first:
  // the colours change and the hero starts its morph, and the relayout lands one frame later.
  requestAnimationFrame(() =>
    setTimeout(() => {
      if (getMode() === mode) root.dataset.layout = mode;
    }),
  );
}

/** Subscribe to mode changes; returns the unsubscribe. */
export function onModeChange(fn: (mode: Mode) => void): () => void {
  const listener = (e: Event) => fn((e as CustomEvent<Mode>).detail);
  root.addEventListener('modechange', listener);
  return () => root.removeEventListener('modechange', listener);
}

export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Save-Data, 2G or reduced motion: draw the scene on demand only, no idle loop. */
export const stillMotion = (): boolean => root.dataset.motion === 'still';
