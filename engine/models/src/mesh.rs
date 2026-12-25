//! A solid made into triangles: one point in every small cube its surface goes through, set on the surface or on the edge
//! where two meet; then as many points taken away as can be without the light on it changing; then its shade, from how
//! much of the room each point sees.
use crate::math::*;
use crate::sdf::S;
use std::collections::HashSet;

pub struct Mesh {
    pub p: Vec<V3>,
    pub n: Vec<V3>,
    pub ao: Vec<f32>,
    pub t: Vec<[u32; 3]>,
}
const E: f32 = 0.0022;

fn grad(f: &S, p: V3) -> (f32, V3) {
    // Four samples: a tetrahedron's corners.
    let a = f.d(v3(p.x + E, p.y - E, p.z - E));
    let b = f.d(v3(p.x - E, p.y - E, p.z + E));
    let c = f.d(v3(p.x - E, p.y + E, p.z - E));
    let d = f.d(v3(p.x + E, p.y + E, p.z + E));
    ((a + b + c + d) / 4.0, v3(a - b - c + d, -a - b + c + d, -a + b - c + d).unit())
}

pub fn mesh(f: &S, lo: V3, hi: V3, h: f32) -> Mesh {
    let n = [((hi.x - lo.x) / h).ceil() as usize + 2, ((hi.y - lo.y) / h).ceil() as usize + 2, ((hi.z - lo.z) / h).ceil() as usize + 2];
    // A little off the round numbers, so no flat face lies on the grid itself.
    let o = v3(lo.x - h * 0.537, lo.y - h * 0.523, lo.z - h * 0.511);
    let at = |i: usize, j: usize, k: usize| v3(o.x + i as f32 * h, o.y + j as f32 * h, o.z + k as f32 * h);
    let ix = |i: usize, j: usize, k: usize| (k * (n[1] + 1) + j) * (n[0] + 1) + i;
    let mut val = vec![f32::NAN; (n[0] + 1) * (n[1] + 1) * (n[2] + 1)];
    const B: usize = 6;
    let far = h * B as f32 * 0.5 * 3f32.sqrt() + h;
    let mut cells: Vec<(u32, u32, u32)> = vec![];
    for bk in (0..n[2]).step_by(B) {
        for bj in (0..n[1]).step_by(B) {
            for bi in (0..n[0]).step_by(B) {
                let c = at(bi, bj, bk) + v3(1.0, 1.0, 1.0) * (h * B as f32 * 0.5);
                if f.d(c).abs() > far {
                    continue;
                }
                for k in bk..(bk + B).min(n[2]) {
                    for j in bj..(bj + B).min(n[1]) {
                        for i in bi..(bi + B).min(n[0]) {
                            let mut some = 0;
                            for q in 0..8 {
                                let (a, b, c) = (i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2));
                                let v = &mut val[ix(a, b, c)];
                                if v.is_nan() {
                                    *v = f.d(at(a, b, c));
                                }
                                some += (*v < 0.0) as u32;
                            }
                            if some > 0 && some < 8 {
                                cells.push((i as u32, j as u32, k as u32));
                            }
                        }
                    }
                }
            }
        }
    }
    let mut id = vec![u32::MAX; val.len()];
    let mut m = Mesh { p: vec![], n: vec![], ao: vec![], t: vec![] };
    const EDGES: [(usize, usize); 12] = [(0, 1), (2, 3), (4, 5), (6, 7), (0, 2), (1, 3), (4, 6), (5, 7), (0, 4), (1, 5), (2, 6), (3, 7)];
    for &(i, j, k) in &cells {
        let (i, j, k) = (i as usize, j as usize, k as usize);
        let co = |q: usize| (i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2));
        let mut hits: Vec<(V3, V3)> = vec![];
        for (a, b) in EDGES {
            let ((ai, aj, ak), (bi, bj, bk)) = (co(a), co(b));
            let (mut va, mut vb) = (val[ix(ai, aj, ak)], val[ix(bi, bj, bk)]);
            if (va < 0.0) == (vb < 0.0) {
                continue;
            }
            let (mut pa, mut pb) = (at(ai, aj, ak), at(bi, bj, bk));
            for _ in 0..5 {
                let pm = pa.mix(pb, clamp(va / (va - vb), 0.05, 0.95));
                let vm = f.d(pm);
                if (vm < 0.0) == (va < 0.0) {
                    (pa, va) = (pm, vm)
                } else {
                    (pb, vb) = (pm, vm)
                }
            }
            let p = pa.mix(pb, va / (va - vb));
            hits.push((p, grad(f, p).1));
        }
        let mean = hits.iter().fold(v3(0.0, 0.0, 0.0), |s, h| s + h.0) * (1.0 / hits.len() as f32);
        let mut v = mean;
        for _ in 0..24 {
            let pull = hits.iter().fold(v3(0.0, 0.0, 0.0), |s, (p, n)| s + *n * n.dot(*p - v));
            v = v + pull * (1.0 / hits.len() as f32);
        }
        let c = at(i, j, k) + v3(0.5, 0.5, 0.5) * h;
        let e = h * 0.5;
        v = v3(clamp(v.x, c.x - e, c.x + e), clamp(v.y, c.y - e, c.y + e), clamp(v.z, c.z - e, c.z + e));
        for _ in 0..2 {
            let (d, g) = grad(f, v);
            if d.abs() < h {
                v = v - g * d;
            }
        }
        id[ix(i, j, k)] = m.p.len() as u32;
        m.p.push(v);
        m.n.push(grad(f, v).1);
    }
    for &(i, j, k) in &cells {
        let (i, j, k) = (i as usize, j as usize, k as usize);
        let a = val[ix(i, j, k)] < 0.0;
        for ax in 0..3 {
            let b = val[match ax { 0 => ix(i + 1, j, k), 1 => ix(i, j + 1, k), _ => ix(i, j, k + 1) }] < 0.0;
            if a == b {
                continue;
            }
            let around = match ax {
                0 => [(0, 0, 0), (0, 1, 0), (0, 1, 1), (0, 0, 1)],
                1 => [(0, 0, 0), (0, 0, 1), (1, 0, 1), (1, 0, 0)],
                _ => [(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)],
            };
            if around.iter().any(|&(x, y, z)| x > i || y > j || z > k) {
                continue;
            }
            let q: Vec<u32> = around.iter().map(|&(x, y, z)| id[ix(i - x, j - y, k - z)]).collect();
            if q.contains(&u32::MAX) {
                continue;
            }
            let (q, l) = if a { ([q[0], q[1], q[2], q[3]], 0) } else { ([q[0], q[3], q[2], q[1]], 0) };
            // Split along the way whose ends face more alike.
            let nn = |a: usize, b: usize| m.n[q[a] as usize].dot(m.n[q[b] as usize]);
            if nn(0, 2) >= nn(1, 3) {
                m.t.push([q[l], q[1], q[2]]);
                m.t.push([q[0], q[2], q[3]]);
            } else {
                m.t.push([q[1], q[2], q[3]]);
                m.t.push([q[1], q[3], q[0]]);
            }
        }
    }
    m
}

