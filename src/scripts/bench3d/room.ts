// Where it all stands: dark felt that goes on out of sight, the owner's blue mat as a real cloth, and the afternoon through a
// window. There is no table, no wall and no edge.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, NoBlending, type Object3D, PlaneGeometry, PMREMGenerator, RepeatWrapping, Scene, ShaderChunk, SpotLight, SRGBColorSpace, type Texture, TextureLoader, Vector2, type WebGLRenderer } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import felt from '../../assets/bench/felt.webp?url';
import feltN from '../../assets/bench/felt_n.webp?url';
import linen from '../../assets/bench/linen.webp?url';
import linenN from '../../assets/bench/linen_n.webp?url';
import { FOLD } from './leaves.js';
import { CLOTH, DOCK, LAYOUTS, MATS, type Place, THINGS } from './layout.js';
import { box, css, own, picture, put, rng, slab, stuff, tone } from './make';

export type Which = 'wide' | 'tall';
const loads: Promise<unknown>[] = [];
const loader = new TextureLoader();
/** A photographed surface, repeated. */
export function surface(file: string, colour: boolean, x = 1, y = x): Texture {
  let t!: Texture;
  loads.push(new Promise((done) => (t = loader.load(file, done, undefined, done))));
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(x, y);
  t.anisotropy = 8;
  if (colour) t.colorSpace = SRGBColorSpace;
  return t;
}
/** All of them are here. */
export const surfaces = (): Promise<unknown> => Promise.all(loads);

// ---- Shadows as a window makes them: sharp where a thing stands, softer the further what throws them is. The lamp's own
// picture of the scene is asked twice: how far off is what stands in the light, and then how much of the light is hidden.
const [NEAR, FAR, FAR_OFF, ANGLE] = [26, 66, 46, 0.36];
/** The window, as wide as it looks from here. */
const WIDE = 2.3;
/** Points shared out evenly over a round, turned a little differently at every dot. */
const spots = (n: number, use: (r: number, at: string) => string): string => Array.from({ length: n }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / n);
  const a = i * 2.3999632;
  return use(r, `spin * vec2(${(Math.cos(a) * r).toFixed(5)}, ${(Math.sin(a) * r).toFixed(5)})`);
}).join('\n\t\t\t\t');
/** Three's own hard answer, whatever blank lines this build of it has. */
const plain = /float depth = textureLod\( shadowMap, shadowCoord\.xy, 0\.0 \)\.r;\s*#ifdef USE_REVERSED_DEPTH_BUFFER\s*shadow = step\( depth, shadowCoord\.z \);\s*#else\s*shadow = step\( shadowCoord\.z, depth \);\s*#endif/;
const answer = (seek: number, fill: number): string => `float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
				float here = ${(NEAR * FAR).toFixed(1)} / (${FAR.toFixed(1)} - shadowCoord.z * ${(FAR - NEAR).toFixed(1)});
				mat2 spin = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
				float found = 0.0, sum = 0.0, d;
				${spots(seek, (r, at) => `d = textureLod(shadowMap, shadowCoord.xy + ${at} * 0.0125, 0.0).r; if (d < shadowCoord.z - ${(0.0012 * r).toFixed(6)}) { found += 1.0; sum += ${(NEAR * FAR).toFixed(1)} / (${FAR.toFixed(1)} - d * ${(FAR - NEAR).toFixed(1)}); }`)}
				// All of the window hidden, or none of it: known already. Only the edge between is worked out.
				if (found > ${seek - 0.5}) shadow = 0.0;
				else if (found > 0.0) {
					float over = sum / found;
					float wide = clamp((here - over) / over * ${(WIDE / (2 * Math.tan(ANGLE) * FAR_OFF)).toFixed(5)} * 1.6, 0.00042, 0.016);
					float open = 0.0;
					${spots(fill, (r, at) => `open += step(shadowCoord.z - wide * ${(r * 0.055).toFixed(5)}, textureLod(shadowMap, shadowCoord.xy + ${at} * wide, 0.0).r);`)}
					shadow = open / ${fill}.0;
				}`;
