//! What the arm does: it follows the pointer, and brings a thing to the visitor and lays it back where it lay.
use crate::arm::{Arm, J};
use crate::math::*;

const X: V3 = v3(1.0, 0.0, 0.0);
const UP: V3 = v3(0.0, 1.0, 0.0);
/// The jaws stand this much wider than a thing before they close on it.
const ROOM: f32 = 0.16;
/// It comes in along the claw from this far off, and lifts a thing this far straight up.
const RUN: f32 = 0.95;
const LIFT: f32 = 0.9;
/// How far a thing held turns with the pointer.
const TILT: f32 = 0.13;
/// How fast each joint can be: the base is the heaviest, the claw the lightest. Its spring, and its top speed.
const SPRING: J = [4.4, 4.6, 5.2, 7.0, 7.4, 8.0];
const TOP: J = [1.45, 1.35, 1.7, 3.0, 2.8, 3.4];

pub struct Thing {
    pub rest: Pose,
    /// The claw on it, from itself.
    pub grip: Pose,
    pub half: f32,
    pub show: Pose,
    pub top: f32,
    /// Shown by being pressed down there, once.
    pub press: bool,
    pub at: Pose,
}
impl Thing {
    pub fn new(rest: Pose, grip: Pose, half: f32, show: Pose, top: f32, press: bool) -> Thing {
        Thing { rest, grip, half, show, top, press, at: rest }
    }
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Phase {
    Free = 0,
    Go = 1,
    In = 2,
    Grip = 3,
    Lift = 4,
    Bring = 5,
    Hold = 6,
    Return = 7,
    Lower = 8,
    Let = 9,
    Away = 10,
    Press = 11,
    Stay = 12,
    Rise = 13,
}
/// How long each part of the work takes, s.
struct Times {
    go: f32,
    enter: f32,
    grip: f32,
    lift: f32,
    bring: f32,
    ret: f32,
    lower: f32,
    open: f32,
    away: f32,
    press: f32,
}
/// Between quick and heavy (the owner's word): about 4 s from the click to the thing held up.
const T: Times = Times { go: 1.3, enter: 0.56, grip: 0.26, lift: 0.46, bring: 1.35, ret: 1.2, lower: 0.64, open: 0.22, away: 0.42, press: 0.5 };

/// Where it may point when it is free: its turn from here to there, and how far out.
#[derive(Clone, Copy)]
pub struct Room {
    pub from: f32,
    pub to: f32,
    pub far: f32,
    /// Whom it keeps clear of: where they stand (x, z) and how near it may come (y).
    pub shy: V3,
}

#[derive(Clone, Copy)]
enum Move {
    /// Joint by joint, from one speed to another. late: a joint further out sets off a little later.
    Joints { a: J, va: J, b: J, vb: J, late: bool },
    /// The claw in a straight line, from one speed to another (in lengths of the way).
    Line { a: Pose, b: Pose, s0: f32, s1: f32 },
    Wait,
}

pub struct Bench {
    pub arm: Arm,
    pub things: Vec<Thing>,
    /// What stands tall and is never carried: where, its y how high its top is.
    posts: Vec<V3>,
    room: Room,
    q: J,
    v: J,
    pub jaw: f32,
    pub phase: Phase,
    pub about: Option<usize>,
    next: Option<usize>,
    pub took: f32,
    clock: f32,
    pub moved: bool,
    go: Move,
    t: f32,
    len: f32,
    held: Option<Pose>,
    pointer: V3,
    /// What it goes after: the pointer, never faster than an eye follows, so its way there is clear all along.
    after: V3,
    /// How much higher it keeps over tall things while its wrist turns itself round.
    up: f32,
    over: Option<usize>,
    pub tilt: (f32, f32),
    lean: (f32, f32),
    /// It may turn further round than it does for the pointer: it stands aside for someone who reads.
    pub away: bool,
    /// The give in the arm as it takes a load or lets it go, and how fast it goes.
    sag: f32,
    sagging: f32,
}

impl Bench {
    pub fn new(arm: Arm, room: Room, things: Vec<Thing>, posts: Vec<V3>) -> Bench {
        let mut b = Bench {
            arm,
            things,
            posts,
            room,
            q: [-0.2, 1.75, -1.9, 0.0, -1.2, 0.0],
            v: [0.0; 6],
            jaw: 0.5,
            phase: Phase::Free,
            about: None,
            next: None,
            took: 0.0,
            clock: 0.0,
            moved: true,
            go: Move::Wait,
            t: 0.0,
            len: 0.0,
            held: None,
            pointer: ready(&arm, &room),
            after: ready(&arm, &room),
            up: 0.0,
            over: None,
            tilt: (0.0, 0.0),
            lean: (0.0, 0.0),
            away: false,
            sag: 0.0,
            sagging: 0.0,
        };
        for _ in 0..4 {
            b.q = b.arm.reach(b.wish().0, &b.q, true, true);
        }
        b
    }
    pub fn joints(&self) -> J {
        let mut q = self.q;
        q[1] += self.sag;
        q
    }
    pub fn point(&mut self, at: V3, over: Option<usize>) {
        self.pointer = at;
        self.over = over.filter(|&i| i < self.things.len());
    }

