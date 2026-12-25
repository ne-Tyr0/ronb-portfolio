//! Cael, in its own place: y up from the bench, z to its front, x to its left. It looks at what it is told to; its left
//! hand holds the cube from below, its right hand turns it. Any side is brought to the top first: the left hand rolls the
//! cube, the right takes it from the side, lifts it, tips it over and sets it down again, so it is always held.
use crate::cube::{Cube, Move, Solver, SOLVED};
use crate::math::*;
use std::collections::VecDeque;

const X: V3 = v3(1.0, 0.0, 0.0);
const Y: V3 = v3(0.0, 1.0, 0.0);
const Z: V3 = v3(0.0, 0.0, 1.0);
const CHEST: V3 = v3(0.0, 2.4, 0.0);
const SHOULDER: V3 = v3(1.72, 1.46, 0.0);
const HEAD: V3 = v3(0.0, 2.26, 0.02);
const UPPER: f32 = 1.95;
const FORE: f32 = 1.9;
/// From the wrist to the middle of a cube against the palm, and how much further off the hand travels.
const HOLD: f32 = 1.33;
const OFF: f32 = 0.42;
/// The same for its right hand: by the fingertips, on one layer, its palm clear of the left hand's fingers.
const GRIP: f32 = 1.5;
/// Far enough off that hand and cube can both turn as they like: past the cube's corners.
const AWAY: f32 = 0.62;
const HALF: f32 = 0.57;
const WIDE: f32 = 0.64;
/// The hand flat, the cube lying on its palm: every layer can be turned.
const FLAT: f32 = 1.0;
/// Where it works on the cube, where it holds it when it has nothing to do, and where it offers it.
const WORK: V3 = v3(0.3, 2.95, 1.9);
const REST: V3 = v3(0.62, 2.5, 1.75);
const OFFER: V3 = v3(0.1, 3.05, 2.35);
/// Where it holds a puzzle up.
const SHOW: V3 = v3(-0.95, 3.3, 2.45);
const NOTES: V3 = v3(-1.0, 3.45, 2.35);

/// A hand, by what it is at: the middle of the thing, the way round it comes from (0 above, a half turn below), how far the
/// wrist is from it, its own roll, the way the thing is turned, and half its opening.
#[derive(Clone, Copy, Debug)]
struct Hand {
    c: V3,
    th: f32,
    d: f32,
    roll: f32,
    yaw: f32,
    open: f32,
}
impl Hand {
    fn mix(self, b: Hand, t: f32) -> Hand {
        let m = |x: f32, y: f32| x + (y - x) * t;
        Hand { c: self.c.mix(b.c, t), th: m(self.th, b.th), d: m(self.d, b.d), roll: m(self.roll, b.roll), yaw: m(self.yaw, b.yaw), open: m(self.open, b.open) }
    }
    fn pose(&self) -> Pose {
        let q = Q::about(Y, self.yaw) * Q::about(Z, self.th);
        let base = Q::axes(-Y, Z, -X);
        Pose { p: self.c + q.turn(Y) * self.d, q: (q * base * Q::about(X, self.roll)).unit() }
    }
}
const PI: f32 = core::f32::consts::PI;
const QUARTER: f32 = PI / 2.0;
const fn below(c: V3, open: f32) -> Hand {
    Hand { c, th: PI, d: HOLD, roll: PI, yaw: 0.0, open }
}
const EASY: Hand = Hand { c: v3(-1.25, 1.75, 1.75), th: 0.5, d: 1.3, roll: 0.25, yaw: 0.25, open: 0.3 };

#[derive(Clone, Copy)]
struct Act {
    len: f32,
    to: [Option<Hand>; 2],
    /// How far the right hand's thing is lifted on the way.
    lift: f32,
    /// Only in the middle of it does the right hand turn: before and after, it lifts and sets down.
    late: bool,
    /// Who holds the cube from the start of this: 0 the left, 1 the right.
    cube: Option<usize>,
    /// A face turned, by so many quarters clockwise.
    turn: Option<(u8, u8)>,
    /// The right hand takes this puzzle, or (-1) lets go of the one it has.
    take: Option<i32>,
    /// One of the moves asked for ends here.
    counts: bool,
}
const WAIT: Act = Act { len: 0.1, to: [None, None], lift: 0.0, late: false, cube: None, turn: None, take: None, counts: false };

