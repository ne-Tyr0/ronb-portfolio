// The orbit plate: the visitor throws a body around the focus and it keeps Kepler's time. Press anywhere on the
// plate to put the body there, drag the way it should fly (the longer the line, the faster), let go; on touch,
// grab the body itself, so a finger elsewhere on the plate still scrolls the page. While
// aiming, the orbit it will fly is drawn dashed. Bound orbits get twelve marks at equal times and the slice swept
// since the last mark is hatched (equal times, equal areas). Too slow near the focus and it falls in; too fast
// and it escapes; either way the clock comes back. Burns change the speed where the body is, as a real burn does.
// Runs while the plate is on screen; in still mode (Save-Data, slow connections, reduced motion) the body steps
// once a second.
import { elements, ellipse, at, velocity, conic, sweep, marks, type Orbit } from './kepler';
import { stillMotion, getMode } from '../../scripts/mode';

const TAU = Math.PI * 2;
const A0 = 70; // the clock: the hero's orbit, e 0.55, one turn a minute
const E0 = 0.55;
const T0 = 60;
const MU = (TAU * TAU * A0 ** 3) / (T0 * T0);
const W = 250; // plate width in drawing units; the height follows the plate's shape
const HOLE = 6; // the focus's radius: a body closer than this has fallen in
const THROW = 0.15; // speed per unit of drag, per second
const TRAILS = 4;
const BACK = 8; // s: a bound body off the plate is waited for if it is back within this
const SVGNS = 'http://www.w3.org/2000/svg';
const f = (v: number) => v.toFixed(2);