    // ---- What was clicked.
    pub fn pick(&mut self, i: usize) {
        if i >= self.things.len() {
            return;
        }
        let same = self.about == Some(i);
        match self.phase {
            Phase::Free | Phase::Away => self.start(i),
            Phase::Go => {
                if !same {
                    self.start(i)
                }
            }
            Phase::Return if same => {
                self.next = None;
                self.clock = 0.0;
                self.bring();
            }
            Phase::Hold | Phase::Bring => {
                self.next = if same { None } else { Some(i) };
                self.ret();
            }
            _ => self.next = Some(i),
        }
    }
    pub fn back(&mut self) {
        self.next = None;
        match self.phase {
            Phase::Go => self.free(),
            Phase::In | Phase::Grip => self.away(),
            Phase::Lift => self.set(Phase::Lift, self.go, self.len, true),
            Phase::Bring | Phase::Hold => self.ret(),
            _ => {}
        }
    }

    // ---- The parts of the work.
    fn set(&mut self, phase: Phase, go: Move, len: f32, on: bool) {
        self.phase = phase;
        self.go = go;
        self.len = len;
        if !on {
            self.t = 0.0;
        }
    }
    fn free(&mut self) {
        self.set(Phase::Free, Move::Wait, 0.0, false);
        self.about = None;
        if let Some(i) = self.next.take() {
            self.pick(i);
        }
    }
    /// The claw on a thing where it lies.
    fn hold_at(&self, i: usize) -> Pose {
        self.things[i].rest * self.grip(i)
    }
    /// The claw on a thing, from the thing: as it took it, once it has.
    fn grip(&self, i: usize) -> Pose {
        self.held.map_or(self.things[i].grip, |h| h.inv())
    }
    /// Which way up an empty hand goes in is settled before it sets off: turned half round on its way, it would snap over.
    fn reach(&self, to: Pose, now: &J) -> J {
        self.arm.reach(to, now, false, false)
    }
    /// The jaws are the same either way up: this one as the hand is for these joints, if there is nothing in it.
    fn as_now(&self, to: Pose, q: &J) -> Pose {
        let (now, half) = (self.arm.tool(q).q.inv(), Q::about(X, core::f32::consts::PI));
        if self.held.is_none() && (now * to.q).w.abs() < (now * to.q * half).w.abs() {
            return Pose { q: to.q * half, ..to };
        }
        to
    }
    /// Off it, back along the claw and a little up.
    fn before(&self, i: usize, run: f32) -> Pose {
        let g = self.hold_at(i);
        g.moved(g.q.turn(X) * -run + UP * (run * 0.18))
    }
    /// The joints at the start of a line, and their speeds there.
    fn onto(&self, a: Pose, b: Pose, s0: f32, len: f32) -> (J, J) {
        let q = self.arm.reach(a, &self.q, self.held.is_none(), true);
        let near = self.reach(self.as_now(a, &q).mix(self.as_now(b, &q), 0.02), &q);
        let mut v = [0.0; 6];
        for k in 0..6 {
            v[k] = (near[k] - q[k]) / 0.02 * s0 / len;
        }
        (q, v)
    }
    fn start(&mut self, i: usize) {
        self.about = Some(i);
        self.clock = 0.0;
        self.took = 0.0;
        let (a, b) = (self.before(i, RUN), self.hold_at(i));
        let (q, v) = self.onto(a, b, 1.7, T.enter);
        // Near it already, it sets off sooner.
        let far = (0..6).fold(0.0f32, |m, k| m.max((q[k] - self.q[k]).abs() / TOP[k]));
        let len = T.go * clamp(far / 0.8, 0.6, 1.25);
        let calm = self.v.iter().all(|v| v.abs() < 0.15);
        self.set(Phase::Go, Move::Joints { a: self.q, va: self.v, b: q, vb: v, late: calm }, len, false);
    }
    fn bring(&mut self) {
        let Some(i) = self.about else { return };
        if self.things[i].press {
            let b = self.things[i].show * self.grip(i);
            let (q, v) = self.onto(b.moved(UP * LIFT), b, 1.6, T.press);
            return self.set(Phase::Bring, Move::Joints { a: self.q, va: self.v, b: q, vb: v, late: false }, T.bring, false);
        }
        let to = self.reach(self.shown(i), &self.q);
        self.set(Phase::Bring, Move::Joints { a: self.q, va: self.v, b: to, vb: [0.0; 6], late: false }, T.bring, false);
    }
    fn ret(&mut self) {
        let Some(i) = self.about else { return };
        let b = self.hold_at(i);
        let (q, v) = self.onto(b.moved(UP * LIFT), b, 1.5, T.lower);
        let calm = self.v.iter().all(|v| v.abs() < 0.15);
        self.set(Phase::Return, Move::Joints { a: self.q, va: self.v, b: q, vb: v, late: calm }, T.ret, false);
    }
    fn away(&mut self) {
        let Some(i) = self.about else { return self.free() };
        let a = self.arm.tool(&self.q);
        let b = self.as_now(self.before(i, RUN), &self.q);
        self.set(Phase::Away, Move::Line { a, b, s0: 0.0, s1: 1.1 }, T.away, false);
    }
    /// One part is done: the next.
    fn on(&mut self) {
        let i = self.about.unwrap_or(0);
        match self.phase {
            Phase::Go => {
                let (a, b) = (self.as_now(self.before(i, RUN), &self.q), self.as_now(self.hold_at(i), &self.q));
                self.set(Phase::In, Move::Line { a, b, s0: 1.7, s1: 0.0 }, T.enter, false)
            }
            Phase::In => self.set(Phase::Grip, Move::Wait, T.grip, false),
            Phase::Grip => {
                self.held = Some(self.arm.tool(&self.joints()).inv() * self.things[i].at);
                self.sagging -= 0.11;
                let a = self.hold_at(i);
                self.set(Phase::Lift, Move::Line { a, b: a.moved(UP * LIFT), s0: 0.0, s1: 1.7 }, T.lift, false);
            }
            Phase::Lift => {
                if self.next.is_some() {
                    self.ret();
                } else {
                    self.bring();
                }
            }
            Phase::Bring if self.things[i].press => {
                let b = self.things[i].show * self.grip(i);
                self.set(Phase::Press, Move::Line { a: b.moved(UP * LIFT), b, s0: 1.6, s1: 0.0 }, T.press, false);
            }
            Phase::Press => {
                self.took = self.clock;
                self.sagging -= 0.16;
                self.set(Phase::Stay, Move::Wait, 0.34, false);
            }
            Phase::Stay => {
                let b = self.things[i].show * self.grip(i);
                self.set(Phase::Rise, Move::Line { a: b, b: b.moved(UP * LIFT), s0: 0.0, s1: 1.5 }, T.lift, false);
            }
            Phase::Rise => self.ret(),
            Phase::Bring => {
                self.took = self.clock;
                self.lean = (0.0, 0.0);
                self.set(Phase::Hold, Move::Wait, f32::MAX, false);
            }
            Phase::Return => {
                let b = self.hold_at(i);
                self.set(Phase::Lower, Move::Line { a: b.moved(UP * LIFT), b, s0: 1.5, s1: 0.0 }, T.lower, false);
            }
            Phase::Lower => {
                self.held = None;
                self.things[i].at = self.things[i].rest;
                self.sagging += 0.085;
                self.set(Phase::Let, Move::Wait, T.open, false);
            }
            Phase::Let => self.away(),
            Phase::Away => self.free(),
            Phase::Free | Phase::Hold => {}
        }
    }

