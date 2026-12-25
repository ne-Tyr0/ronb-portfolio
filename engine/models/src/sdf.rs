//! Solids as distances: how far a point is from a shape, less than nothing inside it. Shapes join with a fillet, cut each
//! other with a broken edge, and turn about.
use crate::math::*;
use std::rc::Rc;

type F3 = Rc<dyn Fn(V3) -> f32>;
type F2 = Rc<dyn Fn(f32, f32) -> f32>;
#[derive(Clone)]
pub struct S(pub F3);
#[derive(Clone)]
pub struct P(pub F2);

pub fn s(f: impl Fn(V3) -> f32 + 'static) -> S {
    S(Rc::new(f))
}
pub fn p2(f: impl Fn(f32, f32) -> f32 + 'static) -> P {
    P(Rc::new(f))
}
pub fn rad(d: f32) -> f32 {
    d.to_radians()
}
fn smin(a: f32, b: f32, k: f32) -> f32 {
    if k <= 0.0 {
        return a.min(b);
    }
    // A round fillet of about this radius.
    let h = (k - (a - b).abs()).max(0.0) / k;
    a.min(b) - h * h * h * k / 6.0 * 1.0
}
impl S {
    pub fn d(&self, p: V3) -> f32 {
        (self.0)(p)
    }
    pub fn at(self, x: f32, y: f32, z: f32) -> S {
        let o = v3(x, y, z);
        s(move |p| self.d(p - o))
    }
    pub fn rx(self, a: f32) -> S {
        let (sn, c) = rad(a).sin_cos();
        s(move |p| self.d(v3(p.x, c * p.y + sn * p.z, -sn * p.y + c * p.z)))
    }
    pub fn ry(self, a: f32) -> S {
        let (sn, c) = rad(a).sin_cos();
        s(move |p| self.d(v3(c * p.x - sn * p.z, p.y, sn * p.x + c * p.z)))
    }
    pub fn rz(self, a: f32) -> S {
        let (sn, c) = rad(a).sin_cos();
        s(move |p| self.d(v3(c * p.x + sn * p.y, -sn * p.x + c * p.y, p.z)))
    }
    pub fn or(self, b: S) -> S {
        s(move |p| self.d(p).min(b.d(p)))
    }
    pub fn melt(self, b: S, k: f32) -> S {
        s(move |p| smin(self.d(p), b.d(p), k * 1.6))
    }
    pub fn cut(self, b: S) -> S {
        s(move |p| self.d(p).max(-b.d(p)))
    }
    /// Cut with the edge it leaves rounded.
    pub fn carve(self, b: S, k: f32) -> S {
        s(move |p| -smin(-self.d(p), b.d(p), k * 1.6))
    }
    pub fn and(self, b: S, k: f32) -> S {
        s(move |p| -smin(-self.d(p), -b.d(p), k * 1.6))
    }
    pub fn grow(self, r: f32) -> S {
        s(move |p| self.d(p) - r)
    }
    /// Only a skin this thick, inwards.
    pub fn skin(self, t: f32) -> S {
        s(move |p| {
            let d = self.d(p);
            d.max(-(d + t))
        })
    }
    /// The same on the other side of the plane between.
    pub fn both_x(self) -> S {
        s(move |p| self.d(v3(p.x.abs(), p.y, p.z)))
    }
    pub fn both_y(self) -> S {
        s(move |p| self.d(v3(p.x, p.y.abs(), p.z)))
    }
    pub fn both_z(self) -> S {
        s(move |p| self.d(v3(p.x, p.y, p.z.abs())))
    }
    /// The same n times round the x axis.
    pub fn round_x(self, n: u32) -> S {
        let a = core::f32::consts::TAU / n as f32;
        s(move |p| {
            let t = p.z.atan2(p.y);
            let k = t - (t / a).round() * a;
            let r = (p.y * p.y + p.z * p.z).sqrt();
            self.d(v3(p.x, r * k.cos(), r * k.sin()))
        })
    }
    /// The same round the y axis; the first one stands towards x.
    pub fn round_y(self, n: u32) -> S {
        self.rz(90.0).round_x(n).rz(-90.0)
    }
}

