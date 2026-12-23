// Small 2D helpers shared by the arm's machine, its physics and its drawing. Screen space: y points down, so a
// positive angle turns clockwise.

import type { Vec } from '../pen';
export type { Vec } from '../pen';

export const TAU = Math.PI * 2;
export const UP = -Math.PI / 2;
export const DOWN = Math.PI / 2;

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const smooth = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
/** An angle folded into [-π, π). */
export const wrap = (a: number): number => a - TAU * Math.floor((a + Math.PI) / TAU);
export const gap = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);
export const along = (p: Vec, len: number, a: number): Vec => ({ x: p.x + len * Math.cos(a), y: p.y + len * Math.sin(a) });

/** A part's frame on the sheet: its origin (px), its angle and the unit (px per u). Points on a part are given in u,
 *  x along the part and y to its clockwise side. */
export interface Basis {
  o: Vec;
  a: number;
  u: number;
}
export const basis = (o: Vec, a: number, u: number): Basis => ({ o, a, u });
export const place = (b: Basis, x: number, y: number): Vec => {
  const c = Math.cos(b.a);
  const s = Math.sin(b.a);
  return { x: b.o.x + (x * c - y * s) * b.u, y: b.o.y + (x * s + y * c) * b.u };
};
/** A sheet point in a part's frame, in u. */
export const unplace = (b: Basis, p: Vec): Vec => {
  const c = Math.cos(b.a);
  const s = Math.sin(b.a);
  const dx = (p.x - b.o.x) / b.u;
  const dy = (p.y - b.o.y) / b.u;
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
};
