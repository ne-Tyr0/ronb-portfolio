// The back cover's gravity well. The page's own grid (its twelve columns and a row every --space-8) is drawn on
// a canvas behind the cover and bends toward a mass at the pointer. Pointing lends it a little mass; holding
// grows a black hole (to full in --well-grow): the grid sinks toward it, and the letters of the closing line
// are pulled in, stretched along the pull as they near it, and swallowed at its edge. Letting go, it evaporates
// (--well-fade) and every letter springs back to its place on the hero's lens spring. On touch a tap drops a
// hole that grows and evaporates by itself; the button does the same for the keyboard. In still mode
// (Save-Data, slow connections, reduced motion) none of this runs and the cover keeps its CSS guides.
import { stillMotion, onModeChange } from '../../scripts/mode';
import { time, token } from '../../scripts/tokens';

const TAU = Math.PI * 2;
const G = 6.75e7; // pull on a letter, px³/s² at full mass: a letter within about 250 px of a full hole falls in
const SOFT = 40; // px: a softened core (Plummer's), so the pull fades to nothing at the centre instead of flinging
const LEAN = 0.004; // the share of the pull a pointer alone lends the letters: a lean of a few px, no more
const TIDE = 4.3e5; // stretch along the pull: three times long at 60 px from a full hole
const BEND = 7600; // how far the grid sinks toward the mass at full mass: about 55 px at 100 px away
const BEND_SOFT = 60; // px: the dip's smooth core, so a pointer alone dents the grid without a cusp
const HOVER = 0.12; // the mass a pointer alone lends
const HOLE_MIN = 8; // the hole's radius, px, from barely there to full
const HOLE_GROW = 18;
const FOLLOW = 0.08; // s: how closely the mass trails the pointer

interface Letter {
  el: HTMLElement;
  born: number; // 0 to 1: a letter given back by the hole grows to its size on the way home
  rank: number; // its place in the queue of letters the hole gives back
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  caught: boolean;
}

