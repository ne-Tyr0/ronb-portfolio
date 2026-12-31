// The tools, nine keys on a macropad: one pressed clicks down and stays a little lower, and the clock says what it is. What
// Ron takes up next is a switch that has no cap yet. Its two knobs go back a key and on to the next; its switch sets names or
// marks on the caps, which turn over one after another, away from the switch. What it is all built into is in pad.ts, the caps in caps.ts.
import { Group, type Object3D } from 'three';
import { drum, moulded } from './caps';
import { KEYS } from './layout.js';
import { box, fuse, own, put, slab, stuff } from './make';
import { type Act, buildPad, SLIDE } from './pad';

export interface Keys {
  root: Group;
  /** Where each is touched, in its place on the pad: the keys first, then what else can be worked. */
  readonly touch: { size: [number, number, number]; mid: [number, number, number]; act?: Act }[];
  names: readonly string[];
  /** Names on the caps, or marks: the other than it was. Whether it is names now. */
  flip(): boolean;
  /** The finger on one, or on none (-1). */
  hold(i: number): void;
  /** The one that stays down, or none (-1): it goes all the way first. */
  set(i: number): void;
  at(): number;
  tick(dt: number, still: boolean): boolean;
}
/** `roll`: how far its print has turned, 0 its mark to 1 its name; `wait`, until its turn comes, in seconds. */
interface Key { o: Object3D; print: ReturnType<typeof drum> | null; rest: number; x: number; z: number; low: number; dip: number; roll: number; wait: number }
/** How long a print takes to turn over, how much later each goes than the one before, seconds; how far a cap gives under it. */
const [ROLL, LATER, GIVE] = [0.52, 0.16, 0.022];
const { tray, travel } = KEYS;

export function buildKeys(all: readonly (readonly [string, readonly string[]])[]): Keys {
  const root = new Group();
  const list = all.flatMap(([group, names]) => names.map((name) => ({ name, group })));
  const count = list.length;
  const pad = buildPad();
  let names = false;
  let held = -1;
  let set = -1;
  /** How far round the knobs have gone, in keys, and are to go. */
  const round = { at: 0, to: 0 };

  /** The switch under a cap: its housing, and the cross the cap is pushed on to. */
  const housing = (g: Object3D, x: number, z: number): void => {
    g.add(put(slab(box(0.36, 0.36, 0.03), 0.09, 0.012), stuff('--b3-black', 0.5), x, 0.085, z));
    g.add(put(slab(box(0.29, 0.29, 0.05), 0.08, 0.04), stuff('--b3-dark', 0.42), x, 0.16, z));
  };
  const caps = own(new Group());
  const shapes = new Map<number, ReturnType<typeof moulded>>();
  const rows = [...new Set(pad.at.map(([, z]) => z))].sort((a, b) => a - b);
  const keys: Key[] = list.map(({ group }, i) => {
    const [x, z] = pad.at[i]!;
    let o: Object3D;
    let print: Key['print'] = null;
    let rest = tray + 0.02;
    if (group === 'NEXT') {
      housing(caps, x, z);
      o = new Group();
      for (const [w, h] of [[0.12, 0.036], [0.036, 0.12]] as const) o.add(put(slab(box(w, h, 0.006), 0.15, 0.006), stuff('--b3-wire-red', 0.5)));
      fuse(o);
      rest = 0.215;
    } else {
      const lean = pad.lean[rows.indexOf(z)] ?? 0;
      if (!shapes.has(lean)) shapes.set(lean, moulded({ ...pad.cap, lean }));
      print = drum(list[i]!.name, pad.cap);
      o = put(shapes.get(lean)!, print.m);
    }
    o.position.set(x, rest, z);
    caps.add(own(o));
    return { o, print, rest, x, z, low: 0, dip: 0, roll: 0, wait: 0 };
  });
  fuse(caps);
  pad.body.add(...pad.parts.map((q) => (fuse(q.o), q.o)));
  own(pad.body);
  fuse(pad.body);
  root.add(pad.body, caps);
  return {
    root,
    names: list.map((t) => t.name),
    get touch() {
      const f = pad.cap.foot + 0.03;
      return [...keys.map((k) => ({ size: [f, 0.24, f] as [number, number, number], mid: [k.x, tray + 0.1, k.z] as [number, number, number] })), ...pad.parts.map(({ size, mid, act }) => ({ size, mid, act }))];
    },
    flip() {
      names = !names;
      // From the switch, at the foot of the pad on the left, up and across it.
      const [left, foot] = [Math.min(...keys.map((k) => k.x)), Math.max(...keys.map((k) => k.z))];
      for (const k of keys) k.wait = (Math.hypot(k.x - left, foot - k.z) / pad.cap.foot) * LATER * 0.8;
      return names;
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
        const end = Number(names);
        if (k.print?.two && k.roll !== end) {
          moved = true;
          if (still) k.roll = end;
          else if (k.wait > 0) k.wait -= dt;
          else k.roll = names ? Math.min(1, k.roll + dt / ROLL) : Math.max(0, k.roll - dt / ROLL);
          // Slowly off, slowly home, as a thing with some weight.
          k.print.turn.value = k.roll * k.roll * k.roll * (k.roll * (k.roll * 6 - 15) + 10);
        }
        k.o.position.y = k.rest - k.low - Math.sin(k.roll * Math.PI) * GIVE;
      });
      round.at = near(round.at, round.to, 11);
      for (const { act, o } of pad.parts) {
        if (act === 'next') o.rotation.y = -(round.at * Math.PI * 2) / count;
        if (act === 'back') o.rotation.y = (round.at * Math.PI * 2) / count;
        if (act === 'flip') o.position.x = near(o.position.x, (o.userData.mid as number) + (names ? -SLIDE.by : SLIDE.by), 26);
      }
      return moved;
    },
  };
}