/** On pale paper the grain of so few questions shows: there it asks more of them (defines: FINE). */
const soft = `
#ifdef FINE
${answer(14, 26)}
#else
${answer(8, 12)}
#endif
`;
if (!plain.test(ShaderChunk.shadowmap_pars_fragment)) console.error('The soft shadows no longer fit this three.js');
ShaderChunk.shadowmap_pars_fragment = ShaderChunk.shadowmap_pars_fragment.replace(plain, soft);
// What faces away from the lamp is dark whatever stands before it, so nobody asks.
ShaderChunk.lights_fragment_begin = ShaderChunk.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, geometryPosition, directLight );\n\t\tdirectLight.visible = directLight.visible && dot(geometryNormal, directLight.direction) > 0.0;');

export interface Light {
  /** Everything that shines, to put in the scene. */
  all: Object3D[];
  lamp: SpotLight;
  /** How far up it all is, 0 to 1; and the light to read by, on what is held up. */
  level(k: number, scene: Scene, read?: number): void;
}
export function light(renderer: WebGLRenderer, scene: Scene): Light {
  const [key, fill] = [tone('--b3-key'), tone('--b3-fill')];
  // What shines on the metal: a tall window of six panes, a soft wall of light over it, a little colour from the room.
  const face = picture(128, 128, (c) => {
    const d = c.createImageData(128, 128);
    const s = (v: number): number => { const t = Math.min(1, (1 - Math.abs(v)) / 0.42); return t * t * (3 - 2 * t); };
    for (let i = 0; i < 128 * 128; i++) {
      const v = 255 * s(((i % 128) / 63.5) - 1) * s(Math.floor(i / 128) / 63.5 - 1);
      d.data.set([v, v, v, 255], i * 4);
    }
    c.putImageData(d, 0, 0);
  }, false);
  const room = new Scene();
  room.background = new Color(0.03, 0.029, 0.028);
  const glow = (on: Object3D, at: [number, number, number], w: number, h: number, c: Color, k: number, flat = false): Mesh => {
    const o = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: c.clone().multiplyScalar(k), map: flat ? null : face, side: DoubleSide, blending: flat ? NoBlending : AdditiveBlending, depthWrite: flat }));
    o.position.set(...at);
    on.add(o);
    return o;
  };
  const window_ = new Group();
  for (const x of [-1, 1]) for (const y of [-1, 0, 1]) glow(window_, [x * 2.15, y * 3.1, 0], 3.7, 2.7, key, 15, true);
  window_.position.set(9, 9, -8);
  window_.lookAt(0, 1, 0);
  room.add(window_);
  glow(room, [-3, 13, 3], 16, 10, fill, 3.4).lookAt(0, 0, 0);
  glow(room, [-13, 5, 5], 4, 11, fill, 4.6).lookAt(0, 1, 0);
  glow(room, [3, 5, 14], 15, 7, key, 1.0).lookAt(0, 1, 0);
  glow(room, [12, 2.5, 7], 3, 3, tone('--b3-warm'), 3).lookAt(0, 1, 0);
  glow(room, [-9, 2.5, -10], 4, 3, tone('--b3-cord'), 4).lookAt(0, 1, 0);
  glow(room, [0, -6, 0], 60, 60, new Color(0.03, 0.03, 0.032), 1, true).lookAt(0, 0, 0);
  const gen = new PMREMGenerator(renderer);
  scene.environment = gen.fromScene(room, 0.012).texture;
  gen.dispose();

  const lamp = new SpotLight(key, 1, 0, ANGLE, 0.55, 0);
  lamp.position.set(0.42, 0.72, -0.55).normalize().multiplyScalar(FAR_OFF);
  lamp.target.position.set(0.3, 0, 0.6);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.camera.near = NEAR;
  lamp.shadow.camera.far = FAR;
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = 0.035;
  // What the window lets in: its six panes, blurred by the way they have come.
  lamp.map = picture(512, 512, (c, w, h) => {
    c.fillStyle = 'rgb(84 82 84)';
    c.fillRect(0, 0, w, h);
    c.filter = 'blur(6px)';
    c.translate(w * 0.5, h * 0.5);
    c.rotate(-0.24);
    c.transform(1, 0, 0.16, 1, 0, 0);
    c.fillStyle = 'rgb(255 255 255)';
    const [a, b, gap] = [w * 0.2, h * 0.14, w * 0.042];
    for (const x of [-1, 0]) for (const y of [-1.5, -0.5, 0.5]) c.fillRect(x * (a + gap) + gap / 2, y * (b + gap) + gap / 2, a, b);
  });
  const front = new DirectionalLight(fill, 1);
  front.position.set(-9, 11, 15);
  const sky = new HemisphereLight(tone('--b3-fill'), tone('--b3-air'), 1);
  return {
    all: [lamp, lamp.target, front, sky],
    lamp,
    level(k, on, read = 0) {
      on.environmentIntensity = (0.55 + 0.1 * read) * k;
      lamp.intensity = 9.4 * k;
      front.intensity = (0.42 + 1.6 * read) * k;
      sky.intensity = 0.26 * k;
    },
  };
}

