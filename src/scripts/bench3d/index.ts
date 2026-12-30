// The bench (DESIGN.md "The bench"): one real place on dark felt, free to look round. The engine (Rust) moves the arm, Cael and the
// things; three.js draws them; this file is the pointer, the camera and who gets told what. Drawn only while something moves.
import { ACESFilmicToneMapping, BasicShadowMap, BoxGeometry, Fog, Group, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, type MeshStandardMaterial, type Object3D, PerspectiveCamera, Plane, Raycaster, Scene, Spherical, Texture, Vector2, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { phone } from '../tokens';
import { type Arm3, buildArm, type Look } from './arm';
import { buildCael, type Cael3 } from './cael';
import { alone } from './cords';
import { type Engine, FREE, HOLD, LOOP, OFFER, WORK, engine } from './engine';
import { sketch, type Ink } from './ink';
import { CLOTH, type Kind, laid, LAYOUTS, LOOK, LOOSE, MATS, swing, THINGS } from './layout.js';
import { buildDesktop } from './desktop';
import { desk } from './desk';
import { buildFolder } from './folder';
import { buildHandset, buildTools, GLASS, NOTES } from './handset';
import { buildJars } from './jars';
import { buildKeeps } from './keeps';
import { buildLaptop, mount } from './laptop';
import { desks, OPENS, type Opens } from './opens';
import { HOLDS, STILLS } from './stills.js';
import { LID, SCREEN } from './moves.js';
import { SHEET, SHEETS } from './leaves.js';
import { fuse, stuff, tone } from './make';
import { models } from './models';
import { paints } from './paint';
import { backdrop, fit as glaze, pane, PANE } from './pane';
import { cube3 } from './puzzles';
import { type Blots, contacts, ground as felt, lay, light, surfaces, type Which } from './room';
import { only, shades } from './shade';
import { sling } from './sling';
import { buildThings, extras, type Thing3, type Words } from './things';

/** What the cube is doing, for its buttons. */
export interface CubeSays {
  mode: 'yours' | 'scrambling' | 'solving' | 'thinking';
  step: number;
  total: number;
  solved: boolean;
}
/** The ink drawing the page shows while the bench is being built. */
export interface Drawing {
  img: HTMLImageElement;
  /** Asked when the bench is ready; done once the pen is through. False: there is no picture. */
  drawn(): Promise<boolean>;
}
export interface Say {
  /** What is going on: for the readout. */
  state(phase: number, kind: string | null, took: number): void;
  /** What the visitor is with now: a thing held up, the pass, Cael and the cube; or nothing. */
  focus(kind: string | null): void;
  cube(c: CubeSays): void;
  over(kind: string | null): void;
  /** The folder: which of its stops the visitor is at, of how many. */
  folder(at: number, of: number): void;
  /** The visitor is somewhere other than where they came in. */
  away(on: boolean): void;
  ready(): void;
}
export interface Bench3 {
  /** A thing, 'cael' or 'cube', by name. */
  pick(kind: string): void;
  back(): void;
  home(): void;
  paint(way: number): void;
  /** The folder's papers: on to the next stop (1), back one (-1); past the last, the pile again. */
  turn(by: number): void;
  /** What stands for the blog: on to its next post (1), or back one (-1). */
  next(by: number): void;
  scramble(): void;
  solve(): void;
  stop(): void;
  opening(): void;
}
const FOV = 24;
const T = Math.tan((FOV * Math.PI) / 360);
const inOut = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (x: number, a = 0, b = 1): number => Math.max(a, Math.min(b, x));
const rad = (d: number): number => (d * Math.PI) / 180;
/** Looking at a place: from how far, how steeply down, from which side; and how far up the picture it is moved, for the bar. */
interface View { at: Vector3; d: number; down: number; side: number; shift: number }

export async function startBench(stage: HTMLElement, canvas: HTMLCanvasElement, say: Say, first: { paint: number; words: Words; drawing?: Drawing }): Promise<Bench3> {
  const still = document.documentElement.dataset.motion === 'still';
  const params = new URLSearchParams(location.search);
  const rec = params.has('rec');
  const mark = (s: string): void => void (rec && performance.mark(`bench ${s}`));
  mark('start');
  const [e, shapes] = (await Promise.all([engine(), models(), document.fonts.load("600 40px 'Space Grotesk Variable'"), document.fonts.load("700 40px 'Space Mono'"), document.fonts.load("400 40px 'Space Mono'"), document.fonts.load("500 40px 'Jost Variable'")])) as unknown as [Engine, Awaited<ReturnType<typeof models>>];
  mark('engine, models and fonts');
  // Nothing shows through it, so the browser need not look.
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  if (!context) throw new Error('no WebGL');
  // The browser may take the graphics back, short of memory, and give them again: the pictures are gone then, so start over.
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  const r = new WebGLRenderer({ canvas, context, antialias: true });
  r.toneMapping = ACESFilmicToneMapping;
  r.toneMappingExposure = 1.16;
  r.shadowMap.enabled = true;
  r.shadowMap.type = BasicShadowMap;
  r.shadowMap.autoUpdate = false;
  r.localClippingEnabled = true;
  // Asking whether each one is sound makes the page wait for it: only while working on them.
  r.debug.checkShaderErrors = rec || import.meta.env.DEV;
  only(r);
  const scene = new Scene();
  const air = tone('--b3-air');
  scene.background = air;
  const fog = new Fog(air, 30, 90);
  scene.fog = fog;
  const ground = felt();
  const lights = light(r, scene);
  scene.add(...lights.all, ground, backdrop(air));
  lights.level(1, scene);
  mark('light');
  const camera = new PerspectiveCamera(FOV, 1, 1, 220);

  let dirty = true;
  let open = false;
  let shade = true;
  const wake = (): void => {
    dirty = true;
    if (open) raf ||= requestAnimationFrame(frame);
  };
  const look: Look = { paint: stuff('--b3-paint', 0.44), black: stuff('--b3-black', 0.42, 0.55), steel: stuff('--b3-steel', 0.26, 1), rubber: stuff('--b3-black', 0.88) };
  const coats = paints(first.paint);
  const folder = buildFolder(look, first.words.folder, still);
  const lap = buildLaptop(look, wake);
  const browser = buildDesktop(stage.querySelector<HTMLElement>('[data-pc]')!, () => back());
  lap.lid.add(mount(browser.screen));
  const handset = buildHandset(first.words.channels, wake);
  const tools: Thing3 = { root: buildTools(first.words.tools) };
  const things: Record<Kind, Thing3> = { ...buildThings(look, wake, first.words), folder, laptop: lap, phone: handset, tools };
  const desk3 = desks({ laptop: lap, browser, folder, handset, tools: tools.root }, still);
  const cube = cube3(0.57);
  const pass = sling(look);
  const jars = buildJars(e);
  const keeps = buildKeeps(first.words.archive, still);
  for (const t of Object.values(things)) shades(t.root, 0.04);
  mark('things');
  const hits = new MeshBasicMaterial({ visible: false });

  // One number for every surface: how far it falls back while something is held up.
  const dim = { value: 0 };
  const dimmed = (o: Object3D): void => {
    const all = (o as Mesh).material as MeshStandardMaterial | undefined;
    if (!all || !(all.isMeshStandardMaterial || (all as { isMeshLambertMaterial?: boolean }).isMeshLambertMaterial) || all.userData.dims) return;
    all.userData.dims = true;
    const [was, key] = [all.onBeforeCompile, all.customProgramCacheKey()];
    all.onBeforeCompile = (s, x) => {
      was.call(all, s, x);
      Object.assign(s.uniforms, pane, { dim });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvUp = dot(viewMatrix[1].xyz, mvPosition.xyz - viewMatrix[3].xyz);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float dim;\nvarying float vUp;\n${PANE}`).replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb *= 1.0 - dim * (1.0 - smoothstep(1.95, 3.4, vUp));\n#include <tonemapping_fragment>').replace('#include <dithering_fragment>', 'gl_FragColor.rgb = glassy(gl_FragColor.rgb);');
    };
    all.customProgramCacheKey = () => `${key === String(was) ? 'plain' : key} dims`;
  };

  // ---- One shape of screen: its layout, the robots where they stand in it.
  let which: Which = 'wide';
  let set = new Group();
  let arm!: Arm3;
  let cael!: Cael3;
  let targets: Mesh[] = [];
  let blots!: Blots;
  let rests: number[] = [];
  const caelAt = new Matrix4();
  const caelBack = new Matrix4();
  const hit = (on: Object3D, size: readonly [number, number, number], mid: readonly [number, number, number], what: string): Mesh => {
    const o = new Mesh(new BoxGeometry(...size), hits);
    o.position.set(...mid);
    o.userData.what = what;
    o.userData.own = true;
    on.add(o);
    return o;
  };
  const dress = (w: Which): void => {
    which = w;
    scene.remove(set);
    set = new Group();
    const l = LAYOUTS[w];
    arm = buildArm(shapes, coats.arm);
    arm.root.position.set(l.base[0]!, 0, l.base[2]!);
    cael = buildCael(shapes, coats.cael, 1);
    cael.root.position.set(l.cael.x, 0, l.cael.z);
    cael.root.rotation.y = rad(l.cael.turn);
    cael.root.updateMatrix();
    caelAt.copy(cael.root.matrix);
    caelBack.copy(caelAt).invert();
    const lying = new Group();
    lying.add(lay(w), extras(look, w === 'wide'), desk(w));
    fuse(lying);
    shades(lying, 0.05);
    alone(lying)();
    for (const o of [arm.root, cael.root]) shades(o, 0.05);
    jars.lay(w);
    keeps.lay(w);
    set.add(lying, arm.root, cael.root, pass.root, jars.root, keeps.dark(), ...keeps.all.map((k) => k.root));
    // What the arm carries, then the laptop and the phone.
    blots = contacts([...l.places, ...l.stay.filter((p) => p.kind === 'laptop' || p.kind === 'phone')].map((p) => {
      const [x, , z] = THINGS[p.kind].size as [number, number, number];
      return { x: p.x, y: CLOTH + 0.012, z: p.z, turn: rad(p.turn), w: x * 0.78, h: (p.lean ? z * Math.cos(rad(p.lean)) + 0.5 : z) * 0.78 };
    }));
    set.add(blots.o);
    rests = l.places.map((p) => laid(p).p[1]!);
    targets = [...l.places, ...l.stay].flatMap((p) => {
      const t = things[p.kind];
      const [x, y, z] = THINGS[p.kind].size as [number, number, number];
      t.root.children.filter((c) => c.userData.what).forEach((c) => t.root.remove(c));
      const { p: at, q } = laid(p);
      t.root.position.set(...(at as [number, number, number]));
      t.root.quaternion.set(...(q as [number, number, number, number]));
      set.add(t.root);
      if (p.kind === 'folder') return [];
      return hit(t.root, [x + 0.16, y + 0.1, z + 0.16], [0, y / 2, 0], p.kind);
    });
    targets.push(...folder.touch.map((h) => {
      h.on.children.filter((c) => c.userData.what).forEach((c) => h.on.remove(c));
      const o = hit(h.on, h.size, h.mid, 'folder');
      o.userData.sheet = h.sheet;
      return o;
    }));
    targets.push(...jars.touch.map((j) => {
      j.on.children.filter((c) => c.userData.what).forEach((c) => j.on.remove(c));
      const [x, y, z] = LOOSE.jar as [number, number, number];
      return hit(j.on, [x + 0.1, y + 0.06, z + 0.1], [0, y / 2, 0], j.kind);
    }));
    for (const k of keeps.all) {
      for (const h of k.touch) h.on.children.filter((c) => c.userData.what).forEach((c) => h.on.remove(c));
      targets.push(...k.touch.map((h) => hit(h.on, h.size, h.mid, k.kind)));
    }
    cael.hold[0]!.add(cube.root);
    const c = cube.half * 2 + 0.04;
    targets.push(hit(cael.hold[0]!, [c, c, c], [0, 0, 0], 'cube'));
    targets.push(...cael.body.map((b) => hit(b.at, b.size, b.mid, 'cael')));
    desk3.lay(w);
    later = -1;
    set.traverse(dimmed);
    dimmed(ground);
    scene.add(set);
    e.lay(w);
    pass.set(e.pass.out(), things.card.root);
    shade = true;
  };

  // ---- The camera. The visitor's own, always: a drag looks round, a pinch or the wheel comes nearer, two fingers or the
  // right button move along. Picking something flies to it, and leaving it flies back to where the visitor was.
  const orbit = new OrbitControls(camera);
  Object.assign(orbit, { enableDamping: !still, dampingFactor: 0.08, rotateSpeed: 0.55, zoomSpeed: 0.8, panSpeed: 0.6, minPolarAngle: 0.012, maxPolarAngle: 1.46, screenSpacePanning: false, minDistance: 6 });
  let size = { w: 1, h: 1 };
  let ink: Ink | null = null;
  let homeView: View = { at: new Vector3(), d: 30, down: 36, side: 0, shift: 0 };
  let mine: View | null = null;
  let shift = 0;
  const ball = new Spherical();
  const off = new Vector3();
  const now3 = (): View => {
    ball.setFromVector3(off.copy(camera.position).sub(orbit.target));
    return { at: orbit.target.clone(), d: ball.radius, down: 90 - (ball.phi * 180) / Math.PI, side: (ball.theta * 180) / Math.PI, shift };
  };
  const put = (v: View): void => {
    ball.set(v.d, Math.PI / 2 - rad(clamp(v.down, 6.4, 89.2)), rad(v.side));
    // The visitor may come no nearer than this by themself; a close look may.
    orbit.minDistance = Math.min(6, v.d);
    orbit.target.copy(v.at);
    camera.position.setFromSpherical(ball).add(v.at);
    camera.lookAt(v.at);
    shift = v.shift;
    lens();
  };
  /** The words' share of the picture: what is looked at moves out of their way. */
  const lens = (): void => {
    const { w, h } = size;
    if (Math.abs(shift) < 1e-4) camera.clearViewOffset();
    else camera.setViewOffset(w, h, 0, shift * h, w, h);
  };
  let fly: { a: View; b: View; t: number; len: number } | null = null;
  const go = (b: View, len: number): void => {
    // What is left of a drag stops here.
    orbit.enableDamping = false;
    orbit.update();
    orbit.enableDamping = !still;
    const a = now3();
    // The short way round.
    b = { ...b, side: a.side + ((((b.side - a.side) % 360) + 540) % 360) - 180 };
    orbit.enabled = false;
    fly = { a, b, t: 0, len: still ? 0.001 : len };
    wake();
  };
  const flying = (dt: number): boolean => {
    if (!fly) return false;
    fly.t += dt;
    const k = inOut(clamp(fly.t / fly.len));
    const { a, b } = fly;
    const m = (x: number, y: number): number => x + (y - x) * k;
    put({ at: a.at.clone().lerp(b.at, k), d: m(a.d, b.d), down: m(a.down, b.down), side: m(a.side, b.side), shift: m(a.shift, b.shift) });
    if (fly.t >= fly.len) {
      fly = null;
      orbit.enabled = free();
    }
    return true;
  };
  /** The arm is out of the way, and not called back yet. */
  let apart = false;
  /** The arm stands up and out of the way while the visitor reads or is with Cael. */
  const aside = (): void => {
    const [x, , z] = LAYOUTS[which].base as [number, number, number];
    apart = true;
    // The laptop is read from behind the bench, between the arm and Cael, and the phone in front of them: there the arm turns away.
    if (focus === 'laptop' || focus === 'phone' || focus === 'tools' || focus === 'journal') e.point(x - 12, 6.2, z + 1.4, -2);
    else e.point(x + 3.4, 7.4, z - 0.4, -1);
  };
  /** Over the bench again, where it first stood (ready() in engine/src/work.rs), though no pointer calls it there. */
  const ready = (): void => {
    const [x, , z] = LAYOUTS[which].base as [number, number, number];
    const [from, to] = LAYOUTS[which].room as [number, number, number];
    const a = (from + to) / 2;
    e.point(x + Math.cos(a) * 6.2, 4.3, z - Math.sin(a) * 6.2, -1);
    apart = false;
  };
  const cael3 = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).applyMatrix4(caelAt);
  /** What is looked at, half as high and half as wide as this, fills the picture over the bar. */
  const fill = (tall: number, wide: number): number => Math.max(tall / T / (1 - bar() * 2.1), (wide / T / camera.aspect) * 1.04);
  /** The bar's share of the picture. */
  const bar = (): number => clamp(84 / size.h, 0, 0.2);
  /** How large each thing is to the eye, held up or from above: half its height, half its width. */
  const SEEN: Record<Kind, [number, number]> = { console: [1.56, 1.24], phone: [1.37, 0.72], card: [1.26, 0.86], folder: [1.95, 2.9], laptop: [SCREEN.h / 2 + 0.12, SCREEN.w / 2 + 0.1], tools: [2.25, 1.15] };
  // ---- The folder is read from above, a stop at a time: two papers beside one another where they are large enough to read
  // so, half of them at once on a low screen, and one by one on a phone.
  interface Stop { x: number; z: number; d: number }
  const stops = (): Stop[] => {
    const large = (d: number): number => size.h / (2 * T * d);
    const [top, foot] = [-0.13, 3.62];
    const both = fill(...SEEN.folder);
    if (large(both) >= 118) return [{ x: 0, z: top, d: both }, { x: 0, z: foot, d: both }];
    const across = (2.86 / T / camera.aspect) * 1.02;
    if (large(across) >= 118) {
      const off = Math.max(0, SHEET.h / 2 + 0.1 - T * across * (1 - bar() * 2.1));
      return [top - off, top + off, foot - off, foot + off].map((z) => ({ x: 0, z, d: across }));
    }
    const one = fill(SHEET.h / 2 + 0.12, SHEET.w / 2 + 0.06);
    return SHEETS.map((s) => ({ x: s.out[0]!, z: s.out[1]!, d: one }));
  };
  const reading = (): View => {
    const all = stops();
    const at = clamp(folder.at().spread) * (all.length - 1);
    const i = Math.min(all.length - 2, Math.floor(at));
    const [a, b, k] = [all[i]!, all[i + 1]!, inOut(at - i)];
    const f = LAYOUTS[which].slid;
    const [x, z, t] = [a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, rad(f.turn)];
    return { at: new Vector3(f.x + x * Math.cos(t) + z * Math.sin(t), 0.12, f.z - x * Math.sin(t) + z * Math.cos(t)), d: a.d + (b.d - a.d) * k, down: 80, side: f.turn, shift: bar() * 0.55 };
  };
  let told = '';
  const folderSays = (): void => {
    const of = stops().length;
    const i = Math.round(folder.at().to * (of - 1));
    if (told === `${i} ${of}`) return;
    told = `${i} ${of}`;
    say.folder(i, of);
  };
  const turn = (by: number): void => {
    const n = stops().length - 1;
    const now = folder.at().to * n;
    const next = by > 0 ? Math.floor(now + 1.01) : Math.ceil(now - 1.01);
    folder.spread((next > n ? 0 : Math.max(0, next)) / n);
    folderSays();
    wake();
  };
  /** The visitor's own drag looks round, but not while something else has it. */
  const free = (): boolean => !fly && focus !== 'folder' && focus !== 'laptop';
  /** How near the laptop's screen is read from: on a low picture it goes between the bar's buttons. */
  const near3 = (): number => (size.h < 480 && size.w / size.h > 1.9 ? SEEN.laptop[0] / T / 0.8 : fill(...SEEN.laptop));
  const viewOf = (what: string): View => {
    const l = LAYOUTS[which];
    const s = bar() * 0.55;
    if (what === 'folder') return reading();
    if (what === 'cube') return { at: cael3(0.1, 3.0, 2.2), d: fill(1.75, 1.75), down: 34, side: l.cael.turn + 27, shift: s };
    if (what === 'laptop') {
      // The middle of its screen when it is open, square to the eye; on an upright screen from higher up, over the robots.
      const [p, a] = [l.stay.find((q) => q.kind === 'laptop')!, rad(LID.open)];
      const [y, z, t] = [LID.y - SCREEN.z * Math.sin(a), LID.z + SCREEN.z * Math.cos(a), rad(p.turn)];
      return { at: new Vector3(p.x + z * Math.sin(t), CLOTH + y, p.z + z * Math.cos(t)), d: near3(), down: which === 'wide' ? LID.open - 88 : LID.open - 76, side: p.turn + 180, shift: s };
    }
    if (keeps.has(what)) {
      const v = keeps.seen(what);
      return { at: v.at, d: fill(v.tall, v.wide), down: v.down, side: v.side, shift: s };
    }
    if (jars.has(what)) {
      // Leant in to, a little from over it, with the other one still in the picture.
      const { x, z } = jars.at(what);
      return { at: new Vector3(x, 0.62, z), d: fill(1.02, 1.12), down: 21, side: 7, shift: s };
    }
    const lies = l.stay.find((p) => p.kind === what && what === 'card');
    if (lies) return { at: new Vector3(lies.x, 0.1, lies.z), d: fill(...SEEN[what as Kind]), down: 80, side: lies.turn, shift: s };
    // On a phone on its side, the whole of it would be too small to read: its screen fills the picture instead.
    if (size.h < 480 && what === 'phone') {
      // Its notes, one under the other: the bar's buttons stand to either side of it.
      return { at: new Vector3(l.show.x, l.show.y - NOTES.down * Math.cos(rad(LOOK)), l.show.z + NOTES.down * Math.sin(rad(LOOK))), d: Math.max(NOTES.half / T / 0.92, (GLASS.w * size.h) / (2 * T * Math.max(280, size.w - 520))), down: LOOK, side: 0, shift: 0.015 };
    }
    if (size.h < 480 && what === 'console') {
      const H = THINGS[what].size[2]!;
      const [up, tall, wide] = [0.2 * H, 0.25 * H, 1.1];
      return { at: new Vector3(l.show.x, l.show.y + up * Math.cos(rad(LOOK)), l.show.z - up * Math.sin(rad(LOOK))), d: fill(tall, wide), down: LOOK, side: 0, shift: s };
    }
    return { at: new Vector3(l.show.x, l.show.y, l.show.z), d: fill(...SEEN[what as Kind]), down: LOOK, side: 0, shift: s };
  };
  const fit = (): void => {
    const [w, h] = [stage.clientWidth, stage.clientHeight];
    if (!w || !h) return;
    size = { w, h };
    [ease, paces] = [1, []];
    const next: Which = phone.matches || w / h < 0.92 ? 'tall' : 'wide';
    if (next !== which || !scene.children.includes(set)) {
      dress(next);
      focus = null;
      held = '';
      mine = null;
      say.focus(null);
    }
    keeps.low(which === 'wide' && h < 480);
    sharp();
    camera.aspect = w / h;
    // What the first picture must hold: from side to side, and from the mat's near edge to the arm's elbow.
    const [half, tallest] = HOLDS[which] as [number, number];
    const strip = stage.querySelector('[data-strip]')?.clientHeight ?? 0;
    const d = Math.max(half / T / camera.aspect, tallest / T / (1 - (which === 'wide' ? 0 : (strip * 1.4) / h)));
    const was = homeView;
    const at = which === 'wide' ? new Vector3(0, 2.7, 0.4) : new Vector3(0, 2.1, 1.6);
    // Low and close, from the front and a little above; on an upright screen steeper, so it fills the height.
    homeView = { at, d, down: which === 'wide' ? 26 : 46, side: which === 'wide' ? 4 : 1, shift: 0 };
    orbit.maxDistance = Math.max(d * 1.5, 60);
    if (!focus) {
      if (!away || was.d === 30) put(homeView);
    } else {
      if (focus === 'laptop') browser.fit(across());
      put(viewOf(focus));
    }
    fly = null;
    orbit.enabled = free();
    fog.near = d * 1.25;
    fog.far = d * 3.3;
    camera.updateProjectionMatrix();
    lens();
    // The picture was for the size it was.
    drop();
    if (play >= 0) ink?.size(w, h);
    wake();
  };
  /** As sharp as the screen, up to about two million dots. Where the computer cannot keep up, less so while anything moves:
   * once it is still, the picture is drawn once more, sharp. */
  let ease = 1;
  let now1 = 0;
  let clear = 0;
  const sharp = (k = 1): void => {
    const to = Math.min(devicePixelRatio, Math.sqrt(2.1e6 / (size.w * size.h))) * k;
    if (Math.abs(to - now1) < 1e-4 && canvas.width === Math.floor(size.w * to)) return;
    now1 = to;
    r.setPixelRatio(to);
    r.setSize(size.w, size.h, false);
    glaze(size.w, size.h, to);
  };
  let paces: number[] = [];
  let asked = 0;
  let known = false;
  let slow = false;
  let beat = false;
  const pace = (ms: number): void => {
    if (ms > 120 || known) return;
    paces.push(ms);
    if (paces.length < 40) return;
    // Its usual pace with the few worst left out, so a picture missed here and there counts and one hitch does not.
    const usual = paces.sort((a, b) => a - b).slice(0, 36).reduce((a, b) => a + b) / 36;
    paces = [];
    if (asked && usual > asked * 0.94) {
      // Fewer dots did not make it quicker: it is not the dots that are slow, so it may as well be sharp.
      ease = Math.min(1, ease / 0.84);
      known = true;
      return;
    }
    asked = 0;
    if (usual < 19.5) return;
    slow = true;
    if (ease < 0.6) known = true;
    else {
      asked = usual;
      ease *= 0.84;
    }
  };
  let away = false;
  const strayed = (): void => {
    const v = now3();
    const on = !focus && (v.at.distanceTo(homeView.at) > 0.3 || Math.abs(v.d / homeView.d - 1) > 0.03 || Math.abs(v.down - homeView.down) > 1.5 || Math.abs((((v.side - homeView.side) % 360) + 540) % 360 - 180) > 1.5);
    if (on !== away) say.away((away = on));
  };
  orbit.addEventListener('change', () => {
    // Never far off from what there is to see.
    const [m, t] = [MATS[which], orbit.target];
    off.copy(t);
    t.set(clamp(t.x, -m.w * 0.75, m.w * 0.75), clamp(t.y, 0, 7), clamp(t.z, -6, m.z + m.h * 0.7));
    if (off.sub(t).lengthSq() > 1e-9) camera.position.sub(off);
    wake();
  });

  // ---- What the visitor is with.
  let focus: string | null = null;
  let held = '';
  /** Not brought by the arm: Cael, who holds the cube, and the pass, which is read where it lies. */
  const own = (what: string): boolean => what === 'cube' || what === 'card' || jars.has(what) || keeps.has(what) || OPENS.includes(what);
  /** How many of the page's dots the laptop's screen will be across. */
  const across = (): number => (size.h * SCREEN.w) / (2 * T * near3());
  /** What the arm is to bring once the bench is as it was. */
  let later = -1;
  const leave = (): void => {
    if (focus === 'cube') e.cael.play(false);
    desk3.want(null);
    keeps.want(null);
    handset.over(null);
    focus = null;
    say.focus(null);
  };
  const back = (): void => {
    e.back();
    later = -1;
    if (focus && own(focus)) {
      const long = focus === 'laptop' ? 2 : 1.25;
      leave();
      if (mine) go(mine, long);
      mine = null;
    }
    wake();
  };
  /** Up to a picture stuck in the journal, or back to all of the page. Whether it was one or the other. */
  const lean = (p: Vector3 | null): boolean => {
    if (!focus || !keeps.lean(focus, p)) return false;
    go(viewOf(focus), 0.9);
    wake();
    return true;
  };
  const next = (by: number): void => {
    if (!focus || !keeps.has(focus)) return;
    lean(null);
    keeps.turn(focus, by);
    wake();
  };
  const pick = (what: string): void => {
    if (play >= 0) rate = 4;
    // Going up to Cael is going up to the cube in its hands.
    if (what === 'cael') what = 'cube';
    if (jars.has(what)) {
      jars.rattle(what);
      wake();
    }
    // Touched again: its next post.
    if (what === focus && keeps.has(what)) return next(1);
    if (what === focus && own(what)) return;
    if (!own(what)) {
      const i = LAYOUTS[which].places.findIndex((p) => p.kind === what);
      if (i < 0) return;
      if (focus && own(focus)) leave();
      // Touched again while it is held up: the other side of what it shows.
      if (e.phase === HOLD && e.about === i) return things[what as Kind].tap?.();
      mine ??= now3();
      later = i;
      return wake();
    }
    e.back();
    later = -1;
    if (focus && own(focus) && focus !== what) leave();
    mine ??= now3();
    const was = focus;
    focus = what;
    aside();
    if (what === 'laptop') browser.fit(across());
    go(viewOf(what), what === 'laptop' ? 2.3 : 1.35);
    if (what === 'cube') {
      e.cael.ready();
      e.cael.play(true);
    }
    if (was !== what) say.focus(what);
    if (OPENS.includes(what)) desk3.want(what as Opens);
    if (keeps.has(what)) keeps.want(what);
    if (what === 'folder') {
      told = '';
      folderSays();
    }
    cubeSays();
    wake();
  };

  // ---- The cube: turned by hand, or by Cael.
  let thinking = false;
  let solving = false;
  let turns = 0;
  let said = '';
  const cubeSays = (): void => {
    const o = e.cael.out();
    const c: CubeSays = { mode: thinking ? 'thinking' : o[1] === WORK && o[3]! > 0 ? (solving ? 'solving' : 'scrambling') : 'yours', step: o[2]!, total: o[3]!, solved: o[7]! > 0 };
    const s = JSON.stringify(c);
    if (s !== said) say.cube(c);
    said = s;
  };
  // Out of each face, in the engine's order: U R F D L B.
  const FACES = [[1, 1], [0, 1], [2, 1], [1, -1], [0, -1], [2, -1]] as const;
  interface Twist { axis: number; side: number; along: Vector2; from: Vector2; angle: number }
  let grab: { p: Vector3; n: number; from: Vector2 } | null = null;
  let twist: Twist | null = null;
  let snap: { axis: number; side: number; a: number; b: number; t: number; by: number } | null = null;
  const follow = (dt: number): boolean => {
    const o = e.cael.out();
    const n = o[4]!;
    if (n !== turns) {
      turns = n;
      const [axis, side] = FACES[o[11]!]!;
      cube.turned(axis, side, -side * o[12]!);
    }
    if (o[5]! >= 0) {
      const [axis, side] = FACES[o[5]!]!;
      cube.turning(axis, side, side * o[6]!);
      return true;
    }
    if (snap) {
      snap.t = Math.min(1, snap.t + dt / 0.16);
      const k = 1 - (1 - snap.t) ** 3;
      turnTo(snap.axis, snap.side, snap.a + (snap.b - snap.a) * k);
      if (snap.t >= 1) {
        const { axis, side, by } = snap;
        snap = null;
        cube.root.position.y = 0;
        cube.turned(axis, side, by);
        if (by) {
          if (side === 0) cube.whole(axis, -by);
          e.cael.twist(axis, side, by);
        }
        cubeSays();
      }
      return true;
    }
    return false;
  };
  /** A layer partway. Lying on the palm, a standing layer lifts the cube over its own corner as it goes. */
  const turnTo = (axis: number, side: number, angle: number): void => {
    cube.turning(axis, side, angle);
    const up = off.set(0, 0, 0).setComponent(axis, 1).transformDirection(cube.root.matrixWorld).y;
    const a = Math.abs(angle % (Math.PI / 2));
    cube.root.position.set(0, 0, 0);
    const lift = Math.abs(up) > 0.5 ? 0 : (Math.sin(a) + Math.cos(a) - 1) * cube.half;
    if (lift) cube.root.position.copy(cube.root.parent!.worldToLocal(cube.root.parent!.getWorldPosition(new Vector3()).add(new Vector3(0, lift, 0))));
    cube.root.updateMatrixWorld(true);
  };
  const drag3 = (): void => {
    if (!grab) return;
    const d = xy.clone().sub(grab.from).multiply(new Vector2(size.w / 2, size.h / 2));
    if (!twist) {
      if (d.length() < 7) return;
      // Which way over the face, as seen: the layer goes that way.
      let best = 0;
      for (const t of [0, 1, 2]) {
        if (t === grab.n) continue;
        const a = cube.root.localToWorld(grab.p.clone()).project(camera);
        const b = cube.root.localToWorld(grab.p.clone().setComponent(t, grab.p.getComponent(t) + 0.3)).project(camera);
        const way = new Vector2((b.x - a.x) * size.w, (b.y - a.y) * size.h);
        const k = Math.abs(way.dot(d)) / (way.length() || 1);
        if (k <= best) continue;
        best = k;
        const axis = 3 - t - grab.n;
        const n = Math.sign(grab.p.getComponent(grab.n));
        // Turning about the axis takes the face's out way (n) to the side: with the way t goes, or against it.
        const s = new Vector3().setComponent(axis, 1).cross(new Vector3().setComponent(grab.n, n)).getComponent(t);
        twist = { axis, side: Math.round(clamp(grab.p.getComponent(axis) / ((cube.half * 2) / 3), -1, 1)), along: way.normalize().multiplyScalar(s), from: d.clone(), angle: 0 };
      }
      if (!twist) return;
    }
    const px = (size.h / 2 / T / camera.position.distanceTo(cube.root.getWorldPosition(off))) * cube.half;
    twist.angle = clamp(d.sub(twist.from).dot(twist.along) / px, -Math.PI, Math.PI);
    turnTo(twist.axis, twist.side, twist.angle);
    shade = true;
    wake();
  };

  // ---- The opening: drawn, then real (ink.ts). By its own clock, which waits when a picture is late: so it never skips.
  let put1 = 0;
  /** Seconds into it, or -1; and how fast it goes: a visitor who already picks something does not wait for all of it. */
  let play = -1;
  let rate = 1;
  /** The pen, the pause, the light over the bench, and over what is far behind it. */
  const [PEN, LAMP, SPREAD, REST] = [1.7, 1.85, 2.9, 0.75];
  const OVER = LAMP + SPREAD + REST;
  /** How far the light has come: evenly over the bench, then quicker and quicker into the dark. */
  const reached = (t: number): number => {
    const [a, b] = [clamp((t - LAMP) / SPREAD), clamp((t - LAMP - SPREAD) / REST)];
    return t < LAMP ? -1 : 15.5 * a * (0.55 + 0.45 * a) + 135 * b * b + 5.8 * b;
  };
  /** The page's own drawing goes on where it is: only the light is still to come. */
  let given = false;
  const goOn = async ({ img, drawn }: Drawing): Promise<void> => {
    if (still || !ink || !(await drawn())) return;
    const t = new Texture(img);
    t.minFilter = LinearMipmapLinearFilter;
    t.needsUpdate = true;
    r.initTexture(t);
    const { width, height } = img.getBoundingClientRect();
    ink.given(t, size.w / width, size.h / height);
    given = true;
  };
  const drop = (): void => {
    if (given) ink?.given(null);
    given = false;
  };
  const opening = (): void => {
    if (still) return;
    ink ??= sketch(r, new Vector3(0.6, 0, 1.2));
    sharp();
    ink.size(size.w, size.h);
    [play, rate] = [given ? LAMP - 0.1 : 0, 1];
    wake();
  };

  // ---- Frames.
  let raf = 0;
  let last = 0;
  let was = '';
  let begun = false;
  // Pictures since anything but a film moved.
  let calm = 99;
  let mode = 0;
  let read = 0;
  const gaze = new Vector3(0, 0, 6);
  const tip = new Vector3();
  const frame = (now: number): void => {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
    if (last && play < 0 && !calm) pace(now - last);
    last = now;
    // Until the light is everywhere nothing on the bench stirs; then it comes to life.
    if (play >= 0 && begun) play += Math.min(dt, 0.034) * rate;
    if (play > OVER) {
      play = -1;
      drop();
      dirty = true;
      window.setTimeout(() => void (play < 0 && ink?.rest()), 900);
    }
    const drawing = play >= 0;
    // Cael looks at the claw while the arm works, else at what the visitor points at.
    tip.copy(e.phase !== FREE ? claw() : gaze);
    tip.applyMatrix4(caelBack);
    if (!still && !drawing) e.cael.look(tip.x, tip.y, tip.z);
    if (still) for (let i = 0; i < 120; i++) { e.step(0.1); follow(1); }
    else if (!drawing) e.step(dt);
    const o = e.cael.out();
    let film = false;
    let busy = false;
    let moving = !drawing && (e.moved || o[0]! > 0);
    arm.set(e.joints, e.jaw);
    cael.set(o);
    if (!drawing) moving = follow(dt) || moving;
    if (!drawing) for (let i = still ? 90 : 1; i; i--) moving = jars.tick(dt) || moving;
    if (coats.tick(still ? 9 : dt)) moving = true;
    shade ||= moving;
    LAYOUTS[which].places.forEach((p, i) => {
      const a = e.thing(i);
      const t = things[p.kind].root;
      t.position.set(a[0]!, a[1]!, a[2]!);
      t.quaternion.set(a[3]!, a[4]!, a[5]!, a[6]!);
      if (things[p.kind].tick?.(dt)) film = true;
      busy ||= !!things[p.kind].busy?.();
      // The dark under it stays on the ground, and pales as it is lifted.
      blots.pale(i, 0.62 * (1 - clamp((a[1]! - rests[i]!) / 1.3)));
    });
    if (later >= 0 && desk3.calm() && keeps.calm()) {
      e.pick(later);
      later = -1;
      moving = true;
    } else if (later >= 0) moving = true;
    // Everything is shut and back in its place: the arm has the room to come round.
    if (apart && !focus && later < 0 && !tugged && e.pass.out()[0]! <= 0) {
      if (desk3.calm() && keeps.calm()) ready();
      moving = true;
    }
    if (!drawing) {
      // The arm's hand is out of the way when it is high, and nothing is in it.
      const clear = e.phase === FREE && later < 0 && arm.claw.getWorldPosition(off).y > 4.4;
      for (let i = still ? 24 : 1; i; i--) {
        if (desk3.tick(dt, clear || still)) moving = shade = true;
        if (keeps.tick(dt, clear || still)) moving = shade = true;
        if (keeps.live()) film = true;
        if (folder.tick?.(dt)) moving = shade = true;
      }
      blots.pale(LAYOUTS[which].places.length + LAYOUTS[which].stay.filter((p) => p.kind === 'laptop' || p.kind === 'phone').findIndex((p) => p.kind === 'phone'), 0.62 * (1 - clamp((handset.root.position.y - 0.06) / 0.5)));
    }
    if (e.pass.out()[0]! > 0 || tugged) {
      pass.set(e.pass.out(), things.card.root);
      moving = shade = true;
    }
    if (mode !== o[1]) {
      if (mode === WORK) solving = false;
      mode = o[1]!;
    }
    cubeSays();

    // Something is on its way up: the camera comes with it, and back when it goes.
    const kind = e.about >= 0 ? LAYOUTS[which].places[e.about]!.kind : '';
    const up = e.phase === 5 || e.phase === HOLD ? kind : '';
    if (up !== held) {
      held = up;
      LAYOUTS[which].places.forEach((p) => things[p.kind].held?.(p.kind === up));
      if (up) go(viewOf(up), 1.4);
      else if (!focus || !own(focus)) {
        if (mine) go(mine, 1.15);
        mine = null;
      }
    }
    const s = `${e.phase} ${e.about} ${e.took.toFixed(2)}`;
    if (s !== was) {
      was = s;
      say.state(e.phase, kind || null, e.took);
      const at = e.phase === HOLD ? kind : null;
      if (at !== focus && !(focus && own(focus))) say.focus((focus = at));
    }
    const lit = tugged ? 0.6 : focus === 'laptop' ? 0.2 : focus === 'card' && which === 'tall' ? 0.45 : focus ? 1 : 0;
    if (Math.abs(read - lit) > 1e-3) {
      read = still ? lit : read + clamp(lit - read, -dt * 1.6, dt * 1.6);
      lights.level(1, scene, read);
      moving = true;
    }
    const goal = held || focus === 'phone' || focus === 'tools' ? 0.42 : 0;
    if (Math.abs(dim.value - goal) > 1e-3) {
      dim.value = still ? goal : dim.value + clamp(goal - dim.value, -dt * 0.8, dt * 0.8);
      moving = true;
    }
    if (focus === 'folder' && !fly && Math.abs(folder.at().spread - put1) > 1e-5) {
      put1 = folder.at().spread;
      put(reading());
    }
    if (flying(dt) || orbit.update()) {
      moving = true;
      track();
    }
    if (!fly) strayed();
    browser.place(camera, size.w, size.h);

    // Held up to be read, with only its film going: as sharp as it gets again.
    calm = moving ? 0 : calm + 1;
    if ((shade && !moving) || (calm === 8 && ease < 1)) dirty = true;
    if (moving || film || dirty || drawing) {
      clearTimeout(clear);
      if (!drawing) sharp(calm < 8 ? ease : 1);
      const fresh = dirty;
      dirty = false;
      // Where the computer is slow, shadows are drawn for every other picture while things move: they are soft, and nobody sees.
      if (shade && (!moving || !slow || (beat = !beat))) {
        r.shadowMap.needsUpdate = true;
        shade = false;
      }
      if (ink && drawing) ink.draw(scene, camera, clamp(play / PEN) * 1.35, reached(play), moving || fresh);
      else r.render(scene, camera);
      if (!begun) {
        begun = true;
        mark('first picture');
        say.ready();
      }
    }
    if (moving || film || dirty || drawing || e.phase !== FREE || busy || twist || tugged) raf ||= requestAnimationFrame(frame);
    else {
      last = 0;
      if (ease < 1) clear = window.setTimeout(() => {
        calm = 99;
        sharp();
        r.render(scene, camera);
      }, 140);
    }
  };
  const claw = (): Vector3 => {
    const i = e.about;
    if (i < 0) return gaze;
    const a = e.thing(i);
    return off.set(a[0]!, a[1]! + 0.6, a[2]!);
  };

  // ---- With nothing to do for a while, Cael turns the cube in its hands, a few times and no more.
  let rested = 0;
  let idle = 0;
  const rest = (): void => {
    clearTimeout(idle);
    if (still) return;
    idle = window.setTimeout(() => {
      if (document.hidden || focus || e.phase !== FREE || rested > 5) return;
      rested++;
      e.cael.fiddle(Math.floor(Math.random() * 1000));
      wake();
      rest();
    }, rested ? 5200 : 4200);
  };

  // ---- The pointer.
  const ray = new Raycaster();
  const flat = new Plane(new Vector3(0, 1, 0), 0);
  const wall = new Plane();
  const spot = new Vector3();
  const xy = new Vector2();
  let over: string | null = null;
  let press: { x: number; y: number; far: boolean } | null = null;
  const aim = (ev: PointerEvent): void => {
    const b = canvas.getBoundingClientRect();
    xy.set(((ev.clientX - b.left) / b.width) * 2 - 1, 1 - ((ev.clientY - b.top) / b.height) * 2);
    ray.setFromCamera(xy, camera);
  };
  const under = (): { what: string; p: Vector3; o: Object3D } | null => {
    const h = ray.intersectObjects(targets, false)[0];
    return h ? { what: h.object.userData.what as string, p: h.point, o: h.object } : null;
  };
  /** Where on the lit screen the visitor has open the pointer is: from its left, from its foot. */
  const lit3 = (): { x: number; y: number } | null => {
    const o = focus === 'phone' ? handset.screen : null;
    const h = o && desk3.open(focus as Opens) ? ray.intersectObject(o, false)[0] : null;
    return h?.uv ? { x: h.uv.x, y: h.uv.y } : null;
  };
  /** Where in the room the pointer is. On a thing, there. Else on the felt, or, before that, on a sheet of air that stands
   * across the arm's reach and always faces the visitor: so from any side, high or low, the hand goes where the pointer is. */
  const place = (h: Vector3 | null): Vector3 => {
    if (h) return spot.copy(h);
    const [x, , z] = LAYOUTS[which].base as [number, number, number];
    off.set(x + (which === 'wide' ? 4.4 : 2.6), 3.4, z + 4.4);
    wall.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new Vector3()), off);
    const [a, b] = [ray.ray.distanceToPlane(wall), ray.ray.distanceToPlane(flat)];
    const t = Math.min(a ?? 60, b ?? 60);
    return ray.ray.at(t, spot);
  };
  const reach = (h: { what: string; p: Vector3 } | null): void => {
    if (focus || later >= 0 || !desk3.calm()) return;
    const i = h ? LAYOUTS[which].places.findIndex((p) => p.kind === h.what) : -1;
    const p = place(i < 0 && h ? h.p : null);
    apart = false;
    e.point(p.x, p.y, p.z, press ? -1 : i);
  };
  let seen = false;
  const point = (ev: PointerEvent): void => {
    aim(ev);
    seen = true;
    const on = lit3();
    const hot = !!on && handset.over(on);
    if (!on && focus === 'phone') handset.over(null);
    const h = on ? null : under();
    const what = on ? null : h && !(h.what === focus && own(focus) && focus !== 'cube' && !jars.has(focus) && !keeps.has(focus)) && !(h.what === 'cael' && focus === 'cube') ? h.what : !h && !focus && looped() > -2 ? 'card' : null;
    if (what !== over) {
      over = what;
      say.over(what === focus ? null : what);
    }
    // It comes on while it is pointed at, and goes off when it is not.
    things.console.near?.(ev.pointerType === 'mouse' && what === 'console' && !focus);
    canvas.style.cursor = on ? (focus === 'laptop' ? 'none' : hot ? 'pointer' : '') : (what === 'cube' && focus === 'cube') || (what === 'card' && !focus) ? 'grab' : h && what && what === focus && keeps.over(what, h.p) ? 'zoom-in' : what ? 'pointer' : '';
    reach(h);
    gaze.copy(h ? h.p : place(null));
    rested = 0;
    rest();
    wake();
  };
  /** The camera has moved, the pointer has not: the hand goes after it all the same. */
  const track = (): void => {
    if (!seen || focus || !(fly || press || orbit.enabled)) return;
    ray.setFromCamera(xy, camera);
    reach(press ? null : under());
  };
  // ---- The pass on its sling: taken by the card or anywhere along the loop, it hangs from the pointer and swings; let go,
  // it is laid back.
  let tug = -2;
  let tugged = false;
  /** Which point of the loop is under the pointer, if any. */
  const looped = (): number => {
    const o = e.pass.out();
    let [best, near] = [-2, 15];
    for (let k = 1; k <= LOOP; k++) {
      off.set(o[8 + k * 3]!, o[9 + k * 3]!, o[10 + k * 3]!).project(camera);
      const d = Math.hypot((off.x - xy.x) * size.w, (off.y - xy.y) * size.h) / 2;
      if (d < near) [best, near] = [k - 1, d];
    }
    return best;
  };
  const right = new Vector3();
  const pull = (): void => {
    // On a sheet of air that stands where the pass lies and faces the visitor; a little up at once, so it leaves the cloth.
    const at = things.card.root.position;
    const p = LAYOUTS[which].stay.find((q) => q.kind === 'card')!;
    camera.getWorldDirection(off).setY(0).normalize();
    wall.setFromNormalAndCoplanarPoint(off, spot.set(p.x, 0, p.z - 0.6));
    const t = ray.ray.distanceToPlane(wall);
    if (t === null) return;
    ray.ray.at(t, spot);
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    // Kept over open cloth: the card hangs below the hand, and must not swing through what lies there.
    e.pass.pull(...swing(which, spot.x, spot.y + 0.9, spot.z), right.x, right.z);
    gaze.copy(at);
    wake();
  };
  // Before the camera's own: on the pass and on the cube, a drag is theirs instead.
  canvas.addEventListener('pointerdown', (ev) => {
    press = { x: ev.clientX, y: ev.clientY, far: false };
    if (focus === 'folder') {
      if (!ev.isPrimary || ev.button) return;
      slide = { y: ev.clientY, t: ev.timeStamp, v: 0 };
      canvas.setPointerCapture(ev.pointerId);
      return;
    }
    if (focus === 'laptop') return;
    if (!focus && !fly && ev.isPrimary && !ev.button && e.phase === FREE && later < 0 && desk3.calm()) {
      aim(ev);
      const h = under();
      tug = h?.what === 'card' ? -1 : h ? -2 : looped();
      if (tug > -2) {
        orbit.enabled = false;
        canvas.setPointerCapture(ev.pointerId);
        return;
      }
    }
    if (focus !== 'cube' || !ev.isPrimary || ev.button) return;
    aim(ev);
    if (under()?.what !== 'cube') return;
    orbit.enabled = false;
    canvas.setPointerCapture(ev.pointerId);
    soon = true;
    hold();
  });
  /** A tile taken hold of; if Cael's hand is not there with it yet, as soon as it is. */
  let soon = false;
  const hold = (): void => {
    const o = e.cael.out();
    if (!soon || fly || snap || thinking || o[1] !== OFFER || !o[14]) return;
    const h = under();
    if (h?.what !== 'cube') return;
    soon = false;
    const p = cube.root.worldToLocal(h.p.clone());
    const all = p.toArray().map(Math.abs);
    grab = { p, n: all.indexOf(Math.max(...all)), from: xy.clone() };
  };
  orbit.connect(canvas);
  let slide: { y: number; t: number; v: number } | null = null;
  /** A finger on the laptop's page: where it was. */
  canvas.addEventListener('wheel', (ev) => {
    if (focus !== 'folder' && focus !== 'laptop') return;
    ev.preventDefault();
    const by = ev.deltaMode ? ev.deltaY * 34 : ev.deltaY;
    folder.spread(folder.at().to + clamp(by, -140, 140) / 640 / (stops().length - 1));
    folderSays();
    wake();
  }, { passive: false });
  canvas.addEventListener('pointermove', (ev) => {
    if (press && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 6) press.far = true;
    if (slide) {
      // Pushed up, the papers come out and the page goes with the finger.
      if (!press?.far) return;
      const by = (slide.y - ev.clientY) / (size.h * 0.62) / (stops().length - 1);
      const dt = Math.max(1, ev.timeStamp - slide.t);
      slide = { y: ev.clientY, t: ev.timeStamp, v: slide.v * 0.6 + (by / dt) * 0.4 };
      folder.spread(folder.at().to + by);
      return wake();
    }
    if (tug > -2) {
      if (!press?.far) return;
      aim(ev);
      if (!tugged) {
        tugged = true;
        e.pass.take(tug);
        aside();
        say.over(null);
        canvas.style.cursor = 'grabbing';
      }
      return pull();
    }
    if (soon || grab) {
      aim(ev);
      hold();
      return drag3();
    }
    if (!press) return point(ev);
    // Looking round, the hand still goes after the finger.
    aim(ev);
    seen = true;
    reach(null);
    wake();
  });
  const let_go = (ev: PointerEvent): void => {
    const p = press;
    press = null;
    if (slide) {
      const s = slide;
      slide = null;
      if (p?.far) {
        // Let go, it runs on a little and settles at a stop.
        const n = stops().length - 1;
        const on = folder.at().to + (ev.timeStamp - s.t < 90 ? clamp(s.v * 260, -0.6 / n, 0.6 / n) : 0);
        folder.spread(Math.round(clamp(on) * n) / n);
        folderSays();
        return wake();
      }
      if (ev.type === 'pointercancel') return;
      aim(ev);
      const h = under();
      if (h?.what !== 'folder') return back();
      // A paper touched: to the stop where it is read.
      const i = h.o.userData.sheet as number;
      if (i < 0) return;
      const n = stops().length;
      folder.spread(n === 4 && stops()[0]!.x ? i / 3 : n === 2 ? (i > 1 ? 1 : 0.34) : i > 1 ? 2 / 3 : 0.34);
      folderSays();
      return wake();
    }
    if (tug > -2) {
      tug = -2;
      orbit.enabled = free();
      if (tugged) {
        tugged = false;
        e.pass.drop();
        canvas.style.cursor = '';
        return wake();
      }
    }
    if (soon) {
      soon = false;
      orbit.enabled = free();
      return;
    }
    if (grab) {
      grab = null;
      orbit.enabled = free();
      if (twist) {
        const by = Math.round(twist.angle / (Math.PI / 2));
        snap = { axis: twist.axis, side: twist.side, a: twist.angle, b: (by * Math.PI) / 2, t: 0, by };
        twist = null;
      }
      return wake();
    }
    if (!p || p.far || ev.type === 'pointercancel' || ev.button) return;
    point(ev);
    const on = lit3();
    if (on) {
      const to = handset.press(on.x, on.y);
      if (to) window.open(to, '_blank', 'noopener');
      return wake();
    }
    const h = under();
    if (h && h.what === focus && lean(h.p)) return;
    if (h) pick(h.what);
    else if (e.phase === HOLD || e.phase === 5 || focus) back();
    if (ev.pointerType !== 'mouse') over = null;
  };
  canvas.addEventListener('pointerleave', () => {
    things.console.near?.(false);
    if (over) say.over((over = null));
  });
  canvas.addEventListener('pointerup', let_go);
  canvas.addEventListener('pointercancel', let_go);
  canvas.addEventListener('dblclick', (ev) => {
    aim(ev as PointerEvent);
    if (!focus && !under()) home();
  });
  addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !lean(null)) back();
    const by = ['ArrowDown', 'ArrowRight', 'PageDown'].includes(ev.key) ? 1 : ['ArrowUp', 'ArrowLeft', 'PageUp'].includes(ev.key) ? -1 : 0;
    if (by && focus && keeps.has(focus)) {
      ev.preventDefault();
      return next(by);
    }
    if (focus !== 'folder') return;
    if (by > 0 ? folder.at().to < 1 : by && folder.at().to > 0) {
      ev.preventDefault();
      turn(by);
    }
  });
  const home = (): void => {
    if (focus || later >= 0 || e.phase !== FREE) {
      mine = homeView;
      return back();
    }
    go(homeView, 1.1);
  };

  dress(phone.matches || stage.clientWidth / stage.clientHeight < 0.92 ? 'tall' : 'wide');
  new ResizeObserver(fit).observe(stage);
  fit();
  // The first pictures are ready before the opening starts, so it never stops on the way.
  mark('laid out');
  e.step(0.016);
  arm.set(e.joints, e.jaw);
  cael.set(e.cael.out());
  if (!still) {
    ink = sketch(r, new Vector3(0.6, 0, 1.2));
    ink.size(size.w, size.h);
  }
  await Promise.all([r.compileAsync(scene, camera), surfaces(), ink?.ready(scene, camera)]);
  mark('shaders');
  // The graphics driver finishes a surface only when it is first drawn, and the page stands still while it does: so all of
  // it is drawn once now, also what is not in view, and the opening starts when that is through.
  const culled: Object3D[] = [];
  scene.traverse((o) => {
    if ((o as Mesh).isMesh && o.frustumCulled) culled.push(o);
    if ((o as Mesh).isMesh) o.frustumCulled = false;
  });
  r.shadowMap.needsUpdate = true;
  if (ink) ink.draw(scene, camera, 0, -1, true);
  else r.render(scene, camera);
  for (const o of culled) o.frustumCulled = true;
  const done = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
  context.flush();
  for (const t = performance.now(); done && performance.now() - t < 6000; ) {
    await new Promise((go) => setTimeout(go, 16));
    if (context.getSyncParameter(done, context.SYNC_STATUS) === context.SIGNALED) break;
  }
  context.deleteSync(done);
  mark('drawn once');
  if (first.drawing) await goOn(first.drawing);
  // While it is being traced nothing on it stirs.
  open = params.get('rec') !== 'ink';
  if (open) opening();
  wake();
  rest();

  const api: Bench3 = {
    pick,
    back,
    home,
    paint(way) {
      coats.to(way, still);
      wake();
    },
    scramble() {
      if (snap || thinking) return;
      solving = false;
      e.cael.scramble(Math.floor(Math.random() * 1e6) + 1, 12);
      wake();
    },
    solve() {
      if (snap || thinking || e.cael.out()[1] === WORK) return;
      thinking = true;
      cubeSays();
      void e.cael.solve().then(() => {
        [thinking, solving] = [false, true];
        wake();
      });
      wake();
    },
    turn,
    next,
    stop() {
      e.cael.stop();
      wake();
    },
    opening() {
      drop();
      opening();
    },
  };
  if (rec) Object.assign(window, { __bench: { trace: (s: (typeof STILLS)[number]): string => {
    // The bench as it first stands, seen from where fit() stands for that shape of screen, with more of it round the edge.
    const [half, tallest] = HOLDS[s.which] as [number, number];
    const d = Math.max(half / s.as, tallest * (s.which === 'tall' ? 1.07 : 1)) / T;
    const [w, h] = [Math.round(s.reach[0] * 2 * s.px), Math.round(s.reach[1] * 2 * s.px)];
    r.setPixelRatio(s.k);
    r.setSize(w, h, false);
    put({ ...homeView, d });
    camera.fov = (Math.atan(s.reach[1] / d) * 360) / Math.PI;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    ink!.size(w, h);
    ink!.bare(true);
    r.shadowMap.needsUpdate = true;
    ink!.draw(scene, camera, 1.7, -1, true);
    return canvas.toDataURL('image/png');
  }, hold: (t: number): void => { [play, rate] = [t, 0]; r.shadowMap.needsUpdate = true; ink?.draw(scene, camera, clamp(play / PEN) * 1.35, reached(play), true); }, folder, browser, keeps, desk: desk3, lit: () => focus, on: (what: string, u: number, v: number): number[] => { const l = what === 'laptop'; const p = (l ? browser : handset).screen.localToWorld(new Vector3((u - 0.5) * (l ? SCREEN.w : GLASS.w), 0, (0.5 - v) * (l ? SCREEN.h : GLASS.h))).project(camera); return [((p.x + 1) / 2) * size.w, ((1 - p.y) / 2) * size.h]; }, e, r, camera, scene, orbit, api, cube, view: now3, put: (v: Partial<View>) => { put({ ...now3(), ...v, at: v.at ? new Vector3(...(v.at as unknown as [number, number, number])) : now3().at }); wake(); }, at: (what: string): number[] => { const v = targets.find((o) => o.userData.what === what)!.getWorldPosition(new Vector3()).project(camera); return [((v.x + 1) / 2) * size.w, ((1 - v.y) / 2) * size.h]; } } });
  return api;
}
