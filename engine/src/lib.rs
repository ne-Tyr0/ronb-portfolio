//! The bench's machine. The page hands it the bench as it is laid out, the pointer and what was clicked; it gives back the
//! arm's joints and where each thing is. Numbers go through one buffer, so nothing is copied twice or thrown away.
pub mod arm;
pub mod beads;
pub mod cael;
pub mod cube;
pub mod math;
pub mod sling;
pub mod work;

use cael::{Cael, Puzzle};
use math::*;
use sling::Sling;
use work::{Bench, Thing};

const SIZE: usize = 512;
static mut IO: [f32; SIZE] = [0.0; SIZE];
static mut BENCH: Option<Bench> = None;
static mut CAEL: Option<Cael> = None;
/// Where Cael's part of the buffer starts, and the pass'.
const THEIRS: usize = 200;
const PASS: usize = 400;
static mut SLING: Option<Sling> = None;

#[allow(static_mut_refs)]
fn io() -> &'static mut [f32; SIZE] {
    // One thread, one page.
    unsafe { &mut IO }
}
#[allow(static_mut_refs)]
fn bench() -> Option<&'static mut Bench> {
    unsafe { BENCH.as_mut() }
}
#[allow(static_mut_refs)]
fn cael() -> &'static mut Cael {
    unsafe { CAEL.get_or_insert_with(Cael::default) }
}
#[allow(static_mut_refs)]
fn pass() -> Option<&'static mut Sling> {
    unsafe { SLING.as_mut() }
}
fn pose(b: &[f32]) -> Pose {
    Pose { p: v3(b[0], b[1], b[2]), q: Q { x: b[3], y: b[4], z: b[5], w: b[6] }.unit() }
}

#[no_mangle]
pub extern "C" fn buffer() -> *mut f32 {
    io().as_mut_ptr()
}
/// The bench: the arm's foot, its bones (arm.rs), where it may point when free and whom it keeps clear of; how many things;
/// then for each where it lies, where it is gripped (from itself), half its width there, where it is shown, how high it
/// stands, and whether it is pressed down there (the stamp) and not held up. Then how many tall things it only keeps its hand
/// over, and for each where its top is.
#[no_mangle]
pub extern "C" fn setup() {
    let b = io();
    let arm = arm::Arm { base: v3(b[0], b[1], b[2]), h: b[3], a: b[4], l1: b[5], e: b[6], l2: b[7], d: b[8] };
    let room = work::Room { from: b[9], to: b[10], far: b[11], shy: v3(b[12], b[13], b[14]) };
    let n = (b[15] as usize).min(16);
    let things = (0..n)
        .map(|i| {
            let o = &b[16 + i * 24..];
            Thing::new(pose(o), pose(&o[7..]), o[14], pose(&o[15..]), o[22], o[23] > 0.0)
        })
        .collect();
    let o = &b[16 + n * 24..];
    let posts = (0..(o[0] as usize).min(8)).map(|i| v3(o[1 + i * 3], o[2 + i * 3], o[3 + i * 3])).collect();
    unsafe { BENCH = Some(Bench::new(arm, room, things, posts)) }
    write();
}
/// Where the pointer is in the room, and the thing under it (or -1; -2: nowhere, stand aside there).
#[no_mangle]
pub extern "C" fn point(x: f32, y: f32, z: f32, over: i32) {
    if let Some(b) = bench() {
        b.away = over == -2;
        b.point(v3(x, y, z), usize::try_from(over).ok());
    }
}
/// The pointer over what is held, from -1 to 1 each way.
#[no_mangle]
pub extern "C" fn tilt(x: f32, y: f32) {
    if let Some(b) = bench() {
        b.tilt = (clamp(x, -1.0, 1.0), clamp(y, -1.0, 1.0));
    }
}
#[no_mangle]
pub extern "C" fn pick(i: u32) {
    if let Some(b) = bench() {
        b.pick(i as usize);
    }
}
#[no_mangle]
pub extern "C" fn back() {
    if let Some(b) = bench() {
        b.back();
    }
}
/// The show place has moved (the screen has another shape): seven numbers a thing, from the buffer's start.
#[no_mangle]
pub extern "C" fn shows() {
    if let Some(b) = bench() {
        for (i, t) in b.things.iter_mut().enumerate() {
            t.show = pose(&io()[i * 7..]);
        }
    }
}
/// On by this many seconds. Out: six joints, the jaws (half their opening), what is going on, what it is about (or -1), the
/// seconds from the click to it being shown, whether anything moved; then where each thing is.
#[no_mangle]
pub extern "C" fn step(dt: f32) {
    if let Some(b) = bench() {
        b.step(dt);
    }
    write();
    if let Some(s) = pass() {
        s.step(dt);
    }
    write_pass();
}
fn write() {
    let Some(b) = bench() else { return };
    let o = io();
    o[..6].copy_from_slice(&b.joints());
    o[6] = b.jaw;
    o[7] = b.phase as u32 as f32;
    o[8] = b.about.map_or(-1.0, |i| i as f32);
    o[9] = b.took;
    o[10] = f32::from(u8::from(b.moved));
    for (i, t) in b.things.iter().enumerate() {
        let p = t.at;
        o[11 + i * 7..18 + i * 7].copy_from_slice(&[p.p.x, p.p.y, p.p.z, p.q.x, p.q.y, p.q.z, p.q.w]);
    }
}

