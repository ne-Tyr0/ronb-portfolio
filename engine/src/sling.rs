//! The pass and its sling: a card on a woven loop, light but with weight. Points on strings (Verlet): the card is four of
//! them held square, the loop runs from its hook out and back. Taken hold of, it hangs and swings from the pointer; let go,
//! it is carried back over its place, laid down on its back, and lies still.
use crate::math::*;

pub const N: usize = 28;
const HOOK: usize = 4;
const ALL: usize = HOOK + 1 + N;
const UP: V3 = v3(0.0, 1.0, 0.0);
/// Its small steps, s.
const DT: f32 = 1.0 / 240.0;

#[derive(Clone, Copy, PartialEq)]
enum Now {
    Lies,
    Held,
    /// On its way back: how long already.
    Home(f32),
}
pub struct Sling {
    p: [V3; ALL],
    was: [V3; ALL],
    /// How its loop lay when nobody had touched it: it is laid out like that again.
    way: [V3; N],
    /// Half the card's width and height, and how far over its top the hook is.
    w: f32,
    h: f32,
    hook: f32,
    seg: f32,
    pub rest: Pose,
    low: f32,
    /// What stands about: where (x, z), how thick (y).
    posts: Vec<V3>,
    now: Now,
    /// What is held (one of the points), where it should be, and where it is on its way there.
    grab: usize,
    to: V3,
    at: V3,
    from: V3,
    /// Which way is right for whoever looks: the card turns its face to them.
    right: V3,
    left: f32,
    /// How long it has lain: it comes to rest, and then it is still.
    lain: f32,
    pub moved: bool,
}
impl Sling {
    /// The loop lies as these say (x, z), from the hook round to it again.
    pub fn new(rest: Pose, w: f32, h: f32, hook: f32, low: f32, way: &[(f32, f32)], posts: Vec<V3>) -> Sling {
        let mut s = Sling { p: [HOME.p; ALL], was: [HOME.p; ALL], way: [HOME.p; N], w: w / 2.0, h: h / 2.0, hook, seg: 0.0, rest, low, posts, now: Now::Lies, grab: HOOK, to: HOME.p, at: HOME.p, from: HOME.p, right: v3(1.0, 0.0, 0.0), left: 0.0, lain: 0.0, moved: true };
        s.square(1.0);
        let pts: Vec<V3> = std::iter::once(s.p[HOOK]).chain(way.iter().map(|&(x, z)| v3(x, low, z))).chain(std::iter::once(s.p[HOOK])).collect();
        // Shared out evenly along the way.
        let fine: Vec<V3> = (0..=400).map(|i| curve(&pts, i as f32 / 400.0)).collect();
        let len: f32 = fine.windows(2).map(|a| (a[1] - a[0]).len()).sum();
        s.seg = len / (N + 1) as f32;
        let (mut run, mut k) = (0.0, 0);
        for a in fine.windows(2) {
            run += (a[1] - a[0]).len();
            while k < N && run >= s.seg * (k + 1) as f32 {
                s.p[HOOK + 1 + k] = a[1];
                k += 1;
            }
        }
        s.was = s.p;
        for k in 0..N {
            s.way[k] = s.p[HOOK + 1 + k];
        }
        for _ in 0..240 {
            s.tick();
        }
        for k in 0..N {
            s.way[k] = s.p[HOOK + 1 + k];
        }
        s.was = s.p;
        s
    }
    fn corner(&self, k: usize) -> V3 {
        // Far left, far right, near right, near left; lying, far is -z.
        let (x, z) = [(-1.0, -1.0), (1.0, -1.0), (1.0, 1.0), (-1.0, 1.0)][k];
        self.rest.p + self.rest.q.turn(v3(x * self.w, 0.0, z * self.h))
    }
    fn hook_at(&self) -> V3 {
        self.rest.p + self.rest.q.turn(v3(0.0, 0.0, -self.h - self.hook))
    }
    /// Some of the way to lying in its place.
    fn square(&mut self, k: f32) {
        for i in 0..4 {
            let c = self.corner(i);
            self.p[i] = self.p[i].mix(c, k);
        }
        self.p[HOOK] = self.p[HOOK].mix(self.hook_at(), k);
    }
    /// The loop some of the way to how it lies: over the ground, not through it.
    fn spread(&mut self, k: f32) {
        for i in 0..N {
            let (w, p) = (self.way[i], &mut self.p[HOOK + 1 + i]);
            p.x += (w.x - p.x) * k;
            p.z += (w.z - p.z) * k;
        }
    }
    /// The card: its middle, turned so that x is its right, y its face, z its near end.
    pub fn card(&self) -> Pose {
        let p = &self.p;
        let x = (p[1] + p[2] - p[0] - p[3]).unit();
        let down = p[2] + p[3] - p[0] - p[1];
        let y = down.cross(x).unit();
        Pose { p: (p[0] + p[1] + p[2] + p[3]) * 0.25, q: Q::axes(x, y, x.cross(y)) }
    }
    pub fn loop_(&self, k: usize) -> V3 {
        self.p[HOOK + k]
    }
    /// By the hook (nothing said), or by this point of the loop.
    pub fn take(&mut self, k: Option<usize>) {
        self.grab = HOOK + k.map_or(0, |k| (k + 1).min(N));
        self.at = self.p[self.grab];
        self.to = self.at;
        self.now = Now::Held;
        self.moved = true;
    }
    pub fn pull(&mut self, to: V3, right: V3) {
        self.to = to;
        self.right = v3(right.x, 0.0, right.z).unit();
    }
    pub fn drop(&mut self) {
        if self.now == Now::Held {
            self.from = self.at;
            self.now = Now::Home(0.0);
        }
    }
    pub fn step(&mut self, dt: f32) {
        if self.now == Now::Lies && !self.moved {
            return;
        }
        self.left += clamp(dt, 0.0, 0.05);
        let before = self.p;
        while self.left >= DT {
            self.left -= DT;
            self.tick();
        }
        let most = (0..ALL).fold(0.0f32, |m, i| m.max((self.p[i] - before[i]).len()));
        self.moved = self.now != Now::Lies || (most > 2e-4 && self.lain < 0.9);
        if !self.moved {
            self.was = self.p;
        }
    }
    fn tick(&mut self) {
        // On by themselves, slowed by the air.
        self.lain = if self.now == Now::Lies { self.lain + DT } else { 0.0 };
        let air = 0.9975 - 0.16 * smooth(self.lain / 0.9);
        for i in 0..ALL {
            let v = (self.p[i] - self.was[i]) * air;
            self.was[i] = self.p[i];
            let v = if v.len() > 0.16 { v * (0.16 / v.len()) } else { v };
            self.p[i] = self.p[i] + v - UP * (30.0 * DT * DT);
        }
        match self.now {
            Now::Held => {
                // The hand has weight in it too: it comes after the pointer, not with it.
                let by = self.to - self.at;
                self.at = self.at + by * clamp(9.0 * DT, 0.0, 1.0);
                self.face(self.right, 0.0045);
            }
            Now::Home(t) => {
                let t = t + DT;
                self.now = if t > 1.75 { Now::Lies } else { Now::Home(t) };
                // Over its place, then down and away, so its near end touches first and it lies on its back.
                let end = self.hook_at();
                let out = self.rest.q.turn(v3(0.0, 0.0, 1.0));
                let over = end + UP * (self.h * 2.0 + 0.5) + out * (self.h * 2.0);
                self.at = if t < 0.85 { self.from.mix(over, smooth(t / 0.85)) } else {
                    let a = smooth((t - 0.85) / 0.8);
                    let turn = a * core::f32::consts::FRAC_PI_2;
                    end + UP * ((self.h * 2.0 + 0.5) * turn.cos()) + out * (self.h * 2.0 * (1.0 - turn.sin()))
                };
                let x = self.rest.q.turn(v3(1.0, 0.0, 0.0));
                self.face(x, 0.012);
                if self.grab != HOOK {
                    // By the loop: the hook goes home as well.
                    let k = smooth((t - 0.4) / 0.5) * 0.06;
                    self.p[HOOK] = self.p[HOOK].mix(self.at, k);
                }
                if t > 1.2 {
                    self.square(0.0015 + 0.03 * smooth((t - 1.2) / 0.5));
                }
                self.spread(0.02 * smooth((t - 0.75) / 0.8));
            }
            Now::Lies => {
                self.square(0.02);
                self.spread(0.03 * (1.0 - smooth((self.lain - 0.5) / 0.4)));
            }
        }
        for _ in 0..7 {
            if self.now != Now::Lies {
                let g = if matches!(self.now, Now::Home(t) if t > 0.55) { HOOK } else { self.grab };
                self.p[g] = self.p[g].mix(self.at, 1.0);
            }
            let (w, h) = (self.w * 2.0, self.h * 2.0);
            let x = (w * w + h * h).sqrt();
            for (a, b, l) in [(0, 1, w), (1, 2, h), (2, 3, w), (3, 0, h), (0, 2, x), (1, 3, x)] {
                self.pair(a, b, l, 0.5, 0.5);
            }
            // The hook stands on the middle of its top edge.
            let top = (self.w * self.w + self.hook * self.hook).sqrt();
            self.pair(HOOK, 0, top, 0.35, 0.65);
            self.pair(HOOK, 1, top, 0.35, 0.65);
            let far = ((self.h * 2.0 + self.hook).powi(2) + self.w * self.w).sqrt();
            self.pair(HOOK, 2, far, 0.35, 0.65);
            self.pair(HOOK, 3, far, 0.35, 0.65);
            // The loop weighs next to nothing by the card.
            for k in 0..=N {
                let (a, b) = (HOOK + k, if k == N { HOOK } else { HOOK + k + 1 });
                let (u, v) = if a == HOOK { (0.02, 0.98) } else if b == HOOK { (0.98, 0.02) } else { (0.5, 0.5) };
                self.pair(a, b, self.seg, u, v);
            }
            self.ground();
        }
        // Webbing does not fold sharply.
        for k in 1..N {
            let i = HOOK + k;
            let (a, b) = (self.p[i - 1], self.p[if k + 1 > N { HOOK } else { i + 1 }]);
            let mid = (a + b) * 0.5;
            let off = (self.p[i] - mid).len();
            if off > self.seg * 0.42 {
                self.p[i] = self.p[i].mix(mid, 0.05);
            }
        }
    }
    fn pair(&mut self, a: usize, b: usize, l: f32, u: f32, v: f32) {
        let d = self.p[b] - self.p[a];
        let n = d.len().max(1e-5);
        let by = d * ((n - l) / n);
        self.p[a] = self.p[a] + by * u;
        self.p[b] = self.p[b] - by * v;
    }
    /// Nothing goes into the ground or through what stands on it, and what lies there does not slide.
    fn ground(&mut self) {
        for i in 0..ALL {
            // The loop crosses over itself: each point lies a hair over the one before.
            let low = if i > HOOK { self.low + (i - HOOK) as f32 * 0.0011 } else { self.rest.p.y };
            let p = &mut self.p[i];
            if p.y < low {
                p.y = low;
                let w = self.was[i];
                self.was[i] = v3(w.x + (p.x - w.x) * 0.22, low, w.z + (p.z - w.z) * 0.22);
            }
            if i > HOOK {
                for o in &self.posts {
                    let (x, z) = (p.x - o.x, p.z - o.z);
                    let r = (x * x + z * z).sqrt();
                    if r < o.y && p.y < 1.4 {
                        let k = o.y / r.max(1e-4);
                        p.x = o.x + x * k;
                        p.z = o.z + z * k;
                    }
                }
            }
        }
    }
    /// A small twist, so its right is this way.
    fn face(&mut self, right: V3, k: f32) {
        let c = (self.p[0] + self.p[1] + self.p[2] + self.p[3]) * 0.25;
        for (a, b) in [(0, 1), (3, 2)] {
            let mid = (self.p[a] + self.p[b]) * 0.5;
            let _ = c;
            self.p[a] = self.p[a].mix(mid - right * self.w, k);
            self.p[b] = self.p[b].mix(mid + right * self.w, k);
        }
    }
}
/// A smooth line through these, 0 to 1.
fn curve(p: &[V3], t: f32) -> V3 {
    let n = p.len() - 1;
    let x = clamp(t, 0.0, 1.0) * n as f32;
    let i = (x as usize).min(n - 1);
    let t = x - i as f32;
    let (a, b, c, d) = (p[i.max(1) - 1], p[i], p[i + 1], p[(i + 2).min(n)]);
    (b * 2.0 + (c - a) * t + (a * 2.0 - b * 5.0 + c * 4.0 - d) * (t * t) + (b * 3.0 - a - c * 3.0 + d) * (t * t * t)) * 0.5
}