// ---- Round and square things.
pub fn ball(r: f32) -> S {
    s(move |p| p.len() - r)
}
/// Half sizes, and the round of every edge.
pub fn block(x: f32, y: f32, z: f32, r: f32) -> S {
    s(move |p| {
        let q = v3(p.x.abs() - x + r, p.y.abs() - y + r, p.z.abs() - z + r);
        v3(q.x.max(0.0), q.y.max(0.0), q.z.max(0.0)).len() + q.x.max(q.y).max(q.z).min(0.0) - r
    })
}
/// A line with a thickness.
pub fn rod(a: V3, b: V3, r: f32) -> S {
    let ab = b - a;
    let l = ab.dot(ab);
    s(move |p| (p - a - ab * clamp((p - a).dot(ab) / l, 0.0, 1.0)).len() - r)
}
/// A bent line with a thickness, through these.
pub fn bent(pts: &[V3], r: f32) -> S {
    let mut all: Vec<V3> = vec![];
    let n = pts.len();
    for i in 0..n - 1 {
        let (p0, p1, p2, p3) = (pts[i.max(1) - 1], pts[i], pts[i + 1], pts[(i + 2).min(n - 1)]);
        for j in 0..10 {
            let t = j as f32 / 10.0;
            let (t2, t3) = (t * t, t * t * t);
            all.push((p1 * 2.0 + (p2 - p0) * t + (p0 * 2.0 - p1 * 5.0 + p2 * 4.0 - p3) * t2 + (p1 * 3.0 - p0 - p2 * 3.0 + p3) * t3) * 0.5);
        }
    }
    all.push(pts[n - 1]);
    s(move |p| {
        let mut d = f32::MAX;
        for w in all.windows(2) {
            let ab = w[1] - w[0];
            let q = p - w[0] - ab * clamp((p - w[0]).dot(ab) / ab.dot(ab), 0.0, 1.0);
            d = d.min(q.dot(q));
        }
        d.sqrt() - r
    })
}

// ---- Flat outlines, and what is made of them.
pub fn disc(r: f32) -> P {
    p2(move |x, y| (x * x + y * y).sqrt() - r)
}
pub fn rect(x: f32, y: f32, r: f32) -> P {
    p2(move |a, b| {
        let (u, v) = (a.abs() - x + r, b.abs() - y + r);
        (u.max(0.0).powi(2) + v.max(0.0).powi(2)).sqrt() + u.max(v).min(0.0) - r
    })
}
/// The outline round two discs, one at nothing and one at l along x.
pub fn link(l: f32, r1: f32, r2: f32) -> P {
    let b = (r1 - r2) / l;
    let a = (1.0 - b * b).sqrt();
    p2(move |x, y| {
        let y = y.abs();
        let k = -b * y + a * x;
        // Turned so that the line runs along x.
        let k = if a * x - b * y < 0.0 { return (x * x + y * y).sqrt() - r1 } else { k };
        if k > a * l {
            return ((x - l) * (x - l) + y * y).sqrt() - r2;
        }
        x * b + y * a - r1
    })
}
/// A closed outline through these, every corner rounded by r (the outline is drawn r smaller and grown).
pub fn poly(pts: &[(f32, f32)], r: f32) -> P {
    let v = pts.to_vec();
    p2(move |x, y| {
        let n = v.len();
        let mut d = f32::MAX;
        let mut inside = false;
        let mut j = n - 1;
        for i in 0..n {
            let ((ax, ay), (bx, by)) = (v[i], v[j]);
            let (ex, ey, wx, wy) = (bx - ax, by - ay, x - ax, y - ay);
            let t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0.0, 1.0);
            let (qx, qy) = (wx - ex * t, wy - ey * t);
            d = d.min(qx * qx + qy * qy);
            if (ay > y) != (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax {
                inside = !inside;
            }
            j = i;
        }
        (if inside { -d.sqrt() } else { d.sqrt() }) - r
    })
}
impl P {
    pub fn d(&self, x: f32, y: f32) -> f32 {
        (self.0)(x, y)
    }
    pub fn at(self, x: f32, y: f32) -> P {
        p2(move |a, b| self.d(a - x, b - y))
    }
    pub fn turn(self, a: f32) -> P {
        let (sn, c) = rad(a).sin_cos();
        p2(move |x, y| self.d(c * x + sn * y, -sn * x + c * y))
    }
    pub fn melt(self, b: P, k: f32) -> P {
        p2(move |x, y| smin(self.d(x, y), b.d(x, y), k * 1.6))
    }
    pub fn cut(self, b: P, k: f32) -> P {
        p2(move |x, y| -smin(-self.d(x, y), b.d(x, y), k * 1.6))
    }
    pub fn grow(self, r: f32) -> P {
        p2(move |x, y| self.d(x, y) - r)
    }
    pub fn ring(self, t: f32) -> P {
        p2(move |x, y| self.d(x, y).abs() - t)
    }
    /// Given a thickness along z (half of it), its edges rounded.
    pub fn thick(self, h: f32, r: f32) -> S {
        s(move |p| {
            let (u, v) = (self.d(p.x, p.y) + r, p.z.abs() - h + r);
            u.max(v).min(0.0) + (u.max(0.0).powi(2) + v.max(0.0).powi(2)).sqrt() - r
        })
    }
    /// The same with a flat broken edge this wide, itself softened by r.
    pub fn slab(self, h: f32, c: f32, r: f32) -> S {
        s(move |p| {
            let (u, v) = (self.d(p.x, p.y) + r, p.z.abs() - h + r);
            let w = (u + v + c) * core::f32::consts::FRAC_1_SQRT_2;
            let m = u.max(v);
            // Three faces meeting softly.
            -smin(-m, -w, r * 1.6) - r
        })
    }
    /// Turned on a lathe about z: x is how far out, y how far along.
    pub fn lathe(self) -> S {
        s(move |p| self.d((p.x * p.x + p.y * p.y).sqrt(), p.z))
    }
}
/// A drum along z between these, its edges rounded.
pub fn drum(r: f32, a: f32, b: f32, e: f32) -> S {
    disc(r).thick((b - a) / 2.0, e).at(0.0, 0.0, (a + b) / 2.0)
}
/// The same along x and y.
pub fn drum_x(r: f32, a: f32, b: f32, e: f32) -> S {
    drum(r, a, b, e).ry(90.0)
}
pub fn drum_y(r: f32, a: f32, b: f32, e: f32) -> S {
    drum(r, a, b, e).rx(-90.0)
}

