//! A 3x3 cube and its solver: Kociemba's two phases. First every piece is turned the right way and the four middle edges
//! are brought to the middle; then only half turns of the sides are used. Its tables are worked out here, once, a piece at a
//! time, so the page never stops for them. Faces: U R F D L B; a move is face * 3 + (quarter turns clockwise - 1).

pub type Move = u8;
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Cube {
    cp: [u8; 8],
    co: [u8; 8],
    ep: [u8; 12],
    eo: [u8; 12],
}
pub const SOLVED: Cube = Cube { cp: [0, 1, 2, 3, 4, 5, 6, 7], co: [0; 8], ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0; 12] };
// Corners URF UFL ULB UBR DFR DLF DBL DRB, edges UR UF UL UB DR DF DL DB FR FL BL BR: what comes to each place.
const FACES: [Cube; 6] = [
    Cube { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0; 8], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0; 12] },
    Cube { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0; 12] },
    Cube { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
    Cube { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0; 8], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0; 12] },
    Cube { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0; 12] },
    Cube { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];
impl Cube {
    /// Its forty numbers, to hand it to the solver's own thread.
    pub fn write(&self, o: &mut [f32]) {
        let all = self.cp.iter().chain(&self.co).chain(&self.ep).chain(&self.eo);
        o.iter_mut().zip(all).for_each(|(o, &v)| *o = v as f32);
    }
    pub fn read(o: &[f32]) -> Cube {
        let at = |i: usize, most: u8| (o[i] as u8).min(most);
        Cube { cp: core::array::from_fn(|i| at(i, 7)), co: core::array::from_fn(|i| at(8 + i, 2)), ep: core::array::from_fn(|i| at(16 + i, 11)), eo: core::array::from_fn(|i| at(28 + i, 1)) }
    }
    fn then(&self, b: &Cube) -> Cube {
        let mut c = SOLVED;
        for i in 0..8 {
            c.cp[i] = self.cp[b.cp[i] as usize];
            c.co[i] = (self.co[b.cp[i] as usize] + b.co[i]) % 3;
        }
        for i in 0..12 {
            c.ep[i] = self.ep[b.ep[i] as usize];
            c.eo[i] = (self.eo[b.ep[i] as usize] + b.eo[i]) % 2;
        }
        c
    }
    pub fn turn(&self, m: Move) -> Cube {
        let mut c = *self;
        for _ in 0..=(m % 3) {
            c = c.then(&FACES[(m / 3) as usize]);
        }
        c
    }