#[derive(Clone, Copy)]
pub struct Puzzle {
    pub rest: Pose,
    /// Its middle and the wrist's way from there, how wide it is where it is held.
    pub mid: f32,
    pub d: f32,
    pub half: f32,
    pub at: Pose,
}
#[derive(Clone, Copy, PartialEq)]
enum Mode {
    Idle = 0,
    Offer = 1,
    Work = 2,
    Show = 3,
}

pub struct Cael {
    hands: [Hand; 2],
    from: [Hand; 2],
    acts: VecDeque<Act>,
    t: f32,
    on: bool,
    mode: Mode,
    /// What it goes back to when the work is done.
    after: Mode,
    moves: VecDeque<Move>,
    step: u32,
    total: u32,
    pace: f32,
    /// The right hand has the top layer.
    top: bool,
    pub cube: Cube,
    /// Which way up the cube is, apart from the hand that has it.
    holder: usize,
    grip: Pose,
    pose: Pose,
    turns: u32,
    last: (u8, u8),
    angle: f32,
    pub puzzles: Vec<Puzzle>,
    held: Option<usize>,
    held_by: Pose,
    want: Option<usize>,
    solver: Solver,
    look: V3,
    head: [f32; 4],
    chest: [f32; 4],
    blink: f32,
    pub moved: bool,
}
impl Default for Cael {
    fn default() -> Self {
        Cael::new(vec![])
    }
}

impl Cael {
    pub fn new(puzzles: Vec<Puzzle>) -> Cael {
        let left = below(REST, HALF);
        // The cube is turned a little to its front.
        let pose = Pose { p: REST, q: STILL };
        Cael {
            hands: [left, EASY],
            from: [left, EASY],
            acts: VecDeque::new(),
            t: 0.0,
            on: false,
            mode: Mode::Idle,
            after: Mode::Idle,
            moves: VecDeque::new(),
            step: 0,
            total: 0,
            pace: 1.0,
            top: false,
            cube: SOLVED,
            holder: 0,
            grip: left.pose().inv() * pose,
            pose,
            turns: 0,
            last: (0, 0),
            angle: 0.0,
            puzzles,
            held: None,
            held_by: HOME,
            want: None,
            solver: Solver::default(),
            look: v3(0.0, 2.5, 6.0),
            head: [0.0; 4],
            chest: [0.0; 4],
            blink: 0.0,
            moved: true,
        }
    }
    pub fn prepare(&mut self) -> bool {
        self.solver.prepare()
    }
    pub fn think(&mut self, c: &Cube) -> Vec<Move> {
        self.solver.solve(c)
    }
    pub fn look(&mut self, at: V3) {
        // It blinks as it looks somewhere else, as eyes do.
        if (at - self.look).len() > 2.2 && self.blink <= 0.0 {
            self.blink = 1.0;
        }
        self.look = at;
    }