/// One place along a hull: where, half its height and depth, its middle, and how round it is (1 a full round, 0 square).
#[derive(Clone, Copy)]
pub struct At {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub cy: f32,
    pub cz: f32,
    pub round: f32,
}
pub fn at(x: f32, y: f32, z: f32, round: f32) -> At {
    At { x, y, z, cy: 0.0, cz: 0.0, round }
}
impl At {
    pub fn mid(self, cy: f32, cz: f32) -> At {
        At { cy, cz, ..self }
    }
}
/// A hull along x: its section goes smoothly from each place to the next, and its ends are rounded by e.
pub fn hull(st: &[At], e: f32) -> S {
    let v = st.to_vec();
    let n = v.len();
    let get = |a: &At| [a.y, a.z, a.cy, a.cz, a.round];
    let k: Vec<[f32; 5]> = v.iter().map(get).collect();
    // The slope at each place: no more than its neighbours give, so it never swells between two.
    let mut m = vec![[0.0f32; 5]; n];
    let mut steep = 0.0f32;
    for c in 0..5 {
        let d: Vec<f32> = (0..n - 1).map(|i| (k[i + 1][c] - k[i][c]) / (v[i + 1].x - v[i].x)).collect();
        for i in 0..n {
            m[i][c] = if i == 0 { d[0] } else if i == n - 1 { d[n - 2] } else if d[i - 1] * d[i] <= 0.0 { 0.0 } else { 2.0 * d[i - 1] * d[i] / (d[i - 1] + d[i]) };
            if c < 2 {
                steep = steep.max(m[i][c].abs());
            }
        }
    }
    let slow = 1.0 / (1.0 + steep * steep).sqrt();
    s(move |p| {
        let x = clamp(p.x, v[0].x, v[n - 1].x);
        let mut i = 0;
        while i < n - 2 && x > v[i + 1].x {
            i += 1;
        }
        let h = v[i + 1].x - v[i].x;
        let t = (x - v[i].x) / h;
        let (t2, t3) = (t * t, t * t * t);
        let mut c = [0.0f32; 5];
        for j in 0..5 {
            c[j] = k[i][j] * (2.0 * t3 - 3.0 * t2 + 1.0) + m[i][j] * h * (t3 - 2.0 * t2 + t) + k[i + 1][j] * (-2.0 * t3 + 3.0 * t2) + m[i + 1][j] * h * (t3 - t2);
        }
        let r = c[0].min(c[1]) * clamp(c[4], 0.02, 1.0);
        let (u, w) = ((p.y - c[2]).abs() - c[0] + r, (p.z - c[3]).abs() - c[1] + r);
        let d = (u.max(0.0).powi(2) + w.max(0.0).powi(2)).sqrt() + u.max(w).min(0.0) - r;
        let end = (v[0].x - p.x).max(p.x - v[n - 1].x);
        let (a, b) = (d * slow + e, end + e);
        a.max(b).min(0.0) + (a.max(0.0).powi(2) + b.max(0.0).powi(2)).sqrt() - e
    })
}
/// Everything on one side of a flat cut: n points away from what stays.
pub fn half(n: V3, d: f32) -> S {
    let n = n.unit();
    s(move |p| p.dot(n) - d)
}
