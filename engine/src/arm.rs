//! The arm: six axes, as on a foundry robot. The base turns, the shoulder and elbow lift, the forearm rolls, the wrist
//! bends, the claw rolls. Its tool points along its own x, and its jaws open along y.
use crate::math::*;
use core::f32::consts::{PI, TAU};

pub type J = [f32; 6];

#[derive(Clone, Copy, Debug)]
pub struct Arm {
    pub base: V3,
    pub h: f32,
    /// The shoulder stands this far before the middle of the base.
    pub a: f32,
    pub l1: f32,
    /// The forearm runs this far over the elbow.
    pub e: f32,
    pub l2: f32,
    /// From the wrist to between the jaws' tips.
    pub d: f32,
}

const Y: V3 = v3(0.0, 1.0, 0.0);
const X: V3 = v3(1.0, 0.0, 0.0);
const Z: V3 = v3(0.0, 0.0, 1.0);

impl Arm {
    /// Where the claw is for these joints.
    pub fn tool(&self, q: &J) -> Pose {
        let r3 = Q::about(Y, q[0]) * Q::about(Z, q[1] + q[2]);
        let wrist = self.bones(q)[2];
        let r6 = (r3 * Q::about(X, q[3]) * Q::about(Z, q[4]) * Q::about(X, q[5])).unit();
        Pose { p: wrist + r6.turn(X) * self.d, q: r6 }
    }
    /// Its shoulder, elbow and wrist, to measure what it clears.
    pub fn bones(&self, q: &J) -> [V3; 3] {
        let r1 = Q::about(Y, q[0]);
        let r2 = r1 * Q::about(Z, q[1]);
        let s = self.base + v3(0.0, self.h, 0.0) + r1.turn(X) * self.a;
        let e = s + r2.turn(X) * self.l1;
        [s, e, e + (r2 * Q::about(Z, q[2])).turn(v3(self.l2, self.e, 0.0))]
    }
    /// The joints that put the claw there, as near as can be to the ones it has. Out of reach, it goes as far as it can.
    /// Empty, the hand is as good either way up; holding something, it is not. Loose, it may unwind a forearm that has gone
    /// round, as its hoses would have it; on a straight line it may not, that would be a jump.
    pub fn reach(&self, to: Pose, now: &J, empty: bool, loose: bool) -> J {
        let tx = to.q.turn(X);
        let w = to.p - tx * self.d - self.base - v3(0.0, self.h, 0.0);
        let r = (w.x * w.x + w.z * w.z).sqrt();
        let q1 = if r > 1e-4 { near((-w.z).atan2(w.x), now[0]) } else { now[0] };
        // From the elbow to the wrist in one line, and how far that line stands over the forearm's own.
        let (l1, l2, lift) = (self.l1, (self.l2 * self.l2 + self.e * self.e).sqrt(), self.e.atan2(self.l2));
        let r = r - self.a;
        let dist = clamp((r * r + w.y * w.y).sqrt(), (l1 - l2).abs() + 0.35, (l1 + l2) * 0.996);
        let c3 = clamp((dist * dist - l1 * l1 - l2 * l2) / (2.0 * l1 * l2), -1.0, 1.0);
        let bend = -c3.acos();
        let q2 = w.y.atan2(r) - (l2 * bend.sin()).atan2(l1 + l2 * bend.cos());
        let q3 = bend - lift;
        let m = (Q::about(Y, q1) * Q::about(Z, q2 + q3)).inv() * to.q;
        let (cx, cy, cz) = (m.turn(X), m.turn(Y), m.turn(Z));
        let c5 = clamp(cx.x, -1.0, 1.0);
        let s5 = (1.0 - c5 * c5).sqrt();
        let mut best = [q1, q2, q3, now[3], 0.0, now[5]];
        let mut cost = f32::MAX;
        for side in [1.0f32, -1.0] {
            let (q4, q5, q6) = if s5 < 1e-3 {
                // Claw and forearm in one line: only their sum counts, so the forearm's roll stays as it is.
                let sum = cy.z.atan2(cy.y);
                (now[3], 0.0, sum - now[3])
            } else {
                ((cx.z * side).atan2(cx.y * side), side * s5.atan2(c5), (cz.x * side).atan2(-cy.x * side))
            };
            for (half, zero) in [(0.0, false), (PI, false), (0.0, true), (PI, true)] {
                if (half > 0.0 && !empty) || (zero && !loose) {
                    continue;
                }
                let from = if zero { [0.0; 2] } else { [now[3], now[5]] };
                let c = [q1, q2, q3, near(q4, from[0]), q5, near(q6 + half, from[1])];
                let wound = if loose { (c[3].abs() - 2.9).max(0.0) * 9.0 + (c[5].abs() - 4.4).max(0.0) * 6.0 } else { 0.0 };
                let k = wound + (c[3] - now[3]).abs() + (c[4] - now[4]).abs() * 0.8 + (c[5] - now[5]).abs() * 0.6 + (c[3].abs() + c[5].abs()) * 0.05;
                if k < cost {
                    cost = k;
                    best = c;
                }
            }
        }
        best
    }
    /// Where claw and forearm come into one line, the forearm would have to spin on the spot to follow exactly. There it
    /// keeps its roll (or goes no more than this much on) and the claw makes up for it: a hair off, and never a twitch.
    pub fn calm(&self, to: &J, now: &J, most: f32) -> J {
        let k = smooth(to[4].sin().abs() / 0.34);
        let mut q = *to;
        q[3] = now[3] + clamp((to[3] - now[3]) * k, -most, most);
        q[5] = to[5] + (to[3] - q[3]) * to[4].cos();
        q
    }
}
/// The same angle, by the turn nearest another.
fn near(a: f32, to: f32) -> f32 {
    a + ((to - a) / TAU).round() * TAU
}
