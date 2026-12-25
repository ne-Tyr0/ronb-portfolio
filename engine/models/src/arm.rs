//! The six-axis arm: a white casting on a toothed ring and a black foot, a bowed upper link at the shoulder's side, the
//! forearm carried over the elbow, its wrist open so the steel rods in it show, and a black hand of three fingers. Each part
//! is in its own bone's place: x runs along the bone, z is the joint's axis, y is up. The bones are as in
//! src/scripts/bench3d/layout.js (ARM and HAND).
use crate::math::*;
use crate::sdf::*;
use crate::Part;

const A: f32 = 0.75;
const H: f32 = 2.5;
const L1: f32 = 4.9;
const E: f32 = 0.6;
const L2: f32 = 4.35;
/// The hand: where a finger turns, and how long its first bone is.
const FX: f32 = 1.12;
const FY: f32 = 0.5;

pub fn part(name: &'static str, solid: S, near: Option<S>, lo: [f32; 3], hi: [f32; 3], fine: f32) -> Part {
    Part { name, solid, near, lo: v3(lo[0], lo[1], lo[2]), hi: v3(hi[0], hi[1], hi[2]), fine, reach: 0.55 }
}
/// A panel let into a body: the body with a seat for it and a gap round it, and the panel, following the body's own curve.
/// o is its outline as seen along z, from the side z grows to.
pub fn inlay(body: &S, o: P, gap: f32, deep: f32, proud: f32) -> (S, S) {
    let (b, o2) = (body.clone(), o.clone());
    let seat = o2.grow(gap).thick(9.0, 0.0).at(0.0, 0.0, 9.02);
    let floor = b.clone().grow(-deep);
    let hole = seat.clone().cut(floor.clone());
    let left = b.clone().carve(hole, 0.014);
    let lid = b.grow(proud).and(o.thick(9.0, 0.0).at(0.0, 0.0, 9.02), 0.022).cut(floor.grow(0.004));
    (left, lid)
}
/// A round cap with a ring let into it and a boss in the middle, facing z, on z 0.
pub fn cap(r: f32, tall: f32) -> S {
    let edge = rect(r, tall, 0.045);
    let ring = rect(0.028, 0.035, 0.012).at(r * 0.74, tall);
    let dish = rect(r * 0.44, 0.045, 0.03);
    let o = edge.cut(ring, 0.012).cut(dish.at(0.0, tall), 0.02).melt(rect(r * 0.25, tall - 0.012, 0.025), 0.012);
    o.lathe()
}
/// A motor along z from a to b: cooling fins round it, a smooth end.
fn motor(r: f32, a: f32, b: f32) -> S {
    let body = drum(r, a, b, 0.07);
    let n = ((b - a - 0.34) / 0.1) as i32;
    let mut o = body;
    for i in 0..n {
        let z = a + 0.2 + i as f32 * 0.1;
        o = o.carve(rect(0.05, 0.021, 0.01).at(r + 0.005, 0.0).lathe().at(0.0, 0.0, z), 0.01);
    }
    o.carve(drum(r * 0.62, b - 0.045, b + 1.0, 0.02), 0.02).or(drum(r * 0.52, b - 0.3, b - 0.018, 0.02))
}