    // ---- What it is asked.
    fn free(&self) -> bool {
        self.acts.is_empty() && self.moves.is_empty()
    }
    /// Offers the cube to the visitor, to turn themselves; or takes it back.
    pub fn play(&mut self, on: bool) {
        self.want = None;
        self.put();
        self.after = if on { Mode::Offer } else { Mode::Idle };
        self.moves.clear();
        (self.step, self.total) = (0, 0);
        if self.acts.is_empty() {
            self.settle();
        }
    }
    /// The visitor turned a layer: the axis (x y z), which side of it (-1 0 1), quarter turns about it.
    pub fn twist(&mut self, axis: usize, side: i32, by: i32) {
        let n = by.rem_euclid(4) as u8;
        if n == 0 || !self.free() {
            return;
        }
        // Outward faces along each axis: R L, U D, F B. A turn about +axis is anticlockwise there.
        let (plus, minus) = [(1u8, 4u8), (0, 3), (2, 5)][axis];
        let turn = |c: &Cube, f: u8, n: u8| if n % 4 == 0 { *c } else { c.turn(f * 3 + n % 4 - 1) };
        match side {
            1 => self.cube = turn(&self.cube, plus, 4 - n),
            -1 => self.cube = turn(&self.cube, minus, n),
            _ => {
                // The middle turned is both sides turned back, and the whole cube turned.
                self.cube = turn(&turn(&self.cube, plus, n), minus, 4 - n);
                let a = [X, Y, Z][axis];
                self.grip.q = square((self.hands[self.holder].pose().q * self.grip.q * Q::about(a, n as f32 * QUARTER)).unit(), self.hands[self.holder].pose().q);
            }
        }
        self.pose = self.hands[self.holder].pose() * self.grip;
    }
    pub fn scramble(&mut self, seed: u32, n: u32) -> u32 {
        let mut s = seed as u64 * 2654435761 + 1;
        let mut out: Vec<Move> = vec![];
        while out.len() < n as usize {
            s = s.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
            let m = ((s >> 40) % 18) as Move;
            let near = |k: usize| out.len().checked_sub(k).map(|i| out[i] / 3);
            if near(1) == Some(m / 3) || (near(2) == Some(m / 3) && near(1).is_some_and(|f| f % 3 == m / 3 % 3)) {
                continue;
            }
            out.push(m);
        }
        self.work(out, 1.25)
    }
    pub fn solve(&mut self) -> u32 {
        let end = self.moves.iter().fold(self.cube, |c, &m| c.turn(m));
        if !self.moves.is_empty() || end == SOLVED {
            return 0;
        }
        let way = self.solver.solve(&self.cube);
        self.work(way, 1.15)
    }
    /// The way back, worked out elsewhere.
    pub fn run(&mut self, way: Vec<Move>) -> u32 {
        self.work(way, 1.15)
    }
    fn work(&mut self, way: Vec<Move>, pace: f32) -> u32 {
        if !self.free() || way.is_empty() {
            return 0;
        }
        self.put();
        self.after = if self.mode == Mode::Offer { Mode::Offer } else { Mode::Idle };
        self.mode = Mode::Work;
        self.pace = pace;
        (self.step, self.total) = (0, way.len() as u32);
        self.moves = way.into();
        self.total
    }
    /// Something to do with its hands: the top, there and back.
    pub fn fiddle(&mut self, seed: u32) {
        if self.mode != Mode::Idle || !self.free() || self.held.is_some() {
            return;
        }
        let a = (seed % 3) as u8;
        let way: Vec<Move> = match a {
            0 => vec![0, 2],
            1 => vec![0, 0, 1],
            _ => vec![2, 2, 1],
        };
        self.after = Mode::Idle;
        self.mode = Mode::Work;
        self.pace = 0.72;
        (self.step, self.total) = (0, 0);
        self.moves = way.into();
    }
    pub fn stop(&mut self) {
        self.moves.clear();
    }
    /// Picks a puzzle up and shows it.
    pub fn take(&mut self, i: usize) {
        if i >= self.puzzles.len() || self.held == Some(i) {
            return;
        }
        self.moves.clear();
        self.after = Mode::Show;
        self.want = Some(i);
        self.put();
        if self.acts.is_empty() {
            self.settle();
        }
    }
    /// Lays back what it holds up.
    pub fn put(&mut self) {
        let Some(i) = self.held else { return };
        if self.after == Mode::Show && self.want.is_none() {
            self.after = Mode::Idle;
        }
        if self.mode != Mode::Show {
            return;
        }
        self.mode = Mode::Idle;
        let on = self.over(i, 0.0);
        let up = Hand { c: on.c + Y * 0.9, ..on };
        self.acts.push_back(Act { len: 0.75, to: [None, Some(up)], ..WAIT });
        self.acts.push_back(Act { len: 0.42, to: [None, Some(on)], ..WAIT });
        self.acts.push_back(Act { len: 0.16, to: [None, Some(Hand { open: on.open + 0.1, ..on })], take: Some(-1), ..WAIT });
        self.acts.push_back(Act { len: 0.34, to: [None, Some(Hand { open: on.open + 0.1, ..up })], ..WAIT });
    }
    fn over(&self, i: usize, more: f32) -> Hand {
        let p = &self.puzzles[i];
        let q = p.rest.q;
        Hand { c: p.rest.p + Y * p.mid, th: 0.0, d: p.d, roll: 0.0, yaw: 2.0 * q.y.atan2(q.w), open: p.half + more }
    }

