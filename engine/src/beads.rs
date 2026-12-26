//! The beads in their two jars: round, a little rough, and in one another's way. A jar that is touched rocks on the rim of
//! its foot, lower each time, and the beads go where that throws them; then they lie still, and nothing is worked out any more.
//! Lengths are the bench's (1 is 5 cm), from the middle of the jar's foot where it stands.
use crate::math::*;

/// Half a bead across: they are 8 mm.
pub const R: f32 = 0.08;
/// Lighter than the real pull, which at this size is over before the eye has it.
const PULL: f32 = 74.0;
const DT: f32 = 1.0 / 300.0;
const RUB: f32 = 0.35;
/// How far it rocks at first, how often, how soon that is over; and for how long in all.
const LEAN: f32 = 0.24;
const OFTEN: f32 = 3.3;
const FADE: f32 = 2.1;
const LONG: f32 = 1.75;

#[derive(Clone, Copy)]
struct Bead {
    p: V3,
    was: V3,
    v: V3,
    /// How it turns, and how fast.
    q: Q,
    w: V3,
}
struct Touch {
    a: usize,
    /// Another bead, or the glass.
    b: Option<usize>,
    /// Out of a, towards b; how hard.
    n: V3,
    by: f32,
}
pub struct Jar {
    /// Inside: how wide (half), its floor, where the stopper starts; and half the foot it rocks on.
    r: f32,
    floor: f32,
    top: f32,
    foot: f32,
    beads: Vec<Bead>,
    /// Since it was touched; it lies still when this is past the end.
    t: f32,
    /// Which way it rocks.
    way: f32,
    left: f32,
    calm: u32,
    pub moves: bool,
    at: Pose,
    touch: Vec<Touch>,
}
fn chance(s: &mut u32) -> f32 {
    *s = s.wrapping_mul(1664525).wrapping_add(1013904223);
    (*s >> 8) as f32 / 16777216.0
}
const HERE: Pose = Pose { p: v3(0.0, 0.0, 0.0), q: Q { x: 0.0, y: 0.0, z: 0.0, w: 1.0 } };

