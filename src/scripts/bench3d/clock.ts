// Ron's first ESP32 project, after his own photographs of it: the board on its cable from the laptop, four wires, and a small
// screen that tells the time, leant on the kit's shut box. The screen is drawn dot by dot as the real one is (128 by 64, the
// letters of Adafruit's library). Board and screen are half as large again as they are, so the time can be read from the bench.
import { CatmullRomCurve3, CylinderGeometry, Group, MeshBasicMaterial, MeshStandardMaterial, type Object3D, Path, type Ray, type Shape, SphereGeometry, Vector3 } from 'three';
import { Cord, Loom, type Pin } from './cords';
import { CLOTH, KIT, LAYOUTS, PINS, propped, stood } from './layout.js';
import { box, css, fuse, type Look, own, picture, plate, put, slab, stuff, tone } from './make';
import type { Which } from './room';
import { type Solid, Wires } from './wires';

const [W, H, DOT] = [128, 64, 5];
/** Five columns a letter, the lowest bit on top. */
const FONT: Record<string, number[]> = Object.fromEntries((
  ' 0000000000|,0050300000|.0060600000|:0000140000|-0808080808|/2010080402|?0201590906|\'0000070300|+08083E0808|&3649562050|!00005F0000'
  + '|03E5149453E|100427F4000|27249494946|32141494D33|41814127F10|52745454539|63C4A494931|74121110907|83649494936|9464949291E'
  + '|A7C1211127C|B7F49494936|C3E41414122|D7F4141413E|E7F49494941|F7F09090901|G3E41415173|H7F0808087F|I00417F4100|J2040413F01|K7F08142241|L7F40404040|M7F021C027F|N7F0408107F|O3E4141413E|P7F09090906|Q3E4151215E|R7F09192946|S2649494932|T03017F0103|U3F4040403F|V1F2040201F|W3F4038403F|X6314081463|Y0304780403|Z6159494D43'
  + '|a2054547840|b7F28444438|c3844444428|d384444287F|e3854545418|f00087E0902|g18A4A49C78|h7F08040478|i00447D4000|j2040403D00|k7F10284400|l00417F4000|m7C04780478|n7C08040478|o3844444438|pFC18242418|q18242418FC|r7C08040408|s4854545424|t04043F4424|u3C4040207C|v1C2040201C|w3C4030403C|x4428102844|y4C9090907C|z4464544C44'
).split('|').map((s) => [s[0]!, s.slice(1).match(/../g)!.map((h) => parseInt(h, 16))]));

/** What the screen shows in place of the clock: what it is called, what the visitor has, a line under it. Typed, its name
 * comes a letter at a time behind a cursor, as large as the glass takes it, then the line. */
export interface Note { head?: string; name: string; line: string; typed?: boolean }
/** Milliseconds a letter, a letter of the line under it, and between the cursor's on and off. */
const [LETTER, SMALL, BLINK] = [62, 22, 530];

/** A wire's plug, across and long; half as thick as a wire is. */
const [PLUG, THIN] = [[0.077, 0.436] as const, 0.024];
/** A box of this size round that place on it, for the wires to stay out of. */
const block = (o: Object3D, mid: readonly number[], size: readonly number[]): Solid => {
  const e = o.matrixWorld.elements;
  const way = (i: number): number[] => [e[i]!, e[i + 1]!, e[i + 2]!];
  return { o: new Vector3(...(mid as [number, number, number])).applyMatrix4(o.matrixWorld).toArray(), x: way(0), y: way(4), z: way(8), half: size.map((v) => v / 2) };
};
/** A line through these as the points of a wire: the first two and the last two as they are, more of them near the plugs, where it
 * bends most. */
const spread = (by: Vector3[]): number[][] => {
  const line = new CatmullRomCurve3(by.slice(1, -1), false, 'centripetal');
  const n = 26;
  return [by[0]!, ...Array.from({ length: n }, (_, i) => line.getPointAt(((t) => t + (0.62 * Math.sin(2 * Math.PI * t)) / (-2 * Math.PI))(i / (n - 1)))), by.at(-1)!].map((v) => v.toArray());
};

