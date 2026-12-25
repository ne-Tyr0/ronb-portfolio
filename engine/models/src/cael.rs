//! Cael: the upper half of a robot on a bolted mount. x is to its left, y up, z to its front. Arms are in their own bones'
//! places: x runs from the joint to the next, z is the elbow's axis; a hand's x runs out from the wrist and its fingers
//! close along y. The sizes are the ones in src/scripts/bench3d/layout.js (CAEL).
use crate::arm::{cap, inlay, part};
use crate::math::*;
use crate::sdf::*;
use crate::Part;

const UPPER: f32 = 1.95;
const FORE: f32 = 1.9;

/// A shape drawn with its front along z, laid so that hull's x becomes y (up) or z (forward).
fn up(a: S) -> S {
    // x to y, y to -x: height and width change places, so a hull's y is given as its width.
    a.rz(90.0)
}
fn forward(a: S) -> S {
    a.ry(-90.0)
}

pub fn parts() -> Vec<Part> {
    let mut all = vec![];

    // ---- The mount: a plate bolted to the bench, and a smooth barrel on it.
    let holes = drum_y(0.11, 0.08, 1.0, 0.0).at(1.44, 0.0, 0.0).round_y(12);
    let plate = drum_y(1.62, -0.06, 0.13, 0.03).carve(holes, 0.01);
    let barrel = poly(&[(0.0, 0.16), (1.2, 0.16), (1.2, 0.66), (1.12, 0.8), (0.74, 0.98), (0.0, 0.98)], 0.045).lathe().rx(-90.0);
    let (barrel, port) = inlay(&barrel, rect(0.3, 0.1, 0.1).at(0.0, 0.46), 0.016, 0.04, 0.0);
    all.push(part("mount dark", plate.clone().or(port.clone()), Some(barrel.clone()), [-1.66, -0.1, -1.66], [1.66, 0.62, 1.66], 0.024));
    all.push(part("mount shell", barrel.clone(), Some(plate.or(port)), [-1.3, 0.1, -1.3], [1.3, 1.1, 1.3], 0.024));

    // ---- The waist: all black machinery. A turntable, a knuckle, a slim spine with two rods beside it, a knuckle.
    let table = drum_y(0.66, 0.98, 1.16, 0.03).or(drum_y(0.5, 1.1, 1.26, 0.03));
    let low = drum_x(0.25, -0.5, 0.5, 0.03).at(0.0, 1.5, 0.05).melt(block(0.26, 0.2, 0.24, 0.06).at(0.0, 1.32, 0.02), 0.05);
    let spine = hull(&[at(1.44, 0.17, 0.2, 0.5).mid(0.0, 0.05), at(1.9, 0.13, 0.15, 0.5).mid(0.0, -0.1), at(2.42, 0.17, 0.19, 0.5).mid(0.0, 0.0)], 0.04);
    let spine = up(spine).carve(block(0.05, 0.28, 0.6, 0.05).at(0.0, 1.94, 0.0), 0.02);
    let strut = |x: f32| bent(&[v3(x, 1.5, 0.05), v3(x, 1.74, -0.26), v3(x, 2.12, -0.3), v3(x, 2.4, 0.0)], 0.075);
    let high = drum_x(0.23, -0.52, 0.52, 0.03).at(0.0, 2.4, 0.0);
    let waist = table.or(low).melt(spine, 0.03).or(strut(0.39)).or(strut(-0.39)).melt(high, 0.02);
    let ends = drum_x(0.13, 0.5, 0.545, 0.012).at(0.0, 1.5, 0.05).or(drum_x(0.12, 0.52, 0.565, 0.012).at(0.0, 2.4, 0.0)).both_x();
    let collar = drum_y(0.69, 1.03, 1.075, 0.01);
    all.push(part("waist dark", waist.clone(), Some(ends.clone()), [-0.75, 0.95, -0.75], [0.75, 2.7, 0.75], 0.021));
    all.push(part("waist steel", ends.or(collar), Some(waist), [-0.75, 1.0, -0.75], [0.75, 2.6, 0.75], 0.016));

    // ---- The chest. Its place is the upper knuckle.
    let pod = up(hull(&[at(0.12, 0.62, 0.44, 0.9), at(0.55, 0.94, 0.6, 0.85), at(1.1, 1.2, 0.72, 0.8), at(1.55, 1.26, 0.72, 0.8), at(1.95, 1.02, 0.56, 0.85), at(2.12, 0.72, 0.42, 0.9)], 0.16));
    // The chest's front leans out a little, and the shoulders are cut in flat.
    let pod = pod.and(half(v3(1.0, 0.0, 0.0), 1.16).both_x(), 0.07);
    let (pod, screen) = inlay(&pod, poly(&[(-0.56, 1.0), (0.56, 1.0), (0.62, 1.22), (0.56, 1.5), (-0.56, 1.5), (-0.62, 1.22)], 0.07), 0.018, 0.045, -0.004);
    let (screen, line) = {
        let o = rect(0.27, 0.022, 0.022).at(0.0, 1.26);
        (screen.clone(), screen.grow(0.004).and(o.thick(9.0, 0.0).at(0.0, 0.0, 9.0), 0.006))
    };
    // The back: a black cover with slots, where its cables go in.
    let (pod, back) = inlay(&pod.ry(180.0), rect(0.52, 0.52, 0.12).at(0.0, 1.2), 0.018, 0.05, 0.02);
    let slots = (0..5).fold(s(|_| 9.0), |o, i| o.or(rect(0.34, 0.026, 0.026).at(0.0, 1.32 + i as f32 * 0.085).thick(9.0, 0.0).at(0.0, 0.0, 9.0)));
    let floor = back.clone().grow(-0.05);
    let back = back.carve(slots.cut(floor), 0.008);
    let (pod, back) = (pod.ry(180.0), back.ry(180.0));
    // Where the arms go in.
    let socket = drum_x(0.5, 1.02, 2.0, 0.03).at(0.0, 1.46, 0.0).both_x();
    let neck_hole = drum_y(0.4, 2.02, 3.0, 0.02).at(0.0, 0.0, 0.02);
    let pod = pod.carve(socket, 0.03).carve(neck_hole, 0.03);
    let hubs = drum_x(0.46, 0.9, 1.1, 0.02).or(drum_x(0.33, 1.05, 1.3, 0.02)).or(drum_x(0.4, 1.17, 1.22, 0.012)).at(0.0, 1.46, 0.0).both_x();
    let foot = block(0.4, 0.14, 0.3, 0.05).at(0.0, 0.08, 0.0);
    let ring = drum_y(0.37, 1.9, 2.08, 0.02).at(0.0, 0.0, 0.02);
    let dark = back.or(hubs).or(foot).or(ring);
    let whole = pod.clone().or(dark.clone()).or(screen.clone());
    all.push(part("chest shell", pod, Some(dark.clone().or(screen.clone())), [-1.3, 0.05, -0.85], [1.3, 2.25, 0.85], 0.024));
    all.push(part("chest dark", dark, Some(whole.clone()), [-1.35, -0.1, -0.85], [1.35, 2.15, 0.85], 0.02));
    all.push(part("chest glass", screen, Some(whole), [-0.75, 0.9, 0.3], [0.75, 1.62, 0.85], 0.016));
    all.push(part("chest light", line, None, [-0.32, 1.2, 0.3], [0.32, 1.32, 0.85], 0.011));

    // ---- The neck. Its place is where it turns, at the chest's top.
    let neck = drum_y(0.23, -0.2, 0.26, 0.03).or(drum_y(0.29, -0.02, 0.05, 0.02)).or(drum_x(0.14, -0.27, 0.27, 0.02).at(0.0, 0.2, 0.0));
    all.push(part("neck dark", neck, None, [-0.35, -0.25, -0.35], [0.35, 0.6, 0.35], 0.017));

    // ---- The head: a smooth pod, open at the front, with a dark glass set back in it. Its place is where it nods.
    let egg = forward(hull(&[at(-0.66, 0.4, 0.44, 1.0).mid(0.66, 0.0), at(-0.42, 0.56, 0.62, 0.96).mid(0.66, 0.0), at(0.02, 0.645, 0.735, 0.9).mid(0.67, 0.0), at(0.42, 0.62, 0.72, 0.86).mid(0.67, 0.0), at(0.72, 0.56, 0.66, 0.86).mid(0.68, 0.0)], 0.13));
    // The hood's rim leans forward over the glass.
    let egg = egg.and(half(v3(0.0, -0.3, 1.0), 0.33), 0.035);
    let inside = egg.clone().grow(-0.075);
    let dome = ball(3.2).at(0.0, 0.48, -2.72);
    let hollow = inside.clone().melt(inside.clone().at(0.0, 0.0, 0.3), 0.02).cut(half(v3(0.0, 0.0, 1.0), 0.02));
    let under = drum_y(0.33, -1.0, 0.16, 0.0).at(0.0, 0.0, -0.1);
    let seam = s(|p| (p.z + 0.2 + 0.12 * (p.y - 0.66)).abs() - 0.013).cut(egg.clone().grow(-0.035));
    let hood = egg.clone().carve(hollow, 0.016).carve(under, 0.03).cut(seam);
    let ears = drum_x(0.2, 0.56, 2.0, 0.0).at(0.0, 0.66, -0.12).both_x();
    let hood = hood.carve(ears.cut(egg.clone().grow(-0.05)), 0.012);
    let glass = inside.grow(-0.012).and(dome.clone(), 0.03).cut(half(v3(0.0, 0.0, 1.0), 0.06));
    let ear = cap(0.182, 0.07).ry(90.0).at(0.665, 0.66, -0.12).both_x();
    let bowl = egg.clone().grow(-0.09).and(half(v3(0.0, 0.0, 1.0), 0.1), 0.02);
    let base = drum_y(0.29, 0.02, 0.2, 0.02).at(0.0, 0.0, -0.1);
    let dark = ear.or(base).or(bowl);
    // What it looks with: one soft line of light, and two small lenses under it.
    let pill = glass.clone().grow(0.004).and(rect(0.24, 0.042, 0.042).at(0.0, 0.76).thick(9.0, 0.0).at(0.0, 0.0, 9.0), 0.006);
    let lenses = glass.clone().grow(0.006).and(disc(0.045).ring(0.012).at(0.11, 0.55).thick(9.0, 0.0).at(0.0, 0.0, 9.0).both_x(), 0.004);
    all.push(part("head shell", hood.clone(), Some(glass.clone().or(dark.clone())), [-0.85, -0.05, -0.8], [0.85, 1.4, 0.85], 0.019));
    all.push(part("head dark", dark, Some(hood.clone()), [-0.85, 0.0, -0.75], [0.85, 1.4, 0.3], 0.02));
    all.push(part("head glass", glass, Some(hood), [-0.8, 0.0, 0.0], [0.8, 1.35, 0.75], 0.019));
    all.push(part("head light", pill, None, [-0.3, 0.68, 0.2], [0.3, 0.84, 0.75], 0.0115));
    all.push(part("head steel", lenses, None, [-0.2, 0.47, 0.2], [0.2, 0.63, 0.75], 0.008));

    // ---- The upper arm: one long shell, round over the shoulder.
    let shell = hull(&[at(-0.46, 0.3, 0.3, 1.0), at(-0.2, 0.42, 0.4, 0.95), at(0.35, 0.43, 0.4, 0.85), at(1.0, 0.355, 0.34, 0.8), at(1.5, 0.3, 0.3, 0.8)], 0.1);
    let slit = |b: &S| inlay(b, rect(0.46, 0.055, 0.055).at(0.72, 0.0), 0.012, 0.045, -0.012);
    let (shell, a) = slit(&shell);
    let (shell, b) = slit(&shell.ry(180.0).rz(180.0));
    let (shell, b) = (shell.rz(-180.0).ry(-180.0), b.rz(-180.0).ry(-180.0));
    // The elbow: two black links side by side, as on the owner's favourite arm, between the shells.
    let plate = link(0.34, 0.235, 0.27).thick(0.055, 0.02).at(UPPER - 0.34, 0.0, 0.235).both_z();
    let axle = drum(0.15, -0.27, 0.27, 0.01).at(UPPER, 0.0, 0.0);
    let cover = cap(0.165, 0.04).at(UPPER, 0.0, 0.28).both_z();
    let stump = drum_x(0.2, 1.3, 1.66, 0.02);
    let dark = a.or(b).or(plate).or(axle).or(cover).or(stump);
    all.push(part("arm shell", shell.clone(), Some(dark.clone()), [-0.5, -0.48, -0.46], [1.55, 0.48, 0.46], 0.02));
    all.push(part("arm dark", dark, Some(shell), [0.2, -0.45, -0.46], [2.3, 0.45, 0.46], 0.018));

    // ---- The forearm: a shell with a window each side, black works and thin steel lines in it and out to the wrist.
    let shell = hull(&[at(0.36, 0.27, 0.27, 0.8), at(0.62, 0.35, 0.33, 0.8), at(0.95, 0.365, 0.345, 0.8), at(1.42, 0.3, 0.3, 0.8)], 0.07);
    let hollow = hull(&[at(0.5, 0.22, 0.22, 0.8), at(0.95, 0.305, 0.285, 0.8), at(1.6, 0.215, 0.215, 0.8)], 0.03);
    let window = poly(&[(0.7, -0.13), (1.18, -0.1), (1.24, 0.0), (1.18, 0.1), (0.7, 0.13), (0.64, 0.0)], 0.035).thick(4.0, 0.0);
    let shell = shell.carve(window, 0.018).cut(hollow);
    let root = drum(0.17, -0.17, 0.17, 0.01).melt(hull(&[at(0.0, 0.13, 0.13, 0.5), at(0.46, 0.17, 0.17, 0.5)], 0.02), 0.03);
    let mut core = root.or(hull(&[at(0.4, 0.12, 0.1, 0.5), at(FORE - 0.02, 0.075, 0.075, 0.5)], 0.02));
    for x in [0.62f32, 0.78, 0.94, 1.1, 1.26, 1.4] {
        let r = if x < 1.0 { 0.262 } else { 0.262 - (x - 1.0) * 0.1 };
        core = core.or(drum_x(r, x - 0.018, x + 0.018, 0.008));
    }
    let core = core.or(ball(0.12).at(FORE, 0.0, 0.0));
    all.push(part("fore2 shell", shell.clone(), Some(core.clone()), [0.25, -0.42, -0.4], [1.52, 0.42, 0.4], 0.018));
    all.push(part("fore2 dark", core, Some(shell), [-0.2, -0.32, -0.32], [2.05, 0.32, 0.32], 0.017));

    // ---- The hand: a bright ring at the wrist, a black palm, and three fingers.
    let ring = hull(&[at(0.03, 0.27, 0.25, 0.7), at(0.12, 0.31, 0.28, 0.7), at(0.24, 0.32, 0.28, 0.7)], 0.03).carve(hull(&[at(-0.2, 0.2, 0.18, 0.8), at(0.14, 0.2, 0.18, 0.8)], 0.02), 0.012);
    let palm = hull(&[at(0.2, 0.27, 0.23, 0.5), at(0.36, 0.33, 0.25, 0.4), at(0.6, 0.31, 0.25, 0.4)], 0.035).or(ball(0.15).at(0.0, 0.0, 0.0).melt(drum_x(0.11, 0.0, 0.3, 0.01), 0.03));
    let sides = block(0.13, 0.02, 0.13, 0.015).at(0.42, 0.335, 0.0).both_y();
    let palm = palm.or(sides);
    let soft = block(0.055, 0.2, 0.2, 0.03).at(0.67, 0.0, 0.0);
    all.push(part("hand shell", ring.clone(), Some(palm.clone()), [-0.05, -0.36, -0.33], [0.3, 0.36, 0.33], 0.015));
    all.push(part("hand dark", palm.clone(), Some(ring), [-0.2, -0.4, -0.3], [0.68, 0.4, 0.3], 0.015));
    all.push(part("hand rubber", soft, Some(palm), [0.58, -0.24, -0.24], [0.76, 0.24, 0.24], 0.014));

    // A finger's two bones, each in its own joint's place, x out along it. The near one; the far one, whose pad faces -y.
    let near = link(0.46, 0.1, 0.085).thick(0.095, 0.022).carve(rect(0.12, 0.03, 0.03).at(0.23, 0.0).thick(1.0, 0.0).cut(rect(9.0, 9.0, 0.0).thick(0.06, 0.0)), 0.008);
    let pins = drum(0.045, 0.09, 0.108, 0.006).or(drum(0.04, 0.09, 0.108, 0.006).at(0.46, 0.0, 0.0)).both_z();
    let tip = poly(&[(-0.03, -0.055), (0.34, -0.055), (0.4, -0.02), (0.38, 0.04), (0.2, 0.085), (0.0, 0.07), (-0.05, 0.02)], 0.02).slab(0.098, 0.03, 0.01);
    let mut pad = block(0.165, 0.022, 0.078, 0.01).at(0.2, -0.078, 0.0);
    for i in 0..7 {
        pad = pad.carve(block(0.007, 0.012, 0.3, 0.003).at(0.08 + i as f32 * 0.04, -0.1, 0.0), 0.003);
    }
    all.push(part("near dark", near.clone(), None, [-0.12, -0.12, -0.11], [0.58, 0.12, 0.11], 0.011));
    all.push(part("near steel", pins, Some(near), [-0.06, -0.06, -0.12], [0.52, 0.06, 0.12], 0.008));
    all.push(part("tip dark", tip.clone(), Some(pad.clone()), [-0.08, -0.09, -0.11], [0.44, 0.12, 0.11], 0.01));
    all.push(part("tip rubber", pad, Some(tip), [0.02, -0.11, -0.09], [0.38, -0.05, 0.09], 0.0072));
    all
}