// root is the whole footer: the plate and the buttons beside it.
export function plate(root: HTMLElement) {
  const svg = root.querySelector<SVGSVGElement>('[data-orbit-plate] svg')!;
  const q = <T extends Element>(s: string) => root.querySelector<T>(s)!;
  const orbitPath = q<SVGPathElement>('[data-orbit-line]');
  const apsides = q<SVGPathElement>('[data-apsides]');
  const empty = q<SVGPathElement>('[data-empty]');
  const marksG = q<SVGGElement>('[data-marks]');
  const swept = q<SVGPathElement>('[data-swept]');
  const trails = q<SVGGElement>('[data-trails]');
  const predict = q<SVGPathElement>('[data-predict]');
  const arrow = q<SVGGElement>('[data-arrow]');
  const shaft = q<SVGLineElement>('[data-shaft]');
  const head = q<SVGPathElement>('[data-head]');
  const body = q<SVGCircleElement>('[data-body]');
  const readout = q<HTMLElement>('[data-readout]');
  const status = q<HTMLElement>('[data-status]');
  const grab = q<HTMLElement>('[data-grab]');

  let H = 200;
  let reach = 400;
  let orbit: Orbit;
  let mode: 'clock' | 'free' | 'aim' | 'gone' = 'clock';
  let frame = 0;
  let timer = 0;
  let visible = false;
  let shown = '';
  let lap: number | null = null; // which turn the body is on, to catch a pass through the focus between frames
  let x0 = 0;
  let k = 1; // px per drawing unit
  const now = () => performance.now() / 1000;

  // The drawing keeps square units whatever the plate's shape; the focus sits so the clock's orbit is centred.
  const layout = () => {
    const r = svg.getBoundingClientRect();
    if (!r.width) return;
    H = (W * r.height) / r.width;
    reach = Math.hypot(W, H);
    x0 = -(W / 2 + A0 * E0);
    k = r.width / W;
    svg.setAttribute('viewBox', `${f(x0)} ${f(-H / 2)} ${W} ${f(H)}`);
  };
  const toPlate = (e: PointerEvent) => {
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  const say = (s: string) => {
    if (status.textContent !== s) status.textContent = s;
  };
  const read = (o: Orbit) => {
    const T = o.period;
    const per = T < 100 ? `${T.toFixed(1)} s` : T < 3600 ? `${(T / 60).toFixed(1)} min` : `${(T / 3600).toFixed(1)} h`;
    const s = o.bound ? `e ${o.e.toFixed(2)} · T ${per}` : `e ${o.e.toFixed(2)} · escaping`;
    if (s !== shown) readout.textContent = shown = s;
  };

  // The orbit's drawing: its line, the line of apsides through both foci, the empty focus, the twelve marks.
  const draw = (o: Orbit, clock: boolean) => {
    lap = null;
    orbitPath.setAttribute('d', conic(o, reach));
    marksG.replaceChildren();
    if (o.bound) {
      const c = o.e * o.a;
      const ux = Math.cos(o.w);
      const uy = Math.sin(o.w);
      apsides.setAttribute('d', `M${f(ux * o.q)} ${f(uy * o.q)}L${f(-ux * o.a * (1 + o.e))} ${f(-uy * o.a * (1 + o.e))}`);
      const ex = -2 * c * ux;
      const ey = -2 * c * uy;
      empty.setAttribute('d', `M${f(ex - 3)} ${f(ey)}h6M${f(ex)} ${f(ey - 3)}v6`);
      for (const m of marks(o, 12, 3, 5)) {
        const l = document.createElementNS(SVGNS, 'line');
        l.setAttribute('class', m.k % 3 ? 'tick' : 'tick major');
        l.setAttribute('x1', f(m.x1));
        l.setAttribute('y1', f(m.y1));
        l.setAttribute('x2', f(m.x2));
        l.setAttribute('y2', f(m.y2));
        marksG.append(l);
        if (clock && m.k % 3 === 0) {
          const t = document.createElementNS(SVGNS, 'text');
          t.setAttribute('class', 'num');
          t.setAttribute('font-size', '8');
          t.setAttribute('x', f(m.x + m.nx * 15 * Math.sign(m.nx * m.x + m.ny * m.y || 1)));
          t.setAttribute('y', f(m.y + m.ny * 15 * Math.sign(m.nx * m.x + m.ny * m.y || 1)));
          t.textContent = String(m.k * 5).padStart(2, '0');
          marksG.append(t);
        }
      }
    } else {
      apsides.setAttribute('d', '');
      empty.setAttribute('d', '');
    }
    read(o);
  };

  // The orbit just left stays on the plate, faint, like earlier lines on a drawing (the clock's too).
  const keepTrail = () => {
    if ((mode !== 'free' && mode !== 'clock') || !orbit) return;
    const p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', conic(orbit, reach));
    trails.prepend(p);
    while (trails.children.length > TRAILS) trails.lastElementChild?.remove();
  };

  const clock = () => {
    const s = (Date.now() / 1000) % T0;
    orbit = ellipse(MU, A0, E0, 0, -1, (TAU * s) / T0, now());
    mode = 'clock';
    root.dataset.state = 'clock';
    draw(orbit, true);
    say('One orbit a minute, on your clock');
    tick();
  };

  // The body, and the handle a finger grabs it by.
  const place = (x: number, y: number) => {
    body.setAttribute('transform', `translate(${f(x)} ${f(y)})`);
    grab.style.transform = `translate(${f((x - x0) * k)}px, ${f((y + H / 2) * k)}px) translate(-50%, -50%)`;
  };

  const gone = (why: 'in' | 'out' | 'lost') => {
    mode = 'gone';
    root.dataset.state = why === 'in' ? 'fell' : 'escaped';
    swept.setAttribute('d', '');
    say(
      why === 'in'
        ? getMode() === 'night'
          ? 'Swallowed by the hole'
          : 'Fell into the focus'
        : why === 'out'
          ? 'Escaped'
          : 'A long orbit: lost off the plate',
    );
    window.setTimeout(() => {
      if (mode === 'gone') clock();
    }, 1800);
  };

  // One step: where the body is now, the hatched slice since the last mark, falling in or getting away.
  const tick = () => {
    if (mode !== 'clock' && mode !== 'free') return;
    const p = at(orbit, now());
    const l = Math.floor(p.mean / TAU); // the turn changes at each pass of the near point
    const passed = orbit.q < HOLE && lap !== null && l !== lap;
    lap = l;
    if (p.r < HOLE || passed) {
      place(0, 0);
      gone('in');
      return;
    }
    place(p.x, p.y);
    if (orbit.bound) {
      const step = TAU / 12;
      swept.setAttribute('d', sweep(orbit, Math.floor(p.mean / step) * step, p.mean));
    } else swept.setAttribute('d', '');
    // Off the plate and moving away: unbound, it has escaped; bound, it is waited for only if it is back soon.
    const off = p.x < x0 - 10 || p.x > x0 + W + 10 || Math.abs(p.y) > H / 2 + 10;
    if (off) {
      const v = velocity(orbit, now());
      if (p.x * v.vx + p.y * v.vy > 0) {
        const mm = ((p.mean % TAU) + TAU) % TAU;
        if (!orbit.bound) gone('out');
        else if ((TAU - 2 * mm) / orbit.n > BACK) gone('lost');
      }
    }
  };

  const loop = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    if (!visible) return;
    tick();
    if (stillMotion()) timer = window.setTimeout(loop, 1000 - (Date.now() % 1000));
    else frame = requestAnimationFrame(loop);
  };

  // Aiming: press puts the body there, the drag is its velocity, release throws.
  let start = { x: 0, y: 0 };
  let aimed: Orbit | null = null;
  const aim = (e: PointerEvent) => {
    const c = toPlate(e);
    const vx = (c.x - start.x) * THROW;
    const vy = (c.y - start.y) * THROW;
    aimed = elements({ x: start.x, y: start.y, vx, vy }, MU, now());
    predict.setAttribute('d', conic(aimed, reach));
    const len = Math.hypot(c.x - start.x, c.y - start.y);
    arrow.style.display = len > 2 ? '' : 'none';
    shaft.setAttribute('x1', f(start.x));
    shaft.setAttribute('y1', f(start.y));
    shaft.setAttribute('x2', f(c.x));
    shaft.setAttribute('y2', f(c.y));
    const ang = (Math.atan2(c.y - start.y, c.x - start.x) * 180) / Math.PI;
    head.setAttribute('transform', `translate(${f(c.x)} ${f(c.y)}) rotate(${f(ang)})`);
    read(aimed);
    say(aimed.q < HOLE ? 'Falls in' : aimed.bound ? 'Let go to throw' : 'Escapes');
  };
  const begin = (e: PointerEvent, el: Element, x: number, y: number) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    keepTrail();
    start = { x, y };
    mode = 'aim';
    root.dataset.state = 'aim';
    swept.setAttribute('d', '');
    marksG.replaceChildren();
    orbitPath.setAttribute('d', '');
    apsides.setAttribute('d', '');
    empty.setAttribute('d', '');
    place(x, y);
    aim(e);
  };
  // A mouse or pen presses anywhere and the body goes there. A finger on the plate scrolls the page as anywhere
  // else; it throws by grabbing the body itself, from where it is.
  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    let { x, y } = toPlate(e);
    const r = Math.hypot(x, y);
    if (r < HOLE * 2) {
      // Never start inside the hole: out to its edge, in the direction pressed.
      const s = (HOLE * 2) / (r || 1);
      x = r ? x * s : HOLE * 2;
      y = r ? y * s : 0;
    }
    begin(e, svg, x, y);
  });
  grab.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || (mode !== 'clock' && mode !== 'free')) return;
    const p = at(orbit, now());
    begin(e, grab, p.x, p.y);
  });
  const release = (e: PointerEvent, cancel: boolean) => {
    if (mode !== 'aim') return;
    predict.setAttribute('d', '');
    arrow.style.display = 'none';
    if (cancel || !aimed) {
      clock();
      return;
    }
    const p = at(aimed, aimed.t0);
    const v = velocity(aimed, aimed.t0);
    orbit = elements({ x: p.x, y: p.y, vx: v.vx, vy: v.vy }, MU, now());
    mode = 'free';
    root.dataset.state = 'free';
    draw(orbit, false);
    say(orbit.q < HOLE ? 'Falling in' : orbit.bound ? 'Your orbit' : 'Escaping');
    void e;
    loop();
  };
  const move = (el: Element) => (e: PointerEvent) => {
    if (mode === 'aim' && el.hasPointerCapture(e.pointerId)) aim(e);
  };
  const up = (e: PointerEvent) => release(e, false);
  const cancel = (e: PointerEvent) => release(e, true);
  svg.addEventListener('pointermove', move(svg));
  grab.addEventListener('pointermove', move(grab));
  svg.addEventListener('pointerup', up);
  grab.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', cancel);
  grab.addEventListener('pointercancel', cancel);

  // Burns: ten percent faster or slower along the way the body is going, where it is now.
  root.querySelectorAll<HTMLButtonElement>('[data-burn]').forEach((b) =>
    b.addEventListener('click', () => {
      if (mode !== 'clock' && mode !== 'free') return;
      const t = now();
      const p = at(orbit, t);
      const v = velocity(orbit, t);
      const k = 1 + 0.1 * Number(b.dataset.burn);
      keepTrail();
      orbit = elements({ x: p.x, y: p.y, vx: v.vx * k, vy: v.vy * k }, MU, t);
      mode = 'free';
      root.dataset.state = 'free';
      draw(orbit, false);
      say(Number(b.dataset.burn) > 0 ? 'Burned prograde' : 'Burned retrograde');
      loop();
    }),
  );
  root.querySelector<HTMLButtonElement>('[data-reset]')?.addEventListener('click', () => {
    trails.replaceChildren();
    clock();
    loop();
  });

  layout();
  clock();
  new ResizeObserver(() => {
    layout();
    if (mode === 'clock' || mode === 'free') draw(orbit, mode === 'clock');
    tick();
  }).observe(svg);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    loop();
  }).observe(root);
}