/// How wrong a triangle is: how far its middle is from the solid, and how far its light would lean. One is the most allowed.
fn wrong(f: &S, p: &[V3; 3], n: &[V3; 3], fine: f32, lean: f32, bend: f32) -> f32 {
    // No edge may turn the light by more than this at one go: it would show as a corner in the outline.
    let turn = n[0].dot(n[1]).min(n[1].dot(n[2])).min(n[2].dot(n[0]));
    let mut w = ((1.0 - turn).max(0.0) / bend).sqrt();
    let mid = |a: usize, b: usize| ((p[a] + p[b]) * 0.5, (n[a] + n[b]).unit());
    for (q, m) in [((p[0] + p[1] + p[2]) * (1.0 / 3.0), (n[0] + n[1] + n[2]).unit()), mid(0, 1), mid(1, 2), mid(2, 0)] {
        let (d, g) = grad(f, q);
        w = w.max(d.abs() / fine).max((1.0 - g.dot(m)).max(0.0).sqrt() / lean);
    }
    w
}
/// Takes points away where the solid stays as it is and so does the light on it. fine: the most it may move; lean: how far
/// the light may be off; bend: how far an edge may turn it, degrees.
pub fn thin(f: &S, m: Mesh, fine: f32, lean: f32, bend: f32) -> Mesh {
    let bend = 1.0 - bend.to_radians().cos();
    let lean = (1.0 - lean.to_radians().cos()).sqrt();
    let Mesh { p, n, mut t, .. } = m;
    let mut on: Vec<Vec<u32>> = vec![vec![]; p.len()];
    for (i, tr) in t.iter().enumerate() {
        for &v in tr {
            on[v as usize].push(i as u32);
        }
    }
    let mut alive = vec![true; t.len()];
    let get = |tr: &[u32; 3]| ([p[tr[0] as usize], p[tr[1] as usize], p[tr[2] as usize]], [n[tr[0] as usize], n[tr[1] as usize], n[tr[2] as usize]]);
    let mut err: Vec<f32> = t.iter().map(|tr| { let (a, b) = get(tr); wrong(f, &a, &b, fine, lean, bend) }).collect();
    let mut order: Vec<u32> = (0..p.len() as u32).collect();
    let mut seed = 77u64;
    for _ in 0..14 {
        for i in (1..order.len()).rev() {
            seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
            order.swap(i, ((seed >> 33) as usize) % (i + 1));
        }
        let mut gone = 0;
        let before = order.len();
        for &v in &order {
            let mine = on[v as usize].clone();
            if mine.is_empty() {
                continue;
            }
            let mut near: Vec<u32> = mine.iter().flat_map(|&k| t[k as usize]).filter(|&u| u != v).collect();
            near.sort_unstable();
            near.dedup();
            if near.len() != mine.len() {
                continue;
            }
            // The likeliest first: faces the same way, and near.
            near.sort_by(|&a, &b| {
                let k = |u: u32| (1.0 - n[v as usize].dot(n[u as usize])) * 40.0 + (p[v as usize] - p[u as usize]).len();
                k(a).total_cmp(&k(b))
            });
            let mut best: Option<(u32, f32, Vec<(u32, [u32; 3], f32)>)> = None;
            for &u in near.iter().take(4) {
                let shared = {
                    let a: HashSet<u32> = on[u as usize].iter().flat_map(|&k| t[k as usize]).collect();
                    near.iter().filter(|&&w| w != u && a.contains(&w)).count()
                };
                if shared != 2 {
                    continue;
                }
                let mut new = vec![];
                let mut worst = 0.0f32;
                let mut ok = true;
                for &k in &mine {
                    let tr = t[k as usize];
                    if tr.contains(&u) {
                        continue;
                    }
                    let nt = tr.map(|w| if w == v { u } else { w });
                    let (a, b) = get(&nt);
                    let c = (a[1] - a[0]).cross(a[2] - a[0]);
                    let area = c.len();
                    let long = (a[0] - a[1]).len().max((a[1] - a[2]).len()).max((a[2] - a[0]).len());
                    let face = c * (1.0 / area.max(1e-12));
                    let (oa, _) = get(&tr);
                    let oc = (oa[1] - oa[0]).cross(oa[2] - oa[0]).unit();
                    if area < long * long * 0.006 || long > 1.6 || face.dot(oc) < 0.35 || b.iter().any(|q| q.dot(face) < 0.25) {
                        ok = false;
                        break;
                    }
                    let e = wrong(f, &a, &b, fine, lean, bend);
                    // Where two faces meet it is past the most already: no worse than a little more than it was.
                    if e > 1.0 && e > (err[k as usize] * 1.3).min(err[k as usize].max(2.6)) {
                        ok = false;
                        break;
                    }
                    worst = worst.max(e);
                    new.push((k, nt, e));
                }
                if ok && best.as_ref().map_or(true, |b| worst < b.1) {
                    best = Some((u, worst, new));
                }
                if best.is_some() {
                    break;
                }
            }
            let Some((u, _, new)) = best else { continue };
            for &k in &mine {
                if t[k as usize].contains(&u) {
                    alive[k as usize] = false;
                    for w in t[k as usize] {
                        if w != v {
                            on[w as usize].retain(|&x| x != k);
                        }
                    }
                }
            }
            for (k, nt, e) in new {
                t[k as usize] = nt;
                err[k as usize] = e;
                on[u as usize].push(k);
            }
            on[v as usize].clear();
            gone += 1;
        }
        order.retain(|&v| !on[v as usize].is_empty());
        if gone * 60 < before {
            break;
        }
    }
    let mut to = vec![u32::MAX; p.len()];
    let mut out = Mesh { p: vec![], n: vec![], ao: vec![], t: vec![] };
    for (i, tr) in t.iter().enumerate() {
        if !alive[i] {
            continue;
        }
        out.t.push(tr.map(|v| {
            let v = v as usize;
            if to[v] == u32::MAX {
                to[v] = out.p.len() as u32;
                out.p.push(p[v]);
                out.n.push(n[v]);
            }
            to[v]
        }));
    }
    out
}