impl Jar {
    pub fn new(n: usize, r: f32, floor: f32, top: f32, foot: f32, seed: u32) -> Jar {
        let mut s = seed;
        let beads = (0..n)
            .map(|i| {
                let (a, q) = (chance(&mut s) * 6.283, (r - R) * chance(&mut s).sqrt());
                let p = v3(a.cos() * q, floor + R + i as f32 * 0.06, a.sin() * q);
                let axis = v3(chance(&mut s) - 0.5, chance(&mut s) - 0.5, chance(&mut s) - 0.5).unit();
                Bead { p, was: p, v: v3(0.0, 0.0, 0.0), q: Q::about(axis, chance(&mut s) * 6.283), w: v3(0.0, 0.0, 0.0) }
            })
            .collect();
        let mut j = Jar { r, floor, top: 99.0, foot, beads, t: LONG, way: 0.6, left: 0.0, calm: 0, moves: true, at: HERE, touch: Vec::new() };
        // Poured in before anyone looks.
        for _ in 0..900 {
            j.tick();
        }
        j.top = top;
        for _ in 0..300 {
            j.tick();
        }
        j.rest();
        j
    }
    fn rest(&mut self) {
        for b in &mut self.beads {
            b.v = v3(0.0, 0.0, 0.0);
            b.w = v3(0.0, 0.0, 0.0);
        }
        self.at = HERE;
        self.moves = false;
    }
    pub fn shake(&mut self) {
        self.t = 0.0;
        self.calm = 0;
        self.left = 0.0;
        self.way += 0.9;
        self.moves = true;
    }
    /// Where the jar is, this long after it was touched: over on one side of its foot, then the other. It never sinks in.
    fn pose(&self, t: f32) -> Pose {
        if t >= LONG {
            return HERE;
        }
        // In and out without a jump.
        let k = smooth(clamp(t / 0.12, 0.0, 1.0)) * smooth(clamp((LONG - t) / 0.5, 0.0, 1.0)) * (-FADE * t).exp();
        let a = LEAN * k * (t * OFTEN * 6.2832).sin();
        let way = self.way + t * 0.5;
        let axis = v3(way.cos(), 0.0, way.sin());
        Pose { p: v3(0.0, self.foot * a.abs().sin(), 0.0), q: Q::about(axis, a) }
    }
    pub fn step(&mut self, dt: f32) {
        if !self.moves {
            return;
        }
        self.left += dt.min(0.05);
        while self.left >= DT {
            self.left -= DT;
            self.tick();
        }
        let fast = self.beads.iter().fold(0.0_f32, |m, b| m.max(b.v.len()));
        self.calm = if self.t >= LONG && fast < 0.3 { self.calm + 1 } else { 0 };
        if self.calm > 14 || self.t > LONG + 2.5 {
            self.rest();
        }
    }
    fn tick(&mut self) {
        let was = self.at;
        self.t += DT;
        self.at = self.pose(self.t);
        let (at, back) = (self.at, self.at.inv());
        // After the jar has stood still for a while they come to rest.
        let slow = 1.0 - DT * (0.7 + 9.0 * clamp((self.t - LONG) / 1.2, 0.0, 1.0));
        for b in &mut self.beads {
            b.v = (b.v + v3(0.0, -PULL * DT, 0.0)) * slow;
            b.was = b.p;
            b.p = b.p + b.v * DT;
        }
        self.touch.clear();
        for round in 0..4 {
            let last = round == 3;
            for i in 0..self.beads.len() {
                for k in i + 1..self.beads.len() {
                    let d = self.beads[k].p - self.beads[i].p;
                    let l = d.dot(d);
                    if l >= 4.0 * R * R || l < 1e-9 {
                        continue;
                    }
                    let l = l.sqrt();
                    let (n, by) = (d * (1.0 / l), R * 2.0 - l);
                    self.beads[i].p = self.beads[i].p - n * (by * 0.5);
                    self.beads[k].p = self.beads[k].p + n * (by * 0.5);
                    if last || round == 0 {
                        self.touch.push(Touch { a: i, b: Some(k), n, by });
                    }
                }
                // The glass, wherever it is by now.
                let mut p = back.q.turn(self.beads[i].p) + back.p;
                let out = (p.x * p.x + p.z * p.z).sqrt();
                if out > self.r - R {
                    let (n, by) = (v3(p.x / out, 0.0, p.z / out), out - self.r + R);
                    p = p - n * by;
                    self.touch.push(Touch { a: i, b: None, n: at.q.turn(n), by });
                }
                if p.y < self.floor + R {
                    let by = self.floor + R - p.y;
                    p.y += by;
                    self.touch.push(Touch { a: i, b: None, n: at.q.turn(v3(0.0, -1.0, 0.0)), by });
                }
                if p.y > self.top - R {
                    p.y = self.top - R;
                }
                self.beads[i].p = at.q.turn(p) + at.p;
            }
        }
        for b in &mut self.beads {
            b.v = (b.p - b.was) * (1.0 / DT);
        }
        // Rubbing: what slides is slowed, and starts to roll.
        for t in &self.touch {
            let a = self.beads[t.a];
            let mut slip = a.v + a.w.cross(t.n * R);
            match t.b {
                Some(k) => {
                    let b = self.beads[k];
                    slip = slip - b.v - b.w.cross(t.n * -R);
                }
                None => {
                    let here = back.q.turn(a.p + t.n * R) + back.p;
                    slip = slip - ((at.q.turn(here) + at.p) - (was.q.turn(here) + was.p)) * (1.0 / DT);
                }
            }
            slip = slip - t.n * slip.dot(t.n);
            let s = slip.len();
            if s < 1e-4 {
                continue;
            }
            // A ball gives way to a push at its rim three and a half times as easily as to one at its middle.
            let most = s / (3.5 * if t.b.is_some() { 2.0 } else { 1.0 });
            let push = slip * (-(RUB * t.by / DT).min(most) / s);
            let spin = (t.n * R).cross(push) * (2.5 / (R * R));
            self.beads[t.a].v = a.v + push;
            self.beads[t.a].w = a.w + spin;
            if let Some(k) = t.b {
                self.beads[k].v = self.beads[k].v - push;
                self.beads[k].w = self.beads[k].w + spin;
            }
        }
        for b in &mut self.beads {
            b.w = b.w * (slow - DT * 1.5);
            let s = b.w.len();
            if s > 1e-3 {
                b.q = (Q::about(b.w * (1.0 / s), s * DT) * b.q).unit();
            }
        }
    }
    /// The jar's place and turn, then each bead's.
    pub fn write(&self, o: &mut [f32]) {
        let all = std::iter::once((self.at.p, self.at.q)).chain(self.beads.iter().map(|b| (b.p, b.q)));
        for (o, (p, q)) in o.chunks_exact_mut(7).zip(all) {
            o.copy_from_slice(&[p.x, p.y, p.z, q.x, q.y, q.z, q.w]);
        }
    }
}