export function buildClock(m: Look, wake: () => void) {
  const root = new Group();
  const [bw, bh, bd] = KIT.box as [number, number, number];
  const [sw, , sh] = KIT.screen as [number, number, number];
  const [w, , d] = KIT.board as [number, number, number];

  // ---- The box, shut: its lid shows what is in it.
  const kit = new Group();
  const lid = picture(1024, Math.round((1024 * bd) / bw), (c, X, Y) => {
    c.fillStyle = css('--b3-leaf');
    c.fillRect(0, 0, X, Y);
    const ink = css('--b3-satin');
    c.fillStyle = c.strokeStyle = ink;
    c.font = '700 64px "Space Grotesk Variable", "Space Grotesk", sans-serif';
    c.textBaseline = 'alphabetic';
    c.fillText('ESP32', 52, 100);
    c.font = '500 40px "Space Grotesk Variable", "Space Grotesk", sans-serif';
    c.fillText('Basic Starter Kit', 260, 98);
    c.fillRect(52, 130, X - 104, 3);
    // The parts, each in a square of its own.
    const [cols, rows, x0, y0] = [6, 3, 52, 162];
    const [cw, ch] = [(X - 104) / cols, (Y - y0 - 40) / rows];
    c.lineCap = c.lineJoin = 'round';
    for (let i = 0; i < cols * rows; i++) {
      const [x, y] = [x0 + (i % cols) * cw + cw / 2, y0 + Math.floor(i / cols) * ch + ch / 2];
      c.save();
      c.translate(x, y);
      c.lineWidth = 2;
      c.strokeStyle = css('--b3-grey', 0.45);
      c.strokeRect(-cw / 2 + 5, -ch / 2 + 5, cw - 10, ch - 10);
      PARTS[i % PARTS.length]!(c, i);
      c.restore();
    }
  });
  const card = stuff('--b3-leaf', 0.78);
  kit.add(put(slab(box(bw, bd, 0.06), bh - 0.012, 0.03), card, 0, 0, 0));
  // Where the lid comes down over the tray.
  const seam = put(slab(box(bw + 0.03, bd + 0.03, 0.07), bh * 0.7, 0.02), card, 0, bh * 0.3 - 0.012, 0);
  kit.add(seam, put(plate(box(bw - 0.02, bd - 0.02, 0.05), bw - 0.02, bd - 0.02), new MeshStandardMaterial({ map: lid, roughness: 0.62 }), 0, bh - 0.008, 0));

  // ---- The screen, seen from its front: x right, y up its face, z out of it (it is made lying, face up).
  const oled = new Group();
  const blue = stuff('--b3-pcb', 0.42);
  const face = box(sw, sh, 0.05);
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const at = sw / 2 - 0.085;
    const p = new Path();
    p.absarc(x * at, y * at, 0.04, 0, Math.PI * 2, true);
    face.holes.push(p);
    // Bare metal round each hole.
    const ring = box(0.13, 0.13, 0.065);
    const q = new Path();
    q.absarc(0, 0, 0.04, 0, Math.PI * 2, true);
    ring.holes.push(q);
    oled.add(put(slab(ring, 0.012, 0.003), m.steel, x * at, 0.036, -y * at));
  }
  oled.add(put(slab(face, 0.04, 0.008), blue));
  const say = picture(512, 96, (c, X, Y) => {
    c.fillStyle = css('--b3-pcb');
    c.fillRect(0, 0, X, Y);
    c.fillStyle = css('--b3-paint', 0.85);
    c.font = '500 34px "Space Mono", monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    ['VCC', 'GND', 'SCL', 'SDA'].forEach((t, i) => c.fillText(t, X / 2 + (i - 1.5) * 92, Y / 2));
  });
  oled.add(put(plate(box(sw * 0.62, sw * 0.116, 0), sw * 0.62, sw * 0.116), new MeshStandardMaterial({ map: say, roughness: 0.45 }), 0, 0.0412, -sh * 0.325));
  // The glass, its dots in the upper part of it; the green film its wires are printed on goes round the side.
  const [gw, gh] = [sw * 0.985, sh * 0.6];
  const gz = 0.03;
  oled.add(put(slab(box(gw, gh, 0.02), 0.055, 0.008), stuff('--b3-glass', 0.12), 0, 0.04, gz));
  oled.add(put(slab(box(0.17, 0.24, 0.02), 0.012, 0.003), stuff('--b3-film', 0.35), sw / 2 + 0.07, 0.03, -0.12));
  for (const x of [-0.17, 0.17]) oled.add(put(slab(box(0.07, 0.07, 0.01), 0.05, 0.006), m.black, x * sw * 1.4, 0, sh / 2 - 0.02));
  const lit = new Uint8Array(W * H);
  let el!: CanvasRenderingContext2D;
  const shown = picture(W * DOT, H * DOT, (c) => void (el = c), true, true);
  const glow = new MeshBasicMaterial({ map: shown });
  const [aw, ah] = [sw * 0.86, sw * 0.43];
  const dots = own(put(plate(box(aw, ah, 0), aw, ah), glow, 0, 0.0962, gz - 0.03));
  dots.castShadow = false;
  oled.add(dots);
  // Four pins through the board, and the plugs on them, side by side.
  const four = [0, 1, 2, 3].map((i) => (i - 1.5) * PINS.pitch);
  const gold = stuff('--b3-pin', 0.3, 1);
  /** A wire's black end: a square sleeve, with the notch its spring clicks into. */
  const plug = (x: number, y: number, z: number, down: boolean): Group => {
    const g = new Group();
    g.add(put(slab(box(PLUG[0], PLUG[1], 0.008), PLUG[0], 0.006), m.black, 0, -PLUG[0] / 2, 0));
    g.add(put(slab(box(0.034, 0.09, 0.004), 0.002, 0), m.steel, 0, PLUG[0] / 2, 0.05));
    g.position.set(x, y, z);
    if (down) g.rotation.x = Math.PI / 2;
    return g;
  };
  for (const x of four) {
    oled.add(put(new SphereGeometry(0.026, 8, 6), gold, x, 0.045, -sh * 0.44));
    // Out of the back of it and up: they stand over its top edge.
    oled.add(plug(x, -0.038, -sh / 2 - 0.17, false));
  }
  oled.add(put(slab(box(0.33, 0.11, 0.01), 0.08, 0.008), m.black, 0, -0.082, -sh * 0.44));

  // ---- The board, a 30 pin ESP32 DevKit V1: x along it, the cable's end at -x, y 0 its underside. The screen's four go to
  // these: 3V3, GND, D22 and D21, counted from the cable's end of their row, which is the one at +z.
  const esp = new Group();
  const mask = stuff('--b3-mask', 0.42);
  const used = [0, 1, 13, 10];
  const across = (i: number): number => (i - 7) * PINS.pitch;
  const over = 0.05;
  const cut4 = (s: Shape): Shape => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const p = new Path();
      p.absarc(x * (w / 2 - 0.09), z * (d / 2 - 0.082), 0.046, 0, Math.PI * 2, true);
      s.holes.push(p);
    }
    return s;
  };
  esp.add(put(slab(cut4(box(w, d, 0.05)), over, 0.006), mask, 0, 0, 0));
  /** What is printed on it: x and z as they are on the board. */
  const print = picture(1536, Math.round((1536 * d) / w), (c, X, Y) => {
    const k = X / w;
    c.fillStyle = css('--b3-mask');
    c.fillRect(0, 0, X, Y);
    c.translate(X / 2, Y / 2);
    // The copper under the black: only just there.
    c.strokeStyle = css('--b3-paint', 0.05);
    c.lineWidth = 0.011 * k;
    c.lineJoin = 'round';
    for (let i = 0; i < 15; i++) for (const s of [-1, 1]) {
      const [x, to] = [across(i) * k, (-0.02 + (i - 7) * 0.026 * s) * k];
      c.beginPath();
      c.moveTo(x, s * PINS.row * k);
      c.lineTo(x, s * (0.27 - (i % 4) * 0.02) * k);
      c.lineTo(to, s * (0.15 - (i % 5) * 0.022) * k);
      c.stroke();
    }
    c.fillStyle = css('--b3-paint', 0.13);
    for (let i = 0; i < 26; i++) {
      c.beginPath();
      c.arc((-0.6 + ((i * 0.381) % 0.58)) * k, (-0.27 + ((i * 0.227) % 0.54)) * k, 0.007 * k, 0, 7);
      c.fill();
    }
    const white = css('--b3-paint', 0.88);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const rows = [
      ['VIN', 'GND', 'D13', 'D12', 'D14', 'D27', 'D26', 'D25', 'D33', 'D32', 'D35', 'D34', 'VN', 'VP', 'EN'],
      ['3V3', 'GND', 'D15', 'D2', 'D4', 'RX2', 'TX2', 'D5', 'D18', 'D19', 'D21', 'RX0', 'TX0', 'D22', 'D23'],
    ];
    rows.forEach((row, r) => row.forEach((t, i) => {
      const [x, s] = [across(i) * k, r ? 1 : -1];
      c.fillStyle = css('--b3-pin');
      c.beginPath();
      c.arc(x, s * PINS.row * k, 0.03 * k, 0, 7);
      c.fill();
      c.fillStyle = white;
      c.font = `500 ${0.033 * k}px "Space Mono", monospace`;
      c.save();
      c.translate(x, s * 0.33 * k);
      c.rotate(-Math.PI / 2);
      c.fillText(t, 0, 0);
      c.restore();
    }));
    // Bare metal round the four holes.
    c.strokeStyle = css('--b3-steel', 0.8);
    c.lineWidth = 0.016 * k;
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      c.beginPath();
      c.arc(x * (w / 2 - 0.09) * k, z * (d / 2 - 0.082) * k, 0.056 * k, 0, 7);
      c.stroke();
    }
    c.fillStyle = c.strokeStyle = white;
    c.font = `500 ${0.034 * k}px "Space Mono", monospace`;
    for (const [t, x, z] of [['EN', -0.565, -0.2], ['BOOT', -0.548, 0.2]] as const) {
      c.save();
      c.translate(x * k, z * k);
      c.rotate(-Math.PI / 2);
      c.fillText(t, 0, 0);
      c.restore();
    }
    // What the chips stand in.
    c.lineWidth = 0.005 * k;
    c.strokeRect(-0.285 * k, -0.035 * k, 0.2 * k, 0.2 * k);
  });
  const top = own(put(plate(cut4(box(w - 0.016, d - 0.016, 0.042)), w - 0.016, d - 0.016), new MeshStandardMaterial({ map: print, roughness: 0.42 }), 0, over + 0.0012, 0));
  top.castShadow = false;
  esp.add(top);
  // Its pins, through it: solder on top, what they are held in and the pins themselves under it.
  for (const z of [-1, 1]) {
    esp.add(put(slab(box(PINS.pitch * 15, PINS.pitch, 0.008), PINS.pitch, 0.006), m.black, 0, -PINS.pitch, z * PINS.row));
    for (let i = 0; i < 15; i++) {
      const bead = put(new SphereGeometry(0.025, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), m.steel, across(i), over, z * PINS.row);
      bead.scale.y = 1.15;
      esp.add(bead, put(slab(box(0.021, 0.021, 0), PINS.deep - 0.004, 0), gold, across(i), -PINS.deep, z * PINS.row));
    }
  }
  // The plugs, pushed up on to four of the pins from below: the board stands on them.
  for (const i of used) esp.add(plug(across(i), -PINS.plug + PLUG[1] / 2, PINS.row, true));
  // The radio, on a board of its own: its can, and the wire that talks, to and fro on the end of it.
  const [mx, cx] = [w / 2 - 0.395, w / 2 - 0.5];
  esp.add(put(slab(box(0.79, 0.56, 0.006), 0.026, 0.003), mask, mx, over, 0));
  esp.add(put(slab(box(0.547, 0.49, 0.02), 0.098, 0.012), m.steel, cx, over + 0.026, 0));
  const lead = stuff('--b3-pin', 0.45, 0.6);
  for (let i = 0; i < 7; i++) {
    const z = -0.21 + i * 0.058;
    esp.add(put(slab(box(0.125, 0.016, 0), 0.003, 0), lead, w / 2 - 0.105, over + 0.026, z));
    if (i < 6) esp.add(put(slab(box(0.016, 0.074, 0), 0.003, 0), lead, w / 2 - (i % 2 ? 0.05 : 0.16), over + 0.026, z + 0.029));
  }
  esp.add(put(slab(box(0.016, 0.1, 0), 0.003, 0), lead, w / 2 - 0.05, over + 0.026, 0.187));
  // Its own feet, soldered down on both sides.
  for (const z of [-1, 1]) for (let i = 0; i < 14; i++) esp.add(put(slab(box(0.028, 0.02, 0.004), 0.018, 0.004), m.steel, cx - 0.255 + i * 0.0394, over, z * 0.281));
  const cap = own(put(plate(box(0.46, 0.2, 0), 0.46, 0.2), new MeshStandardMaterial({
    map: picture(512, 222, (c, X, Y) => {
      c.fillStyle = css('--b3-dark', 0.8);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '700 58px "Space Grotesk Variable", "Space Grotesk", sans-serif';
      c.fillText('ESP32-WROOM-32', X / 2, Y * 0.5);
    }), transparent: true, depthWrite: false, roughness: 0.6,
  }), cx, over + 0.1252, 0));
  cap.castShadow = false;
  // Read with the wire that talks at the top, as on the real one.
  cap.rotation.y = -Math.PI / 2;
  esp.add(cap);
  // A chip with legs on two sides, or on all four.
  const chip = (x: number, z: number, a: number, b: number, h: number, legs: number, round: boolean): void => {
    esp.add(put(slab(box(a, b, 0.006), h, 0.006), m.black, x, over + 0.006, z));
    const n = (legs - 1) / 2;
    for (let i = 0; i < legs; i++) for (const s of [-1, 1]) {
      esp.add(put(slab(box(0.012, 0.03, 0), 0.012, 0), m.steel, x + ((i - n) / (legs + 0.6)) * a, over, z + s * (b / 2 + 0.008)));
      if (round) esp.add(put(slab(box(0.03, 0.012, 0), 0.012, 0), m.steel, x + s * (a / 2 + 0.008), over, z + ((i - n) / (legs + 0.6)) * b));
    }
  };
  // What talks to the cable, what makes 3.3 volts of 5, and two small ones that restart it.
  chip(-0.185, 0.065, 0.155, 0.155, 0.028, 7, true);
  chip(-0.4, -0.13, 0.2, 0.11, 0.05, 3, false);
  esp.add(put(slab(box(0.095, 0.045, 0.004), 0.014, 0.003), m.steel, -0.4, over, -0.2));
  chip(-0.13, -0.14, 0.09, 0.042, 0.034, 2, false);
  chip(-0.13, -0.225, 0.09, 0.042, 0.034, 2, false);
  // Two buttons by the cable: metal, with a black one in the middle.
  for (const z of [-1, 1]) {
    esp.add(put(slab(box(0.13, 0.11, 0.012), 0.05, 0.006), m.steel, -w / 2 + 0.115, over, z * 0.2));
    esp.add(put(new CylinderGeometry(0.029, 0.029, 0.03, 16), m.black, -w / 2 + 0.115, over + 0.06, z * 0.2));
  }
  // The crumbs: brown ones that hold a charge, black ones that hold it back, each with silver ends.
  const brown = stuff('--b3-sand', 0.6);
  for (const [x, z, turn, dark] of [[-0.43, 0.02, 0, 1], [-0.43, 0.075, 0, 1], [-0.43, 0.13, 0, 0], [-0.33, 0.21, 1, 0], [-0.27, 0.215, 1, 1], [-0.21, 0.215, 1, 1], [-0.15, 0.215, 1, 0], [-0.26, -0.1, 1, 0], [-0.26, -0.2, 1, 0], [-0.04, 0.02, 1, 0], [-0.04, 0.12, 1, 1], [-0.53, -0.04, 1, 1]] as const) {
    const g = new Group();
    g.add(put(slab(box(0.03, 0.028, 0), 0.02, 0.003), dark ? m.black : brown), put(slab(box(0.05, 0.027, 0), 0.017, 0.002), m.steel));
    g.position.set(x, over, z);
    g.rotation.y = turn * (Math.PI / 2);
    esp.add(g);
  }
  // The socket, a little over the edge, its shell folded out of one sheet.
  esp.add(put(slab(box(0.185, 0.233, 0.02), 0.08, 0.014), m.steel, -w / 2 + 0.075, over, 0));
  // Its one red light: on, as long as the cable is in.
  const red = new MeshBasicMaterial({ color: tone('--b3-led') });
  red.color.multiplyScalar(2.2);
  const lamp = own(put(slab(box(0.055, 0.035, 0.008), 0.028, 0.005), red, -0.44, over, 0.235));
  lamp.castShadow = false;
  const pool = own(put(plate(box(0.62, 0.62, 0.31), 0.62, 0.62), new MeshBasicMaterial({
    map: picture(64, 64, (c, X) => {
      const g = c.createRadialGradient(X / 2, X / 2, 0, X / 2, X / 2, X / 2);
      g.addColorStop(0, css('--b3-led', 0.75));
      g.addColorStop(0.35, css('--b3-led', 0.22));
      g.addColorStop(1, css('--b3-led', 0));
      c.fillStyle = g;
      c.fillRect(0, 0, X, X);
    }), transparent: true, depthWrite: false,
  }), -0.44, over + 0.012, 0.235));
  pool.castShadow = pool.receiveShadow = false;
  esp.add(lamp, pool);
  esp.add(put(slab(box(0.05, 0.03, 0.006), 0.024, 0.004), m.paint, -0.44, over, 0.183));
  // The cable's end in it.
  esp.add(put(slab(box(0.05, 0.17, 0.01), 0.05, 0.006), m.steel, -w / 2 - 0.035, over + 0.015, 0));
  esp.add(put(slab(box(0.4, 0.23, 0.05), 0.15, 0.035), m.black, -w / 2 - 0.255, over - 0.035, 0), put(slab(box(0.14, 0.13, 0.03), 0.12, 0.03), m.black, -w / 2 - 0.5, over - 0.02, 0));
  const jack = new Group();
  jack.add(put(slab(box(0.52, 0.3, 0.05), 0.15, 0.03), m.black, 0.3, -0.075, 0), put(slab(box(0.12, 0.24, 0.01), 0.09, 0.006), m.steel, 0.02, -0.045, 0));

  // ---- Four wires, and the cable to the laptop.
  let loom: Loom | null = null;
  let hung: Wires | null = null;
  /** Where the pointer was a moment ago. */
  let was: Ray | null = null;
  let ends: Pin[][] = [];
  const skin = (name: string, dull = 0.5) => ({ color: tone(name), roughness: dull, metalness: 0 });
  const wires = ['--b3-wire-red', '--b3-satin', '--b3-wire-green', '--b3-wire-blue'].map((n) => skin(n));
  const seat = (o: Object3D, [x, z, turn]: readonly number[], y: number): void => {
    o.position.set(x!, y, z!);
    o.rotation.set(0, (turn! * Math.PI) / 180, 0);
  };
  const lay = (which: Which): void => {
    const k = LAYOUTS[which].kit;
    seat(kit, k.box, CLOTH);
    // It stands on its lower edge and leans back, its plugs on the box's edge.
    for (const [o, { p, q }] of [[oled, propped(k)], [esp, stood(k)]] as const) {
      o.position.set(...(p as [number, number, number]));
      o.quaternion.set(...(q as [number, number, number, number]));
    }
    seat(jack, k.jack, CLOTH + 0.17);
    root.updateMatrixWorld(true);
    const at = (o: Object3D, x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).applyMatrix4(o.matrixWorld);
    const pin = (v: Vector3): Pin => [root, v.x, v.y, v.z];
    // How each is laid by hand: out of the plugs on the screen, up and over, down on to the cloth, and in under the board's raised side
    // to the plug there. How it then lies is up to its weight (wires.ts).
    // Whether there is room for them to run back before the box is in their way.
    const roomy = at(esp, 0, -PINS.plug, PINS.row).applyMatrix4(kit.matrixWorld.clone().invert()).z - bd / 2 > 0.7;
    const s = Math.sign(k.board[0]! - k.screen[0]!) || 1;
    const lines = four.map((x, i) => {
      const [a0, a1] = [at(oled, x, -0.038, -sh / 2 - 0.36), at(oled, x, -0.038, -sh / 2 - 0.44)];
      const [b0, b1] = [at(esp, across(used[i]!), -PINS.plug + 0.02, PINS.row), at(esp, across(used[i]!), -PINS.plug - 0.035, PINS.row)];
      const out = new Vector3(0, 0, 1).transformDirection(esp.matrixWorld).setY(0).normalize();
      const low = CLOTH + THIN * 1.5;
      const by = roomy ? [
        a0, a1, at(oled, x * 1.15, 0.02, -sh / 2 - 0.68),
        at(oled, x, 0.3, -sh / 2 - 0.86).add(new Vector3(s * (0.3 + i * 0.04), 0, 0)),
        new Vector3(k.screen[0]! + s * (sw / 2 + 0.3 + (3 - i) * 0.09), CLOTH + 0.55, k.screen[1]! - 0.02 + (3 - i) * 0.03),
        b1.clone().addScaledVector(out, 0.34 + (3 - i) * 0.07).add(new Vector3(-s * 0.3, 0, 0)).setY(low),
        b1.clone().addScaledVector(out, 0.13).setY(low), b1, b0,
      ] : [
        // Between the two, short: a long one would fall over the screen's face.
        a0, a1, a1.clone().add(new Vector3(s * 0.16, 0.12, -0.08)),
        a1.clone().lerp(b1, 0.5).add(new Vector3(0, 0.3, -0.1)),
        b1.clone().addScaledVector(out, 0.2).add(new Vector3(-s * 0.2, 0, 0)).setY(low + 0.06),
        b1.clone().addScaledVector(out, 0.09).setY(low), b1, b0,
      ];
      return spread(by);
    });
    hung = new Wires(lines, THIN, CLOTH, [
      block(kit, [0, bh / 2, 0], [bw + 0.08, bh + 0.05, bd + 0.08]),
      block(oled, [0, 0.02, 0], [sw, 0.12, sh]),
      block(esp, [0, 0.02, 0], [w, 0.2, d]),
      ...used.map((n) => block(esp, [across(n), -PINS.plug / 2, PINS.row], [PLUG[0], PINS.plug, PLUG[0]])),
    ]);
    ends = hung.all.map((l) => Array.from({ length: l.n }, (_, i): Pin => [root, l.p[i * 3]!, l.p[i * 3 + 1]!, l.p[i * 3 + 2]!]));
    const cords = ends.map((l, i) => new Cord(l, THIN, wires[i]!, 72, 7));
    const usb = [at(esp, -w / 2 - 0.52, over + 0.04, 0), at(esp, -w / 2 - 0.72, over + 0.02, 0), ...k.lead.map(([x, z]) => new Vector3(x, CLOTH + 0.06, z)), at(jack, 0.8, -0.05, 0), at(jack, 0.52, 0, 0)];
    cords.push(new Cord(usb.map(pin), 0.056, { color: m.black instanceof MeshStandardMaterial ? m.black.color.clone() : tone('--b3-black'), roughness: 0.6, metalness: 0 }, 90, 8));
    if (loom) {
      root.remove(loom);
      loom.geometry.dispose();
    }
    loom = own(new Loom(cords));
    loom.castShadow = loom.receiveShadow = true;
    root.add(loom);
    loom.lay(root);
  };
  root.add(kit, oled, esp, jack);
  for (const o of [kit, oled, esp, jack]) {
    o.userData.own = true;
    fuse(o);
  }

  // ---- What the screen says.
  const text = (s: string, x: number, y: number, k = 1): void => {
    for (const ch of s) {
      const f = FONT[ch] ?? FONT[ch.toUpperCase()] ?? FONT[' ']!;
      f.forEach((bits, i) => {
        for (let j = 0; j < 8; j++) if ((bits >> j) & 1) for (let u = 0; u < k; u++) for (let v = 0; v < k; v++) {
          const [X, Y] = [x + i * k + u, y + j * k + v];
          if (X >= 0 && X < W && Y >= 0 && Y < H) lit[Y * W + X] = 1;
        }
      });
      x += 6 * k;
    }
  };
  const rule = (y: number): void => void lit.fill(1, y * W, (y + 1) * W);
  let note: Note | null = null;
  /** How many of its letters are there, of the name and then of the line, and whether the cursor shows. */
  let typed = 0;
  let cursor = true;
  /** A name in one line or in two, whichever comes out larger; there is room for the cursor behind its last letter. */
  const lined = (name: string): { rows: string[]; big: number } => {
    const words = name.replace(' and ', ' & ').split(' ');
    const ways = words.map((_, i) => [words.slice(0, i).join(' '), words.slice(i).join(' ')].filter(Boolean));
    return ways.map((rows) => ({ rows, big: Math.min(4, Math.floor((W + 1) / (6 * Math.max(...rows.map((s) => s.length)) + 4)), Math.floor(50 / (8 * rows.length))) }))
      .reduce((a, b) => (b.big > a.big ? b : a));
  };
  /** How many of the glass's eight strips have been sent since it changed: such a screen is filled from the top down. */
  let sent = 8;
  const two = (n: number): string => String(n).padStart(2, '0');
  const paint = (): void => {
    lit.fill(0);
    if (note?.typed) {
      const { rows, big } = lined(note.name);
      const [step, all] = [8 * big + 1, rows.join('').length];
      const top = Math.max(0, Math.floor((50 - rows.length * step) / 2));
      let left = Math.min(typed, all);
      rows.forEach((s, i) => {
        if (left < 0) return;
        const part = s.slice(0, left);
        text(part, 0, top + i * step, big);
        // Behind the last letter that is there: a bar, as tall as a capital.
        if (cursor && part.length === left && (left < s.length || i === rows.length - 1)) {
          const x = Math.min(W - 2 * big, part.length * 6 * big);
          for (let y = top + i * step; y < top + i * step + 7 * big; y++) lit.fill(1, y * W + x, y * W + Math.min(W, x + 2 * big));
        }
        left = part.length === s.length ? left - s.length : -1;
      });
      if (typed > all) rule(53);
      text(note.line.slice(0, typed - Math.min(typed, all)), 0, 56);
    } else if (note) {
      text((note.head ?? '').slice(0, 21), 0, 0);
      rule(10);
      // As large as it goes on the glass, a word a line if that is larger.
      const words = note.name.split(' ');
      const fits = (l: string[]): number => Math.min(4, Math.floor((W + 1) / (6 * Math.max(...l.map((s) => s.length)))), Math.floor(40 / (9 * l.length)));
      const one = fits([note.name]);
      const set = words.length > 1 && fits(words) > one ? words : [note.name];
      const big = Math.max(1, fits(set));
      const top = 13 + Math.floor((40 - set.length * 9 * big) / 2);
      set.forEach((s, i) => text(s.slice(0, 21), 0, top + i * 9 * big, big));
      text(note.line.slice(0, 21), 0, 56);
    } else {
      const t = new Date();
      text('ORBITALIS', 0, 0);
      text('CLOCK', 98, 0);
      rule(10);
      text(`${two(t.getHours())}:${two(t.getMinutes())}:${two(t.getSeconds())}`, 16, 15, 2);
      const date = `${DAYS[t.getDay()]}, ${two(t.getDate())} ${MONTHS[t.getMonth()]} ${t.getFullYear()}`;
      text(date, 16, 36);
      rule(48);
      text(navigator.onLine ? 'WIFI CONNECTED' : 'NO WIFI', 0, 53);
    }
    const rows = sent * 8 * DOT;
    el.fillStyle = css('--b3-glass');
    el.fillRect(0, 0, W * DOT, rows);
    el.fillStyle = css('--b3-glow');
    for (let y = 0; y < sent * 8; y++) for (let x = 0; x < W; x++) if (lit[y * W + x]) el.fillRect(x * DOT, y * DOT, DOT - 0.6, DOT - 0.6);
    shown.needsUpdate = true;
  };
  paint();
  // Once a second, on the second, and only while somebody can see it.
  let timer = 0;
  let sending = 0;
  const tick = (): void => {
    window.clearTimeout(timer);
    if (document.hidden) return;
    if (!note) {
      paint();
      wake();
    }
    timer = window.setTimeout(tick, 1004 - (Date.now() % 1000));
  };
  /** Its next letter, or the cursor's next blink. */
  let type: (() => void) | null = null;
  const start = (): void => {
    type?.();
    tick();
  };
  document.addEventListener('visibilitychange', start);

  return {
    root,
    lay,
    start,
    /** The wires a moment on; true while they move. */
    tick(dt: number): boolean {
      if (!hung?.tick(dt)) return false;
      hung.all.forEach(({ p, n }, w) => {
        for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) ends[w]![i]![(j + 1) as 1 | 2 | 3] = p[i * 3 + j]!;
      });
      loom?.lay(root);
      return true;
    },
    /** The pointer along this line, and the wires it passes sway; null, and it is away. */
    brush(ray: Ray | null): void {
      if (ray && was && hung?.brush(ray.origin.toArray(), ray.direction.toArray(), was.origin.toArray(), was.direction.toArray())) wake();
      was = ray?.clone() ?? null;
    },
    /** What a visitor may touch. */
    touch: [
      { on: oled, size: [sw + 0.16, 0.5, sh + 0.2] as const, mid: [0, -0.1, -0.04] as const },
      { on: esp, size: [w + 0.5, 0.75, d + 0.2] as const, mid: [-0.15, -0.12, 0] as const },
      { on: kit, size: [bw, bh, bd] as const, mid: [0, bh / 2, 0] as const },
    ],
    /** Something else than the time, or the time again. */
    note(n: Note | null): void {
      if (n === note || (n && note && n.name === note.name && n.head === note.head && n.line === note.line)) return;
      note = n;
      window.clearInterval(sending);
      type = null;
      if (n?.typed) {
        const [name, all] = [lined(n.name).rows.join('').length, lined(n.name).rows.join('').length + n.line.length];
        const still = document.documentElement.dataset.motion === 'still';
        [sent, typed, cursor] = [8, still ? all : 0, true];
        type = () => {
          paint();
          wake();
          window.clearTimeout(sending);
          if (still || document.hidden) return;
          sending = window.setTimeout(() => {
            if (typed < all) typed++;
            else cursor = !cursor;
            type?.();
          }, typed < name ? LETTER : typed < all ? SMALL : BLINK);
        };
        type();
        return;
      }
      sent = document.documentElement.dataset.motion === 'still' ? 8 : 0;
      const send = (): void => {
        sent = Math.min(8, sent + 1);
        paint();
        wake();
        if (sent === 8) window.clearInterval(sending);
      };
      sending = window.setInterval(send, 28);
      send();
    },
    stop(): void {
      window.clearTimeout(timer);
      window.clearInterval(sending);
      document.removeEventListener('visibilitychange', start);
    },
  };
}
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