    // ---- Each question about it as one number, and back.
    fn twist(&self) -> usize {
        self.co[..7].iter().fold(0, |s, &o| s * 3 + o as usize)
    }
    fn with_twist(mut n: usize) -> Cube {
        let mut c = SOLVED;
        let mut sum = 0;
        for i in (0..7).rev() {
            c.co[i] = (n % 3) as u8;
            sum += n % 3;
            n /= 3;
        }
        c.co[7] = ((3 - sum % 3) % 3) as u8;
        c
    }
    fn flip(&self) -> usize {
        self.eo[..11].iter().fold(0, |s, &o| s * 2 + o as usize)
    }
    fn with_flip(mut n: usize) -> Cube {
        let mut c = SOLVED;
        let mut sum = 0;
        for i in (0..11).rev() {
            c.eo[i] = (n % 2) as u8;
            sum += n % 2;
            n /= 2;
        }
        c.eo[11] = (sum % 2) as u8;
        c
    }
    /// Which four places the middle edges are at.
    fn slice(&self) -> usize {
        let (mut n, mut k) = (0, 0);
        for i in 0..12 {
            if self.ep[i] >= 8 {
                k += 1;
                n += choose(i, k);
            }
        }
        n
    }
    fn with_slice(mut n: usize) -> Cube {
        let mut c = SOLVED;
        let mut k = 4;
        let mut other = 7i32;
        for i in (0..12).rev() {
            if k > 0 && n >= choose(i, k) {
                n -= choose(i, k);
                k -= 1;
                c.ep[i] = 8 + k as u8;
            } else {
                c.ep[i] = other as u8;
                other -= 1;
            }
        }
        c
    }
    fn corners(&self) -> usize {
        rank(&self.cp)
    }
    fn with_corners(n: usize) -> Cube {
        let mut c = SOLVED;
        unrank(n, &mut c.cp, 0);
        c
    }
    fn edges(&self) -> usize {
        rank(&self.ep[..8])
    }
    fn with_edges(n: usize) -> Cube {
        let mut c = SOLVED;
        unrank(n, &mut c.ep[..8], 0);
        c
    }
    fn mids(&self) -> usize {
        rank(&self.ep[8..])
    }
    fn with_mids(n: usize) -> Cube {
        let mut c = SOLVED;
        unrank(n, &mut c.ep[8..], 8);
        c
    }
}
fn choose(n: usize, k: usize) -> usize {
    if k > n {
        return 0;
    }
    (0..k).fold(1, |r, i| r * (n - i) / (i + 1))
}
fn rank(p: &[u8]) -> usize {
    let n = p.len();
    (0..n).fold(0, |s, i| s * (n - i) + p[i + 1..].iter().filter(|&&x| x < p[i]).count())
}
fn unrank(mut n: usize, p: &mut [u8], from: u8) {
    let len = p.len();
    let mut d = vec![0; len];
    for i in (0..len).rev() {
        d[i] = n % (len - i);
        n /= len - i;
    }
    let mut left: Vec<u8> = (0..len as u8).map(|i| i + from).collect();
    for i in 0..len {
        p[i] = left.remove(d[i]);
    }
}

/// The moves of the second phase: the top and bottom any way, the sides by halves.
const LATE: [Move; 10] = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16];
const MIDDLE: usize = 494;
/// Looks at this many ways at most once it has one: some 50 ms.
const ENOUGH: u32 = 400_000;