    // ---- Where the claw wants to be, and how wide.
    /// Holding a thing up to the visitor: it leans with the pointer.
    fn shown(&self, i: usize) -> Pose {
        let s = self.things[i].show;
        let lean = Q::about(v3(0.0, 0.7, -0.7), self.lean.0 * TILT) * Q::about(X, self.lean.1 * TILT);
        Pose { p: s.p, q: (lean * s.q).unit() } * self.grip(i)
    }
    /// The way the hand faces: from where it is to the pointer; close to it, on along the arm and a little down.
    fn look(&self, p: V3, out: V3) -> V3 {
        let high = clamp((p.y - 1.5) / 4.0, 0.0, 1.0);
        ((self.after - p) * 1.5 + out * 0.8 + UP * (-0.75 + 0.45 * high)).unit()
    }
    /// Free: it reaches for the pointer wherever that is in the room, most of the way, and turns its hand to look at it. Over
    /// a thing it is ready to take it.
    fn wish(&self) -> (Pose, f32) {
        let base = self.arm.base;
        if let Some(i) = self.over {
            return (self.before(i, 0.8), self.things[i].half + ROOM);
        }
        let home = ready(&self.arm, &self.room);
        let by = self.after - home;
        let to = home + by * 0.74 - base;
        // Not behind it, nor so near its foot that it folds up, nor past its reach.
        let a = clamp((-to.z).atan2(to.x), if self.away { -3.05 } else { self.room.from }, self.room.to);
        let r = clamp((to.x * to.x + to.z * to.z).sqrt(), 4.4, self.room.far);
        let out = v3(a.cos(), 0.0, -a.sin());
        let mut p = base + out * r;
        // Clear of whom it works beside.
        let shy = self.room.shy;
        let off = v3(p.x - shy.x, 0.0, p.z - shy.z);
        if off.len() < shy.y {
            p = v3(shy.x, 0.0, shy.z) + off.unit() * shy.y;
        }
        p.y = clamp(to.y + base.y, 1.5, 9.4);
        let mut look = self.look(p, out);
        // Its whole hand over what stands tall, however it is turned.
        for _ in 0..2 {
            let mut lift = 0.0f32;
            for back in [-0.5f32, 0.4, 1.3, self.arm.d] {
                let s = p - look * back;
                let tall = self.things.iter().map(|t| v3(t.rest.p.x, t.top, t.rest.p.z)).chain(self.posts.iter().copied());
                for t in tall {
                    let q = t - s;
                    // Its fingers reach out to the sides, so well before it is over it.
                    let near = 1.0 - smooth(((q.x * q.x + q.z * q.z).sqrt() - 1.75) / 1.7);
                    lift = lift.max((t.y + 2.05 + self.up) * near - s.y);
                }
                // The folder, tipped up on the laptop, is the highest that lies about.
                lift = lift.max(1.62 - s.y);
            }
            p.y += lift;
            look = self.look(p, out);
        }
        // As far as it can stretch and still bend its wrist.
        let s = base + v3(0.0, self.arm.h, 0.0);
        let far = p - s;
        let most = self.arm.a + (self.arm.l1 + self.arm.l2) * 0.97 + self.arm.d * 0.5;
        if far.len() > most {
            // Drawn in level where it can be, so it does not come down on what it was held over.
            let flat = (most * most - far.y * far.y).max(0.0).sqrt() / (far.x * far.x + far.z * far.z).sqrt().max(0.01);
            p = if flat > 0.5 { s + v3(far.x * flat, far.y, far.z * flat) } else { s + far * (most / far.len()) };
        }
        let side = v3(-out.z, 0.0, out.x);
        let roll = clamp(by.dot(side) * 0.1, -0.55, 0.55);
        (Pose { p, q: (facing(look) * Q::about(X, roll)).unit() }, 0.52 + 0.1 * clamp(by.len() / 5.0, 0.0, 1.0))
    }