// ---- Cael. Places are its own: from the middle of its mount, z to its front.
/// The puzzles that lie before it: how many, then for each where it lies (7), its middle's height, the wrist's way from
/// there, half its width where it is held.
#[no_mangle]
pub extern "C" fn cael_setup() {
    let b = io();
    let n = (b[0] as usize).min(8);
    let all = (0..n)
        .map(|i| {
            let o = &b[1 + i * 10..];
            let p = pose(o);
            Puzzle { rest: p, mid: o[7], d: o[8], half: o[9], at: p }
        })
        .collect();
    cael().puzzles = all;
    cael().write(&mut io()[THEIRS..]);
}
/// One piece of getting ready to solve; 1 once it is.
#[no_mangle]
pub extern "C" fn cael_ready() -> u32 {
    cael().prepare() as u32
}
#[no_mangle]
pub extern "C" fn cael_look(x: f32, y: f32, z: f32) {
    cael().look(v3(x, y, z));
}
#[no_mangle]
pub extern "C" fn cael_play(on: u32) {
    cael().play(on > 0);
}
#[no_mangle]
pub extern "C" fn cael_twist(axis: u32, side: i32, by: i32) {
    cael().twist(axis.min(2) as usize, side, by);
}
/// How many moves it will be.
#[no_mangle]
pub extern "C" fn cael_scramble(seed: u32, n: u32) -> u32 {
    cael().scramble(seed, n)
}
#[no_mangle]
pub extern "C" fn cael_solve() -> u32 {
    cael().solve()
}
/// The cube as it is: forty numbers, in Cael's part of the buffer.
#[no_mangle]
pub extern "C" fn cael_cube() {
    cael().cube.write(&mut io()[THEIRS..]);
}
/// Turns it this many moves, from Cael's part of the buffer.
#[no_mangle]
pub extern "C" fn cael_run(n: u32) -> u32 {
    let way = io()[THEIRS..].iter().take((n as usize).min(30)).map(|&m| (m as u8).min(17)).collect();
    cael().run(way)
}
/// The 3x3 with nobody's hands on it: one of its eighteen moves, and whether it is whole again.
#[no_mangle]
pub extern "C" fn cube_turn(m: u32) {
    let c = cael();
    c.cube = c.cube.turn(m.min(17) as u8);
}
#[no_mangle]
pub extern "C" fn cube_solved() -> u32 {
    u32::from(cael().cube == cube::SOLVED)
}
/// In a thread of its own: the way back from the cube at the buffer's start, written there; how many moves.
#[no_mangle]
pub extern "C" fn way_back() -> u32 {
    let c = cube::Cube::read(io());
    let way = cael().think(&c);
    io().iter_mut().zip(&way).for_each(|(o, &m)| *o = m as f32);
    way.len() as u32
}
#[no_mangle]
pub extern "C" fn cael_stop() {
    cael().stop();
}
#[no_mangle]
pub extern "C" fn cael_fiddle(seed: u32) {
    cael().fiddle(seed);
}
#[no_mangle]
pub extern "C" fn cael_take(i: u32) {
    cael().take(i as usize);
}
#[no_mangle]
pub extern "C" fn cael_put() {
    let c = cael();
    c.put();
}
#[no_mangle]
pub extern "C" fn cael_step(dt: f32) {
    cael().step(dt);
    cael().write(&mut io()[THEIRS..]);
}

