// The tools, nine keys on a macropad: one pressed clicks down and stays a little lower, and the clock says what was made with
// it. What Ron takes up next is a switch that has no cap yet. Its knob goes on to the next key and its roller back one; its
// switch sets names or marks on the caps. What it is all built into is in pads.ts, the caps in caps.ts.
import { Group, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { moulded, printed } from './caps';
import type { Choices } from './choices';
import { KEYS } from './layout.js';
import { box, fuse, own, put, slab, stuff } from './make';
import { type Act, type Pad, PADS, SLIDE } from './pads';

type How = Pick<Choices, 'pad' | 'caps' | 'ink'>;
export interface Keys {
  root: Group;
  /** Where each is touched, in its place on the pad: the keys first, then what else can be worked. */
  readonly touch: { size: [number, number, number]; mid: [number, number, number]; act?: Act }[];
  names: readonly string[];
  /** Which body, what is on the caps, and in which colours. */
  as(how: How): void;
  /** The finger on one, or on none (-1). */
  hold(i: number): void;
  /** The one that stays down, or none (-1): it goes all the way first. */
  set(i: number): void;
  at(): number;
  tick(dt: number, still: boolean): boolean;
}
interface Key { o: Object3D; m: MeshStandardMaterial | null; rest: number; x: number; z: number; low: number; dip: number; glow: number }
const { tray, travel } = KEYS;

export function buildKeys(all: readonly (readonly [string, readonly string[]])[]): Keys {
  const root = new Group();
  const list = all.flatMap(([group, names]) => names.map((name) => ({ name, group })));
  const count = list.length;
  let how: How | null = null;
  let pad: Pad;
  let keys: Key[] = [];
  let caps = new Group();
  let held = -1;
  let set = -1;
  /** How far round the knob and the roller have gone, in keys, and are to go. */
  const round = { at: 0, to: 0 };
  let side = 1;
  const built = new Map<string, Pad>();

  /** The switch under a cap: its housing, and the cross the cap is pushed on to. */
  const housing = (g: Object3D, x: number, z: number): void => {
    g.add(put(slab(box(0.36, 0.36, 0.03), 0.09, 0.012), stuff('--b3-black', 0.5), x, 0.085, z));
    g.add(put(slab(box(0.29, 0.29, 0.05), 0.08, 0.04), stuff('--b3-dark', 0.42), x, 0.16, z));
  };
  const stand = (): void => {
    root.remove(caps);
    caps = own(new Group());
    const shapes = new Map<number, ReturnType<typeof moulded>>();
    const rows = [...new Set(pad.at.map(([, z]) => z))].sort((a, b) => a - b);
    keys = list.map(({ group }, i) => {
      const [x, z] = pad.at[i]!;
      let o: Object3D;
      let m: MeshStandardMaterial | null = null;
      let rest = tray + 0.02;
      const under = new Group();
      housing(under, x, z);
      if (group === 'NEXT') {
        caps.add(under);
        o = new Group();
        for (const [w, h] of [[0.12, 0.036], [0.036, 0.12]] as const) o.add(put(slab(box(w, h, 0.006), 0.15, 0.006), stuff('--b3-wire-red', 0.5)));
        fuse(o);
        rest = 0.215;
      } else {
        const lean = pad.lean?.[rows.indexOf(z)] ?? 0;
        if (!shapes.has(lean)) shapes.set(lean, moulded({ ...pad.cap, lean }));
        m = new MeshStandardMaterial({ roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0 });
        if (pad.coat(i, group).solid !== undefined) {
          Object.assign(m, { transparent: true, roughness: 0.16 });
          caps.add(under);
        }
        o = put(shapes.get(lean)!, m);
      }
      o.position.set(x, rest, z);
      caps.add(own(o));
      return { o, m, rest, x, z, low: 0, dip: 0, glow: 0 };
    });
    fuse(caps);
    root.add(caps);
  };
  /** What is on each cap as it is now: the one that is down in its own colours, when that is how they are had. */
  const paint = (only?: number): void => keys.forEach(({ m }, i) => {
    if (!m || !how || (only !== undefined && i !== only)) return;
    const { name, group } = list[i]!;
    const coat = pad.coat(i, group);
    const lit = how.ink === 'press' && i === set;
    const print = how.caps === 'names' ? 'name' : how.ink === 'brand' || lit ? 'own' : 'mark';
    m.map?.dispose();
    m.emissiveMap?.dispose();
    m.map = printed(name, pad.cap, coat, print);
    m.emissiveMap = lit ? printed(name, pad.cap, coat, print, true) : null;
    m.needsUpdate = true;
  });
  return {
    root,
    names: list.map((t) => t.name),
    get touch() {
      const f = pad.cap.foot + 0.03;
      return [...keys.map((k) => ({ size: [f, 0.24, f] as [number, number, number], mid: [k.x, tray + 0.1, k.z] as [number, number, number] })), ...pad.parts.map(({ size, mid, act }) => ({ size, mid, act }))];
    },
    as(to) {
      const other = to.pad !== how?.pad;
      const same = !other && to.caps === how?.caps && to.ink === how?.ink;
      how = { pad: to.pad, caps: to.caps, ink: to.ink };
      if (same) return;
      if (other) {
        if (pad) root.remove(pad.body);
        if (!built.has(to.pad)) {
          const p = (PADS[to.pad] ?? PADS.plate)();
          p.body.add(...p.parts.map((q) => (fuse(q.o), q.o)));
          own(p.body);
          fuse(p.body);
          built.set(to.pad, p);
        }
        pad = built.get(to.pad)!;
        root.add(pad.body);
        stand();
      }
      side = to.caps === 'logos' ? 1 : -1;
      paint();
    },
    hold(i) {
      held = i < count ? i : -1;
    },
    set(i) {
      const was = set;
      set = i;
      if (i >= 0) {
        keys[i]!.dip = 0.07;
        // The shorter way round from where it was.
        const by = (((i - (was < 0 ? -1 : was)) % count) + count) % count;
        round.to += by > count / 2 ? by - count : by;
      }
      if (how?.ink === 'press') for (const k of [was, i]) if (k >= 0) paint(k);
    },
    at: () => set,
    tick(dt, still) {
      let moved = false;
      const near = (at: number, to: number, rate: number, by = 0.0008): number => {
        if (at === to) return at;
        moved = true;
        const n = at + (to - at) * (1 - Math.exp(-dt * rate));
        return still || Math.abs(n - to) < by ? to : n;
      };
      keys.forEach((k, i) => {
        // Down fast and all the way; up by its spring; the one that is on rests part of the way down.
        const to = i === held || k.dip > 0 ? travel : i === set ? travel * 0.8 : 0;
        if (k.dip > 0) moved = true;
        k.low = near(k.low, to, to > k.low ? 46 : 24);
        if (k.low > travel * 0.97) k.dip = still ? 0 : k.dip - dt;
        k.o.position.y = k.rest - k.low;
        if (!k.m) return;
        k.glow = near(k.glow, i === set && how?.ink === 'press' ? 1 : 0, 9);
        k.m.emissiveIntensity = k.glow * 0.85;
      });
      round.at = near(round.at, round.to, 11);
      for (const { act, o } of pad.parts) {
        if (act === 'next') o.rotation.y = -(round.at * Math.PI * 2) / count;
        // Going back is a roller lying down, or a second knob.
        if (act === 'back') o.userData.lies ? (o.rotation.x = -round.at * 0.7) : (o.rotation.y = (round.at * Math.PI * 2) / count);
        if (act === 'flip') o.position.x = near(o.position.x, (o.userData.mid as number) + side * SLIDE.by, 26);
      }
      return moved;
    },
  };
}