type C = CanvasRenderingContext2D;
const bar = (c: C, ink: string, x: number, y: number, w: number, h: number, r = 4): void => {
  c.fillStyle = css(ink);
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
};
const line = (c: C, ink: string, wide: number, ...p: number[]): void => {
  c.strokeStyle = css(ink);
  c.lineWidth = wide;
  c.beginPath();
  c.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!);
  c.stroke();
};
/** What such a kit holds, small: a board, a breadboard, wires, a light, a resistor, a button, a screen, a dial, a sensor. */
const PARTS: ((c: C, i: number) => void)[] = [
  (c) => { bar(c, '--b3-black', -46, -26, 92, 52); bar(c, '--b3-steel', 4, -16, 34, 32); bar(c, '--b3-steel', -52, -9, 16, 18); },
  (c) => { bar(c, '--b3-white', -46, -30, 92, 60); for (let x = -38; x < 42; x += 9) for (let y = -22; y < 26; y += 9) bar(c, '--b3-grey', x, y, 3, 3, 0); line(c, '--b3-grey', 2, -44, 0, 44, 0); },
  (c) => { ['--b3-wire-red', '--b3-satin', '--b3-wire-green', '--b3-wire-blue', '--b3-tag'].forEach((k, i) => line(c, k, 5, -40, -26 + i * 13, -10, -30 + i * 14, 16, -20 + i * 11, 42, -26 + i * 13)); },
  (c) => { ['--b3-wire-red', '--b3-wire-green', '--b3-tag'].forEach((k, i) => { bar(c, k, -40 + i * 28, -28, 22, 32, 10); line(c, '--b3-grey', 3, -34 + i * 28, 4, -34 + i * 28, 32); line(c, '--b3-grey', 3, -24 + i * 28, 4, -24 + i * 28, 26); }); },
  (c) => { [-18, 4, 26].forEach((y) => { line(c, '--b3-grey', 3, -46, y, 46, y); bar(c, '--b3-sand', -22, y - 8, 44, 16, 7); bar(c, '--b3-clay', -12, y - 8, 5, 16, 0); bar(c, '--b3-satin', 0, y - 8, 5, 16, 0); bar(c, '--b3-tag', 12, y - 8, 4, 16, 0); }); },
  (c) => { [-24, 24].forEach((x) => { bar(c, '--b3-dark', x - 19, -19, 38, 38, 5); bar(c, '--b3-steel', x - 14, -14, 28, 28, 4); bar(c, '--b3-black', x - 9, -9, 18, 18, 9); }); },
  (c) => { bar(c, '--b3-pcb', -34, -34, 68, 68); bar(c, '--b3-glass', -31, -16, 62, 38, 2); bar(c, '--b3-glow', -22, -8, 44, 5, 0); bar(c, '--b3-glow', -22, 4, 30, 5, 0); },
  (c) => { bar(c, '--b3-wire-blue', -30, -24, 60, 50); bar(c, '--b3-steel', -20, -18, 40, 40, 20); line(c, '--b3-satin', 5, -9, 11, 9, -9); },
  (c) => { bar(c, '--b3-wire-blue', -48, -18, 96, 38); [-25, 25].forEach((x) => { bar(c, '--b3-steel', x - 17, -16, 34, 34, 17); bar(c, '--b3-dark', x - 11, -10, 22, 22, 11); }); },
];
export type Clock = ReturnType<typeof buildClock>;