export function well(root: HTMLElement) {
  if (stillMotion()) return;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-field]');
  const ctx = canvas?.getContext('2d');
  const head = root.querySelector<HTMLElement>('[data-head]');
  const line = root.querySelector<HTMLElement>('[data-letters]');
  if (!canvas || !ctx || !head || !line) return;
  root.toggleAttribute('data-running', true);

  const letters: Letter[] = [...line.querySelectorAll<HTMLElement>('.ch')].map((el) => ({
    el,
    hx: 0,
    hy: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    caught: false,
    born: 1,
    rank: 0,
  }));
  const w0 = TAU / (time('--spring-lens') / 1000);
  const zeta = 1 - (parseFloat(token('--spring-lens-bounce')) || 0);
  const grow = time('--well-grow') / 1000;
  const fade = time('--well-fade') / 1000;
  const give = time('--well-give');

  let W = 0;
  let H = 0;
  let dpr = 1;
  let cols: number[] = [];
  let rows: number[] = [];
  let colours = { rule: '', accent: '', ground: '' };
  let mx = 0;
  let my = 0;
  let tx = 0;
  let ty = 0;
  let M = 0;
  let want: 'idle' | 'hover' | 'hold' | 'pulse' = 'idle';
  let pulseAt = 0;
  let giving = 0; // when the hole began giving letters back (ms), 0 when it is not
  let gx = 0; // where it gives them back from: where it was when it began to evaporate
  let gy = 0;
  let frame = 0;
  let last = 0;
  let visible = false;

  const paint = () => {
    const cs = getComputedStyle(root);
    colours = {
      rule: cs.getPropertyValue('--c-rule').trim(),
      accent: cs.getPropertyValue('--c-accent').trim(),
      ground: cs.getPropertyValue('--c-ground').trim(),
    };
  };

  // The grid as the page lays it out: both edges of every column, and rows up from the base line.
  const measure = () => {
    const r = root.getBoundingClientRect();
    if (!r.width) return false;
    W = r.width;
    H = r.height;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const hs = getComputedStyle(head);
    const hr = head.getBoundingClientRect();
    const tracks = hs.gridTemplateColumns.split(' ').map(parseFloat);
    const gap = parseFloat(hs.columnGap) || 0;
    let x = hr.left - r.left + (parseFloat(hs.paddingLeft) || 0);
    cols = [];
    for (const t of tracks) {
      cols.push(x, x + t);
      x += t + gap;
    }
    const step = parseFloat(token('--space-8')) * parseFloat(getComputedStyle(document.documentElement).fontSize);
    rows = [];
    for (let y = H - step; y > 0; y -= step) rows.push(y);
    // Each letter's home is where the line sets it: read with the letters' own transforms off for a moment.
    const kept = letters.map((l) => l.el.style.transform);
    for (const l of letters) l.el.style.transform = '';
    for (const l of letters) {
      const b = l.el.getBoundingClientRect();
      l.hx = b.left + b.width / 2 - r.left;
      l.hy = b.top + b.height / 2 - r.top;
    }
    letters.forEach((l, i) => (l.el.style.transform = kept[i] ?? ''));
    return true;
  };

  const sink = (px: number, py: number): [number, number] => {
    if (M < 0.002) return [px, py];
    const dx = mx - px;
    const dy = my - py;
    const r = Math.hypot(dx, dy) || 1;
    const k = Math.min((BEND * M) / (r * r + BEND_SOFT * BEND_SOFT), 0.9);
    return [px + dx * k, py + dy * k];
  };

  const radius = () => HOLE_MIN + HOLE_GROW * Math.min(M, 1);

  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 1;
    ctx.strokeStyle = colours.rule;
    ctx.beginPath();
    for (const x of cols) {
      for (let y = 0; y <= H; y += 8) {
        const [sx, sy] = sink(x, y);
        if (y === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
    }
    for (const y of rows) {
      for (let x = 0; x <= W; x += 8) {
        const [sx, sy] = sink(x, y);
        if (x === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
    }
    ctx.stroke();
    // The hole itself shows only past what a pointer lends: pointing bends the grid, holding makes the hole.
    const show = Math.min(1, Math.max(0, (M - HOVER) / 0.15));
    if (show > 0) {
      const R = radius();
      const glow = ctx.createRadialGradient(mx, my, R, mx, my, R * 4);
      glow.addColorStop(0, colours.accent);
      glow.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.22 * Math.min(M, 1) * show;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(mx, my, R * 4, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = show;
      ctx.fillStyle = colours.ground;
      ctx.strokeStyle = colours.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(mx, my, R, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  };

  const step = (dt: number) => {
    // The mass: grows while held, a little while pointing, evaporates otherwise; a pulse grows then evaporates.
    // A tap or the button: the hole grows to full a little faster than a press would, holds until --well-grow
    // has passed, then evaporates like a press let go.
    if (want === 'pulse' && performance.now() - pulseAt > grow * 1000) want = 'idle';
    const goal = want === 'hold' || want === 'pulse' ? 1 : want === 'hover' ? HOVER : 0;
    const rise = want === 'pulse' ? grow * 0.6 : grow;
    M = goal > M ? Math.min(goal, M + dt / rise) : Math.max(goal, M - dt / fade);
    // Held, the hole goes where the pointer goes; let go, it stays and evaporates where it is.
    if (want === 'hold' || want === 'pulse' || M <= HOVER + 0.01) {
      const k = 1 - Math.exp(-dt / FOLLOW);
      mx += (tx - mx) * k;
      my += (ty - my) * k;
    }
    const R = radius();
    const ml = M <= HOVER ? (M / HOVER) * LEAN : LEAN + ((M - HOVER) / (1 - HOVER)) * (1 - LEAN);
    // Evaporating, the hole gives the letters back one at a time in reading order, so the line rebuilds itself.
    const t = performance.now();
    if (M >= 0.25) giving = 0;
    else if (!giving && letters.some((l) => l.caught)) {
      giving = t;
      gx = mx;
      gy = my;
      let k = 0;
      for (const l of letters) if (l.caught) l.rank = k++;
    }
    let moving = false;
    for (const l of letters) {
      if (l.caught) {
        if (giving && t >= giving + l.rank * give) {
          // Given back: out from where the hole was, small, to spring home and grow on the way.
          l.caught = false;
          l.x = gx - l.hx;
          l.y = gy - l.hy;
          l.vx = l.vy = 0;
          l.born = 0;
        } else {
          l.el.style.transform = `translate(${mx - l.hx}px, ${my - l.hy}px) scale(0)`;
          moving = true;
          continue;
        }
      }
      const px = l.hx + l.x;
      const py = l.hy + l.y;
      const dx = mx - px;
      const dy = my - py;
      const r = Math.hypot(dx, dy) || 1;
      const g = (G * ml) / (r * r + SOFT * SOFT) ** 1.5;
      const ax = -w0 * w0 * l.x - 2 * zeta * w0 * l.vx + g * dx;
      const ay = -w0 * w0 * l.y - 2 * zeta * w0 * l.vy + g * dy;
      l.born = Math.min(1, l.born + dt / fade);
      l.vx += ax * dt;
      l.vy += ay * dt;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      if ((want === 'hold' || want === 'pulse') && r < R + 6) {
        l.caught = true;
        l.el.style.transform = `translate(${mx - l.hx}px, ${my - l.hy}px) scale(0)`;
        moving = true;
        continue;
      }
      const s = ml > 0.05 ? 1 + Math.min(2, (TIDE * ml) / (r * r * r)) : 1;
      const b = 0.2 + 0.8 * l.born;
      const a = (Math.atan2(dy, dx) * 180) / Math.PI;
      // Home once it is within a third of a pixel and all but stopped: the rest would not show.
      const still = Math.abs(l.x) + Math.abs(l.y) < 0.3 && Math.abs(l.vx) + Math.abs(l.vy) < 2 && l.born === 1;
      if (still && M === 0) {
        l.x = l.y = l.vx = l.vy = 0;
        l.el.style.transform = '';
      } else {
        moving = true;
        l.el.style.transform =
          s > 1.001 || b < 1
            ? `translate(${l.x.toFixed(2)}px, ${l.y.toFixed(2)}px) rotate(${a.toFixed(1)}deg) scale(${(s * b).toFixed(3)}, ${(b / Math.sqrt(s)).toFixed(3)}) rotate(${(-a).toFixed(1)}deg)`
            : `translate(${l.x.toFixed(2)}px, ${l.y.toFixed(2)}px)`;
      }
    }
    return moving || M > 0 || want !== 'idle';
  };

  const loop = (t: number) => {
    const dt = Math.min((t - last) / 1000, 1 / 30);
    last = t;
    // Two half steps a frame keep the springs steady when a frame runs long.
    const on = step(dt / 2) && step(dt / 2);
    draw();
    frame = on && visible ? requestAnimationFrame(loop) : 0;
  };
  const wake = () => {
    if (frame || !visible) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  };

  const local = (e: PointerEvent) => {
    const r = root.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const onControl = (e: Event) => e.target instanceof Element && !!e.target.closest('a, button, input');
  const jump = (x: number, y: number) => {
    tx = mx = x;
    ty = my = y;
  };

  root.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    [tx, ty] = local(e);
    if (want === 'idle') {
      if (M === 0) [mx, my] = [tx, ty];
      want = 'hover';
    }
    wake();
  });
  root.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'touch' && want === 'hover') want = 'idle';
  });
  let down = { x: 0, y: 0, t: 0 };
  root.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || onControl(e)) return;
    const [x, y] = local(e);
    if (e.pointerType === 'touch') {
      down = { x, y, t: performance.now() };
      return;
    }
    e.preventDefault();
    root.setPointerCapture(e.pointerId);
    [tx, ty] = [x, y];
    want = 'hold';
    wake();
  });
  root.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch') {
      const [x, y] = local(e);
      if (onControl(e) || Math.hypot(x - down.x, y - down.y) > 10 || performance.now() - down.t > 500) return;
      jump(x, y);
      want = 'pulse';
      pulseAt = performance.now();
      wake();
      return;
    }
    if (want === 'hold') want = 'hover';
  });
  root.addEventListener('lostpointercapture', () => {
    if (want === 'hold') want = 'idle';
  });
  root.querySelector<HTMLButtonElement>('[data-drop]')?.addEventListener('click', () => {
    const r = root.getBoundingClientRect();
    const b = line.getBoundingClientRect();
    jump(b.left + b.width / 2 - r.left, b.top + b.height / 2 - r.top);
    want = 'pulse';
    pulseAt = performance.now();
    wake();
  });

  paint();
  onModeChange(() => {
    paint();
    draw();
  });
  new ResizeObserver(() => {
    if (measure()) draw();
  }).observe(root);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && measure()) {
      draw();
      if (want !== 'idle' || M > 0) wake();
    }
  }).observe(root);
}
