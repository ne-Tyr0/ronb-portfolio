// Ron's first ESP32 project, after his own photographs of it: the board on its cable from the laptop, four wires, and a small
// screen that tells the time, leant on the kit's shut box. The screen is drawn dot by dot as the real one is (128 by 64, the
// letters of Adafruit's library). Board and screen are half as large again as they are, so the time can be read from the bench.
import { CylinderGeometry, Group, MeshBasicMaterial, MeshStandardMaterial, type Object3D, Path, SphereGeometry, Vector3 } from 'three';
import { Cord, Loom, type Pin } from './cords';
import { CLOTH, KIT, LAYOUTS, propped } from './layout.js';
import { box, css, fuse, type Look, own, picture, plate, put, slab, stuff, tone } from './make';
import type { Which } from './room';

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

export function buildClock(m: Look, wake: () => void) {
  const root = new Group();
  const [bw, bh, bd] = KIT.box as [number, number, number];
  const [sw, st, sh] = KIT.screen as [number, number, number];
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
  const four = [0, 1, 2, 3].map((i) => (i - 1.5) * 0.115);
  const gold = stuff('--b3-pin', 0.3, 1);
  for (const x of four) {
    oled.add(put(new SphereGeometry(0.026, 8, 6), gold, x, 0.045, -sh * 0.44));
    // Out of the back of it and up: they stand over its top edge.
    oled.add(put(slab(box(0.105, 0.42, 0.012), 0.105, 0.01), m.black, x, -0.09, -sh / 2 - 0.17));
  }
  oled.add(put(slab(box(0.47, 0.11, 0.01), 0.08, 0.008), m.black, 0, -0.082, -sh * 0.44));

  // ---- The board, lying on its pins: x along it, the cable's end on the left.
  const esp = new Group();
  const up = 0.17;
  const pcb = stuff('--b3-black', 0.78);
  esp.add(put(slab(box(w, d, 0.05), 0.05, 0.01), pcb, 0, up, 0));
  // The screen's four go to these: 3V3, GND, D22 and D21, counted from the cable's end of their row.
  const used = [0, 1, 13, 10];
  const across = (i: number): number => w * (-0.39 + (i * 0.8) / 14);
  /** What is printed on it. The row the wires go to is the one with those four in it, whichever way round it lies. */
  const print = (back: boolean): MeshStandardMaterial['map'] => picture(1024, Math.round((1024 * d) / w), (c, X, Y) => {
    c.fillStyle = css('--b3-black');
    c.fillRect(0, 0, X, Y);
    c.fillStyle = css('--b3-paint', 0.8);
    c.font = '500 22px "Space Mono", monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const near = ['VIN', 'GND', 'D13', 'D12', 'D14', 'D27', 'D26', 'D25', 'D33', 'D32', 'D35', 'D34', 'VN', 'VP', 'EN'];
    const far = ['3V3', 'GND', 'D15', 'D2', 'D4', 'RX2', 'TX2', 'D5', 'D18', 'D19', 'D21', 'RX0', 'TX0', 'D22', 'D23'];
    for (let i = 0; i < 15; i++) {
      const x = X * (0.11 + (i * 0.8) / 14);
      for (const [t, y, on] of [[near[i]!, back ? Y - 76 : 76, false], [far[i]!, back ? 76 : Y - 76, used.includes(i)]] as const) {
        c.save();
        c.translate(x, y);
        c.rotate(-Math.PI / 2);
        if (on) {
          c.beginPath();
          c.roundRect(-30, -17, 60, 34, 5);
          c.fill();
          c.fillStyle = css('--b3-black');
        }
        c.fillText(t, 0, 0);
        c.restore();
      }
      for (const y of [26, Y - 26]) {
        c.fillStyle = css('--b3-pin');
        c.beginPath();
        c.arc(x, y, 13, 0, 7);
        c.fill();
        c.fillStyle = css('--b3-paint', 0.8);
      }
    }
    c.font = '700 26px "Space Grotesk Variable", "Space Grotesk", sans-serif';
    c.fillText('ESP32 DEVKIT V1', X * 0.36, Y / 2 + 92);
  });
  const skinOn = new MeshStandardMaterial({ roughness: 0.78 });
  esp.add(put(plate(box(w - 0.02, d - 0.02, 0.04), w - 0.02, d - 0.02), skinOn, 0, up + 0.0512, 0));
  // Its pins, under it, and what they are held in; and the plugs on four of them, on the side the wires come from.
  const plugs = new Group();
  for (const i of used) plugs.add(put(slab(box(0.084, 0.36, 0.01), 0.084, 0.008), m.black, across(i), 0.03, 0));
  for (const z of [-1, 1]) {
    esp.add(put(slab(box(w * 0.86, 0.1, 0.01), 0.1, 0.01), m.black, 0, up - 0.1, z * (d / 2 - 0.062)));
    for (let i = 0; i < 15; i++) esp.add(put(slab(box(0.026, 0.026, 0), up + 0.09, 0), gold, across(i), 0, z * (d / 2 - 0.062)));
  }
  const over = up + 0.05;
  // The radio under its metal can, with the wire that talks drawn on its end.
  esp.add(put(slab(box(0.68, 0.5, 0.02), 0.03, 0.006), pcb, w / 2 - 0.33, over, 0));
  esp.add(put(slab(box(0.47, 0.42, 0.03), 0.09, 0.014), m.steel, w / 2 - 0.43, over + 0.03, 0));
  for (let i = 0; i < 5; i++) esp.add(put(slab(box(0.028, 0.32, 0), 0.006, 0), gold, w / 2 - 0.05 - i * 0.034, over + 0.03, 0));
  // Two buttons by the cable, three chips, a few crumbs.
  for (const z of [-1, 1]) {
    esp.add(put(slab(box(0.13, 0.12, 0.02), 0.06, 0.01), m.steel, -w / 2 + 0.16, over, z * 0.19));
    esp.add(put(new CylinderGeometry(0.032, 0.032, 0.05, 14), m.black, -w / 2 + 0.16, over + 0.08, z * 0.19));
  }
  esp.add(put(slab(box(0.2, 0.2, 0.01), 0.04, 0.008), m.black, -0.22, over, 0.02), put(slab(box(0.12, 0.2, 0.01), 0.07, 0.01), m.black, -0.45, over, -0.12));
  for (const [x, z] of [[-0.4, 0.14], [-0.32, 0.2], [-0.05, -0.2], [-0.04, 0.19], [-0.1, 0.02], [-0.35, -0.2]] as const) esp.add(put(slab(box(0.05, 0.03, 0), 0.025, 0.004), stuff('--b3-sand', 0.6), x, over, z));
  esp.add(put(slab(box(0.2, 0.25, 0.03), 0.09, 0.02), m.steel, -w / 2 + 0.06, over, 0));
  // Its one red light: on, as long as the cable is in.
  const red = new MeshBasicMaterial({ color: tone('--b3-led') });
  red.color.multiplyScalar(2.2);
  const lamp = own(put(slab(box(0.055, 0.035, 0.008), 0.028, 0.005), red, -0.5, over, 0.17));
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
  }), -0.5, over + 0.03, 0.17));
  pool.castShadow = pool.receiveShadow = false;
  esp.add(lamp, pool);
  // The cable's end.
  esp.add(put(slab(box(0.42, 0.24, 0.05), 0.13, 0.03), m.black, -w / 2 - 0.2, over - 0.02, 0));
  const jack = new Group();
  jack.add(put(slab(box(0.52, 0.3, 0.05), 0.15, 0.03), m.black, 0.3, -0.075, 0), put(slab(box(0.12, 0.24, 0.01), 0.09, 0.006), m.steel, 0.02, -0.045, 0));

  // ---- Four wires, and the cable to the laptop.
  let loom: Loom | null = null;
  const skin = (name: string, dull = 0.5) => ({ color: tone(name), roughness: dull, metalness: 0 });
  const wires = ['--b3-wire-red', '--b3-satin', '--b3-wire-green', '--b3-wire-blue'].map((n) => skin(n));
  const seat = (o: Object3D, [x, z, turn]: readonly number[], y: number): void => {
    o.position.set(x!, y, z!);
    o.rotation.set(0, (turn! * Math.PI) / 180, 0);
  };
  const lay = (which: Which): void => {
    const k = LAYOUTS[which].kit;
    seat(kit, k.box, CLOTH);
    seat(esp, k.board, CLOTH);
    // It stands on its lower edge and leans back, its plugs on the box's edge.
    const { p, q } = propped(k);
    oled.position.set(...(p as [number, number, number]));
    oled.quaternion.set(...(q as [number, number, number, number]));
    seat(jack, k.jack, CLOTH + 0.17);
    // Whichever of the board's long sides is nearer the screen has the plugs.
    const far = Math.cos(esp.rotation.y) > 0 ? -1 : 1;
    seat(plugs, k.board, CLOTH);
    plugs.translateZ(far * (d / 2 + 0.17));
    skinOn.map?.dispose();
    skinOn.map = print(far < 0);
    root.updateMatrixWorld(true);
    const at = (o: Object3D, x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).applyMatrix4(o.matrixWorld);
    const pin = (v: Vector3): Pin => [root, v.x, v.y, v.z];
    const cords = four.map((x, i) => {
      // Out of the plugs, up and over the way they do in the photograph, down in front of the box and in under the board's far side.
      const a0 = at(oled, x, -0.035, -sh / 2 - 0.36);
      const a1 = at(oled, x * 1.1, -0.02, -sh / 2 - 0.62);
      const b1 = at(esp, across(used[i]!), 0.072, far * (d / 2 + 0.33));
      const b0 = b1.clone().add(new Vector3(0, 0, far * (0.2 + i * 0.03)).applyAxisAngle(new Vector3(0, 1, 0), esp.rotation.y));
      const s = Math.sign(k.board[0]! - k.screen[0]!) || 1;
      const top = a1.clone().add(new Vector3(s * (0.3 + i * 0.05), 0.24 + (3 - i) * 0.1, 0.02));
      const down = new Vector3(k.screen[0]! + s * (sw / 2 + 0.36 + i * 0.09), CLOTH + 0.42 - i * 0.05, k.screen[1]! + 0.1 + i * 0.05);
      return new Cord([pin(a0), pin(a1), pin(top), pin(down), pin(b0), pin(b1)], 0.024, wires[i]!, 44, 6);
    });
    const usb = [at(esp, -w / 2 - 0.36, over + 0.045, 0), at(esp, -w / 2 - 0.62, over, 0), ...k.lead.map(([x, z]) => new Vector3(x, CLOTH + 0.06, z)), at(jack, 0.8, -0.05, 0), at(jack, 0.52, 0, 0)];
    cords.push(new Cord(usb.map(pin), 0.056, { color: m.black instanceof MeshStandardMaterial ? m.black.color.clone() : tone('--b3-black'), roughness: 0.6, metalness: 0 }, 60, 8));
    if (loom) {
      root.remove(loom);
      loom.geometry.dispose();
    }
    loom = own(new Loom(cords));
    loom.castShadow = loom.receiveShadow = true;
    root.add(loom);
    loom.lay(root);
  };
  root.add(kit, oled, esp, plugs, jack);
  for (const o of [kit, oled, esp, plugs, jack]) {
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
    /** What a visitor may touch. */
    touch: [
      { on: oled, size: [sw + 0.16, 0.5, sh + 0.2] as const, mid: [0, -0.1, -0.04] as const },
      { on: esp, size: [w + 0.5, 0.5, d + 0.2] as const, mid: [-0.15, 0.2, 0] as const },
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
