// Night remaster, Flight director: the page as a flight controller's console
// (DESIGN.md "Night remaster, built").
// - A command strip along the bottom, docked once you leave the hero (so the hero is laid out the same in both
//   modes): mission elapsed time since you arrived, where you are, a command line
//   (press / to type; help lists the commands) and UTC. Commands travel to sections, print the crew card, switch
//   the mode, and print the flight log: what this visit has done, timed from arrival, in the controllers' terms.
// - Brackets in the hero that track the black hole as you steer it (the scene reports where it is).
// - A lamp on each section's title row that lights once the section has been acquired (scrolled into view).
// Day hides all of it. Nothing is sent anywhere; the log lives in this page only.
import { getMode, onModeChange, setMode } from '../mode';
import { sections } from '../../data/sections';
import { card } from '../../data/profile';
import { missions } from '../../data/missions';

const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
const clock = (ms: number) => `${pad(ms / 3600000)}:${pad((ms / 60000) % 60)}:${pad((ms / 1000) % 60)}`;

export function start(): void {
  // Mission time counts from the page's start, or from liftoff when the logo intro counts down to it.
  let t0 = performance.now();
  document.addEventListener('intro-liftoff', () => (t0 = performance.now()));
  const met = () => `T+${clock(performance.now() - t0)}`;
  const utc = () => new Date().toISOString().slice(11, 19);
  const all = [{ n: '00', title: 'Contents', id: 'contents' }, ...sections];

  // A landmark of its own, so screen readers can find the console and skip past it.
  const wrap = document.createElement('aside');
  wrap.className = 'fd-console';
  wrap.setAttribute('aria-label', 'Flight console');
  // Both rows sit on the page's own grid, so the console's text lines up with the columns above it.
  wrap.innerHTML = `
    <div class="fd-outrow grid"><div class="fd-out" aria-live="polite"></div></div>
    <div class="fd-bar">
      <form class="fd-strip grid" autocomplete="off">
        <span class="fd-met label"></span>
        <span class="fd-loc label"></span>
        <label class="fd-line">
          <span class="sr-only">Console command</span>
          <span class="fd-prompt" aria-hidden="true">&gt;</span>
          <input class="fd-cmd" name="cmd" spellcheck="false" enterkeyhint="go" placeholder="Type help, or press /" />
        </label>
        <span class="fd-utc label"></span>
      </form>
    </div>`;
  document.body.append(wrap);
  const out = wrap.querySelector<HTMLElement>('.fd-out')!;
  const form = wrap.querySelector<HTMLFormElement>('form')!;
  const input = wrap.querySelector<HTMLInputElement>('.fd-cmd')!;
  const metEl = wrap.querySelector<HTMLElement>('.fd-met')!;
  const locEl = wrap.querySelector<HTMLElement>('.fd-loc')!;
  const utcEl = wrap.querySelector<HTMLElement>('.fd-utc')!;

  // The flight log: every event of this visit, timed from arrival.
  const log: string[] = [];
  const record = (what: string) => log.push(`${met()}  ${what}`);
  record('AOS · signal acquired');

  let fade = 0;
  const print = (lines: string[]) => {
    out.replaceChildren(
      ...lines.slice(-8).map((l) => {
        const p = document.createElement('p');
        p.textContent = l;
        return p;
      }),
    );
    out.dataset.on = '';
    clearTimeout(fade);
    fade = window.setTimeout(() => document.activeElement !== input && delete out.dataset.on, 9000);
  };

  const travel = (hash: string) => {
    const a = document.createElement('a');
    a.href = hash;
    a.hidden = true;
    document.body.append(a);
    a.click();
    a.remove();
  };
  const find = (word: string) =>
    all.find((s) => s.id === word || s.n === word.padStart(2, '0') || s.title.toLowerCase() === word);

  const history: string[] = [];
  let back = 0;
  const run = (raw: string) => {
    const cmd = raw.trim().toLowerCase().replace(/^go\s+/, '');
    if (!cmd) return;
    history.push(raw.trim());
    back = history.length;
    record(`CMD ${cmd}`);
    const echo = `> ${raw.trim()}`;
    const s = find(cmd);
    if (cmd === 'help') {
      print([
        echo,
        'missions, logbook, experiments, profile, transmit  (or 1 to 5): travel',
        'contents, top: travel    now: the mission in work',
        'whoami: the crew card    log: this flight    time: clocks',
        'day, night: switch the light    clear: clear the screen',
      ]);
    } else if (s) {
      print([echo, `GO · ${s.n} ${s.title.toUpperCase()}`]);
      travel(`#${s.id}`);
    } else if (cmd === 'top') {
      print([echo, 'GO · TOP']);
      travel('#');
    } else if (cmd === 'whoami') {
      print([echo, `${card.name} · ${card.role} · callsign ${card.callsign}`, `Now building: ${card.now}`]);
    } else if (cmd === 'now') {
      const m = missions.find((x) => x.name === card.now);
      print([echo, `Now building: ${card.now}`]);
      if (m) travel(`#m-${m.id}`);
    } else if (cmd === 'log') {
      print([echo, ...log]);
    } else if (cmd === 'time') {
      print([echo, `MET ${met()}    UTC ${utc()}`]);
    } else if (cmd === 'day' || cmd === 'night') {
      print([echo, `MODE ${cmd.toUpperCase()}`]);
      setMode(cmd);
    } else if (cmd === 'clear') {
      out.replaceChildren();
    } else {
      print([echo, `Unknown command: ${cmd}. Type help.`]);
    }
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    run(input.value);
    input.value = '';
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      back = Math.max(0, Math.min(history.length, back + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = history[back] ?? '';
    } else if (e.key === 'Escape') input.blur();
  });
  input.addEventListener('focus', () => out.childElementCount && (out.dataset.on = ''));
  // Leaving the strip folds the transcript away soon, so it never sits on the page being read.
  input.addEventListener('blur', () => {
    clearTimeout(fade);
    fade = window.setTimeout(() => delete out.dataset.on, 2500);
  });
  // A phone has no "/" key to press.
  if (!matchMedia('(pointer: fine)').matches) input.placeholder = 'Type help';
  addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement | null;
    if (e.key !== '/' || getMode() !== 'night' || t?.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    input.focus();
  });

  // Clocks, once a second.
  const tick = () => {
    metEl.textContent = met();
    utcEl.textContent = `UTC ${utc()}`;
  };
  tick();
  setInterval(tick, 1000);

  // Where you are: the section across the reading line. Each is logged and lit the first time.
  const seen = new Set<string>();
  // Above the sections: the hero, or on a page without one, the page's own name (its main's data-loc).
  const home = document.querySelector('[data-hero]') ? 'Hero' : (document.querySelector<HTMLElement>('main[data-loc]')?.dataset.loc ?? '');
  const loc = (s: (typeof all)[number] | undefined) => {
    locEl.textContent = s ? `LOC ${s.n} ${s.title.toUpperCase()}` : `LOC ${home.toUpperCase()}`.trim();
  };
  loc(undefined);
  const io = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        const s = all.find((x) => x.id === e.target.id);
        loc(s);
        e.target.toggleAttribute('data-acq', true);
        if (s && !seen.has(s.id)) {
          seen.add(s.id);
          record(`ACQ ${s.n} ${s.title.toUpperCase()}`);
        }
      }
    },
    { rootMargin: '-45% 0px -54% 0px' },
  );
  all.forEach((s) => {
    const el = document.getElementById(s.id);
    if (el) io.observe(el);
  });
  addEventListener('scroll', () => scrollY < innerHeight * 0.5 && loc(undefined), { passive: true });
  // A jump (End, a link, a reload far down) can carry every section past the reading line between two frames,
  // which the observer never reports: the strip read LOC HERO in the footer. Once the page is still, the
  // location is the last section whose top has crossed the reading line.
  const settle = () => {
    if (scrollY < innerHeight * 0.5) return loc(undefined);
    const line = innerHeight * 0.45;
    let at: (typeof all)[number] | undefined;
    for (const s of all) {
      const top = document.getElementById(s.id)?.getBoundingClientRect().top;
      if (top !== undefined && top <= line) at = s;
    }
    if (at) loc(at);
  };
  settle();
  addEventListener('scrollend', settle);
  onModeChange((m) => record(`MODE ${m.toUpperCase()}`));

  // The tracking brackets: sized to the disk around the hole, placed where the scene says it is.
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  if (hero) {
    const ret = document.createElement('div');
    ret.className = 'fd-reticle';
    ret.setAttribute('aria-hidden', 'true');
    ret.innerHTML = '<span></span><span></span><span></span><span></span><p class="label">TRK 01 · Thin disk</p>';
    hero.append(ret);
    const min = parseFloat(getComputedStyle(ret).getPropertyValue('--min')) || 112;
    let last = '';
    hero.addEventListener('lens', (e) => {
      const { x, y, r } = (e as CustomEvent<{ x: number; y: number; r: number }>).detail;
      const w = Math.max(min, r * 9.2), h = Math.max(min * 0.62, r * 5.2);
      const key = `${Math.round(x)} ${Math.round(y)} ${Math.round(w)}`;
      if (key === last) return;
      last = key;
      ret.style.width = `${w}px`;
      ret.style.height = `${h}px`;
      ret.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px)`;
      ret.dataset.on = '';
    });
  }

  // Docking: the strip stays below the fold while the hero's foot is where it would sit, comes up once the
  // hero has scrolled clear of it, and steps aside again over the footer. Focus inside the console (the / key, or Tab) brings it up at any time.
  const dock = (up: boolean) => wrap.toggleAttribute('data-docked', up);
  wrap.addEventListener('focusin', () => wrap.toggleAttribute('data-focus', true));
  wrap.addEventListener('focusout', () => wrap.toggleAttribute('data-focus', false));
  {
    // Checked once a frame while scrolling: a fast scroll can carry the hero's foot from below the screen to
    // above it in one step, which a visibility observer never reports.
    const root = getComputedStyle(document.documentElement);
    const strip = parseFloat(root.getPropertyValue('--fd-strip')) * parseFloat(root.fontSize) || 48; // rem to px
    let queued = false;
    // The footer is sky, like the hero (src/styles/night/seams.css), so the strip steps aside as the footer's
    // top reaches it and comes back above it: the console only ever sits over the console.
    const foot = document.querySelector<HTMLElement>('[data-footer]');
    const check = () => {
      queued = false;
      const inFoot = !!foot && foot.getBoundingClientRect().top <= innerHeight - strip;
      const past = !hero || hero.getBoundingClientRect().bottom <= innerHeight - strip + 1;
      dock(past && !inFoot);
    };
    const queue = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(check);
    };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    check();
  }
}