#[derive(Default)]
pub struct Solver {
    twist: Vec<u16>,
    flip: Vec<u16>,
    slice: Vec<u16>,
    corners: Vec<u16>,
    edges: Vec<u16>,
    mids: Vec<u16>,
    by_twist: Vec<i8>,
    by_flip: Vec<i8>,
    by_corners: Vec<i8>,
    by_edges: Vec<i8>,
    done: u32,
}
fn table(n: usize, moves: &[Move], make: impl Fn(usize) -> Cube, read: impl Fn(&Cube) -> usize) -> Vec<u16> {
    let mut t = Vec::with_capacity(n * moves.len());
    for i in 0..n {
        let c = make(i);
        t.extend(moves.iter().map(|&m| read(&c.turn(m)) as u16));
    }
    t
}
/// How many moves at least, for two questions at once.
fn depths(a: &[u16], na: usize, b: &[u16], nb: usize, moves: usize, start: usize) -> Vec<i8> {
    let mut d = vec![-1i8; na * nb];
    d[start] = 0;
    let mut edge = vec![start as u32];
    let mut depth = 0;
    while !edge.is_empty() {
        depth += 1;
        let mut next = vec![];
        for &i in &edge {
            let (x, y) = (i as usize / nb, i as usize % nb);
            for m in 0..moves {
                let j = a[x * moves + m] as usize * nb + b[y * moves + m] as usize;
                if d[j] < 0 {
                    d[j] = depth;
                    next.push(j as u32);
                }
            }
        }
        edge = next;
    }
    d
}
struct Hunt<'a> {
    s: &'a Solver,
    cube: Cube,
    way: Vec<Move>,
    best: Option<Vec<Move>>,
    most: usize,
    /// How much it has looked at, and where it settles for the best it has.
    looks: u32,
}
impl Solver {
    /// One piece of getting ready; true once there is nothing left to do.
    pub fn prepare(&mut self) -> bool {
        const ALL: [Move; 18] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
        match self.done {
            0 => {
                self.twist = table(2187, &ALL, Cube::with_twist, Cube::twist);
                self.flip = table(2048, &ALL, Cube::with_flip, Cube::flip);
                self.slice = table(495, &ALL, Cube::with_slice, Cube::slice);
                self.mids = table(24, &LATE, Cube::with_mids, Cube::mids);
            }
            1 => self.corners = table(40320, &LATE, Cube::with_corners, Cube::corners),
            2 => self.edges = table(40320, &LATE, Cube::with_edges, Cube::edges),
            3 => self.by_twist = depths(&self.slice, 495, &self.twist, 2187, 18, MIDDLE * 2187),
            4 => self.by_flip = depths(&self.slice, 495, &self.flip, 2048, 18, MIDDLE * 2048),
            5 => self.by_corners = depths(&self.mids, 24, &self.corners, 40320, 10, 0),
            6 => self.by_edges = depths(&self.mids, 24, &self.edges, 40320, 10, 0),
            _ => return true,
        }
        self.done += 1;
        self.done > 6
    }
    pub fn solve(&mut self, c: &Cube) -> Vec<Move> {
        while !self.prepare() {}
        if *c == SOLVED {
            return vec![];
        }
        let mut h = Hunt { s: self, cube: *c, way: vec![], best: None, most: 23, looks: 0 };
        for deep in 0..=12 {
            if h.first(c.twist(), c.flip(), c.slice(), deep) {
                break;
            }
        }
        h.best.unwrap_or_default()
    }
}
fn again(way: &[Move], m: Move) -> bool {
    // Never the same face twice, nor two opposite ones in both orders.
    way.last().is_some_and(|&l| l / 3 == m / 3 || (l / 3 > m / 3 && l / 3 % 3 == m / 3 % 3))
}
impl Hunt<'_> {
    /// True to stop: short enough, or looked long enough.
    fn first(&mut self, t: usize, f: usize, s: usize, left: usize) -> bool {
        self.looks += 1;
        if self.looks > ENOUGH && self.best.is_some() {
            return true;
        }
        let at_least = self.s.by_twist[s * 2187 + t].max(self.s.by_flip[s * 2048 + f]) as usize;
        if at_least > left {
            return false;
        }
        if left == 0 {
            return self.turned();
        }
        for m in 0..18u8 {
            if again(&self.way, m) {
                continue;
            }
            self.way.push(m);
            let i = m as usize;
            let stop = self.first(self.s.twist[t * 18 + i] as usize, self.s.flip[f * 18 + i] as usize, self.s.slice[s * 18 + i] as usize, left - 1);
            self.way.pop();
            if stop {
                return true;
            }
        }
        false
    }
    fn turned(&mut self) -> bool {
        let c = self.way.iter().fold(self.cube, |c, &m| c.turn(m));
        let n = self.way.len();
        let (co, e, mi) = (c.corners(), c.edges(), c.mids());
        for deep in 0..=10usize {
            if n + deep >= self.most {
                break;
            }
            if self.second(co, e, mi, deep) {
                self.most = self.best.as_ref().map_or(self.most, Vec::len);
                break;
            }
        }
        (self.best.is_some() && (self.looks > ENOUGH || self.most <= 19)) || self.most <= 1
    }
    fn second(&mut self, c: usize, e: usize, m: usize, left: usize) -> bool {
        self.looks += 1;
        let at_least = self.s.by_corners[m * 40320 + c].max(self.s.by_edges[m * 40320 + e]) as usize;
        if at_least > left {
            return false;
        }
        if left == 0 {
            self.best = Some(self.way.clone());
            return true;
        }
        for (i, &mv) in LATE.iter().enumerate() {
            if again(&self.way, mv) {
                continue;
            }
            self.way.push(mv);
            let found = self.second(self.s.corners[c * 10 + i] as usize, self.s.edges[e * 10 + i] as usize, self.s.mids[m * 10 + i] as usize, left - 1);
            self.way.pop();
            if found {
                return true;
            }
        }
        false
    }
}