/// How much of the room each point sees past the solid and what stands round it.
pub fn shade(f: &S, m: &mut Mesh, reach: f32) {
    m.ao = m
        .p
        .iter()
        .zip(&m.n)
        .map(|(&p, &n)| {
            let a = if n.x.abs() < 0.8 { v3(1.0, 0.0, 0.0) } else { v3(0.0, 1.0, 0.0) };
            let u = n.cross(a).unit();
            let w = n.cross(u);
            let (mut shut, mut all) = (0.0, 0.0);
            for i in 0..13 {
                let (dir, lift) = if i == 0 {
                    (n, 1.0)
                } else {
                    let (a, up) = (i as f32 * 2.399963, if i % 2 == 0 { 0.8f32 } else { 0.42 });
                    let s = (1.0 - up * up).sqrt();
                    (n * up + u * (a.cos() * s) + w * (a.sin() * s), up)
                };
                // The nearest thing on the way, as a share of how far the way is there.
                let mut open = 1.0f32;
                for k in [0.05, 0.1, 0.2, 0.4, 0.8f32] {
                    let k = k * reach;
                    let d = f.d(p + n * 0.012 + dir * k).max(0.0);
                    open = open.min(clamp(d / (k * (0.35 + 0.4 * lift)) + k / reach * 0.35, 0.0, 1.0));
                }
                shut += (1.0 - open) * lift;
                all += lift;
            }
            clamp(1.0 - shut / all, 0.0, 1.0)
        })
        .collect();
}

