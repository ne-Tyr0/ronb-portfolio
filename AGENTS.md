# Agent notes

- Stack: Astro 7 (static output), TypeScript strict, plain CSS with tokens. Versions are pinned in package.json.
- The bench draft (src/scripts/bench3d) draws with three.js; its motion is Rust (engine/). After a change there or in layout.js: `npm run engine`, then `npm run engine-check`. engine-check also looks for things going through one another (scripts/phase-check.mjs): run it after moving anything in layout.js, moves.js or leaves.js. The robots' meshes are sculpted in Rust too (engine/models): `npm run models [part]`. The built engine.wasm and robots.bin are committed: CI has no Rust.
- Ronsole's films: `node scripts/ronsole-tour.mjs` (the handheld), `--window` (the laptop). They film the live site.
- Before using an Astro API, check it against the installed version (node_modules/astro types and components), not memory.
- All design values come from `src/styles/tokens.css`. Do not hardcode colours, sizes, spacing, radii or durations elsewhere.
- Process and decisions: DESIGN.md (decision log) and PROGRESS.md (done, next, open). Read PROGRESS.md first when resuming.
- Content rule: only facts the owner supplied. Use [PLACEHOLDER] for anything missing.
- Cheap checks first: `npm run check`, `npm run build`, `npm run contrast`. Screenshots (`npm run shoot`) only at checkpoints.