/** Dark felt, on and on: it only falls away into the dark. */
export function ground(): Mesh {
  // Nothing in it shines, so it needs no more than how much light falls on it.
  const m = new MeshLambertMaterial({ color: tone('--b3-felt'), map: surface(felt, true, 72), normalMap: surface(feltN, false, 72), normalScale: new Vector2(1.15, 1.15) });
  // Seen twice, once much larger, so no patch of it comes again.
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat wear = texture2D(map, vMapUv * 0.093).g + texture2D(map, vMapUv.yx * 0.031 + 0.37).g;\ndiffuseColor.rgb *= 0.62 + 0.62 * smoothstep(0.55, 1.5, wear);');
  };
  m.customProgramCacheKey = () => 'felt';
  const g = new PlaneGeometry(420, 420).rotateX(-Math.PI / 2);
  const o = new Mesh(g, m);
  o.receiveShadow = true;
  // Most of it is covered: drawn last, what is covered costs nothing.
  o.renderOrder = 9;
  return o;
}

/** The mat's print: a fine drawing grid that only shows close to, and a rule along the near edge. No thing's place is drawn. */
function print(m: { w: number; h: number }): (c: CanvasRenderingContext2D, w: number, h: number) => void {
  return (c, w, h) => {
    const k = w / m.w;
    c.fillStyle = css('--b3-mat');
    c.fillRect(0, 0, w, h);
    // Dyed cloth is never one flat colour, and it pales where it has been folded.
    const r = rng(19);
    for (let i = 0; i < 90; i++) {
      const [x, y, s] = [r() * w, r() * h, (0.6 + r() * 2.2) * k];
      const g = c.createRadialGradient(x, y, 0, x, y, s);
      g.addColorStop(0, r() > 0.5 ? 'rgb(255 255 255 / 0.03)' : 'rgb(0 0 0 / 0.07)');
      g.addColorStop(1, 'rgb(0 0 0 / 0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    const line = (a: number, b: number): void => {
      c.strokeStyle = css('--print-paper', a);
      c.lineWidth = Math.max(1, b * (k / 100));
    };
    const across = (x0: number, y0: number, x1: number, y1: number): void => {
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    };
    const [e, step] = [0.62, 0.25];
    const [nx, ny] = [Math.floor((m.w - e * 2) / step / 4) * 4, Math.floor((m.h - e * 2) / step / 4) * 4];
    const [ox, oy] = [((m.w - nx * step) / 2) * k, ((m.h - ny * step) / 2) * k];
    for (let i = 0; i <= nx; i++) {
      line(i % 4 ? 0.07 : 0.22, i % 4 ? 0.8 : 1.1);
      across(ox + i * step * k, oy, ox + i * step * k, h - oy);
    }
    for (let i = 0; i <= ny; i++) {
      line(i % 4 ? 0.07 : 0.22, i % 4 ? 0.8 : 1.1);
      across(ox, oy + i * step * k, w - ox, oy + i * step * k);
    }
    line(0.5, 1.7);
    c.strokeRect(ox, oy, w - ox * 2, h - oy * 2);
    // A ruler in centimetres, five to a unit, as a cutting mat has.
    for (let i = 0; i <= (nx * step) * 5; i++) across(ox + (i / 5) * k, h - oy, ox + (i / 5) * k, h - oy + (i % 5 ? 0.06 : 0.13) * k);
    c.fillStyle = css('--print-paper', 0.6);
    c.font = `${0.12 * k}px 'Space Mono', monospace`;
    for (let i = 0; i <= nx / 4; i++) c.fillText(String(i * 5), ox + i * step * 4 * k + 0.03 * k, h - oy + 0.24 * k);
    c.textAlign = 'right';
    c.fillText('BENCH 01', w - ox, oy - 0.1 * k);
  };
}
/** How high the cloth lies: nearly flat, soft folds that never went, and one corner that will not stay down. */
function lie(m: { x: number; z: number; w: number; h: number }, x: number, z: number): number {
  const [u, v] = [x / m.w + 0.5, z / m.h + 0.5];
  // Pressed flat where the folder opens, under the laptop, and under the list.
  const l = LAYOUTS[m === MATS.wide ? 'wide' : 'tall'];
  const from = (at: { x: number; z: number }, w: number, h: number): number => Math.max(Math.abs(x + m.x - at.x) - w / 2 - 0.25, Math.abs(z + m.z - at.z) - h / 2 - 0.35);
  const lies = l.stay.filter((p) => p.kind === 'laptop' || p.kind === 'tools').map((p) => from(p, THINGS[p.kind].size[0]!, THINGS[p.kind].size[2]!));
  const loose = Math.max(0, Math.min(1, Math.min(from({ x: l.slid.x, z: l.slid.z + FOLD.front / 2 }, FOLD.w, FOLD.back + FOLD.front), ...lies) / 0.5 + 0.5));
  let y = CLOTH;
  // Two old folds.
  y += loose * (0.012 * Math.exp(-(((x + m.w * 0.17) / 0.09) ** 2)) + 0.009 * Math.exp(-(((x - m.w * 0.17) / 0.08) ** 2)));
  y += loose * 0.01 * (Math.sin(x * 1.3 + z * 0.7) * Math.sin(z * 1.1 - x * 0.35)) * Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 9 + 0.25);
  // The near right corner lifts and rolls back a little; the far left one only just.
  const curl = Math.max(0, x / 1 + z / 1 - (m.w / 2 + m.h / 2 - 1.25));
  y += 0.3 * curl ** 2;
  const far = Math.max(0, -x - z - (m.w / 2 + m.h / 2 - 0.7));
  return y + 0.16 * far ** 2;
}
function cloth(m: { x: number; z: number; w: number; h: number }): BufferGeometry {
  const [nx, nz] = [Math.round(m.w * 11), Math.round(m.h * 11)];
  const [pos, uv, ix]: [number[], number[], number[]] = [[], [], []];
  const r = (d: number): number => Math.max(0, 0.28 - d);
  const spot = (i: number, j: number): [number, number] => {
    const [x, z] = [(i / nx - 0.5) * m.w, (j / nz - 0.5) * m.h];
    // Round corners, and an edge that wanders a hair, as sewn cloth has.
    const [dx, dz] = [m.w / 2 - Math.abs(x), m.h / 2 - Math.abs(z)];
    const [a, b] = [r(dx), r(dz)];
    const in_ = a > 0 && b > 0 ? Math.max(0, Math.hypot(a, b) - 0.28) : 0;
    const w = 0.012 * Math.sin(x * 2.1 + z * 1.7);
    return [x - Math.sign(x) * (in_ * (a / (a + b || 1))) + w * (dz < 0.02 ? 1 : 0) * 0, z - Math.sign(z) * (in_ * (b / (a + b || 1))) + (dz < 0.3 ? w : 0)];
  };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const [x, z] = spot(i, j);
    pos.push(x, lie(m, x, z), z);
    uv.push(x / m.w + 0.5, 0.5 - z / m.h);
  }
  const at = (i: number, j: number): number => j * (nx + 1) + i;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) ix.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
  // Its edge: down to its underside, all round.
  const rim: number[] = [];
  for (let i = 0; i < nx; i++) rim.push(at(i, 0));
  for (let j = 0; j < nz; j++) rim.push(at(nx, j));
  for (let i = nx; i > 0; i--) rim.push(at(i, nz));
  for (let j = nz; j > 0; j--) rim.push(at(0, j));
  const base = pos.length / 3;
  for (const k of rim) {
    pos.push(pos[k * 3]! * 0.9985, pos[k * 3 + 1]! - CLOTH * 1.3, pos[k * 3 + 2]! * 0.997);
    uv.push(uv[k * 2]!, uv[k * 2 + 1]!);
  }
  rim.forEach((k, i) => {
    const n = (i + 1) % rim.length;
    ix.push(k, rim[n]!, base + i, base + i, rim[n]!, base + n);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
/** The cloth's own shape, for what is printed over it (drawings.ts). */
export const overcloth = (which: Which): BufferGeometry => cloth(MATS[which]);
/** Its hem, sewn all round with a thick thread. */
function hem(m: { x: number; z: number; w: number; h: number }): BufferGeometry {
  const one = new CylinderGeometry(0.012, 0.012, 0.09, 5, 1).rotateZ(Math.PI / 2);
  const all: BufferGeometry[] = [];
  const e = 0.17;
  const way = box(m.w - e * 2, m.h - e * 2, 0.16).getSpacedPoints(Math.round(((m.w + m.h) * 2) / 0.145));
  way.forEach((p, i) => {
    const q = way[(i + 1) % way.length]!;
    if (p.distanceTo(q) < 0.02) return;
    const [x, z] = [(p.x + q.x) / 2, -(p.y + q.y) / 2];
    all.push(one.clone().rotateY(Math.atan2(q.y - p.y, q.x - p.x)).translate(x, lie(m, x, z) + 0.004, z));
  });
  return mergeGeometries(all)!;
}

/** A soft dark round where something stands, so nothing floats: all of them in one draw. */
let blot: MeshBasicMaterial | null = null;
export interface Blots {
  o: Mesh;
  /** How dark one is now, 0 to 1. */
  pale(i: number, to: number): void;
}
export function contacts(all: { x: number; y: number; z: number; turn: number; w: number; h: number }[], dark = 0.62): Blots {
  blot ??= new MeshBasicMaterial({ color: 0x000000, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, alphaMap: picture(128, 128, (c) => {
    const d = c.createImageData(128, 128);
    for (let i = 0; i < 128 * 128; i++) {
      const [x, y] = [Math.abs((i % 128) / 63.5 - 1), Math.abs(Math.floor(i / 128) / 63.5 - 1)];
      // Full under the thing (its inner half), gone at the rim.
      const [a, b] = [Math.max(0, x - 0.5) / 0.5, Math.max(0, y - 0.5) / 0.5];
      const v = 255 * Math.max(0, 1 - Math.hypot(a, b)) ** 2.2;
      d.data.set([v, v, v, 255], i * 4);
    }
    c.putImageData(d, 0, 0);
  }, false) });
  const g = mergeGeometries(all.map((b) => new PlaneGeometry(b.w * 2, b.h * 2).rotateX(-Math.PI / 2).rotateY(b.turn).translate(b.x, b.y, b.z)))!;
  const ink = new BufferAttribute(new Float32Array(all.length * 16), 4);
  g.setAttribute('color', ink);
  const o = own(new Mesh(g, blot));
  o.renderOrder = 10;
  o.raycast = () => {};
  const pale = (i: number, to: number): void => {
    if (ink.getW(i * 4) === Math.fround(to)) return;
    for (let k = 0; k < 4; k++) ink.setW(i * 4 + k, to);
    ink.needsUpdate = true;
  };
  all.forEach((_, i) => pale(i, dark));
  return { o, pale };
}

/** A machined rest a thing leans in: a foot, a back, and a lip its near edge stands behind. */
export function dock(p: Place): Group {
  const g = new Group();
  const [w, , h] = THINGS[p.kind].size as [number, number, number];
  const a = ((p.lean ?? 0) * Math.PI) / 180;
  const alu = stuff('--b3-steel', 0.36, 1);
  alu.color.multiplyScalar(0.5);
  const dark = stuff('--b3-black', 0.7);
  const wide = w * 0.62;
  const deep = Math.cos(a) * h * 0.62 + 0.5;
  // Its near edge stands before the thing's.
  const near = (h / 2) * Math.cos(a) + 0.3;
  g.add(put(slab(box(wide, deep, 0.12), 0.07, 0.02), alu, 0, CLOTH, near - deep / 2));
  const tilt = new Group();
  tilt.position.y = CLOTH + (h / 2) * Math.sin(a) + DOCK.up;
  tilt.rotation.x = a;
  tilt.add(put(slab(box(wide * 0.8, h * 0.62, 0.1), 0.06, 0.018), alu, 0, -0.075, h * 0.19), put(slab(box(wide * 0.6, h * 0.4, 0.06), 0.016, 0.004), dark, 0, -0.016, h * 0.16));
  // Two short prongs, so what stands out of its foot between them has room.
  for (const s of [-1, 1]) tilt.add(put(slab(box(0.24, 0.11, 0.03), DOCK.lip + 0.075, 0.018), alu, s * (w / 2 - 0.2), -0.075, h / 2 + 0.065));
  tilt.add(put(slab(box(w - 0.16, 0.2, 0.03), 0.05, 0.016), alu, 0, -0.075, h / 2 - 0.02));
  g.add(tilt);
  g.position.set(p.x, 0, p.z);
  g.rotation.y = (p.turn * Math.PI) / 180;
  return g;
}

/** What is laid out for one shape of screen: the cloth, the docks, and the dark under what never moves. */
export function lay(which: Which): Group {
  const g = new Group();
  const m = MATS[which];
  const px = which === 'wide' ? 3072 : 2048;
  const map = picture(px, Math.round((px * m.h) / m.w), print(m));
  const weave = surface(linen, false);
  const face = new MeshLambertMaterial({ map, normalMap: surface(linenN, false, m.w * 0.42, m.h * 0.42), normalScale: new Vector2(0.75, 0.75), side: DoubleSide });
  // The print sits in the weave: dark between the threads, worn on top of them.
  face.onBeforeCompile = (s) => {
    s.uniforms.weave = { value: weave };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D weave;').replace('#include <map_fragment>', `#include <map_fragment>\nfloat thread = texture2D(weave, vMapUv * vec2(${(m.w * 0.42).toFixed(3)}, ${(m.h * 0.42).toFixed(3)})).g;\ndiffuseColor.rgb *= 0.42 + 0.78 * thread;`);
  };
  face.customProgramCacheKey = () => `cloth ${which}`;
  const sheet = put(cloth(m), face, m.x, 0, m.z);
  sheet.renderOrder = 7;
  const thread = stuff('--b3-cord', 0.7);
  thread.color.lerp(new Color(1, 1, 1), 0.3);
  const sewn = put(hem(m), thread, m.x, 0, m.z);
  sewn.castShadow = false;
  g.add(sheet, sewn);
  const l = LAYOUTS[which];
  for (const p of l.stay) if (p.lean) g.add(dock(p));
  return g;
}