    // ---- One thing after another.
    /// Nothing left to do: on to what it was asked next, or to rest.
    fn settle(&mut self) {
        self.mode = self.after;
        if let (Mode::Show, Some(i)) = (self.mode, self.want.take()) {
            let on = self.over(i, 0.1);
            let up = Hand { c: on.c + Y * 0.75, ..on };
            let shut = self.over(i, 0.0);
            self.top = false;
            let left = Hand { roll: whole(self.hands[0].roll - PI, QUARTER) + PI, ..below(REST, HALF) };
            self.acts.push_back(Act { len: 0.7, to: [Some(left), Some(up)], cube: Some(0), ..WAIT });
            self.acts.push_back(Act { len: 0.36, to: [None, Some(on)], ..WAIT });
            self.acts.push_back(Act { len: 0.18, to: [None, Some(shut)], ..WAIT });
            self.acts.push_back(Act { len: 0.4, to: [None, Some(Hand { c: shut.c + Y * 0.8, ..shut })], take: Some(i as i32), ..WAIT });
            // Its notes hang from the hand, square to whoever reads them, clear of the cube.
            let show = if self.puzzles[i].half < 0.2 { Hand { c: NOTES, yaw: 0.04, ..shut } } else { Hand { c: SHOW, yaw: 0.35, th: -0.12, ..shut } };
            self.acts.push_back(Act { len: 0.85, to: [None, Some(show)], ..WAIT });
            return;
        }
        let c = match self.mode {
            Mode::Offer => OFFER,
            _ => REST,
        };
        let open = if self.mode == Mode::Offer { FLAT } else { HALF };
        let right = self.hands[1];
        let mut start = right;
        if self.top {
            // Off the cube before it goes down.
            start = Hand { d: GRIP + AWAY, open: WIDE, ..right };
            self.acts.push_back(Act { len: 0.3, to: [None, Some(start)], cube: Some(0), ..WAIT });
            // And out to its side, before the cube comes down that way.
            start = Hand { c: start.c + v3(-1.35, 0.1, 0.25), th: start.th * 0.5 + 0.25, ..start };
            self.acts.push_back(Act { len: 0.32, to: [None, Some(start)], ..WAIT });
            self.top = false;
        }
        let roll = whole(self.hands[0].roll - PI, QUARTER) + PI;
        self.acts.push_back(Act { len: 0.75, to: [Some(Hand { roll, ..below(c, open) }), Some(Hand { roll: EASY.roll + whole(start.roll, PI), ..EASY })], cube: Some(0), ..WAIT });
    }
    /// The acts that turn one face, from however the cube lies now.
    fn plan(&mut self, m: Move) {
        let (face, n) = (m / 3, m % 3 + 1);
        let out = [Y, X, Z, -Y, -X, -Z][face as usize];
        let d = self.pose.q.turn(out);
        let k = 1.0 / self.pace;
        let quarters = |n: u8| if n == 3 { -QUARTER } else { n as f32 * QUARTER };
        let long = if n == 2 { 0.4 } else { 0.27 };
        let left = Hand { c: WORK, ..self.hands[0] };
        let up = Hand { c: WORK, th: 0.0, d: GRIP, roll: 0.0, yaw: 0.0, open: HALF };
        // The first of them brings both hands up.
        let far = (self.hands[0].c - WORK).len() > 0.05;
        // Not straight in, or the cube would come up into it: beside where they work first.
        if far {
            let beside = Hand { c: WORK + v3(-1.35, 0.1, 0.25), th: 0.3, d: GRIP + AWAY, roll: whole(self.hands[1].roll, PI), yaw: 0.0, open: WIDE };
            self.acts.push_back(Act { len: 0.6, to: [Some(Hand { open: HALF, ..left }), Some(beside)], cube: Some(0), ..WAIT });
        }
        let take = |b: &mut Cael, left: Hand, roll: f32| {
            let on = Hand { roll, ..up };
            let off = Hand { d: GRIP + AWAY, open: WIDE, ..on };
            b.acts.push_back(Act { len: if far { 0.4 } else { 0.3 * k }, to: [Some(Hand { open: HALF, ..left }), Some(off)], cube: Some(0), ..WAIT });
            b.acts.push_back(Act { len: 0.16 * k, to: [None, Some(Hand { open: WIDE, ..on })], ..WAIT });
            b.acts.push_back(Act { len: 0.07 * k, to: [None, Some(on)], ..WAIT });
            b.top = true;
        };
        let now = self.hands[1].roll;
        if d.y.abs() > 0.7 {
            let mut roll = now;
            if !self.top || far {
                roll = 0.0;
                take(self, left, 0.0);
            }
            if d.y > 0.0 {
                self.acts.push_back(Act { len: long * k, to: [None, Some(Hand { roll: roll + quarters(n), ..up })], cube: Some(0), turn: Some((face, n)), counts: true, ..WAIT });
            } else {
                // The bottom: the left hand turns it while the right has the rest, then takes a new hold.
                let turned = Hand { roll: left.roll + quarters(n), open: HALF, ..left };
                let back = Hand { roll: PI + whole(turned.roll - PI, PI), ..turned };
                self.acts.push_back(Act { len: long * k, to: [Some(turned), None], cube: Some(1), turn: Some((face, n)), counts: true, ..WAIT });
                if back.roll != turned.roll {
                    // Down from under it first: its fingers would go through the corners.
                    let down = |h: Hand| Hand { d: HOLD + 0.25, open: WIDE, ..h };
                    self.acts.push_back(Act { len: 0.06 * k, to: [Some(Hand { open: WIDE, ..turned }), None], ..WAIT });
                    self.acts.push_back(Act { len: 0.17 * k, to: [Some(down(turned)), None], ..WAIT });
                    self.acts.push_back(Act { len: 0.2 * k, to: [Some(down(back)), None], ..WAIT });
                    self.acts.push_back(Act { len: 0.17 * k, to: [Some(Hand { open: WIDE, ..back }), None], ..WAIT });
                    self.acts.push_back(Act { len: 0.06 * k, to: [Some(Hand { open: HALF, ..back }), None], ..WAIT });
                }
            }
            return;
        }
        // A side: rolled round to the right hand first.
        let by = if d.x < -0.7 { 0.0 } else if d.x > 0.7 { PI } else { -QUARTER * d.z.signum() };
        let rolled = Hand { roll: left.roll + by, open: HALF, ..left };
        let side = Hand { th: QUARTER, roll: whole(now, PI), ..up };
        let off = |h: Hand| Hand { d: GRIP + AWAY, open: WIDE, ..h };
        if self.top {
            self.acts.push_back(Act { len: 0.18 * k, to: [None, Some(off(Hand { roll: now, ..up }))], cube: Some(0), ..WAIT });
        }
        self.acts.push_back(Act { len: if far { 0.5 } else if by.abs() > 2.0 { 0.4 * k } else { 0.3 * k }, to: [Some(rolled), Some(off(side))], cube: Some(0), ..WAIT });
        self.acts.push_back(Act { len: 0.2 * k, to: [None, Some(Hand { open: WIDE, ..side })], ..WAIT });
        self.acts.push_back(Act { len: 0.07 * k, to: [None, Some(side)], ..WAIT });
        // Lifted, tipped onto its back, and set down with that side up.
        let flat = Hand { roll: PI + whole(rolled.roll - PI, PI), open: WIDE, ..rolled };
        self.acts.push_back(Act { len: 0.07 * k, to: [Some(Hand { open: WIDE, ..rolled }), None], cube: Some(1), ..WAIT });
        let set = Hand { th: 0.0, ..side };
        self.acts.push_back(Act { len: 0.64 * k, to: [Some(flat), Some(set)], lift: 1.0, late: true, ..WAIT });
        self.acts.push_back(Act { len: 0.07 * k, to: [Some(Hand { open: HALF, ..flat }), None], ..WAIT });
        self.acts.push_back(Act { len: long * k, to: [None, Some(Hand { roll: set.roll + quarters(n), ..set })], cube: Some(0), turn: Some((face, n)), counts: true, ..WAIT });
        self.top = true;
    }