/// Packed: how many points and triangles, the box, then places (16 bits of it), ways it faces, shade, and the triangles by
/// how far back each corner's point was first used.
pub fn pack(m: &Mesh, out: &mut Vec<u8>) {
    let (mut lo, mut hi) = (v3(1e9, 1e9, 1e9), v3(-1e9, -1e9, -1e9));
    for p in &m.p {
        lo = v3(lo.x.min(p.x), lo.y.min(p.y), lo.z.min(p.z));
        hi = v3(hi.x.max(p.x), hi.y.max(p.y), hi.z.max(p.z));
    }
    let k = (hi.x - lo.x).max(hi.y - lo.y).max(hi.z - lo.z) / 16383.0;
    out.extend((m.p.len() as u32).to_le_bytes());
    out.extend((m.t.len() as u32).to_le_bytes());
    for v in [lo.x, lo.y, lo.z, k] {
        out.extend(v.to_le_bytes());
    }
    // One kind of number after another, each from the last: it packs far smaller so.
    let zig = |v: i32| ((v << 1) ^ (v >> 31)) as u32;
    let put = |out: &mut Vec<u8>, mut v: u32| {
        while v > 127 {
            out.push((v & 127) as u8 | 128);
            v >>= 7;
        }
        out.push(v as u8);
    };
    let oct = |n: V3| {
        let s = n.x.abs() + n.y.abs() + n.z.abs();
        let (mut x, mut y) = (n.x / s, n.y / s);
        if n.z < 0.0 {
            (x, y) = ((1.0 - y.abs()) * if x >= 0.0 { 1.0 } else { -1.0 }, (1.0 - x.abs()) * if y >= 0.0 { 1.0 } else { -1.0 });
        }
        [(x * 511.0).round() as i32, (y * 511.0).round() as i32]
    };
    let cols: [Box<dyn Fn(usize) -> i32>; 6] = [
        Box::new(|i| ((m.p[i].x - lo.x) / k).round() as i32),
        Box::new(|i| ((m.p[i].y - lo.y) / k).round() as i32),
        Box::new(|i| ((m.p[i].z - lo.z) / k).round() as i32),
        Box::new(|i| oct(m.n[i])[0]),
        Box::new(|i| oct(m.n[i])[1]),
        Box::new(|i| (m.ao[i] * 63.0).round() as i32),
    ];
    for c in &cols {
        let mut last = 0;
        for i in 0..m.p.len() {
            let v = c(i);
            put(out, zig(v - last));
            last = v;
        }
    }
    let mut top = 0i32;
    for tr in &m.t {
        for &v in tr {
            put(out, (top - v as i32) as u32);
            if v as i32 == top {
                top += 1;
            }
        }
    }
}
/// Its triangles in an order where each is next to the last, and its points in the order they are first used.
pub fn order(m: Mesh) -> Mesh {
    let mut on: Vec<Vec<u32>> = vec![vec![]; m.p.len()];
    for (i, t) in m.t.iter().enumerate() {
        for &v in t {
            on[v as usize].push(i as u32);
        }
    }
    let mut done = vec![false; m.t.len()];
    let mut to = vec![u32::MAX; m.p.len()];
    let mut out = Mesh { p: vec![], n: vec![], ao: vec![], t: vec![] };
    for start in 0..m.t.len() {
        let mut next = std::collections::VecDeque::from([start as u32]);
        while let Some(i) = next.pop_front() {
            if std::mem::replace(&mut done[i as usize], true) {
                continue;
            }
            let t = m.t[i as usize];
            out.t.push(t.map(|v| {
                let v = v as usize;
                if to[v] == u32::MAX {
                    to[v] = out.p.len() as u32;
                    out.p.push(m.p[v]);
                    out.n.push(m.n[v]);
                    out.ao.push(m.ao[v]);
                }
                to[v]
            }));
            for v in t {
                next.extend(on[v as usize].iter().filter(|&&k| !done[k as usize]));
            }
        }
    }
    out
}