    // ---- Time.
    pub fn step(&mut self, dt: f32) {
        let was = (self.q, self.jaw, self.sag);
        let mut moved = false;
        let n = (clamp(dt, 0.0, 0.1) * 240.0).ceil().max(1.0);
        let h = clamp(dt, 0.0, 0.1) / n;
        for _ in 0..n as u32 {
            self.tick(h);
            self.carry();
        }
        for k in 0..6 {
            moved |= (self.q[k] - was.0[k]).abs() > 2e-5;
        }
        self.moved = moved || (self.jaw - was.1).abs() > 1e-4 || (self.sag - was.2).abs() > 2e-5;
    }
    fn tick(&mut self, h: f32) {
        if self.phase != Phase::Free && self.phase != Phase::Hold {
            self.clock += h;
        }
        self.sagging += (-256.0 * self.sag - 12.0 * self.sagging) * h;
        self.sag += self.sagging * h;
        let by = self.jaw_wish() - self.jaw;
        let most = 1.7 * h;
        self.jaw += clamp(by, -most, most);

        if self.phase == Phase::Free {
            let by = self.pointer - self.after;
            self.after = self.after + by * ((1.0 - (-7.0 * h).exp()).min(9.0 * h / by.len().max(1e-4)));
            let to = self.arm.reach(self.wish().0, &self.q, true, true);
            let to = self.arm.calm(&to, &self.q, f32::MAX);
            let turning = (3..6).fold(0.0, |m, k| m + (to[k] - self.q[k]).abs());
            self.up += (clamp((turning - 0.5) * 0.9, 0.0, 1.6) - self.up) * (1.0 - (-9.0 * h).exp());
            return self.servo(&to, h, 1.0);
        }
        if self.phase == Phase::Hold {
            let k = 1.0 - (-7.0 * h).exp();
            self.lean.0 += (self.tilt.0 - self.lean.0) * k;
            self.lean.1 += (self.tilt.1 - self.lean.1) * k;
            let to = self.reach(self.shown(self.about.unwrap_or(0)), &self.q);
            return self.servo(&to, h, 1.6);
        }
        self.t += h;
        let u = clamp(self.t / self.len, 0.0, 1.0);
        let q = match self.go {
            Move::Joints { a, va, b, vb, late } => {
                let mut q = a;
                for k in 0..6 {
                    let d = if late { [0.0, 0.04, 0.07, 0.12, 0.14, 0.18][k] } else { 0.0 };
                    let len = self.len * (1.0 - d);
                    q[k] = hermite(a[k], va[k] * len, b[k], vb[k] * len, clamp((u - d) / (1.0 - d), 0.0, 1.0));
                }
                q
            }
            Move::Line { a, b, s0, s1 } => {
                let q = self.reach(a.mix(b, hermite(0.0, s0, 1.0, s1, u)), &self.q);
                // On its way off or up, with nothing to meet, a hair to the side does not matter.
                if matches!(self.phase, Phase::Away | Phase::Lift | Phase::Rise) { self.arm.calm(&q, &self.q, 3.4 * h) } else { q }
            }
            Move::Wait => self.q,
        };
        for k in 0..6 {
            self.v[k] = (q[k] - self.q[k]) / h;
        }
        self.q = q;
        if u >= 1.0 {
            self.on();
        }
    }
    fn jaw_wish(&self) -> f32 {
        let i = self.about.unwrap_or(0);
        match self.phase {
            Phase::Free => {
                // Still about a thing it has let go of, it stays as wide as that needs.
                let p = self.arm.tool(&self.joints()).p;
                let wide = (0..self.things.len()).map(|i| (self.things[i].half + ROOM) * (1.0 - smooth(((p - self.before(i, 0.0).p).len() - 1.5) / 0.9)));
                wide.fold(self.wish().1, f32::max)
            }
            Phase::Go | Phase::In | Phase::Let | Phase::Away => self.things[i].half + ROOM,
            _ => self.things[i].half,
        }
    }
    /// Every joint on its own spring, no faster than it can go.
    fn servo(&mut self, to: &J, h: f32, k: f32) {
        for i in 0..6 {
            let w = SPRING[i] * k;
            // Past this the claw would fold back into its own forearm.
            let to = if i == 4 { clamp(to[i], -FOLD, FOLD) } else { to[i] };
            let a = w * w * (to - self.q[i]) - 2.0 * w * self.v[i];
            self.v[i] = clamp(self.v[i] + a * h, -TOP[i], TOP[i]);
            self.q[i] += self.v[i] * h;
        }
    }
    /// What the claw holds goes with it.
    fn carry(&mut self) {
        if let (Some(g), Some(i)) = (self.held, self.about) {
            self.things[i].at = self.arm.tool(&self.joints()) * g;
        }
    }
}

/// How far the wrist may bend.
const FOLD: f32 = 2.15;
/// Where its hand waits: before it, at the height of a chest.
fn ready(arm: &Arm, room: &Room) -> V3 {
    let a = (room.from + room.to) * 0.5;
    arm.base + v3(a.cos() * 6.2, 4.3, -a.sin() * 6.2)
}
/// From one place to another, with a speed at each end.
fn hermite(a: f32, va: f32, b: f32, vb: f32, t: f32) -> f32 {
    let (t3, t4, t5) = (t * t * t, t * t * t * t, t * t * t * t * t);
    a + va * (t - 6.0 * t3 + 8.0 * t4 - 3.0 * t5) + (b - a) * (10.0 * t3 - 15.0 * t4 + 6.0 * t5) + vb * (-4.0 * t3 + 7.0 * t4 - 3.0 * t5)
}
/// The claw pointing this way, its jaws opening level.
fn facing(dir: V3) -> Q {
    let x = dir.unit();
    let y = UP.cross(x).unit();
    Q::axes(x, y, x.cross(y))
}