    // ---- Time.
    pub fn step(&mut self, dt: f32) {
        let n = (clamp(dt, 0.0, 0.1) * 240.0).ceil().max(1.0);
        let h = clamp(dt, 0.0, 0.1) / n;
        self.moved = false;
        for _ in 0..n as u32 {
            self.tick(h);
        }
    }
    fn tick(&mut self, h: f32) {
        if self.acts.is_empty() && !self.on {
            if let Some(m) = self.moves.pop_front() {
                self.plan(m);
            } else if self.mode == Mode::Work {
                self.settle();
            }
        }
        if let Some(a) = self.acts.front().copied() {
            self.moved = true;
            if !self.on {
                self.on = true;
                self.t = 0.0;
                self.from = self.hands;
                if let Some(w) = a.cube {
                    if w != self.holder {
                        self.holder = w;
                        let hand = self.hands[w].pose();
                        self.grip = hand.inv() * self.pose;
                    }
                }
                match a.take {
                    Some(-1) => {
                        if let Some(i) = self.held.take() {
                            self.puzzles[i].at = self.puzzles[i].rest;
                        }
                    }
                    Some(i) => {
                        self.held = Some(i as usize);
                        self.held_by = self.hands[1].pose().inv() * self.puzzles[i as usize].at;
                    }
                    None => {}
                }
            }
            self.t += h;
            let u = clamp(self.t / a.len, 0.0, 1.0);
            let e = ease(u);
            for k in 0..2 {
                if let Some(to) = a.to[k] {
                    self.hands[k] = self.from[k].mix(to, if a.late { ease((u - 0.2) / 0.6) } else { e });
                }
            }
            if a.lift > 0.0 {
                self.hands[1].c.y += a.lift * ease(u / 0.34) * ease((1.0 - u) / 0.34);
            }
            if let Some((_, n)) = a.turn {
                self.angle = -(if n == 3 { -1.0 } else { n as f32 }) * QUARTER * e;
            }
            self.pose = self.hands[self.holder].pose() * self.grip;
            if let Some(i) = self.held {
                self.puzzles[i].at = self.hands[1].pose() * self.held_by;
            }
            if u >= 1.0 {
                if let Some((f, n)) = a.turn {
                    self.cube = self.cube.turn(f * 3 + n - 1);
                    self.last = (f, n);
                    self.turns += 1;
                    self.angle = 0.0;
                }
                self.step += a.counts as u32;
                self.on = false;
                self.acts.pop_front();
                if self.acts.is_empty() && self.moves.is_empty() && self.mode != Mode::Work && self.want.is_some() {
                    self.settle();
                }
                if self.acts.is_empty() && self.moves.is_empty() && self.mode != self.after && self.mode != Mode::Work {
                    self.settle();
                }
                if self.acts.is_empty() && self.mode == Mode::Idle && self.after == Mode::Idle && (self.hands[1].c - EASY.c).len() > 0.05 && self.moves.is_empty() {
                    self.settle();
                }
            }
        }
        // Its head, then a little of its chest: to the work, to what it holds up, or to what it is told.
        let to = match self.mode {
            Mode::Work => self.pose.p,
            Mode::Show if self.held.is_some() => self.hands[1].c,
            _ => self.look,
        };
        let from = CHEST + HEAD + v3(0.0, 0.7, 0.0);
        let d = to - from;
        let yaw = clamp(d.x.atan2(d.z.max(0.4)), -1.15, 1.15);
        let nod = clamp((-d.y).atan2((d.x * d.x + d.z * d.z).sqrt()), -0.35, 0.62);
        let work = if self.mode == Mode::Work { 0.05 } else { 0.0 };
        let spring = |s: &mut [f32; 4], a: f32, b: f32, w: f32| {
            let mut still = true;
            for (k, to) in [(0, a), (1, b)] {
                s[k + 2] += (w * w * (to - s[k]) - 2.0 * w * s[k + 2]) * h;
                s[k] += s[k + 2] * h;
                still &= (to - s[k]).abs() < 4e-4 && s[k + 2].abs() < 2e-3;
            }
            still
        };
        let a = spring(&mut self.head, yaw * 0.78, nod - 0.04 - work, 7.5);
        let b = spring(&mut self.chest, yaw * 0.22, 0.04 + work, 4.2);
        self.blink = (self.blink - h * 6.0).max(0.0);
        self.moved |= !a || !b || self.blink > 0.0;
    }

