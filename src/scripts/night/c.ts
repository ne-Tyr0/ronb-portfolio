// Night remaster draft C, Photo lab: Day is the sun print; Night is the darkroom where the plates are made,
// under an amber safelight. Three things you can handle:
// - The loupe: point at any plate and a round magnifier follows, as on a light table (fine pointers).
// - The drying line: the crew card hangs from a clip on a line across the profile; brush past it and it swings,
//   or take it and let go. Touch: tap it.
// - The hero as the night plate: a 5 x 5 reseau of crosses over the sky, like the reseau plate in the Apollo
//   cameras, and edge printing along the film's rebate.
// Day hides all of it; still mode keeps the loupe and hangs the card without swinging.
import { getMode, onModeChange, stillMotion } from '../mode';
import { time } from '../tokens';

const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

export function start(): void {
  const still = stillMotion();

  // The reseau and the edge print on the hero.
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  if (hero) {
    const reseau = document.createElement('div');
    reseau.className = 'c-reseau';
    reseau.setAttribute('aria-hidden', 'true');
    reseau.append(...Array.from({ length: 25 }, () => document.createElement('i')));
    const edge = document.createElement('p');
    edge.className = 'c-edge label';
    edge.setAttribute('aria-hidden', 'true');
    edge.innerHTML = '<span>RA · Night plate 01</span><span>Thin disk, traced</span><span>▸ 01</span>';
    hero.append(reseau, edge);
  }

  // The loupe.
  const loupe = document.createElement('div');
  loupe.className = 'c-loupe';
  loupe.setAttribute('aria-hidden', 'true');
  const glass = document.createElement('div');
  glass.className = 'c-glass';
  loupe.append(glass);
  document.body.append(loupe);
  let D = 0, Z = 2.5, held: HTMLElement | null = null, box: DOMRect | null = null;
  const measureLoupe = () => {
    const cs = getComputedStyle(loupe);
    D = parseFloat(cs.width) || 176;
    Z = parseFloat(cs.getPropertyValue('--loupe-zoom')) || 2.5;
  };
  const pick = (fig: HTMLElement) => {
    held = fig;
    box = fig.getBoundingClientRect();
    const copy = fig.cloneNode(true) as HTMLElement;
    copy.style.width = `${box.width}px`;
    copy.style.height = `${box.height}px`;
    glass.replaceChildren(copy);
    measureLoupe();
    loupe.dataset.on = '';
  };
  const drop = () => {
    held = null;
    delete loupe.dataset.on;
  };
  const aim = (x: number, y: number) => {
    if (!held || !box) return;
    loupe.style.transform = `translate(${x - D / 2}px, ${y - D / 2}px)`;
    const c = glass.firstElementChild as HTMLElement | null;
    if (c) c.style.transform = `translate(${D / 2 - (x - box.left) * Z}px, ${D / 2 - (y - box.top) * Z}px) scale(${Z})`;
  };
  document.querySelectorAll<HTMLElement>('main .fig').forEach((fig) => {
    // Each plate carries its own reseau, three by three, so the loupe magnifies it with the plate.
    const r = document.createElement('div');
    r.className = 'c-reseau c-small';
    r.setAttribute('aria-hidden', 'true');
    r.append(...Array.from({ length: 9 }, () => document.createElement('i')));
    fig.append(r);
    fig.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || !fine() || getMode() !== 'night') return;
      pick(fig);
      aim(e.clientX, e.clientY);
    });
    fig.addEventListener('pointermove', (e) => {
      if (held !== fig) return;
      box = fig.getBoundingClientRect();
      aim(e.clientX, e.clientY);
    });
    fig.addEventListener('pointerleave', drop);
  });
  addEventListener('scroll', drop, { passive: true });

  // The drying line and the card on it.
  const profile = document.querySelector<HTMLElement>('#profile');
  const card = document.querySelector<HTMLElement>('#crew-card');
  if (!profile || !card) return;
  const ns = 'http://www.w3.org/2000/svg';
  const line = document.createElementNS(ns, 'svg');
  line.classList.add('c-line');
  line.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  line.append(path);
  profile.append(line);
  const clip = document.createElement('span');
  clip.className = 'c-clip';
  clip.setAttribute('aria-hidden', 'true');
  card.append(clip);

  const pegs = [0, 1].map(() => document.createElementNS(ns, 'circle'));
  pegs.forEach((p) => line.append(p));
  const sheet = profile.querySelector<HTMLElement>('.sheet');
  const hang = () => {
    // The line runs from the content's left edge to the sheet when the sheet stands beside the card (else to
    // the right edge), between two pegs; its sag is lowest mid-way. The card's clip sits on it, so the line is
    // placed where its curve passes through the clip.
    const pr = profile.getBoundingClientRect();
    const cs = getComputedStyle(profile);
    const left = parseFloat(cs.paddingLeft) || 0, right = parseFloat(cs.paddingRight) || 0;
    const cr = card.getBoundingClientRect();
    const sr = sheet?.getBoundingClientRect();
    const beside = sr && sr.left > cr.right;
    const w = beside ? sr.left - pr.left - left - (parseFloat(cs.columnGap) || 0) : pr.width - left - right;
    const sag = parseFloat(getComputedStyle(line).getPropertyValue('--sag')) || 20;
    const t = Math.min(Math.max((cr.left + cr.width / 2 - pr.left - left) / w, 0), 1);
    const dip = 4 * sag * t * (1 - t); // the quadratic's depth at the clip
    const clipY = card.offsetTop - clip.offsetHeight / 2;
    line.setAttribute('viewBox', `0 0 ${w} ${sag + 2}`);
    line.style.width = `${w}px`;
    line.style.height = `${sag + 2}px`;
    line.style.left = `${left}px`;
    line.style.top = `${clipY - dip}px`;
    path.setAttribute('d', `M0 1 Q ${w / 2} ${2 * sag + 1} ${w} 1`);
    pegs.forEach((p, i) => {
      p.setAttribute('cx', String(i * w));
      p.setAttribute('cy', '1');
    });
  };
  addEventListener('resize', hang);
  document.fonts.ready.then(hang);
  hang();

  // The swing: a pendulum from the clip, lightly damped. theta is the card's lean, positive to the right.
  const period = (time('--spring-lens') || 1400) / 1000;
  const w0 = (2 * Math.PI) / period, zeta = 0.09;
  let theta = 0, vel = 0, raf = 0, prev = 0, drag: { id: number } | null = null, lastX = 0, lastT = 0;
  const pivot = () => {
    const r = card.getBoundingClientRect();
    // The rotation's origin is the clip, at the card's top centre; this ignores the lean, which is small there.
    return { x: r.left + r.width / 2, y: r.top };
  };
  // By Day the card keeps its own tilt: the swing never writes there.
  const show = () => {
    if (getMode() === 'night') card.style.transform = `rotate(${-theta}rad)`;
    else card.style.removeProperty('transform');
  };
  const step = (now: number) => {
    raf = 0;
    const dt = Math.min(now - (prev || now), 40) / 1000;
    prev = now;
    if (!drag) {
      for (let i = 0; i < 4; i++) {
        const h = dt / 4;
        vel += (-w0 * w0 * Math.sin(theta) - 2 * zeta * w0 * vel) * h;
        theta += vel * h;
      }
    }
    show();
    if (drag || Math.abs(theta) > 0.0008 || Math.abs(vel) > 0.002) kick();
    else prev = 0;
  };
  const kick = () => {
    if (!raf && !still) raf = requestAnimationFrame(step);
  };
  const push = (v: number) => {
    vel = Math.max(-2.4, Math.min(2.4, vel + v));
    kick();
  };
  card.addEventListener('pointermove', (e) => {
    if (drag || e.pointerType !== 'mouse' || getMode() !== 'night') return;
    push(e.movementX * 0.012);
  });
  card.addEventListener('pointerdown', (e) => {
    if (still || getMode() !== 'night' || (e.target instanceof Element && e.target.closest('a'))) return;
    if (e.pointerType !== 'mouse') {
      const r = card.getBoundingClientRect();
      push(((e.clientX - r.left) / r.width - 0.5) * 2.2);
      return;
    }
    if (e.button !== 0) return;
    e.preventDefault();
    card.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId };
    lastX = theta;
    lastT = performance.now();
    card.dataset.held = '';
    kick();
  });
  card.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = pivot();
    const next = Math.max(-1, Math.min(1, Math.atan2(e.clientX - p.x, Math.max(e.clientY - p.y, 1))));
    const now = performance.now();
    vel = (next - lastX) / Math.max((now - lastT) / 1000, 0.008);
    lastX = next;
    lastT = now;
    theta = next;
  });
  const letGo = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    delete card.dataset.held;
    vel = Math.max(-4, Math.min(4, vel));
    kick();
  };
  card.addEventListener('pointerup', letGo);
  card.addEventListener('pointercancel', letGo);
  onModeChange(() => {
    theta = vel = 0;
    show();
    drop();
    requestAnimationFrame(hang);
  });
  show();
}
