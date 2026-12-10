// Night seams, drafts (DESIGN.md "Night seams drafts"). Review only: folded in or deleted once the owner picks.
// - A Dusk, B Handover: the footer is sky like the hero, so the side rail is clear over it too: its ground
//   stops at the footer's top edge, and each part below that edge takes the sky's colours.
// - C One ground: the night only round the black hole, a darkness that follows the hole as you steer it and
//   always closes before the hero's foot, so the hero meets the sections on one ground.
// The styles are in src/styles/night/seams.css. Nothing here runs by Day's look: the CSS keys on the mode.
const draft = () => document.documentElement.dataset.seam ?? 'now';

export function start(): void {
  rail();
  well();
}

function rail(): void {
  const rail = document.querySelector<HTMLElement>('[data-rail]');
  const foot = document.querySelector<HTMLElement>('[data-footer]');
  if (!rail || !foot) return;
  const items = [...rail.querySelectorAll<HTMLElement>('[data-item]')];
  let mids: number[] = [];
  const place = () => {
    mids = items.map((el) => {
      const r = el.getBoundingClientRect();
      return r.top + r.height / 2;
    });
  };
  let raf = 0;
  const paint = () => {
    raf = 0;
    const top = Math.min(Math.max(foot.getBoundingClientRect().top, 0), innerHeight);
    rail.style.setProperty('--foot-edge', `${innerHeight - top}px`);
    items.forEach((el, i) => el.toggleAttribute('data-on-foot', (mids[i] ?? 0) > top));
  };
  const queue = () => {
    if (!raf) raf = requestAnimationFrame(paint);
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', () => {
    place();
    queue();
  });
  place();
  paint();
}

function well(): void {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  const night = hero?.querySelector<HTMLElement>('.night');
  if (!hero || !night) return;
  const el = document.createElement('div');
  el.className = 'seam-well';
  el.setAttribute('aria-hidden', 'true');
  night.append(el);
  const css = getComputedStyle(document.documentElement);
  const wide = parseFloat(css.getPropertyValue('--well-x')) || 1.7;
  const maxH = parseFloat(css.getPropertyValue('--well-max')) * parseFloat(css.fontSize) || 544; // rem to px
  // The element is drawn once at its largest and scaled, so following the hole moves a layer, never repaints.
  el.style.width = `${maxH * 2 * wide}px`;
  el.style.height = `${maxH * 2}px`;
  let last = '';
  hero.addEventListener('lens', (e) => {
    if (draft() !== 'c') return;
    const { x, y } = (e as CustomEvent<{ x: number; y: number; r: number }>).detail;
    // It closes before the hero's foot: no darker than the sections where the hero meets them.
    const reach = Math.max(Math.min(hero.clientHeight - y, maxH), maxH * 0.35);
    const k = reach / maxH;
    const key = `${Math.round(x)} ${Math.round(y)} ${k.toFixed(3)}`;
    if (key === last) return;
    last = key;
    el.style.transform = `translate(${x - maxH * wide}px, ${y - maxH}px) scale(${k})`;
    el.dataset.on = '';
  });
}
