//! Every part of the two robots, by number. The script that runs this (scripts/models.mjs) asks how many there are, their
//! names, and for each in turn.
#[path = "../../src/math.rs"]
#[allow(dead_code)]
mod math;
mod arm;
mod cael;
mod mesh;
mod sdf;

use math::*;
use sdf::S;

/// One part: what it is called ("bone surface more"), its solid, what else stands round it for the shade, the box it is
/// in, how small its first cubes are, how far its shade reaches.
pub struct Part {
    pub name: &'static str,
    pub solid: S,
    pub near: Option<S>,
    pub lo: V3,
    pub hi: V3,
    pub fine: f32,
    pub reach: f32,
}
fn parts() -> Vec<Part> {
    let mut all = arm::parts();
    all.extend(cael::parts());
    all
}
static mut OUT: Vec<u8> = vec![];
#[allow(static_mut_refs)]
fn out() -> &'static mut Vec<u8> {
    unsafe { &mut OUT }
}
#[no_mangle]
pub extern "C" fn at() -> *const u8 {
    out().as_ptr()
}
#[no_mangle]
pub extern "C" fn many() -> u32 {
    parts().len() as u32
}
/// Writes a part's name; gives how long it is.
#[no_mangle]
pub extern "C" fn name(i: u32) -> u32 {
    *out() = parts()[i as usize].name.as_bytes().to_vec();
    out().len() as u32
}
/// Makes a part; gives how many bytes it is. rough: 1 as it is meant, more for a quick look.
#[no_mangle]
pub extern "C" fn make(i: u32, rough: f32) -> u32 {
    let p = parts().swap_remove(i as usize);
    let h = p.fine * rough;
    let raw = mesh::mesh(&p.solid, p.lo, p.hi, h);
    // Black parts hide what bright shells show.
    let mut m = if p.name.ends_with("dark") || p.name.ends_with("rubber") {
        mesh::thin(&p.solid, raw, 0.0085, 10.0, 34.0)
    } else if p.name.ends_with("glass") {
        mesh::thin(&p.solid, raw, 0.0016, 1.3, 7.0)
    } else if p.name.ends_with("steel") {
        mesh::thin(&p.solid, raw, 0.0060, 7.0, 27.0)
    } else {
        mesh::thin(&p.solid, raw, 0.0038, 3.6, 15.5)
    };
    let all = match p.near {
        Some(n) => p.solid.clone().or(n),
        None => p.solid.clone(),
    };
    mesh::shade(&all, &mut m, p.reach);
    let m = mesh::order(m);
    out().clear();
    mesh::pack(&m, out());
    out().len() as u32
}