// ---- The two jars of beads, with room of their own to write in: the jar, then its beads, seven numbers each.
const JAR: usize = 64 * 7;
static mut JARS: [Option<beads::Jar>; 2] = [None, None];
static mut SEEN: [f32; JAR * 2] = [0.0; JAR * 2];
#[allow(static_mut_refs)]
fn jars() -> &'static mut [Option<beads::Jar>; 2] {
    unsafe { &mut JARS }
}
#[allow(static_mut_refs)]
fn seen() -> &'static mut [f32; JAR * 2] {
    unsafe { &mut SEEN }
}
/// Fills this jar with n beads: how wide it is inside (half), its floor, its stopper, half its foot.
#[no_mangle]
pub extern "C" fn jar_setup(i: u32, n: u32, r: f32, floor: f32, top: f32, foot: f32) {
    let k = (i as usize).min(1);
    let j = beads::Jar::new((n as usize).min(63), r, floor, top, foot, 77 + i * 31);
    j.write(&mut seen()[k * JAR..(k + 1) * JAR]);
    jars()[k] = Some(j);
}
#[no_mangle]
pub extern "C" fn jar_shake(i: u32) {
    if let Some(j) = &mut jars()[(i as usize).min(1)] {
        j.shake();
    }
}
/// Whether this one moved.
#[no_mangle]
pub extern "C" fn jar_step(i: u32, dt: f32) -> u32 {
    let k = (i as usize).min(1);
    match &mut jars()[k] {
        Some(j) if j.moves => {
            j.step(dt);
            j.write(&mut seen()[k * JAR..(k + 1) * JAR]);
            1
        }
        _ => 0,
    }
}
#[no_mangle]
pub extern "C" fn jar_out(i: u32) -> *const f32 {
    seen()[(i as usize).min(1) * JAR..].as_ptr()
}

// ---- The pass on its sling.
/// Where it lies (7), how wide and high it is, how far over its top the hook, how high its loop lies; how many places the
/// loop goes through and each (x, z); how many things stand about and each (x, how thick, z).
#[no_mangle]
pub extern "C" fn sling_setup() {
    let b = io();
    let n = (b[11] as usize).min(24);
    let way: Vec<(f32, f32)> = (0..n).map(|i| (b[12 + i * 2], b[13 + i * 2])).collect();
    let o = 12 + n * 2;
    let m = (b[o] as usize).min(16);
    let posts = (0..m).map(|i| v3(b[o + 1 + i * 3], b[o + 2 + i * 3], b[o + 3 + i * 3])).collect();
    unsafe { SLING = Some(Sling::new(pose(b), b[7], b[8], b[9], b[10], &way, posts)) }
    write_pass();
}
/// Taken by its hook (-1), or by this point of its loop.
#[no_mangle]
pub extern "C" fn sling_take(k: i32) {
    if let Some(s) = pass() {
        s.take(usize::try_from(k).ok());
    }
}
/// Where the hand is, and which way is right for whoever looks.
#[no_mangle]
pub extern "C" fn sling_pull(x: f32, y: f32, z: f32, rx: f32, rz: f32) {
    if let Some(s) = pass() {
        s.pull(v3(x, y, z), v3(rx, 0.0, rz));
    }
}
#[no_mangle]
pub extern "C" fn sling_drop() {
    if let Some(s) = pass() {
        s.drop();
    }
}
/// Out: whether it moves; where the card is; then its loop from the hook.
fn write_pass() {
    let Some(s) = pass() else { return };
    let o = &mut io()[PASS..];
    let c = s.card();
    o[..8].copy_from_slice(&[f32::from(u8::from(s.moved)), c.p.x, c.p.y, c.p.z, c.q.x, c.q.y, c.q.z, c.q.w]);
    for k in 0..=sling::N {
        let p = s.loop_(k);
        o[8 + k * 3..11 + k * 3].copy_from_slice(&[p.x, p.y, p.z]);
    }
}