    // ---- What the page draws.
    /// From out[0]: moved, mode, move, of how many, turns done, face turning, its angle about its own way out, solved, blink,
    /// how open each hand is, the last face turned and by how much, which puzzle is up; from 16 places: chest, head, each
    /// side's upper arm, forearm and hand, the cube, the puzzles.
    pub fn write(&self, o: &mut [f32]) {
        let face = self.acts.front().and_then(|a| if self.on { a.turn } else { None }).map_or(-1.0, |t| t.0 as f32);
        let up = if self.mode == Mode::Show && self.acts.is_empty() { self.held } else { None };
        let head = [self.moved as u32 as f32, self.mode as u32 as f32, self.step as f32, self.total as f32, self.turns as f32, face, self.angle, (self.cube == SOLVED) as u32 as f32, self.blink, self.hands[0].open, self.hands[1].open, self.last.0 as f32, self.last.1 as f32, up.map_or(-1.0, |i| i as f32), self.acts.is_empty() as u32 as f32, 0.0];
        o[..16].copy_from_slice(&head);
        let chest = Pose { p: CHEST, q: (Q::about(Y, self.chest[0]) * Q::about(X, self.chest[1])).unit() };
        let nod = chest * Pose { p: HEAD, q: (Q::about(Y, self.head[0]) * Q::about(X, self.head[1])).unit() };
        let mut at = 16;
        let mut put = |p: Pose| {
            o[at..at + 7].copy_from_slice(&[p.p.x, p.p.y, p.p.z, p.q.x, p.q.y, p.q.z, p.q.w]);
            at += 7;
        };
        put(chest);
        put(nod);
        for (k, side) in [1.0f32, -1.0].into_iter().enumerate() {
            let s = (chest * Pose { p: v3(SHOULDER.x * side, SHOULDER.y, SHOULDER.z), q: STILL }).p;
            let hand = self.hands[k].pose();
            let (up, fo) = bend(s, hand.p, side, hand.q.turn(X).y);
            put(up);
            put(fo);
            put(hand);
        }
        put(self.pose);
        for p in &self.puzzles {
            put(p.at);
        }
    }
}
/// The two bones from a shoulder to a wrist, the elbow out and down; but not under a hand that points down (dip: its way,
/// up or down), or that would fold onto its own forearm.
fn bend(s: V3, w: V3, side: f32, dip: f32) -> (Pose, Pose) {
    let d = w - s;
    let l = clamp(d.len(), 0.6, (UPPER + FORE) * 0.997);
    let u = d.unit();
    let pole = v3(side * (0.75 - 0.3 * dip.max(0.0)), -1.0 + 1.25 * (-dip).max(0.0), -0.35);
    let pole = (pole - u * pole.dot(u)).unit();
    let a = (UPPER * UPPER + l * l - FORE * FORE) / (2.0 * l);
    let h = (UPPER * UPPER - a * a).max(0.0).sqrt();
    let e = s + u * a + pole * h;
    let x1 = (e - s).unit();
    let x2 = (w - e).unit();
    let z = x1.cross(x2).unit();
    let frame = |p: V3, x: V3| Pose { p, q: Q::axes(x, z.cross(x), z) };
    (frame(s, x1), frame(e, x2))
}
/// The nearest whole number of these.
fn whole(a: f32, of: f32) -> f32 {
    (a / of).round() * of
}
/// A turn made exact again: the nearest of the cube's own ways to lie, seen from outside, given back from the hand.
fn square(q: Q, hand: Q) -> Q {
    let near = |v: V3| {
        let a = [v.x, v.y, v.z];
        let k = (0..3).max_by(|&i, &j| a[i].abs().total_cmp(&a[j].abs())).unwrap_or(0);
        [X, Y, Z][k] * a[k].signum()
    };
    let (x, y) = (near(q.turn(X)), near(q.turn(Y)));
    (hand.inv() * Q::axes(x, y, x.cross(y))).unit()
}
/// Quick off the mark and soft to a stop.
fn ease(t: f32) -> f32 {
    let t = clamp(t, 0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}