pub fn parts() -> Vec<Part> {
    let mut all = vec![];

    // ---- The foot: a black plate bolted down, the box its cables come in at, and a toothed ring standing on it.
    let holes = drum_y(0.13, 0.12, 1.0, 0.0).at(1.62, 0.0, 0.0).round_y(12);
    let flange = drum_y(1.84, -0.06, 0.2, 0.05).carve(holes, 0.012);
    let boxed = block(0.4, 0.34, 0.52, 0.06).at(-1.72, 0.44, 0.0);
    let glands = [-0.27, 0.0, 0.27].iter().fold(boxed, |o, &z| o.or(drum_x(0.13, -2.2, -2.05, 0.025).at(0.0, 0.5, z)));
    let core = drum_y(1.2, 0.1, 0.72, 0.03);
    let ring = poly(&[(1.16, 0.2), (1.5, 0.2), (1.5, 0.34), (1.42, 0.42), (1.16, 0.42)], 0.02).lathe().rx(-90.0);
    let teeth = block(0.14, 0.17, 0.1, 0.022).at(1.3, 0.48, 0.0).round_y(24);
    let ring = ring.melt(teeth, 0.018);
    let dark = flange.or(glands).or(core);
    all.push(part("foot dark", dark.clone(), Some(ring.clone()), [-2.25, -0.1, -1.9], [1.9, 0.85, 1.9], 0.0265));
    all.push(part("foot shell", ring, Some(dark), [-1.56, 0.15, -1.56], [1.56, 0.7, 1.56], 0.0205));

    // ---- The turret: a table with a ring of bolts, and the casting that carries the shoulder out before it.
    let table = poly(&[(0.0, 0.74), (1.4, 0.74), (1.4, 0.94), (1.3, 1.04), (0.0, 1.04)], 0.03).lathe().rx(-90.0);
    let side = poly(&[(-0.86, 0.9), (1.12, 0.9), (1.5, 1.7), (1.5, 2.6), (0.1, 3.05), (-0.42, 2.3), (-0.72, 1.5)], 0.1).melt(disc(0.98).at(A, H), 0.12);
    let web = side.slab(0.46, 0.15, 0.035).at(0.0, 0.0, -0.14);
    let shoulder = drum(0.98, -0.72, 0.34, 0.08).at(A, H, 0.0);
    let body = table.melt(web, 0.1).melt(shoulder, 0.07);
    // A pocket cast into each side, and an opening low down its cables go in by.
    let pocket = |z: f32| poly(&[(-0.3, 1.3), (0.52, 1.3), (0.1, 2.02), (-0.16, 1.82)], 0.08).thick(0.14, 0.0).at(0.0, 0.0, z);
    let body = body.carve(pocket(0.36), 0.03).carve(pocket(-0.64), 0.03);
    let port = rect(0.34, 0.24, 0.1).thick(0.2, 0.0).ry(90.0).at(-0.86, 1.42, -0.14);
    let body = body.carve(port, 0.025);
    let turn = motor(0.36, 0.0, 1.32).rx(-90.0).at(-0.98, 1.0, -0.74).or(drum_y(0.44, 0.98, 1.12, 0.03).at(-0.98, 0.0, -0.74));
    let lift = motor(0.58, 0.68, 1.62).ry(180.0).at(A, H, 0.0);
    let gap = drum_y(1.3, 0.62, 0.8, 0.0);
    let seat = drum(0.86, 0.28, 0.43, 0.012).at(A, H, 0.0);
    let dark = turn.or(lift).or(gap).or(seat);
    all.push(part("yaw shell", body.clone(), Some(dark.clone()), [-1.5, 0.7, -1.5], [1.85, 3.6, 1.5], 0.0255));
    all.push(part("yaw dark", dark, Some(body), [-1.5, 0.6, -1.7], [1.7, 3.45, 1.4], 0.0235));

    // ---- The upper link: one casting, broad at both joints, bowed back between them, every edge broken by a wide flat.
    let z = 0.76;
    let beam = poly(&[(0.0, -0.7), (0.95, -0.44), (2.35, -0.14), (3.8, -0.26), (L1, -0.52), (L1, 0.52), (3.8, 0.66), (2.35, 0.86), (0.95, 0.86), (0.0, 0.8)], 0.06);
    let o = disc(1.0).melt(beam, 0.16).melt(disc(0.78).at(L1, 0.0), 0.16);
    let link_ = o.slab(0.33, 0.16, 0.035).at(0.0, 0.0, z);
    let face = z + 0.33;
    // The seats its caps sit in, and a long shallow pocket along its middle.
    let seats = drum(0.56, face - 0.09, 2.0, 0.0).or(drum(0.4, face - 0.09, 2.0, 0.0).at(L1, 0.0, 0.0));
    let upper = link_.carve(seats, 0.02);
    let holes = |r: f32, n: u32, d: f32, x: f32| drum(d, face - 0.05, 2.0, 0.0).ry(90.0).at(0.0, r, 0.0).round_x(n).ry(-90.0).at(x, 0.0, 0.0);
    let upper = upper.carve(holes(0.75, 14, 0.075, 0.0), 0.01).carve(holes(0.565, 12, 0.062, L1), 0.01);
    let long = poly(&[(1.3, 0.02), (2.4, 0.12), (3.75, 0.06), (3.75, 0.36), (2.4, 0.56), (1.3, 0.48)], 0.06).thick(0.05, 0.0).at(0.0, 0.0, face);
    let upper = upper.carve(long, 0.022);
    let caps = cap(0.5, 0.13).at(0.0, 0.0, face - 0.05).or(cap(0.35, 0.12).at(L1, 0.0, face - 0.05));
    // The clamps on its back: three hoses lie in each.
    let clamp_ = |x: f32, y: f32, t: f32| {
        let o = block(0.1, 0.19, 0.42, 0.04).at(0.0, 0.13, 0.0).or(block(0.17, 0.05, 0.42, 0.02).at(0.0, -0.02, 0.0));
        let bores = drum_x(0.112, -1.0, 1.0, 0.0).at(0.0, 0.15, 0.0).or(drum_x(0.112, -1.0, 1.0, 0.0).at(0.0, 0.15, 0.262).both_z());
        o.carve(bores, 0.008).rz(t).at(x, y, z)
    };
    let clips = clamp_(1.35, 0.95, 0.0).or(clamp_(2.55, 0.91, -5.0)).or(clamp_(3.65, 0.76, -9.0));
    let inner = drum(0.66, 0.35, 0.46, 0.012).at(L1, 0.0, 0.0);
    let dark = caps.or(clips).or(inner);
    all.push(part("upper shell", upper.clone(), Some(dark.clone()), [-1.06, -1.06, 0.38], [L1 + 0.84, 1.06, 1.14], 0.0225));
    all.push(part("upper dark", dark, Some(upper), [-0.6, -0.72, 0.3], [L1 + 0.72, 1.36, 1.24], 0.0185));

    // ---- The elbow: its drum, and over it the gearbox, three motors behind, a bolted flange before.
    let elbow = drum(0.76, -0.66, 0.34, 0.07);
    let gear = poly(&[(-0.78, 0.2), (-0.5, -0.04), (0.9, -0.0), (1.04, 0.16), (1.04, 1.02), (0.88, 1.18), (-0.6, 1.18), (-0.78, 1.0)], 0.02).slab(0.5, 0.13, 0.035).at(0.0, 0.0, -0.14);
    let nose = drum_x(0.5, 0.9, 1.22, 0.04).at(0.0, E, 0.0);
    let fore = elbow.melt(gear, 0.08).melt(nose, 0.05);
    let lids = rect(0.36, 0.26, 0.07).at(0.12, E);
    let (fore, lid) = inlay(&fore, lids, 0.018, 0.05, 0.006);
    let (fore, back) = inlay(&fore.ry(180.0), disc(0.42), 0.02, 0.05, 0.014);
    let (fore, back) = (fore.ry(-180.0), back.ry(-180.0));
    let one = |y: f32, z: f32, l: f32| motor(0.225, 0.62, l).ry(-90.0).at(0.0, y, z);
    let drives = one(0.9, -0.14, 1.62).or(one(0.42, 0.1, 1.42)).or(one(0.42, -0.4, 1.42));
    let collar = drum_x(0.43, 1.18, 1.3, 0.01).at(0.0, E, 0.0);
    // The clamp on its top.
    let top = clamp_(0.35, 1.24, 0.0).at(0.0, 0.0, -z - 0.14);
    let dark = drives.or(lid).or(back).or(collar).or(top);
    let fore_all = fore.clone().or(dark.clone());
    all.push(part("fore shell", fore.clone(), Some(dark.clone()), [-0.95, -0.82, -0.78], [1.3, 1.26, 0.5], 0.0225));
    all.push(part("fore dark", dark, Some(fore), [-1.7, -0.5, -0.78], [1.36, 1.6, 0.5], 0.0185));

    // ---- What rolls. A short cone; then nothing but steel rods round a thin black core, to a bright ring; then the fork.
    let cone = hull(&[at(1.3, 0.49, 0.49, 1.0), at(1.52, 0.49, 0.49, 1.0), at(2.0, 0.43, 0.43, 1.0), at(2.3, 0.4, 0.4, 1.0)], 0.045);
    let groove = rect(0.03, 0.02, 0.008).at(0.49, 1.47).lathe().ry(90.0);
    let cone = cone.carve(groove, 0.008);
    let cheek = link(0.62, 0.2, 0.29).thick(0.075, 0.025).at(L2 - 0.62, 0.0, 0.315).both_z();
    let yoke = drum_x(0.33, 3.56, 3.8, 0.03).melt(cheek, 0.05);
    let yoke = yoke.carve(drum(0.33, -0.235, 0.235, 0.02).at(L2, 0.0, 0.0), 0.012);
    let shell = cone.or(yoke);
    let rods = {
        let one = |t: f32| {
            let (a, b) = (rad(t - 13.0), rad(t + 13.0));
            rod(v3(2.24, 0.325 * a.cos(), 0.325 * a.sin()), v3(3.62, 0.25 * b.cos(), 0.25 * b.sin()), 0.026)
        };
        (0..10).fold(s(|_| 9.0), |o, i| o.or(one(i as f32 * 36.0)))
    };
    let rings = drum_x(0.385, 2.3, 2.4, 0.018).or(drum_x(0.345, 3.47, 3.58, 0.022)).cut(drum_x(0.18, 2.0, 4.0, 0.0));
    let steel = rods.or(rings);
    let spine = hull(&[at(2.2, 0.13, 0.13, 1.0), at(2.6, 0.09, 0.09, 1.0), at(3.3, 0.085, 0.085, 1.0), at(3.7, 0.13, 0.13, 1.0)], 0.02);
    let plates = drum_x(0.255, 2.92, 2.965, 0.01).or(drum_x(0.27, 2.68, 2.705, 0.006)).or(drum_x(0.235, 3.18, 3.205, 0.006));
    let ends = cap(0.2, 0.06).at(L2, 0.0, 0.385).both_z();
    let dark = spine.or(plates).or(ends);
    let whole = shell.clone().or(dark.clone());
    all.push(part("roll shell", shell.clone(), Some(dark.clone().or(fore_all)), [1.2, -0.56, -0.56], [4.75, 0.56, 0.56], 0.0185));
    all.push(part("roll dark", dark, Some(shell), [2.1, -0.34, -0.5], [4.62, 0.34, 0.5], 0.0135));
    all.push(part("roll steel", steel, Some(whole), [2.15, -0.42, -0.42], [3.7, 0.42, 0.42], 0.0115));

    // ---- The wrist: a black knuckle in the fork, and the bright ring the hand hangs from.
    let knuckle = drum(0.265, -0.21, 0.21, 0.03).melt(drum_x(0.2, 0.0, 0.5, 0.02), 0.07);
    let bright = drum_x(0.315, 0.4, 0.55, 0.025).carve(rect(0.02, 0.02, 0.006).at(0.315, 0.475).lathe().ry(90.0), 0.006);
    all.push(part("wrist dark", knuckle.clone(), Some(bright.clone()), [-0.32, -0.32, -0.26], [0.55, 0.32, 0.26], 0.0125));
    all.push(part("wrist steel", bright, Some(knuckle), [0.36, -0.36, -0.36], [0.6, 0.36, 0.36], 0.0115));

    // ---- The hand: a black palm that widens to its three knuckles, a pale cover on its back and its front.
    let palm = hull(&[at(0.56, 0.27, 0.27, 1.0), at(0.68, 0.34, 0.32, 0.9), at(0.92, 0.52, 0.42, 0.55), at(1.12, 0.56, 0.42, 0.5), at(1.26, 0.5, 0.36, 0.5)], 0.05);
    let lugs = drum(0.185, -0.4, 0.4, 0.03).at(FX, FY, 0.0).or(drum(0.185, -0.22, 0.22, 0.03).at(FX, -FY, 0.0));
    let slots = block(0.24, 0.26, 0.165, 0.03).at(FX + 0.05, FY + 0.06, 0.2).both_z().or(block(0.24, 0.26, 0.165, 0.03).at(FX + 0.05, -FY - 0.06, 0.0));
    let palm = palm.melt(lugs, 0.03).carve(slots, 0.014);
    let (palm, front) = inlay(&palm, rect(0.15, 0.2, 0.06).at(0.92, 0.0), 0.014, 0.03, 0.01);
    let (palm, rear) = inlay(&palm.ry(180.0).rz(180.0), rect(0.15, 0.2, 0.06).at(0.92, 0.0), 0.014, 0.03, 0.01);
    let (palm, rear) = (palm.rz(-180.0).ry(-180.0), rear.rz(-180.0).ry(-180.0));
    let soft = block(0.03, 0.2, 0.26, 0.02).at(1.27, 0.0, 0.0);
    let cover = front.or(rear);
    all.push(part("claw dark", palm.clone().or(soft.clone()), Some(cover.clone()), [0.5, -0.72, -0.46], [1.36, 0.72, 0.46], 0.0145));
    all.push(part("claw shell", cover, Some(palm), [0.72, -0.24, -0.46], [1.12, 0.24, 0.46], 0.0105));

    // ---- A finger's two bones, each in its own joint's place, x out along it; the pad of the far one faces -y.
    let near = link(1.0, 0.165, 0.135).thick(0.14, 0.03).carve(rect(0.26, 0.045, 0.045).at(0.48, 0.0).thick(1.0, 0.0).cut(rect(9.0, 9.0, 0.0).thick(0.085, 0.0)), 0.01);
    let near = near.carve(block(0.13, 0.2, 0.09, 0.03).at(1.02, 0.0, 0.0), 0.01);
    let pins = drum(0.075, 0.13, 0.158, 0.008).or(drum(0.062, 0.13, 0.155, 0.008).at(1.0, 0.0, 0.0)).both_z();
    // The tendon that closes it, along its back.
    let tendon = bent(&[v3(-0.02, 0.17, 0.0), v3(0.3, 0.185, 0.0), v3(0.7, 0.17, 0.0), v3(1.0, 0.13, 0.0)], 0.02);
    all.push(part("finger dark", near.clone(), None, [-0.2, -0.2, -0.16], [1.18, 0.2, 0.16], 0.0118));
    all.push(part("finger steel", pins.or(tendon), Some(near), [-0.12, -0.1, -0.17], [1.1, 0.24, 0.17], 0.0088));
    let knob = drum(0.125, -0.076, 0.076, 0.02);
    let tip = poly(&[(0.02, -0.1), (0.62, -0.1), (0.72, -0.05), (0.735, 0.02), (0.68, 0.085), (0.42, 0.13), (0.1, 0.125), (0.02, 0.08)], 0.03).slab(0.145, 0.045, 0.014);
    let joint = rect(0.012, 1.0, 0.0).at(0.36, 0.0).thick(1.0, 0.0).cut(tip.clone().grow(-0.018));
    let tip = tip.carve(block(0.1, 0.4, 1.0, 0.03).at(-0.02, 0.0, 0.0).cut(block(1.0, 1.0, 0.076, 0.0)), 0.012).melt(knob, 0.02).carve(joint, 0.006);
    let mut pad = block(0.27, 0.045, 0.125, 0.022).at(0.38, -0.115, 0.0);
    for i in 0..9 {
        pad = pad.carve(block(0.009, 0.016, 0.3, 0.004).at(0.17 + i as f32 * 0.0525, -0.16, 0.0), 0.004);
    }
    all.push(part("nail dark", tip.clone(), Some(pad.clone()), [-0.16, -0.17, -0.17], [0.8, 0.2, 0.17], 0.0112));
    all.push(part("nail rubber", pad, Some(tip), [0.08, -0.18, -0.15], [0.68, -0.05, 0.15], 0.0082));
    all
}
