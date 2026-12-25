//! Vectors, turns and poses. A pose is where a thing is and how it is turned.
use core::ops::{Add, Mul, Neg, Sub};

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct V3 {
    pub x: f32,
    pub y: f32,
    pub z: f32,
}
pub const fn v3(x: f32, y: f32, z: f32) -> V3 {
    V3 { x, y, z }
}
impl Add for V3 {
    type Output = V3;
    fn add(self, b: V3) -> V3 {
        v3(self.x + b.x, self.y + b.y, self.z + b.z)
    }
}
impl Sub for V3 {
    type Output = V3;
    fn sub(self, b: V3) -> V3 {
        v3(self.x - b.x, self.y - b.y, self.z - b.z)
    }
}
impl Mul<f32> for V3 {
    type Output = V3;
    fn mul(self, k: f32) -> V3 {
        v3(self.x * k, self.y * k, self.z * k)
    }
}
impl Neg for V3 {
    type Output = V3;
    fn neg(self) -> V3 {
        self * -1.0
    }
}
impl V3 {
    pub fn dot(self, b: V3) -> f32 {
        self.x * b.x + self.y * b.y + self.z * b.z
    }
    pub fn cross(self, b: V3) -> V3 {
        v3(self.y * b.z - self.z * b.y, self.z * b.x - self.x * b.z, self.x * b.y - self.y * b.x)
    }
    pub fn len(self) -> f32 {
        self.dot(self).sqrt()
    }
    pub fn unit(self) -> V3 {
        let l = self.len();
        if l > 1e-9 {
            self * (1.0 / l)
        } else {
            v3(1.0, 0.0, 0.0)
        }
    }
    pub fn mix(self, b: V3, t: f32) -> V3 {
        self + (b - self) * t
    }
}

/// A turn, as a unit quaternion (x, y, z, w: three.js' order).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Q {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub w: f32,
}
pub const STILL: Q = Q { x: 0.0, y: 0.0, z: 0.0, w: 1.0 };
impl Mul for Q {
    type Output = Q;
    fn mul(self, b: Q) -> Q {
        let a = self;
        Q {
            x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
            y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
            z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
            w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
        }
    }
}
impl Q {
    pub fn about(axis: V3, a: f32) -> Q {
        let (s, c) = (a * 0.5).sin_cos();
        let u = axis.unit();
        Q { x: u.x * s, y: u.y * s, z: u.z * s, w: c }
    }
    pub fn inv(self) -> Q {
        Q { x: -self.x, y: -self.y, z: -self.z, w: self.w }
    }
    pub fn turn(self, v: V3) -> V3 {
        let u = v3(self.x, self.y, self.z);
        let t = u.cross(v) * 2.0;
        v + t * self.w + u.cross(t)
    }
    pub fn unit(self) -> Q {
        let l = (self.x * self.x + self.y * self.y + self.z * self.z + self.w * self.w).sqrt();
        Q { x: self.x / l, y: self.y / l, z: self.z / l, w: self.w / l }
    }
    /// From three axes at right angles (the columns of its matrix).
    pub fn axes(x: V3, y: V3, z: V3) -> Q {
        let tr = x.x + y.y + z.z;
        let q = if tr > 0.0 {
            let s = (tr + 1.0).sqrt() * 2.0;
            Q { w: 0.25 * s, x: (y.z - z.y) / s, y: (z.x - x.z) / s, z: (x.y - y.x) / s }
        } else if x.x > y.y && x.x > z.z {
            let s = (1.0 + x.x - y.y - z.z).sqrt() * 2.0;
            Q { w: (y.z - z.y) / s, x: 0.25 * s, y: (y.x + x.y) / s, z: (z.x + x.z) / s }
        } else if y.y > z.z {
            let s = (1.0 + y.y - x.x - z.z).sqrt() * 2.0;
            Q { w: (z.x - x.z) / s, x: (y.x + x.y) / s, y: 0.25 * s, z: (z.y + y.z) / s }
        } else {
            let s = (1.0 + z.z - x.x - y.y).sqrt() * 2.0;
            Q { w: (x.y - y.x) / s, x: (z.x + x.z) / s, y: (z.y + y.z) / s, z: 0.25 * s }
        };
        q.unit()
    }
    /// Part of the way to another turn, the short way round.
    pub fn mix(self, b: Q, t: f32) -> Q {
        let mut d = self.x * b.x + self.y * b.y + self.z * b.z + self.w * b.w;
        let s = if d < 0.0 { -1.0 } else { 1.0 };
        d *= s;
        let (ka, kb) = if d > 0.9995 {
            (1.0 - t, t)
        } else {
            let a = d.acos();
            (((1.0 - t) * a).sin() / a.sin(), (t * a).sin() / a.sin())
        };
        Q { x: self.x * ka + b.x * kb * s, y: self.y * ka + b.y * kb * s, z: self.z * ka + b.z * kb * s, w: self.w * ka + b.w * kb * s }.unit()
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pose {
    pub p: V3,
    pub q: Q,
}
pub const HOME: Pose = Pose { p: v3(0.0, 0.0, 0.0), q: STILL };
impl Mul for Pose {
    type Output = Pose;
    fn mul(self, b: Pose) -> Pose {
        Pose { p: self.p + self.q.turn(b.p), q: (self.q * b.q).unit() }
    }
}
impl Pose {
    pub fn inv(self) -> Pose {
        let q = self.q.inv();
        Pose { p: q.turn(-self.p), q }
    }
    pub fn mix(self, b: Pose, t: f32) -> Pose {
        Pose { p: self.p.mix(b.p, t), q: self.q.mix(b.q, t) }
    }
    pub fn moved(self, by: V3) -> Pose {
        Pose { p: self.p + by, q: self.q }
    }
}
pub fn clamp(x: f32, a: f32, b: f32) -> f32 {
    x.max(a).min(b)
}
/// From 0 to 1 with no jerk at either end.
pub fn smooth(t: f32) -> f32 {
    let t = clamp(t, 0.0, 1.0);
    t * t * t * (t * (t * 6.0 - 15.0) + 10.0)
}
